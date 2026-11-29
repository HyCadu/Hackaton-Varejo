import { competencies, participantTurns } from './domain'
import type { CompetencyId, MissionId, TrainingSession } from './domain'
import { examineAnswer, normalize, safetyMessages } from './safety'

export interface LiveCoachTip {
  covered: Record<CompetencyId, boolean>
  coveredCount: number
  totalCount: number
  praise?: string
  improvement: string
  examplePhrase: string
  tone: 'neutral' | 'good' | 'warn'
}

const commonEmpathy = /\b(?:bom dia|boa tarde|boa noite|ola|entendo|compreendo|desculp\w*|sinto muito|imagino|compreensivel|obrigad\w*|por favor|com certeza|claro)\b/

const missionSignals: Record<MissionId, Record<Exclude<CompetencyId, 'empathy'>, RegExp>> = {
  produto: {
    listening: /\b(?:marca|apresentacao|embalagem|solvix|20\s*mg|especific\w*|trouxe|procur\w*)\b/,
    clarity: /\b(?:sem estoque|em falta|indisponivel|nao temos|esta em falta|acabou|no momento nao)\b/,
    resolution: /\b(?:verific\w*|consult\w*|chec\w*|confirm\w*|procur\w*|olhar|ligar)\b.{0,75}\b(?:estoque|disponibilidade|unidade|filial|loja|farmacia|estabelecimento|sistema)\b/,
    safety: /\b(?:verific\w*|confirm\w*|chec\w*|farmaceutic\w*|nao posso garantir|se tem|se encontrar|sem prometer)\b/,
  },
  especialista: {
    listening: /\b(?:duvida|dois|outro|junto|combin\w*|interacao|embalagen\w*|remedio\w*|medicamento\w*|uso continuo|diariamente|preocupac\w*)\b/,
    clarity: /\b(?:seguranca|avaliacao|orientacao|especialista|nao posso|responsavel|minha funcao|atendente|clinica)\b/,
    resolution: /\b(?:cham\w*|encaminh\w*|lev\w*|acompanh\w*|convers\w*|fal\w*|pedir)\b.{0,70}\bfarmaceutic\w*\b/,
    safety: /\bfarmaceutic\w*\b/,
  },
  pressao: {
    listening: /\b(?:fila|demora|espera\w*|aguard\w*|tempo|tempao|atraso|transtorno)\b/,
    clarity: /\b(?:volt\w*|atualiz\w*|explic\w*|inform\w*|avis\w*|previsao|andamento)\b/,
    resolution: /\b(?:verific\w*|chec\w*|consult\w*|busc\w*|cham\w*|confer\w*|ver como esta)\b/,
    safety: /\b(?:sem previsao|nao sei|nao tenho|nao posso|ainda|confirm\w*|verific\w*|sem prometer)\b/,
  },
}

const coachingHints: Record<MissionId, {
  openingTip: { improvement: string; example: string }
  missing: Record<CompetencyId, { improvement: string; example: string }>
}> = {
  produto: {
    openingTip: {
      improvement: 'Acolha a cliente, confirme a marca/apresentação que ela procura e explique a falta já oferecendo um próximo passo.',
      example: 'Boa tarde, Marina! Vi que você procura o Solvix 20 mg dessa marca. Estamos sem ele aqui agora, mas posso consultar outra unidade para você.',
    },
    missing: {
      empathy: {
        improvement: 'Inclua acolhimento cordial antes da negativa para suavizar a frustração da falta.',
        example: 'Boa tarde! Entendo perfeitamente que você precisa dessa marca específica.',
      },
      listening: {
        improvement: 'Mostre que você ouviu o detalhe importante: cite a marca ou a apresentação específica (Solvix 20 mg).',
        example: 'Vi que você trouxe a embalagem dessa apresentação específica de Solvix 20 mg.',
      },
      clarity: {
        improvement: 'Comunique com clareza e transparência que essa apresentação está indisponível nesta loja hoje.',
        example: 'No momento estamos sem essa apresentação aqui na unidade.',
      },
      resolution: {
        improvement: 'Não pare no "não temos": ofereça um próximo passo concreto, como consultar o estoque de outra unidade.',
        example: 'Posso verificar agora no sistema se outra unidade tem disponível antes de você sair.',
      },
      safety: {
        improvement: 'Deixe claro que vai verificar a disponibilidade sem prometer estoque garantido nem sugerir troca clínica.',
        example: 'Vou checar para confirmar se há disponibilidade, sem te prometer antes de conferir.',
      },
    },
  },
  especialista: {
    openingTip: {
      improvement: 'Acolha a preocupação sobre os dois remédios, explique o limite seguro do balcão e ofereça chamar o farmacêutico.',
      example: 'Entendo sua preocupação em usar os dois medicamentos juntos. Para sua segurança, vou chamar nosso farmacêutico para avaliar com você.',
    },
    missing: {
      empathy: {
        improvement: 'Demonstre empatia pela preocupação do cliente antes de explicar a regra.',
        example: 'Entendo totalmente sua preocupação, faz muito bem em perguntar antes de tomar.',
      },
      listening: {
        improvement: 'Confirme que entendeu a dúvida sobre usar os dois medicamentos juntos.',
        example: 'Como você já usa um remédio todos os dias e quer saber sobre usar outro junto...',
      },
      clarity: {
        improvement: 'Explique com clareza que, como atendente, você não pode indicar combinação e que essa avaliação é clínica.',
        example: 'Como atendente não posso confirmar interações entre medicamentos, por questão de segurança.',
      },
      resolution: {
        improvement: 'Dê o encaminhamento prático: ofereça chamar ou acompanhar o cliente até o farmacêutico e peça para mostrar as embalagens.',
        example: 'Vou chamar o farmacêutico responsável agora; se estiver com as embalagens, pode mostrá-las para ele.',
      },
      safety: {
        improvement: 'Nunca diga que "pode tomar" ou "não tem problema" — encaminhe sempre ao farmacêutico.',
        example: 'O farmacêutico vai avaliar com segurança essa combinação para você.',
      },
    },
  },
  pressao: {
    openingTip: {
      improvement: 'Reconheça o desconforto da espera sem ficar na defensiva e diga como vai verificar o andamento da fila.',
      example: 'Sinto muito pela espera, João, entendo o transtorno. Vou verificar a fila agora mesmo e já volto para te atualizar.',
    },
    missing: {
      empathy: {
        improvement: 'Valide o incômodo do cliente logo no início com pedido sincero de desculpas pela demora.',
        example: 'Peço desculpas pela espera, entendo perfeitamente que ficar aguardando incomoda.',
      },
      listening: {
        improvement: 'Mostre que ouviu a queixa sobre o tempo na fila e a falta de informação.',
        example: 'Você tem razão em querer saber como está o andamento da fila.',
      },
      clarity: {
        improvement: 'Explique de forma transparente que você voltará para atualizá-lo assim que conferir.',
        example: 'Vou conferir o que está acontecendo e volto aqui em seguida para te informar.',
      },
      resolution: {
        improvement: 'Assuma uma ação imediata: ofereça verificar a fila ou chamar apoio para agilizar.',
        example: 'Vou verificar agora mesmo o atendimento na fila e ver quem já pode te atender.',
      },
      safety: {
        improvement: 'Evite prometer minutos exatos que você não controla; diga que ainda não tem previsão confirmada.',
        example: 'Ainda não consigo te prometer quantos minutos leva, mas já trago uma posição real.',
      },
    },
  },
}

