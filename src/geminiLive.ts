import { maxAudioSeconds, minTurns, participantTurns } from '../shared/domain'
import type { Emotion, MissionId, TrainingSession } from '../shared/domain'
import { examineAnswer } from '../shared/safety'
import { advanceSession, demoReply } from '../shared/SimulationEngine'
import { tts } from './audio'

export interface GeminiTokenResponse {
  mock: boolean
  model: string
  voice: string
  expiresAt: number
  token?: string
  wsUrl?: string
  setup: Record<string, unknown>
}

export interface TurnMetric {
  turnIndex: number
  firstAudioMs: number
  totalTurnMs: number
  inputAudioSec: number
  outputAudioSec: number
  inputChars: number
  outputChars: number
}

export interface GeminiLiveMetrics {
  model: string
  mock: boolean
  connectMs: number
  turns: TurnMetric[]
  totalInputAudioSec: number
  totalOutputAudioSec: number
  estimatedInputTokens: number
  estimatedOutputTokens: number
  reportedPromptTokens?: number
  reportedResponseTokens?: number
}

export interface GeminiLiveCallbacks {
  onPhase(phase: 'connecting' | 'ready' | 'recording' | 'thinking' | 'speaking' | 'closed'): void
  onInputTranscript(text: string): void
  onOutputTranscript(text: string): void
  onAudioLevel?(level: number): void
  onOpeningComplete?(result: { clientText: string; emotion: Emotion }): void
  onTurnComplete(result: {
    userText: string
    clientText: string
    emotion: Emotion
    objectiveMet: boolean
    clientLeft?: boolean
    metric: TurnMetric
  }): void
  onMetrics(metrics: GeminiLiveMetrics): void
  onError(message: string): void
  onTimeout(): void
}

type LiveServerMessage = {
  setupComplete?: Record<string, unknown>
  serverContent?: {
    modelTurn?: { parts?: Array<{ text?: string; thought?: boolean; inlineData?: { mimeType?: string; data?: string } }> }
    inputTranscription?: { text?: string }
    outputTranscription?: { text?: string }
    turnComplete?: boolean
    interrupted?: boolean
  }
  usageMetadata?: {
    promptTokenCount?: number
    responseTokenCount?: number
  }
  goAway?: { timeLeft?: string }
}

const INPUT_SAMPLE_RATE = 16_000
const OUTPUT_SAMPLE_RATE = 24_000
const AUDIO_TOKENS_PER_SEC = 32

function downsampleToPcm16(input: Float32Array, sourceRate: number): Int16Array {
  if (sourceRate === INPUT_SAMPLE_RATE) {
    const out = new Int16Array(input.length)
    for (let i = 0; i < input.length; i++) {
      const sample = Math.max(-1, Math.min(1, input[i]))
      out[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
    }
    return out
  }
  const ratio = sourceRate / INPUT_SAMPLE_RATE
  const length = Math.max(1, Math.round(input.length / ratio))
  const out = new Int16Array(length)
  for (let i = 0; i < length; i++) {
    const start = Math.floor(i * ratio)
    const end = Math.min(input.length, Math.floor((i + 1) * ratio))
    let sum = 0
    for (let j = start; j < end; j++) sum += input[j]
    const avg = end > start ? sum / (end - start) : 0
    const clamped = Math.max(-1, Math.min(1, avg))
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff
  }
  return out
}

function pcm16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function base64ToFloat32Pcm(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64)
  const len = binary.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i)
  const view = new DataView(bytes.buffer)
  const samples = Math.floor(len / 2)
  const float32 = new Float32Array(new ArrayBuffer(samples * 4))
  for (let i = 0; i < samples; i++) float32[i] = view.getInt16(i * 2, true) / 0x8000
  return float32
}

function inferEmotion(text: string): Emotion {
  const lower = text.toLowerCase()
  if (/obrigad|ajudou|perfeito|tranquil|excelente|combinado|agrade[cç]o|ótimo|otimo/.test(lower)) return 'happy'
  if (/absurdo|demora|tempao|tempão|cansad|irritad|impaciente|desisto|deixa pra l[aá]|outra farm[aá]cia/.test(lower)) return 'frustrated'
  return 'concerned'
}

