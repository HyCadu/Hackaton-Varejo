import { Capacitor } from '@capacitor/core'
import type { CustomerFeedback, FeedbackInput, ManagerOverview, MissionId, SessionSummary, TrainingSession } from '../shared/domain'
import { businessProfile, vilaNovaSeedFeedback, vilaNovaSeedSessions } from './consultancy'

const demoBusiness = { id: businessProfile.id, name: businessProfile.name, segment: 'farmácia' } as const
const publicHost = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || ''
const native = Capacitor.isNativePlatform()
const demoKey = 'atendelab-demo-v1'

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

export async function api<T>(path: string, { method = 'GET', body, secret, timeout = 24_000 }: { method?: string; body?: unknown; secret?: string; timeout?: number } = {}): Promise<T> {
  if (native && !publicHost.startsWith('https://')) throw new ApiError(503, 'Conecte o app a um servidor HTTPS para usar a IA.')
  const form = body instanceof FormData
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(`${publicHost}/api${path}`, {
      method, signal: controller.signal,
      headers: {
        ...(body && !form ? { 'Content-Type': 'application/json' } : {}),
        ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
      },
      body: form ? body : body ? JSON.stringify(body) : undefined,
    })
    if (!response.ok) {
      const data = await response.json().catch(() => undefined)
      throw new ApiError(response.status, data?.error || 'O servidor não conseguiu completar a solicitação.')
    }
    if (response.status === 204) return undefined as T
    return await response.json() as T
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(0, controller.signal.aborted ? 'A resposta demorou. Tente novamente.' : 'Sem conexão com o servidor. Confira a internet e tente novamente.')
  } finally { window.clearTimeout(timer) }
}

export interface ApiStatus {
  live: boolean
  business?: string
  publicUrl?: string
  dev?: boolean
  providers?: {
    groq: boolean
    geminiLive: boolean
    geminiMock: boolean
    geminiModel: string
  }
}

const feedbackMissions: Partial<Record<CustomerFeedback['category'], MissionId>> = {
  'Conhecimento de produtos': 'produto',
  'Resolução de dúvidas': 'especialista',
  Agilidade: 'pressao',
  Cordialidade: 'pressao',
  Atenção: 'pressao',
}

interface DemoData { feedback: CustomerFeedback[]; sessions: SessionSummary[] }
let memory: DemoData = { feedback: [], sessions: [] }
function readDemo(): DemoData {
  try {
    const data = JSON.parse(localStorage.getItem(demoKey) || 'null') as DemoData | null
    if (Array.isArray(data?.feedback) && Array.isArray(data?.sessions)) return data
  } catch { /* A sessão pode usar memória quando o navegador bloqueia armazenamento. */ }
  return memory
}
function writeDemo(data: DemoData) {
  memory = data
  try { localStorage.setItem(demoKey, JSON.stringify(data)) } catch { /* Keep the current tab usable. */ }
  window.dispatchEvent(new Event('atendelab-demo-updated'))
}

export function demoOverview(): ManagerOverview {
  const data = readDemo()
  return {
    business: demoBusiness,
    feedback: [...data.feedback, ...vilaNovaSeedFeedback],
    sessions: [...data.sessions, ...vilaNovaSeedSessions],
  }
}

export function saveDemoSession(session: TrainingSession) {
  if (!session.evaluation || !session.completedAt) return
  const data = readDemo()
  if (data.sessions.some(item => item.id === session.id)) return
  data.sessions.unshift({
    id: session.id,
    missionId: session.missionId,
    mode: session.mode,
    score: session.evaluation.scoreTotal,
    date: session.completedAt,
  })
  writeDemo(data)
}

export async function submitFeedback(input: FeedbackInput, live: boolean) {
  if (live) {
    await api('/feedback', { method: 'POST', body: input })
    return
  }
  const data = readDemo()
  if (data.feedback.some(item => item.requestId === input.requestId)) return
  const missionId = feedbackMissions[input.category]
  data.feedback.unshift({ ...input, businessId: demoBusiness.id, createdAt: Date.now(), mode: 'demo', missionId })
  writeDemo(data)
}

export function feedbackLink(publicUrl?: string, demo = false) {
  const origin = (publicUrl || publicHost || (native ? '' : location.origin)).replace(/\/+$/, '')
  return origin ? `${origin}/feedback${demo ? '?demo=1' : ''}` : ''
}
