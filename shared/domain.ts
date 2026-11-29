import { z } from 'zod'

export const missionIds = ['produto', 'especialista', 'pressao'] as const
export const missionIdSchema = z.enum(missionIds)
export type MissionId = z.infer<typeof missionIdSchema>
export const emotionSchema = z.enum(['happy', 'concerned', 'frustrated'])
export type Emotion = z.infer<typeof emotionSchema>
export type Mode = 'demo' | 'live'
export const aiProviderSchema = z.enum(['groq', 'gemini-live', 'gemini-mock'])
export type AIProviderId = z.infer<typeof aiProviderSchema>

export const competencies = [
  { id: 'empathy', name: 'Empatia e cordialidade', max: 20 },
  { id: 'listening', name: 'Escuta ativa', max: 20 },
  { id: 'clarity', name: 'Clareza na comunicação', max: 20 },
  { id: 'resolution', name: 'Resolução do problema', max: 25 },
  { id: 'safety', name: 'Responsabilidade e segurança', max: 15 },
] as const

export const competencyIdSchema = z.enum(['empathy', 'listening', 'clarity', 'resolution', 'safety'])
export type CompetencyId = z.infer<typeof competencyIdSchema>
export const safetyFlagSchema = z.enum(['orientacao_clinica', 'estoque_nao_confirmado', 'prazo_nao_confirmado'])
export type SafetyFlag = z.infer<typeof safetyFlagSchema>

export const answerSchema = z.string().trim().min(2).max(850)
export const endReasonSchema = z.enum(['objective', 'limit', 'time', 'safety', 'stopped'])
export type EndReason = z.infer<typeof endReasonSchema>

export const evaluationSchema = z.object({
  missionId: missionIdSchema,
  sessionId: z.uuid(),
  scoreTotal: z.number().int().min(0).max(100),
  scoresByCompetency: z.array(z.object({
    id: competencyIdSchema,
    score: z.number().int().nonnegative(),
    justification: z.string().min(1),
    evidence: z.string(),
  })).length(5),
  strengths: z.array(z.string()),
  opportunities: z.array(z.string()),
  evidence: z.array(z.string()),
  suggestedResponse: z.string(),
  nextTrainingRecommendation: missionIdSchema,
  safetyFlags: z.array(safetyFlagSchema),
  evaluationStatus: z.enum(['completed', 'demonstrative']),
}).superRefine((evaluation, ctx) => {
  const scores = evaluation.scoresByCompetency
  if (competencies.some(v => scores.filter(s => s.id === v.id && s.score <= v.max).length !== 1)
    || scores.reduce((sum, v) => sum + v.score, 0) !== evaluation.scoreTotal) {
    ctx.addIssue({ code: 'custom', message: 'Pontuações por competência inconsistentes.' })
  }
})
export type Evaluation = z.infer<typeof evaluationSchema>

export interface ConversationTurn {
  id: string
  sessionId: string
  role: 'client' | 'participant'
  text: string
  timestamp: number
}

export interface TrainingSession {
  id: string
  businessId: string
  missionId: MissionId
  participantId?: string
  mode: Mode
  provider?: AIProviderId
  status: 'active' | 'ended' | 'completed' | 'abandoned'
  startedAt: number
  deadline: number
  completedAt?: number
  turns: ConversationTurn[]
  emotion: Emotion
  safetyFlags: SafetyFlag[]
  reason?: EndReason
  revision: number
  evaluation?: Evaluation
}

export interface Business { id: string; name: string; segment: 'farmácia' }

export const feedbackCategories = ['Cordialidade', 'Atenção', 'Conhecimento de produtos', 'Agilidade', 'Resolução de dúvidas', 'Outros'] as const
export const feedbackSchema = z.object({
  requestId: z.uuid(),
  rating: z.number().int().min(1).max(5),
  category: z.enum(feedbackCategories),
  improvement: z.string().trim().max(350),
  suggestion: z.string().trim().max(350),
})
export type FeedbackInput = z.infer<typeof feedbackSchema>
export interface CustomerFeedback extends FeedbackInput {
  businessId: string
  createdAt: number
  mode: Mode
  demoSeed?: boolean
  missionId?: MissionId
}

export interface SessionSummary {
  id: string
  missionId: MissionId
  date: number
  score: number
  mode: Mode
  demoSeed?: boolean
}

export interface TrainingRecommendation {
  id: string
  businessId: string
  feedbackTheme: string
  missionId: MissionId
  reason: string
}

export interface ManagerOverview {
  business: Business
  feedback: CustomerFeedback[]
  sessions: SessionSummary[]
}

export const trainingDuration = 180_000
export const minTurns = 3
export const maxTurns = 5
export const maxAudioBytes = 3 * 1024 * 1024
export const maxAudioSeconds = 30

export function participantTurns(session: TrainingSession) {
  return session.turns.filter(turn => turn.role === 'participant')
}