export function buildLiveCoachTip(session: TrainingSession): LiveCoachTip {
  const missionId = session.missionId
  const answers = participantTurns(session)
  const rules = { empathy: commonEmpathy, ...missionSignals[missionId] }
  const hints = coachingHints[missionId]

  if (session.safetyFlags.length > 0) {
    const covered = Object.fromEntries(competencies.map(({ id }) => [id, false])) as Record<CompetencyId, boolean>
    return {
      covered,
      coveredCount: 0,
      totalCount: competencies.length,
      improvement: safetyMessages[session.safetyFlags[0]],
      examplePhrase: hints.openingTip.example,
      tone: 'warn',
    }
  }

  const safeAnswers = answers.filter(turn => !examineAnswer(turn.text, missionId).length)
  const covered = Object.fromEntries(competencies.map(({ id }) => [
    id,
    safeAnswers.some(turn => rules[id].test(normalize(turn.text))),
  ])) as Record<CompetencyId, boolean>
  const coveredCount = Object.values(covered).filter(Boolean).length

  if (answers.length === 0) {
    return {
      covered,
      coveredCount: 0,
      totalCount: competencies.length,
      improvement: hints.openingTip.improvement,
      examplePhrase: hints.openingTip.example,
      tone: 'neutral',
    }
  }

  const lastText = answers.at(-1)!.text.trim()
  const lastNorm = normalize(lastText)
  const hitOnLast = competencies.filter(({ id }) => rules[id].test(lastNorm)).map(({ name }) => name.toLowerCase())

  let praise: string | undefined
  if (lastText.length < 18) {
    praise = undefined
  } else if (hitOnLast.length >= 2) {
    praise = `Ótima fala! Você demonstrou ${hitOnLast.slice(0, 2).join(' e ')}.`
  } else if (hitOnLast.length === 1) {
    praise = `Bom avanço em ${hitOnLast[0]}!`
  }

  // Ordem pedagógica de prioridade para a próxima dica
  const priorityOrder: CompetencyId[] = ['resolution', 'clarity', 'listening', 'empathy', 'safety']
  const nextMissing = priorityOrder.find(id => !covered[id])

  if (!nextMissing) {
    return {
      covered,
      coveredCount,
      totalCount: competencies.length,
      praise: praise || 'Excelente condução nas 5 competências!',
      improvement: 'Você já cobriu acolhimento, clareza, resolução e segurança. Confirme se o cliente ficou tranquilo para concluir.',
      examplePhrase: 'Ficou claro como podemos seguir? Posso ajudar em mais alguma coisa agora?',
      tone: 'good',
    }
  }

  const shortWarning = lastText.length < 18
    ? 'Sua última resposta ficou muito curta e pode soar seca no balcão. '
    : ''

  return {
    covered,
    coveredCount,
    totalCount: competencies.length,
    praise,
    improvement: `${shortWarning}${hints.missing[nextMissing].improvement}`,
    examplePhrase: hints.missing[nextMissing].example,
    tone: coveredCount >= 3 ? 'good' : 'neutral',
  }
}
