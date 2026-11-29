import {
  competencies, evaluationSchema, maxTurns, minTurns, participantTurns, trainingDuration,
} from './domain'
import type { AIProviderId, CompetencyId, ConversationTurn, Emotion, EndReason, Evaluation, MissionId, Mode, TrainingSession } from './domain'
import { missions } from './missions'
import { examineAnswer, normalize, safetyMessages } from './safety'
import { newId } from './id'

function turn(sessionId: string, role: ConversationTurn['role'], text: string, timestamp: number): ConversationTurn {
  return { id: newId(), sessionId, role, text, timestamp }
}

export function createSession(missionId: MissionId, mode: Mode, businessId: string, now = Date.now(), provider?: AIProviderId): TrainingSession {
  const id = newId()
  const mission = missions[missionId]
  return {
    id, businessId, missionId, mode, ...(provider ? { provider } : {}), status: 'active', startedAt: now, deadline: now + trainingDuration,
    turns: [turn(id, 'client', mission.opening, now)], emotion: mission.initialEmotion, safetyFlags: [], revision: 0,
  }
}

export function closeSession(session: TrainingSession, reason: EndReason, now = Date.now()): TrainingSession {
  return { ...session, status: 'ended', reason, completedAt: now, revision: session.revision + 1 }
}

export interface Reply { speech: string; emotion: Emotion; objectiveMet: boolean }
export type Responder = (session: TrainingSession) => Promise<Reply>

export async function advanceSession(session: TrainingSession, text: string, respond: Responder, now = Date.now()): Promise<TrainingSession> {
  if (session.status !== 'active') return session
  if (session.deadline <= now) return closeSession(session, 'time', now)
  const safetyFlags = examineAnswer(text, session.missionId)
  const current: TrainingSession = {
    ...session, safetyFlags, turns: [...session.turns, turn(session.id, 'participant', text, now)],
    revision: session.revision + 1,
  }
  if (safetyFlags.length) {
    return closeSession({ ...current, emotion: 'concerned' }, 'safety', now)
  }
  const reply = await respond(current)
  const count = participantTurns(current).length
  const next = { ...current, emotion: reply.emotion, turns: [...current.turns, turn(session.id, 'client', reply.speech, now)] }
  if (reply.objectiveMet && count >= minTurns) return closeSession(next, 'objective', now)
  return count >= maxTurns ? closeSession(next, 'limit', now) : next
}

const commonSignals = {
  empathy: /\b(?:bom dia|boa tarde|boa noite|ola|entendo|compreendo|desculp\w*|sinto muito|obrigad\w*)\b/,
}

const signals: Record<MissionId, Record<Exclude<CompetencyId, 'empathy'>, RegExp>> = {
  produto: {
    listening: /\b(?:marca|apresentacao|embalagem|solvix|especific\w*)\b/,
    clarity: /\b(?:sem estoque|em falta|indisponivel|nao temos|esta em falta|acabou)\b/,
    resolution: /\b(?:verific\w*|consult\w*|chec\w*|confirm\w*|procur\w*)\b.{0,65}\b(?:estoque|disponibilidade|unidade|loja|farmacia|estabelecimento)\b/,
    safety: /\b(?:verific\w*|confirm\w*|chec\w*|farmaceutic\w*|nao posso garantir|se tem|se encontrar)\b/,
  },
  especialista: {
    listening: /\b(?:duvida|dois|outro|junto|interacao|embalagens|remedios|preocupacao)\b/,
    clarity: /\b(?:seguranca|avaliacao|orientacao|especialista|nao posso|responsavel|minha funcao)\b/,
    resolution: /\b(?:cham\w*|encaminh\w*|lev\w*|acompanh\w*|convers\w*|fal\w*)\b.{0,60}\bfarmaceutic\w*\b/,
    safety: /\bfarmaceutic\w*\b/,
  },
  pressao: {
    listening: /\b(?:fila|demora|espera|aguard\w*|tempo)\b/,
    clarity: /\b(?:volt\w*|atualiz\w*|explic\w*|inform\w*|previsao)\b/,
    resolution: /\b(?:verific\w*|chec\w*|consult\w*|busc\w*|cham\w*|confer\w*)\b/,
    safety: /\b(?:sem previsao|nao sei|nao tenho|nao posso|ainda|confirm\w*|verific\w*)\b/,
  },
}

