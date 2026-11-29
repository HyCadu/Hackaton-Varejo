import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import express from 'express'
import type { NextFunction, Request, Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import multer from 'multer'
import { z, ZodError } from 'zod'
import {
  aiProviderSchema, answerSchema, emotionSchema, feedbackSchema,
  maxAudioBytes, maxTurns, missionIdSchema, participantTurns,
} from '../shared/domain'
import type { AIProviderId, Business, ConversationTurn, MissionId } from '../shared/domain'
import { newId } from '../shared/id'
import { advanceSession, closeSession, createSession, demoEvaluation } from '../shared/SimulationEngine'
import { examineAnswer, safeModelText } from '../shared/safety'
import { buildGeminiLiveSetup, DEFAULT_GEMINI_LIVE_MODEL, GeminiApiError } from './gemini'
import type { GeminiLiveServerAdapter } from './gemini'
import { buildEvaluation, validateReply } from './provider'
import type { AIProvider } from './provider'
import type { SessionRecord, Store } from './store'

class ClientError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

const digest = (value: string) => createHash('sha256').update(value).digest('hex')
const matches = (value: string, expected: string) => timingSafeEqual(Buffer.from(digest(value)), Buffer.from(digest(expected)))
const bearer = (req: Request) => req.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1] ?? ''
const idSchema = z.uuid()
const versionSchema = z.number().int().nonnegative().max(12)
const feedbackMission: Partial<Record<z.infer<typeof feedbackSchema>['category'], MissionId>> = {
  'Conhecimento de produtos': 'produto', 'Resolução de dúvidas': 'especialista', Agilidade: 'pressao',
  Cordialidade: 'pressao', Atenção: 'pressao',
}

async function groqCall<T>(run: () => Promise<T> | T, description: string) {
  try { return await run() }
  catch { throw new ClientError(502, `A Groq não conseguiu ${description}. Tente novamente. As respostas confirmadas continuam salvas.`) }
}

