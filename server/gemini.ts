import { trainingDuration } from '../shared/domain'
import type { MissionId, TrainingSession } from '../shared/domain'
import { buildClientInstructions, buildEvaluationInstructions, conversationForEvaluation, rubricSchema } from './provider'
import type { Rubric } from './provider'

export const DEFAULT_GEMINI_LIVE_MODEL = 'gemini-2.5-flash-native-audio-preview-12-2025'
export const DEFAULT_GEMINI_EVAL_MODEL = 'gemini-2.5-flash'
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com'
const GEMINI_LIVE_WS_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained'

const missionVoices: Record<MissionId, string> = {
  produto: 'Aoede',
  especialista: 'Puck',
  pressao: 'Fenrir',
}

export class GeminiApiError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

export interface GeminiLiveTokenBundle {
  mock: boolean
  model: string
  voice: string
  expiresAt: number
  token?: string
  wsUrl?: string
  setup: Record<string, unknown>
}

export interface GeminiLiveServerAdapter {
  readonly model: string
  readonly evalModel: string
  verifyModelAvailability(): Promise<{ available: boolean; model: string; reason?: string }>
  createEphemeralToken(session: TrainingSession): Promise<GeminiLiveTokenBundle>
  evaluate(session: TrainingSession): Promise<Rubric>
}

export function buildGeminiLiveSetup(missionId: MissionId, model = DEFAULT_GEMINI_LIVE_MODEL) {
  const voice = missionVoices[missionId]
  return {
    voice,
    setup: {
      model: `models/${model}`,
      generationConfig: {
        responseModalities: ['AUDIO'],
        temperature: 0.4,
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice },
          },
        },
      },
      systemInstruction: {
        parts: [{ text: buildClientInstructions(missionId, { voiceMode: true }) }],
      },
      realtimeInputConfig: {
        automaticActivityDetection: { disabled: true },
        activityHandling: 'NO_INTERRUPTION',
      },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
    },
  }
}

function mapGeminiError(status: number, action: string): GeminiApiError {
  if (status === 429) return new GeminiApiError(429, `Limite de requisições da API Gemini atingido ao ${action}. Aguarde alguns instantes ou use o modo mock.`)
  if (status === 401 || status === 403) return new GeminiApiError(502, `Credencial Gemini rejeitada ao ${action}. Verifique GEMINI_API_KEY no servidor.`)
  if (status === 404) return new GeminiApiError(502, `O modelo configurado não está disponível na API Gemini para ${action}.`)
  return new GeminiApiError(502, `A API Gemini não conseguiu ${action}. Tente novamente; as falas registradas continuam salvas.`)
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 15_000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } catch {
    throw new GeminiApiError(502, 'Falha de conexão com a API Gemini. Verifique a internet e tente novamente.')
  } finally {
    clearTimeout(timer)
  }
}

export function createGeminiLiveAdapter(
  apiKey: string,
  model = DEFAULT_GEMINI_LIVE_MODEL,
  evalModel = DEFAULT_GEMINI_EVAL_MODEL,
): GeminiLiveServerAdapter {
  let cachedCheck: { available: boolean; checkedAt: number; reason?: string } | undefined

  async function verifyModelAvailability() {
    const now = Date.now()
    if (cachedCheck && now - cachedCheck.checkedAt < 15 * 60_000) {
      return { available: cachedCheck.available, model, reason: cachedCheck.reason }
    }
    const response = await fetchWithTimeout(`${GEMINI_API_BASE}/v1beta/models/${encodeURIComponent(model)}`, {
      method: 'GET',
      headers: { 'x-goog-api-key': apiKey },
    }, 10_000)
    if (response.ok) {
      cachedCheck = { available: true, checkedAt: now }
      return { available: true, model }
    }
    const reason = response.status === 404
      ? `Modelo ${model} não encontrado na API Gemini.`
      : `Verificação do modelo retornou status ${response.status}.`
    if (response.status === 404 || response.status === 401 || response.status === 403) {
      cachedCheck = { available: false, checkedAt: now, reason }
    }
    return { available: false, model, reason }
  }

  return {
    model,
    evalModel,
    verifyModelAvailability,

    async createEphemeralToken(session) {
      const check = await verifyModelAvailability()
      if (!check.available) {
        throw new GeminiApiError(502, check.reason || `Modelo ${model} indisponível na API Gemini.`)
      }
      const now = Date.now()
      const maxExpire = Math.min(session.deadline + 15_000, now + trainingDuration + 15_000)
      if (maxExpire <= now + 5_000) {
        throw new GeminiApiError(409, 'O tempo da missão terminou.')
      }
      const { voice, setup } = buildGeminiLiveSetup(session.missionId, model)
      const body = {
        uses: 1,
        newSessionExpireTime: new Date(Math.min(now + 60_000, maxExpire)).toISOString(),
        expireTime: new Date(maxExpire).toISOString(),
        bidiGenerateContentSetup: setup,
      }
      const response = await fetchWithTimeout(`${GEMINI_API_BASE}/v1alpha/auth_tokens`, {
        method: 'POST',
        headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!response.ok) throw mapGeminiError(response.status, 'gerar credencial efêmera do Gemini Live')
      const data = await response.json() as { name?: string }
      if (!data.name) throw new GeminiApiError(502, 'A API Gemini não retornou um token efêmero válido.')
      return {
        mock: false,
        model,
        voice,
        expiresAt: maxExpire,
        token: data.name,
        wsUrl: GEMINI_LIVE_WS_URL,
        setup,
      }
    },

    async evaluate(session) {
      const instructions = buildEvaluationInstructions(session.missionId)
      const payload = {
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [
          {
            role: 'user',
            parts: [{ text: JSON.stringify({ historico: conversationForEvaluation(session), bloqueios: session.safetyFlags }) }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          maxOutputTokens: 1600,
        },
      }
      const response = await fetchWithTimeout(
        `${GEMINI_API_BASE}/v1beta/models/${encodeURIComponent(evalModel)}:generateContent`,
        {
          method: 'POST',
          headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        20_000,
      )
      if (!response.ok) throw mapGeminiError(response.status, 'avaliar a conversa')
      const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }
      const raw = data.candidates?.[0]?.content?.parts?.map(part => part.text ?? '').join('').trim()
      if (!raw) throw new GeminiApiError(502, 'A API Gemini retornou uma avaliação vazia.')
      const cleaned = raw.replace(/^```json\s*|\s*```$/g, '')
      return rubricSchema.parse(JSON.parse(cleaned) as unknown)
    },
  }
}
