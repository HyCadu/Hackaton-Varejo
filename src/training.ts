import { create } from 'zustand'
import { answerSchema, maxTurns, participantTurns } from '../shared/domain'
import type { AIProviderId, MissionId, Mode, TrainingSession } from '../shared/domain'
import { newId } from '../shared/id'
import { advanceSession, closeSession, createSession, demoEvaluation, demoReply } from '../shared/SimulationEngine'
import { tts } from './audio'
import { ApiError, api, saveDemoSession } from './data'
import { GeminiLiveProvider } from './geminiLive'
import type { GeminiLiveMetrics, GeminiTokenResponse } from './geminiLive'

export type Phase = 'preparing' | 'speaking' | 'waiting' | 'permission' | 'recording' | 'transcribing' | 'review' | 'thinking' | 'evaluating' | 'finished'
type Saved = { mode: 'demo'; session: TrainingSession } | { mode: 'live'; id: string; secret: string }
const storageKey = 'atendelab-current-v1'

export function isGeminiSession(session?: TrainingSession) {
  return session?.provider === 'gemini-live' || session?.provider === 'gemini-mock'
}

function remember(session?: TrainingSession, secret?: string) {
  try {
    if (!session) sessionStorage.removeItem(storageKey)
    else if (session.mode === 'live' && secret) sessionStorage.setItem(storageKey, JSON.stringify({ mode: 'live', id: session.id, secret } satisfies Saved))
    else if (session.mode === 'demo') sessionStorage.setItem(storageKey, JSON.stringify({ mode: 'demo', session } satisfies Saved))
  } catch { /* A sessão continua disponível em memória. */ }
}

function recover(): Saved | undefined {
  try { return JSON.parse(sessionStorage.getItem(storageKey) || 'null') ?? undefined }
  catch { return undefined }
}

interface TrainingState {
  session?: TrainingSession
  secret?: string
  phase: Phase
  draft: string
  error: string
  audioError: string
  recovering: boolean
  announcement?: string
  liveInputTranscript: string
  liveOutputTranscript: string
  liveConnected: boolean
  liveAudioLevel: number
  handsFree: boolean
  liveMetrics?: GeminiLiveMetrics
  transcriptEdits: Record<number, string>
  start(mission: MissionId, mode: Mode, code?: string, provider?: AIProviderId): Promise<boolean>
  restore(): Promise<void>
  speak(): Promise<void>
  stopSpeech(): void
  transcribe(blob: Blob): Promise<void>
  send(): Promise<void>
  startLiveTurn(): Promise<void>
  endLiveTurn(): Promise<void>
  setHandsFree(enabled: boolean): void
  disconnectLive(): void
  editTranscript(participantIndex: number, text: string): void
  finish(): Promise<void>
  discard(): Promise<boolean>
}

let speechRevision = 0
let liveClient: GeminiLiveProvider | undefined

function message(error: unknown) { return error instanceof Error ? error.message : 'A ação não foi concluída. Tente mais uma vez.' }
function phaseFor(session: TrainingSession): Phase { return session.status === 'active' ? 'waiting' : 'finished' }

function cleanupLive() {
  if (liveClient) {
    liveClient.disconnect()
    liveClient = undefined
  }
}

