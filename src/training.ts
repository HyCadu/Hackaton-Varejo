import { create } from 'zustand'
import { answerSchema, participantTurns } from '../shared/domain'
import type { MissionId, Mode, TrainingSession } from '../shared/domain'
import { advanceSession, closeSession, createSession, demoEvaluation, demoReply } from '../shared/SimulationEngine'
import { ApiError, api, saveDemoSession } from './data'
import { tts } from './audio'

export type Phase = 'preparing' | 'speaking' | 'waiting' | 'permission' | 'recording' | 'transcribing' | 'review' | 'thinking' | 'evaluating' | 'finished'
type Saved = { mode: 'demo'; session: TrainingSession } | { mode: 'live'; id: string; secret: string }
const storageKey = 'atendelab-current-v1'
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
  start(mission: MissionId, mode: Mode, code?: string): Promise<boolean>
  restore(): Promise<void>
  speak(): Promise<void>
  stopSpeech(): void
  transcribe(blob: Blob): Promise<void>
  send(): Promise<void>
  finish(): Promise<void>
  discard(): Promise<boolean>
}

let speechRevision = 0
function message(error: unknown) { return error instanceof Error ? error.message : 'A ação não foi concluída. Tente mais uma vez.' }
function phaseFor(session: TrainingSession): Phase { return session.status === 'active' ? 'waiting' : 'finished' }

export const useTraining = create<TrainingState>((set, get) => ({
  phase: 'waiting', draft: '', error: '', audioError: '', recovering: Boolean(recover()),
  async start(missionId, mode, code) {
    set({ phase: 'preparing', error: '', audioError: '', draft: '', announcement: undefined })
    try {
      const response = mode === 'demo'
        ? { session: createSession(missionId, 'demo', 'demo'), secret: undefined }
        : await api<{ session: TrainingSession; secret: string }>('/simulation/start', { method: 'POST', body: { missionId }, secret: code })
      remember(response.session, response.secret)
      set({ ...response, phase: 'waiting' })
      return true
    } catch (error) { set({ phase: 'waiting', error: message(error) }); return false }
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
      else set({ session, secret, phase: phaseFor(session) })
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) remember()
      set({ error: message(error) })
    } finally { set({ recovering: false }) }
  },
  async speak() {
    const { session, phase } = get()
    if (!session || !['waiting', 'review', 'speaking', 'finished'].includes(phase) || session.reason === 'safety') return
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
  async send() {
    const { session, draft, phase, secret } = get()
    if (!session || session.status !== 'active' || !['waiting', 'review'].includes(phase)) return
    const answer = answerSchema.safeParse(draft)
    if (!answer.success) { set({ error: 'Escreva uma resposta entre 2 e 850 caracteres.' }); return }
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
    const { session, secret, phase } = get()
    if (!session || session.evaluation || ['thinking', 'transcribing', 'evaluating'].includes(phase)) return
    get().stopSpeech()
    const ended = session.status === 'active' ? closeSession(session, Date.now() >= session.deadline ? 'time' : 'stopped') : session
    set({ phase: 'evaluating', error: '', session: ended, draft: '' })
    try {
      let next = ended
      if (session.mode === 'live') {
        next = await api<TrainingSession>('/simulation/finish', { method: 'POST', secret, body: { sessionId: session.id } })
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
    if (session?.mode === 'live' && session.status !== 'completed') {
      try { await api(`/simulation/${session.id}`, { method: 'DELETE', secret }) }
      catch (error) {
        if (!(error instanceof ApiError) || error.status !== 404) { set({ error: message(error) }); return false }
      }
    }
    remember()
    set({ session: undefined, secret: undefined, draft: '', phase: 'waiting', error: '', audioError: '' })
    return true
  },
}))