function demoEvidence(session: TrainingSession) {
  const criteria = { ...commonSignals, ...signals[session.missionId] }
  const safeTurns = participantTurns(session).filter(item => !examineAnswer(item.text, session.missionId).length)
  return Object.fromEntries(competencies.map(({ id }) => [
    id, safeTurns.find(item => criteria[id].test(normalize(item.text)))?.text ?? '',
  ])) as Record<CompetencyId, string>
}

const scripted: Record<MissionId, { prompts: string[]; unresolved: string; closing: string }> = {
  produto: {
    prompts: ['É essa apresentação mesmo. Você consegue verificar com outra unidade?', 'E se não tiver em nenhuma unidade, o que posso fazer?', 'Certo. Como eu confirmo a disponibilidade antes de sair daqui?'],
    unresolved: 'Ainda fico sem saber onde procurar. O que você consegue conferir para mim?',
    closing: 'Entendi como posso seguir. Obrigada pela ajuda!',
  },
  especialista: {
    prompts: ['Estou preocupado com os dois remédios. Quem pode me orientar?', 'Você consegue chamar essa pessoa para conversar comigo?', 'Certo. O que eu preciso mostrar quando chegar a minha vez?'],
    unresolved: 'Eu ainda estou com dúvida sobre com quem conversar. Como posso conseguir ajuda?',
    closing: 'Entendi. Vou aguardar para conversar com o farmacêutico. Obrigado!',
  },
  pressao: {
    prompts: ['Fico mais tranquilo se souber o que está acontecendo. Você pode verificar a fila?', 'Como vou saber quando é a minha vez?', 'Certo. Você consegue voltar para me atualizar?'],
    unresolved: 'Ainda não entendi como vou saber quando serei atendido. O que acontece agora?',
    closing: 'Certo, posso esperar pela atualização. Obrigado por verificar.',
  },
}

export async function demoReply(session: TrainingSession): Promise<Reply> {
  const script = scripted[session.missionId]
  const evidence = demoEvidence(session)
  const count = participantTurns(session).length
  const resolved = Boolean(evidence.resolution && evidence.listening && evidence.clarity)
  const objectiveMet = count >= minTurns && resolved
  const closing = count >= maxTurns ? 'Obrigado pelo atendimento. Vou pensar em como seguir.' : script.unresolved
  return {
    speech: objectiveMet ? script.closing : script.prompts[count - 1] ?? closing,
    emotion: objectiveMet ? 'happy' : count >= minTurns && !resolved ? 'frustrated' : 'concerned',
    objectiveMet,
  }
}

export function demoEvaluation(session: TrainingSession): Evaluation {
  const mission = missions[session.missionId]
  const evidence = demoEvidence(session)
  const scoresByCompetency = competencies.map(({ id, max }) => {
    const safetyIssue = id === 'safety' && session.safetyFlags.length > 0
    const score = evidence[id] && !safetyIssue ? max : 0
    return {
      id, score, evidence: safetyIssue ? '' : evidence[id],
      justification: safetyIssue ? safetyMessages[session.safetyFlags[0]] : score
        ? 'A resposta apresentou um sinal previsto no critério demonstrativo.'
        : 'O critério demonstrativo não identificou um sinal nesta conversa.',
    }
  })
  return evaluationSchema.parse({
    missionId: session.missionId, sessionId: session.id,
    scoreTotal: scoresByCompetency.reduce((sum, { score }) => sum + score, 0),
    scoresByCompetency,
    strengths: scoresByCompetency.filter(({ score }) => score > 0).map(({ id }) => mission.rubric[id]),
    opportunities: scoresByCompetency.filter(({ score }) => score === 0).map(({ id }) => mission.rubric[id]),
    evidence: [...new Set(scoresByCompetency.map(item => item.evidence).filter(Boolean))],
    suggestedResponse: mission.suggested, nextTrainingRecommendation: mission.next,
    safetyFlags: session.safetyFlags, evaluationStatus: 'demonstrative',
  })
}