export const useTraining = create<TrainingState>((set, get) => {
  async function attachGeminiLive(session: TrainingSession, secret: string) {
    cleanupLive()
    const bundle = await api<GeminiTokenResponse>('/simulation/gemini/token', {
      method: 'POST',
      secret,
      body: { sessionId: session.id },
    })
    const client = new GeminiLiveProvider(bundle, session, {
      onPhase(nextPhase) {
        const current = get().session
        if (!current || current.id !== session.id) return
        if (nextPhase === 'connecting') set({ phase: 'preparing' })
        else if (nextPhase === 'ready') set({ phase: current.status === 'active' ? 'waiting' : 'finished', liveConnected: true })
        else if (nextPhase === 'recording') set({ phase: 'recording', error: '', liveInputTranscript: '' })
        else if (nextPhase === 'thinking') set({ phase: 'thinking' })
        else if (nextPhase === 'speaking') set({ phase: 'speaking' })
        else if (nextPhase === 'closed') set({ liveConnected: false })
      },
      onInputTranscript(text) {
        if (get().session?.id === session.id) set({ liveInputTranscript: text })
      },
      onOutputTranscript(text) {
        if (get().session?.id === session.id) set({ liveOutputTranscript: text })
      },
      onAudioLevel(level) {
        if (get().session?.id === session.id) set({ liveAudioLevel: level })
      },
      onOpeningComplete({ clientText, emotion }) {
        const current = get().session
        if (!current || current.id !== session.id) return
        const turns = current.turns.length
          ? [{ ...current.turns[0], text: clientText }, ...current.turns.slice(1)]
          : [{ id: newId(), sessionId: current.id, role: 'client' as const, text: clientText, timestamp: Date.now() }]
        const updated = { ...current, turns, emotion }
        remember(updated, secret)
        set({ session: updated, liveOutputTranscript: '', phase: phaseFor(updated) })
        if (!bundle.mock && get().handsFree && updated.status === 'active') {
          window.setTimeout(() => {
            if (get().session?.id === session.id && get().phase === 'waiting' && get().handsFree) {
              void get().startLiveTurn()
            }
          }, 350)
        }
      },
      onMetrics(metrics) {
        if (get().session?.id === session.id) set({ liveMetrics: metrics })
      },
      onError(errMsg) {
        if (get().session?.id === session.id) {
          const current = get().session
          set({
            error: errMsg,
            phase: current?.status === 'active' ? 'waiting' : 'finished',
            liveConnected: false,
          })
        }
      },
      onTimeout() {
        const current = get().session
        if (!current || current.id !== session.id) return
        set({ liveConnected: false, announcement: 'O limite de 3 minutos da sessão foi atingido.' })
        if (current.status === 'active') {
          const ended = closeSession(current, 'time')
          remember(ended, secret)
          set({ session: ended, phase: 'finished' })
        }
      },
      onTurnComplete({ userText, clientText, emotion, objectiveMet, clientLeft }) {
        const current = get().session
        if (!current || current.id !== session.id) return
        const now = Date.now()
        const localTurns = [
          ...current.turns,
          { id: newId(), sessionId: current.id, role: 'participant' as const, text: userText, timestamp: now },
          { id: newId(), sessionId: current.id, role: 'client' as const, text: clientText, timestamp: now },
        ]
        const pCount = localTurns.filter(t => t.role === 'participant').length
        const reason = objectiveMet
          ? 'objective' as const
          : clientLeft
            ? 'stopped' as const
            : pCount >= maxTurns
              ? 'limit' as const
              : undefined
        const optimistic: TrainingSession = reason
          ? closeSession({ ...current, turns: localTurns, emotion }, reason, now)
          : { ...current, turns: localTurns, emotion, revision: current.revision + 1 }
        remember(optimistic, secret)
        set({
          session: optimistic,
          phase: phaseFor(optimistic),
          liveInputTranscript: userText,
          liveOutputTranscript: '',
          announcement: reason ? 'Conversa encerrada. Revise suas transcrições antes de avaliar.' : undefined,
        })
        if (reason) {
          cleanupLive()
          set({ liveConnected: false })
        }
        const turnsPayload = localTurns.slice(1).map(({ role, text }) => ({ role, text }))
        void api<TrainingSession>('/simulation/turns', {
          method: 'POST',
          secret,
          body: { sessionId: current.id, turns: turnsPayload, emotion, reason },
        }).then(synced => {
          if (get().session?.id !== current.id) return
          remember(synced, secret)
          set({ session: synced, phase: phaseFor(synced) })
          if (synced.status !== 'active') {
            cleanupLive()
            set({ liveConnected: false })
          } else if (!bundle.mock && get().handsFree) {
            window.setTimeout(() => {
              if (get().session?.id === current.id && get().phase === 'waiting' && get().handsFree) {
                void get().startLiveTurn()
              }
            }, 400)
          }
        }).catch(err => {
          if (get().session?.id === current.id) set({ error: message(err) })
        })
      },
    })
    liveClient = client
    client.setAutoVad(get().handsFree)
    await client.connect()
    if (!bundle.mock && session.turns.length <= 1) {
      void client.speakOpening()
    }
  }

  return {
    phase: 'waiting',
    draft: '',
    error: '',
    audioError: '',
    recovering: Boolean(recover()),
    liveInputTranscript: '',
    liveOutputTranscript: '',
    liveConnected: false,
    liveAudioLevel: 0,
    handsFree: true,
    transcriptEdits: {},

    async start(missionId, mode, code, provider) {
      cleanupLive()
      set({
        phase: 'preparing', error: '', audioError: '', draft: '', announcement: undefined,
        liveInputTranscript: '', liveOutputTranscript: '', liveConnected: false, liveMetrics: undefined, transcriptEdits: {},
      })
      try {
        const response = mode === 'demo'
          ? { session: createSession(missionId, 'demo', 'demo'), secret: undefined }
          : await api<{ session: TrainingSession; secret: string }>('/simulation/start', {
            method: 'POST',
            body: { missionId, ...(provider && provider !== 'groq' ? { provider } : {}) },
            secret: code,
          })
        remember(response.session, response.secret)
        set({ ...response, phase: 'waiting' })
        if (isGeminiSession(response.session) && response.secret) {
          await attachGeminiLive(response.session, response.secret)
        }
        return true
      } catch (error) {
        cleanupLive()
        set({ phase: 'waiting', error: message(error), liveConnected: false })
        return false
      }
    },

    async restore() {
      const cached = recover()
      if (!cached || get().session) { set({ recovering: false }); return }
      set({ recovering: true, error: '' })
      try {
        const secret = cached.mode === 'live' ? cached.secret : undefined
        const session = cached.mode === 'live'
          ? await api<TrainingSession>(`/simulation/${cached.id}`, { secret })
          : cached.session
        if (session.status === 'abandoned') remember()
        else {
          set({ session, secret, phase: phaseFor(session), transcriptEdits: {} })
          if (isGeminiSession(session) && session.status === 'active' && secret) {
            try { await attachGeminiLive(session, secret) }
            catch (err) { set({ error: message(err), liveConnected: false }) }
          }
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) remember()
        set({ error: message(error) })
      } finally { set({ recovering: false }) }
    },

    async speak() {
      const { session, phase } = get()
      if (!session || !['waiting', 'review', 'speaking', 'finished'].includes(phase) || session.reason === 'safety') return
      if (session.provider === 'gemini-live' && session.turns.length <= 1 && liveClient) return
      const latest = session.turns.findLast(turn => turn.role === 'client')
      if (!latest) return
      const revision = ++speechRevision
      const next = session.status !== 'active' ? 'finished' : get().draft.trim() ? 'review' : 'waiting'
      set({ phase: 'speaking', audioError: '' })
      try { await tts.speak(latest.text) }
      catch (error) { if (revision === speechRevision) set({ audioError: message(error) }) }
      finally { if (revision === speechRevision && get().phase === 'speaking') set({ phase: next }) }
    },

    stopSpeech() {
      speechRevision++
      tts.stop()
      liveClient?.stopPlayback()
      const { phase, session, draft } = get()
      if (phase === 'speaking') set({ phase: session?.status !== 'active' ? 'finished' : draft.trim() ? 'review' : 'waiting' })
    },

    async transcribe(blob) {
      const { session, secret } = get()
      if (session?.mode !== 'live' || session.status !== 'active') return
      set({ phase: 'transcribing', error: '' })
      const form = new FormData()
      form.set('sessionId', session.id)
      form.set('audio', blob, 'resposta')
      try {
        const result = await api<{ transcript: string }>('/simulation/transcribe', { method: 'POST', body: form, secret })
        if (get().session?.id === session.id) set({ phase: 'review', draft: result.transcript, announcement: 'Transcrição pronta. Revise e confirme sua resposta.' })
      } catch (error) {
        if (get().session?.id === session.id) set({ phase: 'waiting', error: message(error) })
      }
    },

    async startLiveTurn() {
      const { session, secret, phase } = get()
      if (!session || !isGeminiSession(session) || session.status !== 'active') return
      if (!['waiting', 'review'].includes(phase)) return
      set({ error: '', audioError: '', announcement: undefined })
      try {
        if (!liveClient && secret) await attachGeminiLive(session, secret)
        await liveClient?.startTurn()
      } catch (error) {
        set({
          phase: 'waiting',
          error: error instanceof DOMException
            ? 'O microfone não está acessível. Verifique as permissões ou digite sua resposta.'
            : message(error),
        })
      }
    },

    async endLiveTurn() {
      if (!liveClient) return
      await liveClient.endTurn()
    },

    setHandsFree(enabled) {
      set({ handsFree: enabled })
      liveClient?.setAutoVad(enabled)
    },

    disconnectLive() {
      cleanupLive()
      set({ liveConnected: false, liveAudioLevel: 0 })
    },

    editTranscript(participantIndex, text) {
      set(state => ({
        transcriptEdits: { ...state.transcriptEdits, [participantIndex]: text },
      }))
    },

    async send() {
      const { session, draft, phase, secret } = get()
      if (!session || session.status !== 'active' || !['waiting', 'review'].includes(phase)) return
      const answer = answerSchema.safeParse(draft)
      if (!answer.success) { set({ error: 'Escreva uma resposta entre 2 e 850 caracteres.' }); return }

      if (isGeminiSession(session)) {
        set({ draft: '', error: '', audioError: '' })
        try {
          if (!liveClient && secret) await attachGeminiLive(session, secret)
          await liveClient?.sendTextTurn(answer.data)
        } catch (error) {
          set({ phase: 'review', draft: answer.data, error: message(error) })
        }
        return
      }

      set({ phase: 'thinking', error: '', audioError: '', announcement: undefined })
      try {
        const next = session.mode === 'demo'
          ? await advanceSession(session, answer.data, demoReply)
          : await api<TrainingSession>('/simulation/respond', { method: 'POST', secret, body: { sessionId: session.id, revision: session.revision, text: answer.data } })
        remember(next, secret)
        set({ session: next, draft: '', phase: phaseFor(next) })
        if (next.turns.at(-1)?.role === 'client' && next.turns.length > session.turns.length && document.visibilityState !== 'hidden') void get().speak()
      } catch (error) { set({ phase: 'review', error: message(error) }) }
    },

    async finish() {
      const { session, secret, phase, transcriptEdits } = get()
      if (!session || session.evaluation || ['thinking', 'transcribing', 'evaluating'].includes(phase)) return
      get().stopSpeech()
      cleanupLive()
      const ended = session.status === 'active' ? closeSession(session, Date.now() >= session.deadline ? 'time' : 'stopped') : session
      set({ phase: 'evaluating', error: '', session: ended, draft: '', liveConnected: false })
      try {
        let next = ended
        if (session.mode === 'live') {
          const correctedTurns = Object.entries(transcriptEdits)
            .map(([idx, text]) => ({ index: Number(idx), text: text.trim() }))
            .filter(item => item.text.length >= 2)
          next = await api<TrainingSession>('/simulation/finish', {
            method: 'POST',
            secret,
            body: { sessionId: session.id, ...(correctedTurns.length ? { correctedTurns } : {}) },
          })
          if (next.evaluation) saveDemoSession(next)
        } else if (participantTurns(ended).length) {
          next = { ...ended, status: 'completed', evaluation: demoEvaluation(ended) }
          saveDemoSession(next)
        }
        remember(next, secret)
        set({ session: next, phase: 'finished', announcement: 'Avaliação concluída.' })
      } catch (error) { set({ phase: 'finished', error: message(error) }) }
    },

    async discard() {
      const { session, secret, phase } = get()
      if (['thinking', 'transcribing', 'evaluating'].includes(phase)) return false
      get().stopSpeech()
      cleanupLive()
      if (session?.mode === 'live' && session.status !== 'completed') {
        try { await api(`/simulation/${session.id}`, { method: 'DELETE', secret }) }
        catch (error) {
          if (!(error instanceof ApiError) || error.status !== 404) { set({ error: message(error) }); return false }
        }
      }
      remember()
      set({
        session: undefined, secret: undefined, draft: '', phase: 'waiting', error: '', audioError: '',
        liveInputTranscript: '', liveOutputTranscript: '', liveConnected: false, liveMetrics: undefined, transcriptEdits: {},
      })
      return true
    },
  }
})