export function audioFilename(audio: Buffer) {
  if (audio.length < 128 || audio.every(value => value === 0)) throw new ClientError(400, 'A gravação está vazia. Grave novamente ou digite sua resposta.')
  if (audio.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'resposta.webm'
  if (audio.subarray(4, 8).toString() === 'ftyp') return 'resposta.m4a'
  if (audio.subarray(0, 4).toString() === 'OggS') return 'resposta.ogg'
  if (audio.subarray(0, 4).toString() === 'RIFF' && audio.subarray(8, 12).toString() === 'WAVE') return 'resposta.wav'
  throw new ClientError(415, 'Formato de gravação incompatível. Você pode digitar sua resposta.')
}

interface Options {
  store: Store
  business: Business
  provider?: AIProvider
  gemini?: GeminiLiveServerAdapter
  allowDevProviders?: boolean
  managerKey?: string
  trainingKey?: string
  origins?: string[]
  publicUrl?: string
  serveDist?: boolean
  proxyHops?: number
}

export function createApp(options: Options) {
  const { store, business, provider, gemini, trainingKey, managerKey } = options
  const allowDevProviders = Boolean(options.allowDevProviders)
  const hasKeys = Boolean(trainingKey && managerKey && trainingKey !== managerKey)
  const groqLive = Boolean(provider && hasKeys)
  const geminiLive = Boolean(gemini && hasKeys)
  const live = groqLive || geminiLive
  const busy = new Set<string>()
  const app = express()
  app.disable('x-powered-by')
  if (options.proxyHops) app.set('trust proxy', options.proxyHops)
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        upgradeInsecureRequests: null,
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", 'wss://generativelanguage.googleapis.com'],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-site' },
  }))
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const origin = req.get('Origin')
    if (origin && options.origins?.includes(origin)) {
      res.vary('Origin')
      res.set({
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      })
    }
    if (req.method === 'OPTIONS') { res.sendStatus(204); return }
    next()
  })
  const limit = (max: number, minutes: number) => rateLimit({
    limit: max, windowMs: minutes * 60_000, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' },
  })
  app.use('/api', limit(160, 5), express.json({ limit: '12kb' }))

  app.get('/api/status', (_req, res) => res.json({
    live,
    business: live ? business.name : undefined,
    publicUrl: options.publicUrl,
    ...(allowDevProviders ? {
      dev: true,
      providers: {
        groq: groqLive,
        geminiLive,
        geminiMock: true,
        geminiModel: gemini?.model || DEFAULT_GEMINI_LIVE_MODEL,
      },
    } : {}),
  }))

  const requireLive = (_req: Request, _res: Response, next: NextFunction) => {
    if (!live) throw new ClientError(503, 'Modo IA indisponível. A demonstração continua disponível.')
    next()
  }
  const requireSimulationAccess = (_req: Request, _res: Response, next: NextFunction) => {
    if (!live && !allowDevProviders) throw new ClientError(503, 'Modo IA indisponível. A demonstração continua disponível.')
    next()
  }
  const requireManager = (req: Request, _res: Response, next: NextFunction) => {
    if (!managerKey || !matches(bearer(req), managerKey)) throw new ClientError(401, 'Código do gestor inválido.')
    next()
  }
  app.post('/api/simulation/start', limit(12, 15), requireSimulationAccess, (req, res) => {
    const { missionId, provider: requestedProvider } = z.object({
      missionId: missionIdSchema,
      provider: aiProviderSchema.optional(),
    }).parse(req.body)
    const selectedProvider: AIProviderId = requestedProvider ?? (groqLive ? 'groq' : geminiLive && allowDevProviders ? 'gemini-live' : 'groq')
    if (selectedProvider !== 'groq' && !allowDevProviders) {
      throw new ClientError(403, 'Seleção de provedor alternativo disponível apenas em desenvolvimento.')
    }
    if (selectedProvider === 'groq') {
      if (!groqLive) throw new ClientError(503, 'Motor Groq indisponível.')
      if (!trainingKey || !matches(bearer(req), trainingKey)) throw new ClientError(401, 'Código de treinamento inválido.')
    } else if (selectedProvider === 'gemini-live') {
      if (!geminiLive) throw new ClientError(503, 'Gemini Live indisponível. Configure GEMINI_API_KEY ou use o modo mock.')
      if (!trainingKey || !matches(bearer(req), trainingKey)) throw new ClientError(401, 'Código de treinamento inválido.')
    }
    const secret = randomBytes(32).toString('base64url')
    const session = createSession(missionId, 'live', business.id, Date.now(), selectedProvider === 'groq' ? undefined : selectedProvider)
    store.save({ session, secret: digest(secret), audioCalls: 0, responseCalls: 0, evaluationCalls: 0 })
    res.status(201).json({ session, secret })
  })

  function access(req: Request, sessionId: unknown) {
    const id = idSchema.parse(sessionId)
    const record = store.session(business.id, id)
    if (!record || !matches(digest(bearer(req)), record.secret)) throw new ClientError(404, 'Sessão não encontrada ou expirada.')
    return record
  }

  async function exclusive(record: SessionRecord, task: () => Promise<void> | void) {
    const { id } = record.session
    if (busy.has(id)) throw new ClientError(409, 'Ainda estamos processando a tentativa anterior. Tente novamente em instantes.')
    busy.add(id)
    try { await task() } finally { busy.delete(id) }
  }

  app.get('/api/simulation/:id', requireSimulationAccess, (req, res) => {
    res.json(access(req, req.params.id).session)
  })

  app.delete('/api/simulation/:id', requireSimulationAccess, async (req, res) => {
    const record = access(req, req.params.id)
    await exclusive(record, () => {
      if (record.session.status !== 'completed') {
        record.session = { ...record.session, status: 'abandoned', turns: [], revision: record.session.revision + 1 }
        store.save(record)
      }
      res.sendStatus(204)
    })
  })

  app.post('/api/simulation/gemini/token', requireSimulationAccess, limit(16, 15), async (req, res) => {
    const { sessionId } = z.object({ sessionId: idSchema }).parse(req.body)
    const record = access(req, sessionId)
    await exclusive(record, async () => {
      const { session } = record
      if (session.provider !== 'gemini-live' && session.provider !== 'gemini-mock') {
        throw new ClientError(400, 'Esta sessão não utiliza Gemini Live.')
      }
      if (session.status !== 'active' || Date.now() >= session.deadline) {
        throw new ClientError(409, 'O tempo da missão terminou.')
      }
      if (session.provider === 'gemini-mock') {
        if (!allowDevProviders) throw new ClientError(403, 'Modo mock disponível apenas em desenvolvimento.')
        const model = gemini?.model || DEFAULT_GEMINI_LIVE_MODEL
        const { voice, setup } = buildGeminiLiveSetup(session.missionId, model)
        res.json({ mock: true, model, voice, expiresAt: session.deadline, setup })
        return
      }
      if (!gemini) throw new ClientError(503, 'Adaptador Gemini Live não configurado no servidor.')
      if (record.audioCalls >= 3) throw new ClientError(429, 'Limite de conexões Gemini Live atingido nesta sessão.')
      record.audioCalls++
      store.save(record)
      res.json(await gemini.createEphemeralToken(session))
    })
  })

  app.post('/api/simulation/turns', requireSimulationAccess, async (req, res) => {
    const payload = z.object({
      sessionId: idSchema,
      turns: z.array(z.object({
        role: z.enum(['client', 'participant']),
        text: z.string().trim().min(1).max(850),
      })).max(maxTurns * 2 + 2),
      emotion: emotionSchema.optional(),
      reason: z.enum(['objective', 'limit', 'time', 'stopped']).optional(),
    }).parse(req.body)
    const record = access(req, payload.sessionId)
    await exclusive(record, () => {
      if (record.session.status === 'completed' || record.session.status === 'abandoned') {
        res.json(record.session); return
      }
      const opening = record.session.turns[0]
      const rebuilt: ConversationTurn[] = opening ? [opening] : []
      let participantCount = 0
      const collectedFlags = new Set(record.session.safetyFlags)
      for (const item of payload.turns) {
        if (item.role === 'participant') {
          if (participantCount >= maxTurns) break
          const parsed = answerSchema.safeParse(item.text)
          if (!parsed.success) continue
          participantCount++
          const flags = examineAnswer(parsed.data, record.session.missionId)
          flags.forEach(flag => collectedFlags.add(flag))
          rebuilt.push({ id: newId(), sessionId: record.session.id, role: 'participant', text: parsed.data, timestamp: Date.now() })
          if (flags.length) break
        } else if (safeModelText(item.text, record.session.missionId)) {
          rebuilt.push({ id: newId(), sessionId: record.session.id, role: 'client', text: item.text.slice(0, 400), timestamp: Date.now() })
        }
      }
      const safetyFlags = [...collectedFlags]
      const now = Date.now()
      let next = {
        ...record.session,
        turns: rebuilt,
        safetyFlags,
        emotion: safetyFlags.length ? 'concerned' as const : (payload.emotion ?? record.session.emotion),
        revision: record.session.revision + 1,
      }
      if (safetyFlags.length) next = closeSession(next, 'safety', now)
      else if (now >= next.deadline) next = closeSession(next, 'time', now)
      else if (payload.reason) next = closeSession(next, payload.reason, now)
      else if (participantCount >= maxTurns && next.status === 'active') next = closeSession(next, 'limit', now)
      record.session = next
      store.save(record)
      res.json(record.session)
    })
  })

  app.post('/api/simulation/transcribe', requireLive, limit(28, 15),
    multer({ storage: multer.memoryStorage(), limits: { fileSize: maxAudioBytes, files: 1, fields: 1, fieldSize: 64 } }).single('audio'),
    async (req, res) => {
      const record = access(req, req.body.sessionId)
      await exclusive(record, async () => {
        if (record.session.status !== 'active' || Date.now() >= record.session.deadline) throw new ClientError(409, 'O tempo da missão terminou.')
        if (record.audioCalls >= maxTurns * 2) throw new ClientError(429, 'Limite de gravações atingido. Use a resposta por texto.')
        if (!req.file) throw new ClientError(400, 'Nenhum áudio recebido.')
        const filename = audioFilename(req.file.buffer)
        record.audioCalls++
        store.save(record)
        const audio = req.file.buffer
        const transcript = await groqCall(() => provider!.transcribe(audio, filename), 'transcrever o áudio')
        const parsed = answerSchema.safeParse(transcript)
        if (!parsed.success) throw new ClientError(422, 'Não foi possível aproveitar esta gravação. Tente outra vez ou escreva sua resposta.')
        res.json({ transcript: parsed.data })
      })
    })

  app.post('/api/simulation/respond', requireLive, async (req, res) => {
    const payload = z.object({ sessionId: idSchema, text: answerSchema, revision: versionSchema }).parse(req.body)
    const record = access(req, payload.sessionId)
    await exclusive(record, async () => {
      if (payload.revision > record.session.revision) throw new ClientError(409, 'A versão da sessão mudou. Reabra a missão.')
      if (payload.revision < record.session.revision || record.session.status !== 'active') { res.json(record.session); return }
      if (record.responseCalls >= maxTurns * 2) throw new ClientError(429, 'Limite de tentativas atingido. Encerre a missão para avaliar o que já foi praticado.')
      record.responseCalls++
      store.save(record)
      record.session = await advanceSession(record.session, payload.text, current =>
        groqCall(async () => validateReply(await provider!.respond(current), current), 'gerar uma fala válida'))
      store.save(record)
      res.json(record.session)
    })
  })

  app.post('/api/simulation/finish', requireSimulationAccess, async (req, res) => {
    const payload = z.object({
      sessionId: idSchema,
      correctedTurns: z.array(z.object({
        index: z.number().int().nonnegative().max(maxTurns),
        text: answerSchema,
      })).max(maxTurns).optional(),
    }).parse(req.body)
    const record = access(req, payload.sessionId)
    await exclusive(record, async () => {
      if (record.session.status === 'abandoned') throw new ClientError(409, 'A sessão foi descartada.')
      if (record.session.status === 'completed') { res.json(record.session); return }
      if (payload.correctedTurns?.length) {
        const edits = new Map(payload.correctedTurns.map(item => [item.index, item.text]))
        let participantIndex = 0
        const flags = new Set(record.session.safetyFlags)
        const updatedTurns = record.session.turns.map(turn => {
          if (turn.role !== 'participant') return turn
          const edited = edits.get(participantIndex++)
          if (!edited) return turn
          examineAnswer(edited, record.session.missionId).forEach(flag => flags.add(flag))
          return { ...turn, text: edited }
        })
        record.session = { ...record.session, turns: updatedTurns, safetyFlags: [...flags], revision: record.session.revision + 1 }
        store.save(record)
      }
      if (record.session.status === 'active') {
        record.session = closeSession(record.session, Date.now() >= record.session.deadline ? 'time' : 'stopped')
        store.save(record)
      }
      if (!participantTurns(record.session).length) { res.json(record.session); return }
      if (record.evaluationCalls >= 3) throw new ClientError(429, 'Limite de tentativas de avaliação atingido. Inicie uma nova missão.')
      record.evaluationCalls++
      store.save(record)
      let evaluation
      if (record.session.provider === 'gemini-mock') {
        evaluation = demoEvaluation(record.session)
      } else if (record.session.provider === 'gemini-live' && gemini) {
        try {
          evaluation = buildEvaluation(await gemini.evaluate(record.session), record.session)
        } catch (err) {
          if (err instanceof GeminiApiError) throw err
          throw new ClientError(502, 'A API Gemini não conseguiu concluir uma avaliação válida. Tente novamente.')
        }
      } else {
        evaluation = await groqCall(async () => buildEvaluation(await provider!.evaluate(record.session), record.session), 'concluir uma avaliação válida')
      }
      record.session = { ...record.session, status: 'completed', evaluation, revision: record.session.revision + 1 }
      store.save(record)
      res.json(record.session)
    })
  })

  app.get('/api/manager/overview', limit(20, 5), requireLive, requireManager, (_req, res) => res.json(store.overview(business)))
  app.get('/api/manager/sessions', limit(20, 5), requireLive, requireManager, (_req, res) => res.json(store.sessions(business)))

  app.post('/api/feedback', limit(8, 15), requireLive, (req, res) => {
    const feedback = feedbackSchema.parse(req.body)
    store.saveFeedback({ ...feedback, createdAt: Date.now(), businessId: business.id, mode: 'live', missionId: feedbackMission[feedback.category] })
    res.status(201).json({ saved: true })
  })

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Rota indisponível.' }))
  if (options.serveDist && existsSync(resolve('dist/index.html'))) {
    app.use('/assets', express.static(resolve('dist/assets'), { maxAge: '1y', immutable: true }))
    app.use(express.static(resolve('dist')))
    app.get(/^\/(treinar|gestor|funcionario|feedback|missao|resultado)(\/.*)?$/, (_req, res) => res.sendFile(resolve('dist/index.html')))
  }
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ClientError || error instanceof GeminiApiError) { res.status(error.status).json({ error: error.message }); return }
    if (error instanceof MulterError) {
      res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: 'Gravação inválida ou maior que 3 MB.' }); return
    }
    if (error instanceof ZodError || (error instanceof SyntaxError && 'body' in error)) {
      res.status(400).json({ error: 'Confira os dados e tente novamente.' }); return
    }
    res.status(502).json({ error: 'O processamento não terminou. Tente novamente. A conversa confirmada continua salva.' })
  })
  return app
}

const { MulterError } = multer