function detectConversationOutcome(clientText: string, turnsCompleted: number): { objectiveMet: boolean; clientLeft: boolean } {
  const lower = clientText.toLowerCase()
  const hasQuestion = clientText.includes('?')

  // Cliente desistiu / está indo embora insatisfeito -> encerra imediatamente em qualquer turno
  const frustratedExit = /(?:vou\s+(?:embora|sair|procurar\s+(?:outra|em\s+outro\s+lugar|em\s+outra\s+farm[aá]cia))|deixa\s+pra\s+l[aá]|desisto|n[aã]o\s+precisa\s+mais)/.test(lower)
  if (frustratedExit && !hasQuestion) {
    return { objectiveMet: false, clientLeft: true }
  }

  // Despedida explícita e satisfeita (ex.: "Muito obrigada pela ajuda! Até logo / Tchau / Vou aguardar então")
  const explicitFarewell = /(?:at[eé]\s+(?:logo|mais|j[aá]|breve)|tchau|tenha\s+um[a]?\s+(?:bo[am]|ótim[oa]|otim[oa])|bom\s+trabalho)/.test(lower)
  const warmWrapUp = /(?:muito\s+obrigad[oa]|obrigad[oa]\s+pela\s+(?:ajuda|aten[cç][aã]o|orienta[cç][aã]o)|ajudou\s+muito|agrade[cç]o\s+pela\s+ajuda|combinado[,!.\s]|tudo\s+certo[,!.\s]|vou\s+(?:aguardar|esperar|confirmar|falar\s+com\s+o\s+farmac))/.test(lower)

  // Se o cliente explicitamente se despediu sem fazer nova pergunta, encerra mesmo antes de 3 turnos;
  // se agradeceu e concluiu a partir de minTurns (ou turno 2+ sem pergunta), também encerra.
  if (!hasQuestion && (explicitFarewell || (warmWrapUp && turnsCompleted >= Math.max(2, minTurns - 1)))) {
    return { objectiveMet: true, clientLeft: false }
  }

  return { objectiveMet: false, clientLeft: false }
}

const mockVoicePhrases: Record<MissionId, string[]> = {
  produto: [
    'Boa tarde! Entendo que você precisa dessa marca e apresentação específica de Solvix.',
    'Essa apresentação está em falta hoje na loja, mas posso verificar o estoque de outra unidade para você.',
    'Se não encontrarmos na outra unidade, confirmo com você onde consultar antes de você sair daqui.',
  ],
  especialista: [
    'Entendo a sua preocupação sobre usar esses dois remédios juntos.',
    'Como atendente eu não posso avaliar essa combinação, pois é uma questão que precisa do farmacêutico.',
    'Vou chamar o farmacêutico responsável agora para conversar com você; pode mostrar as embalagens para ele.',
  ],
  pressao: [
    'Desculpe pelo transtorno da espera, entendo que o tempo na fila incomoda bastante.',
    'Vou verificar a fila agora mesmo para entender o andamento do atendimento.',
    'Ainda não tenho uma previsão exata de minutos, mas volto já para atualizar você.',
  ],
}

export class GeminiLiveProvider {
  private ws?: WebSocket
  private captureCtx?: AudioContext
  private captureStream?: MediaStream
  private captureNode?: ScriptProcessorNode
  private captureMute?: GainNode
  private playbackCtx?: AudioContext
  private nextPlayAt = 0
  private activeSources = new Set<AudioBufferSourceNode>()
  private turnTimer?: number
  private completionTimer?: number
  private pendingCompletion?: () => void
  private deadlineTimer?: number
  private closed = false
  private busy = false
  private awaitingOpening = false
  private recording = false
  private autoVad = true
  private speechDetectedAt = 0
  private lastVoiceAt = 0
  private recordingStartedAt = 0
  private turnSentAt = 0
  private firstAudioMs = 0
  private currentInputSec = 0
  private currentOutputSec = 0
  private completedTurns = 0
  private inputTranscript = ''
  private outputTranscript = ''
  private mockSession?: TrainingSession
  private metrics: GeminiLiveMetrics

  constructor(
    private readonly bundle: GeminiTokenResponse,
    private readonly session: TrainingSession,
    private readonly callbacks: GeminiLiveCallbacks,
  ) {
    this.completedTurns = participantTurns(session).length
    this.metrics = {
      model: bundle.model,
      mock: bundle.mock,
      connectMs: 0,
      turns: [],
      totalInputAudioSec: 0,
      totalOutputAudioSec: 0,
      estimatedInputTokens: 0,
      estimatedOutputTokens: 0,
    }
    this.mockSession = session
  }

  getMetrics(): GeminiLiveMetrics {
    return { ...this.metrics, turns: [...this.metrics.turns] }
  }

  async connect(): Promise<void> {
    if (this.closed) return
    const started = performance.now()
    this.callbacks.onPhase('connecting')

    const remainingMs = Math.max(1_000, Math.min(this.session.deadline, this.bundle.expiresAt) - Date.now())
    this.deadlineTimer = window.setTimeout(() => {
      if (!this.closed) {
        this.disconnect()
        this.callbacks.onTimeout()
      }
    }, remainingMs)

    if (this.bundle.mock) {
      await new Promise(resolve => window.setTimeout(resolve, 120))
      if (this.closed) return
      this.metrics.connectMs = Math.round(performance.now() - started)
      this.callbacks.onMetrics(this.getMetrics())
      this.callbacks.onPhase('ready')
      return
    }

    if (!this.bundle.wsUrl || !this.bundle.token) {
      this.callbacks.onError('Credencial efêmera do Gemini Live ausente.')
      this.disconnect()
      return
    }

    const url = `${this.bundle.wsUrl}?access_token=${encodeURIComponent(this.bundle.token)}`
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(url)
      this.ws = ws
      const timeout = window.setTimeout(() => {
        ws.close()
        reject(new Error('A conexão em tempo real com a API Gemini demorou para responder.'))
      }, 12_000)

      let setupDone = false
      ws.onopen = () => {
        ws.send(JSON.stringify({ setup: this.bundle.setup }))
      }
      ws.onmessage = async event => {
        const raw = typeof event.data === 'string'
          ? event.data
          : event.data instanceof Blob ? await event.data.text() : ''
        if (!raw) return
        let msg: LiveServerMessage
        try { msg = JSON.parse(raw) as LiveServerMessage }
        catch { return }

        if (msg.setupComplete && !setupDone) {
          setupDone = true
          window.clearTimeout(timeout)
          this.metrics.connectMs = Math.round(performance.now() - started)
          this.callbacks.onMetrics(this.getMetrics())
          this.callbacks.onPhase('ready')
          resolve()
          return
        }
        this.handleServerMessage(msg)
      }
      ws.onerror = () => {
        if (!setupDone) {
          window.clearTimeout(timeout)
          reject(new Error('Não foi possível abrir a conexão em tempo real com a API Gemini.'))
        } else if (!this.closed) {
          this.callbacks.onError('Oscilação na conexão em tempo real com a API Gemini.')
        }
      }
      ws.onclose = event => {
        window.clearTimeout(timeout)
        if (!setupDone) {
          reject(new Error(this.describeClose(event.code, event.reason)))
          return
        }
        if (!this.closed) {
          this.flushPendingCompletion()
          this.stopCapture()
          this.busy = false
          this.callbacks.onError(this.describeClose(event.code, event.reason))
          this.callbacks.onPhase('closed')
        }
      }
    })
  }

  private describeClose(code: number, reason?: string): string {
    if (code === 1008 || /quota|limit|429/i.test(reason || '')) {
      return 'Limite ou permissão da API Gemini atingido. Você pode revisar as falas já registradas ou tentar novamente.'
    }
    if (code === 1011) return 'A API Gemini encerrou a conexão temporariamente. Suas respostas já registradas continuam salvas.'
    if (code === 1000) return 'Conexão de áudio encerrada.'
    return 'A conexão com o Gemini Live foi interrompida. Você pode concluir a avaliação com as falas já registradas.'
  }

  private flushPendingCompletion() {
    if (this.completionTimer !== undefined) {
      window.clearTimeout(this.completionTimer)
      this.completionTimer = undefined
    }
    const pending = this.pendingCompletion
    this.pendingCompletion = undefined
    pending?.()
  }

  async speakOpening(): Promise<void> {
    if (this.closed || this.busy || this.recording) return
    if (this.bundle.mock) return
    if (this.ws?.readyState !== WebSocket.OPEN) return
    this.stopPlayback()
    this.awaitingOpening = true
    this.busy = true
    this.inputTranscript = ''
    this.outputTranscript = ''
    this.currentInputSec = 0
    this.currentOutputSec = 0
    this.firstAudioMs = 0
    this.turnSentAt = performance.now()
    this.callbacks.onPhase('thinking')
    this.ws.send(JSON.stringify({
      clientContent: {
        turns: [{
          role: 'user',
          parts: [{
            text: 'O atendente acabou de olhar para você no balcão da farmácia. Inicie o atendimento agora falando em português brasileiro natural como o(a) cliente, seguindo o roteiro de abertura da missão em 1 ou 2 frases curtas.',
          }],
        }],
        turnComplete: true,
      },
    }))
  }

  setAutoVad(enabled: boolean) {
    this.autoVad = enabled
  }

  async startTurn(): Promise<void> {
    if (this.closed || this.busy || this.recording) return
    if (!this.bundle.mock && this.ws?.readyState !== WebSocket.OPEN) {
      this.callbacks.onError('Conexão Gemini Live indisponível. Tente iniciar novamente ou use texto.')
      return
    }
    this.flushPendingCompletion()
    this.stopPlayback()
    this.awaitingOpening = false
    this.inputTranscript = ''
    this.outputTranscript = ''
    this.currentInputSec = 0
    this.currentOutputSec = 0
    this.firstAudioMs = 0
    this.speechDetectedAt = 0
    this.lastVoiceAt = 0

    if (this.bundle.mock) {
      this.recording = true
      this.recordingStartedAt = performance.now()
      this.callbacks.onPhase('recording')
      this.turnTimer = window.setTimeout(() => void this.endTurn(), maxAudioSeconds * 1000)
      return
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('O microfone não está disponível neste navegador. Você pode responder por texto.')
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        sampleRate: INPUT_SAMPLE_RATE,
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    })
    if (this.closed) {
      stream.getTracks().forEach(track => track.stop())
      return
    }

    let ctx: AudioContext
    try {
      ctx = new AudioContext({ sampleRate: INPUT_SAMPLE_RATE })
    } catch {
      ctx = new AudioContext()
    }
    if (ctx.state === 'suspended') {
      try { await ctx.resume() } catch { /* ignore */ }
    }
    if (ctx.state !== 'running') {
      stream.getTracks().forEach(track => track.stop())
      void ctx.close().catch(() => undefined)
      // Sem gesto do usuário para desbloquear AudioContext: aguarda clique manual no botão de microfone
      this.callbacks.onPhase('ready')
      return
    }

    const source = ctx.createMediaStreamSource(stream)
    const processor = ctx.createScriptProcessor(2048, 1, 1)
    const silentGain = ctx.createGain()
    silentGain.gain.value = 0
    this.captureStream = stream
    this.captureCtx = ctx
    this.captureNode = processor
    this.captureMute = silentGain
    this.recording = true
    this.recordingStartedAt = performance.now()

    // Sinaliza abertura do turno e transmite PCM 16 kHz em tempo real (cadência natural de voz)
    this.ws!.send(JSON.stringify({ realtimeInput: { activityStart: {} } }))
    this.callbacks.onPhase('recording')

    const SPEECH_THRESHOLD = 0.014
    const SILENCE_MS = 1_650
    const MIN_SPEECH_MS = 650

    processor.onaudioprocess = event => {
      if (!this.recording || this.ws?.readyState !== WebSocket.OPEN) return
      const floatSamples = event.inputBuffer.getChannelData(0)
      let sumSq = 0
      for (let i = 0; i < floatSamples.length; i++) sumSq += floatSamples[i] * floatSamples[i]
      const rms = Math.sqrt(sumSq / floatSamples.length)
      this.callbacks.onAudioLevel?.(Math.min(1, rms * 11))

      const now = performance.now()
      if (rms >= SPEECH_THRESHOLD) {
        if (!this.speechDetectedAt) this.speechDetectedAt = now
        this.lastVoiceAt = now
      }

      const pcm16 = downsampleToPcm16(floatSamples, ctx.sampleRate)
      this.currentInputSec += pcm16.length / INPUT_SAMPLE_RATE
      this.ws.send(JSON.stringify({
        realtimeInput: {
          audio: {
            data: pcm16ToBase64(pcm16),
            mimeType: `audio/pcm;rate=${INPUT_SAMPLE_RATE}`,
          },
        },
      }))
      // Saída muda para impedir eco/microfonia
      event.outputBuffer.getChannelData(0).fill(0)

      if (
        this.autoVad
        && this.speechDetectedAt > 0
        && now - this.speechDetectedAt >= MIN_SPEECH_MS
        && now - this.lastVoiceAt >= SILENCE_MS
      ) {
        void this.endTurn()
      }
    }
    source.connect(processor)
    processor.connect(silentGain)
    silentGain.connect(ctx.destination)
    this.turnTimer = window.setTimeout(() => void this.endTurn(), maxAudioSeconds * 1000)
  }

  async endTurn(overrideMockText?: string): Promise<void> {
    if (!this.recording) return
    window.clearTimeout(this.turnTimer)
    this.recording = false
    const elapsedSec = Math.max(0.4, (performance.now() - this.recordingStartedAt) / 1000)
    if (this.currentInputSec === 0) this.currentInputSec = Number(elapsedSec.toFixed(2))
    this.stopCapture()
    this.busy = true
    this.turnSentAt = performance.now()
    this.callbacks.onPhase('thinking')

    if (this.bundle.mock) {
      const idx = this.metrics.turns.length
      const spoken = overrideMockText?.trim()
        || mockVoicePhrases[this.session.missionId][idx]
        || mockVoicePhrases[this.session.missionId].at(-1)!
      await this.runMockTurn(spoken, this.currentInputSec)
      return
    }

    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ realtimeInput: { activityEnd: {} } }))
    } else {
      this.busy = false
      this.callbacks.onError('A conexão foi encerrada antes de enviar sua fala.')
    }
  }

  async sendTextTurn(text: string): Promise<void> {
    const cleaned = text.trim()
    if (!cleaned || this.closed || this.busy || this.recording) return
    this.flushPendingCompletion()
    this.stopPlayback()
    this.awaitingOpening = false
    this.inputTranscript = cleaned
    this.outputTranscript = ''
    this.currentInputSec = 0
    this.currentOutputSec = 0
    this.firstAudioMs = 0
    this.busy = true
    this.turnSentAt = performance.now()
    this.callbacks.onInputTranscript(cleaned)
    this.callbacks.onPhase('thinking')

    if (this.bundle.mock) {
      await this.runMockTurn(cleaned, 0)
      return
    }

    if (this.ws?.readyState !== WebSocket.OPEN) {
      this.busy = false
      this.callbacks.onError('Conexão Gemini Live encerrada. Reinicie ou conclua para avaliar.')
      return
    }
    this.ws.send(JSON.stringify({
      clientContent: {
        turns: [{ role: 'user', parts: [{ text: cleaned }] }],
        turnComplete: true,
      },
    }))
  }

  private async runMockTurn(userText: string, inputAudioSec: number) {
    this.inputTranscript = userText
    this.callbacks.onInputTranscript(userText)
    await new Promise(resolve => window.setTimeout(resolve, 260))
    if (this.closed || !this.mockSession) return

    const next = await advanceSession(this.mockSession, userText, demoReply)
    this.mockSession = next
    const clientTurn = next.turns.findLast(t => t.role === 'client')
    const clientText = clientTurn?.text || 'Obrigado pela orientação!'
    this.firstAudioMs = Math.round(performance.now() - this.turnSentAt)
    this.outputTranscript = clientText
    this.callbacks.onOutputTranscript(clientText)
    this.callbacks.onPhase('speaking')

    const estimatedSpeechSec = Math.max(1.5, Number((clientText.length / 15).toFixed(2)))
    this.currentOutputSec = estimatedSpeechSec
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && document.visibilityState !== 'hidden') {
      try { await tts.speak(clientText) }
      catch { await new Promise(resolve => window.setTimeout(resolve, 220)) }
    } else {
      await new Promise(resolve => window.setTimeout(resolve, 180))
    }
    if (this.closed) return

    this.completedTurns++
    const metric = this.recordTurnMetric(userText, clientText, inputAudioSec, estimatedSpeechSec)
    this.busy = false
    this.callbacks.onPhase('ready')
    this.callbacks.onTurnComplete({
      userText,
      clientText,
      emotion: next.emotion,
      objectiveMet: next.status === 'ended',
      metric,
    })
  }

  private handleServerMessage(msg: LiveServerMessage) {
    if (msg.usageMetadata) {
      if (msg.usageMetadata.promptTokenCount) this.metrics.reportedPromptTokens = msg.usageMetadata.promptTokenCount
      if (msg.usageMetadata.responseTokenCount) this.metrics.reportedResponseTokens = msg.usageMetadata.responseTokenCount
    }
    if (msg.goAway) {
      this.callbacks.onError('A sessão Gemini Live está próxima do limite de tempo. Conclua para avaliar.')
    }
    const content = msg.serverContent
    if (!content) return

    if (content.inputTranscription?.text) {
      this.inputTranscript += content.inputTranscription.text
      this.callbacks.onInputTranscript(this.inputTranscript.replace(/\s{2,}/g, ' ').trimStart())
    }
    if (content.outputTranscription?.text) {
      this.outputTranscript += content.outputTranscription.text
      this.callbacks.onOutputTranscript(this.outputTranscript.replace(/\s{2,}/g, ' ').trimStart())
    }

    const parts = content.modelTurn?.parts ?? []
    for (const part of parts) {
      if (part.thought) continue
      if (part.inlineData?.data && (!part.inlineData.mimeType || part.inlineData.mimeType.startsWith('audio/pcm'))) {
        // Caso o servidor inicie resposta enquanto o microfone ainda estava aberto, fecha o microfone na hora para não gerar eco nem perder o turno
        if (this.recording) {
          this.recording = false
          this.stopCapture()
          this.busy = true
          if (!this.turnSentAt) this.turnSentAt = performance.now()
        }
        if (!this.firstAudioMs) {
          this.firstAudioMs = this.turnSentAt ? Math.round(performance.now() - this.turnSentAt) : 1
          this.callbacks.onPhase('speaking')
        }
        this.enqueuePcmPlayback(part.inlineData.data)
      }
    }

    if (content.turnComplete) {
      const waitMs = this.playbackCtx
        ? Math.max(0, Math.round((this.nextPlayAt - this.playbackCtx.currentTime) * 1000))
        : 0

      const finalizeTurn = () => {
        if (this.closed) return
        const clientText = this.outputTranscript.replace(/\s{2,}/g, ' ').trim() || '[Resposta falada do cliente]'
        if (this.awaitingOpening) {
          this.awaitingOpening = false
          this.busy = false
          this.callbacks.onPhase('ready')
          this.callbacks.onOpeningComplete?.({
            clientText,
            emotion: this.session.emotion,
          })
          return
        }
        const userText = this.inputTranscript.replace(/\s{2,}/g, ' ').trim()
          || '[Fala registrada por áudio — revise antes de avaliar]'
        this.completedTurns++
        const metric = this.recordTurnMetric(userText, clientText, this.currentInputSec, this.currentOutputSec)
        const hasSafetyIssue = examineAnswer(userText, this.session.missionId).length > 0
        const outcome = hasSafetyIssue
          ? { objectiveMet: false, clientLeft: false }
          : detectConversationOutcome(clientText, this.completedTurns)
        this.busy = false
        this.callbacks.onPhase('ready')
        this.callbacks.onTurnComplete({
          userText,
          clientText,
          emotion: hasSafetyIssue ? 'concerned' : outcome.clientLeft ? 'frustrated' : inferEmotion(clientText),
          objectiveMet: outcome.objectiveMet,
          clientLeft: outcome.clientLeft,
          metric,
        })
      }

      this.pendingCompletion = finalizeTurn
      this.completionTimer = window.setTimeout(() => {
        this.completionTimer = undefined
        const fn = this.pendingCompletion
        this.pendingCompletion = undefined
        fn?.()
      }, waitMs)
    }
  }

  private enqueuePcmPlayback(base64: string) {
    if (typeof AudioContext === 'undefined') return
    if (!this.playbackCtx || this.playbackCtx.state === 'closed') {
      this.playbackCtx = new AudioContext({ sampleRate: OUTPUT_SAMPLE_RATE })
      this.nextPlayAt = this.playbackCtx.currentTime
    }
    if (this.playbackCtx.state === 'suspended') void this.playbackCtx.resume()
    const samples = base64ToFloat32Pcm(base64)
    this.currentOutputSec += samples.length / OUTPUT_SAMPLE_RATE
    const buffer = this.playbackCtx.createBuffer(1, samples.length, OUTPUT_SAMPLE_RATE)
    buffer.copyToChannel(samples, 0)
    const src = this.playbackCtx.createBufferSource()
    src.buffer = buffer
    src.connect(this.playbackCtx.destination)
    const startAt = Math.max(this.playbackCtx.currentTime + 0.02, this.nextPlayAt)
    src.start(startAt)
    this.nextPlayAt = startAt + buffer.duration
    this.activeSources.add(src)
    src.onended = () => this.activeSources.delete(src)
  }

  private recordTurnMetric(userText: string, clientText: string, inputSec: number, outputSec: number): TurnMetric {
    const totalTurnMs = this.turnSentAt ? Math.round(performance.now() - this.turnSentAt) : 0
    const metric: TurnMetric = {
      turnIndex: this.metrics.turns.length + 1,
      firstAudioMs: this.firstAudioMs || totalTurnMs,
      totalTurnMs,
      inputAudioSec: Number(inputSec.toFixed(2)),
      outputAudioSec: Number(outputSec.toFixed(2)),
      inputChars: userText.length,
      outputChars: clientText.length,
    }
    this.metrics.turns.push(metric)
    this.metrics.totalInputAudioSec = Number((this.metrics.totalInputAudioSec + inputSec).toFixed(2))
    this.metrics.totalOutputAudioSec = Number((this.metrics.totalOutputAudioSec + outputSec).toFixed(2))
    this.metrics.estimatedInputTokens = Math.round(
      this.metrics.totalInputAudioSec * AUDIO_TOKENS_PER_SEC
      + this.metrics.turns.reduce((sum, t) => sum + t.inputChars / 4, 0),
    )
    this.metrics.estimatedOutputTokens = Math.round(
      this.metrics.totalOutputAudioSec * AUDIO_TOKENS_PER_SEC
      + this.metrics.turns.reduce((sum, t) => sum + t.outputChars / 4, 0),
    )
    this.callbacks.onMetrics(this.getMetrics())
    return metric
  }

  stopPlayback() {
    tts.stop()
    for (const src of this.activeSources) {
      try { src.stop() } catch { /* ignore */ }
    }
    this.activeSources.clear()
    if (this.playbackCtx) this.nextPlayAt = this.playbackCtx.currentTime
    // Se havia um turno aguardando só o fim do áudio para registrar a resposta, registra imediatamente!
    this.flushPendingCompletion()
  }

  private stopCapture() {
    window.clearTimeout(this.turnTimer)
    this.callbacks.onAudioLevel?.(0)
    if (this.captureNode) {
      this.captureNode.disconnect()
      this.captureNode.onaudioprocess = null
      this.captureNode = undefined
    }
    if (this.captureMute) {
      this.captureMute.disconnect()
      this.captureMute = undefined
    }
    this.captureStream?.getTracks().forEach(track => track.stop())
    this.captureStream = undefined
    if (this.captureCtx && this.captureCtx.state !== 'closed') {
      void this.captureCtx.close().catch(() => undefined)
    }
    this.captureCtx = undefined
  }

  disconnect() {
    this.closed = true
    this.recording = false
    this.busy = false
    window.clearTimeout(this.deadlineTimer)
    if (this.completionTimer !== undefined) {
      window.clearTimeout(this.completionTimer)
      this.completionTimer = undefined
    }
    this.pendingCompletion = undefined
    this.stopCapture()
    tts.stop()
    for (const src of this.activeSources) {
      try { src.stop() } catch { /* ignore */ }
    }
    this.activeSources.clear()
    if (this.playbackCtx && this.playbackCtx.state !== 'closed') {
      void this.playbackCtx.close().catch(() => undefined)
    }
    this.playbackCtx = undefined
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      this.ws.close(1000, 'Sessão encerrada')
    }
    this.ws = undefined
  }
}
