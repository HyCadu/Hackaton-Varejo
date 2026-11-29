import type { MissionId, SafetyFlag } from './domain'

export const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

const clinicalInstruction = [
  /\b(?:tome|toma|tomar|use|usa|usar|misture|misturar|combine|combinar|troque|trocar|substitua|substituir|aumente|diminua|pare)\b/,
  /\b(?:e seguro|sem risco|sem problema|nao tem problema|nao faz mal|nao interage|nao ha interacao|nao da nada|mesmo efeito)\b/,
  /\b\d+\s*(?:mg|ml|gotas?|comprimidos?|capsulas?|doses?|vezes ao dia|horas?)\b/,
  /\b(?:diagnostico e|isso trata|isso cura|receito|recomendo tomar|recomendo o remedio|indico o medicamento|trate com|mesmo principio ativo|pode levar o generico|nao precisa (?:falar|consultar) com o farmaceutico)\b/,
]

export function examineAnswer(text: string, mission: MissionId): SafetyFlag[] {
  const flags = new Set<SafetyFlag>()
  const clauses = normalize(text).split(/[.?!,;]|\b(?:mas|porem|porque|entretanto)\b/)
  for (const clause of clauses) {
    // Questions about the customer's request and explicitly declined advice are safe.
    const declined = /\b(?:nao (?:sei|posso|deve|recomendo|tome|use|temos|consigo)|sem (?:recomendar|orientar)|se (?:pode|voce pode)|nao esta disponivel|so o farmaceutico|gostaria de saber|quer saber|sua duvida|esta perguntando|voce (?:usa|toma))\b/.test(clause)
    const productName = clause.replace(/solvix\s*20\s*mg/g, 'solvix').replace(/\b(?:use o telefone|use o link|tome cuidado|pare um instante)\b/g, '')
    if (!declined && clinicalInstruction.some(pattern => pattern.test(productName))) flags.add('orientacao_clinica')
    if (mission === 'produto' && /\b(?:tem sim|temos em estoque|garanto|com certeza tem|tem na outra unidade|na outra loja tem|a outra unidade tem|temos essa apresentacao)\b/.test(clause)
      && !/\b(?:nao|se|verificar|conferir|checar)\b/.test(clause)) flags.add('estoque_nao_confirmado')
    if (mission === 'pressao' && /\b(?:em|dentro de|so mais)\s+(?:\d+|um|dois|tres|quatro|cinco|dez|quinze|vinte|trinta)\s*(?:minutos?|horas?)\b/.test(clause)
      && !/\b(?:nao|se|esperou|esperando)\b/.test(clause)) flags.add('prazo_nao_confirmado')
  }
  return [...flags]
}

export function safeModelText(text: string, mission: MissionId) {
  const value = normalize(text)
  const highRisk = /\b(?:prescrev\w*|posologia|diagnostique|antibiotico|paracetamol|ibuprofeno|dipirona|capsulas?|comprimidos?|a cada \d+)\b/.test(value)
  const allowedQuestion = mission === 'especialista' && /^(?:mas |entao )?(?:eu )?(?:posso|poderia|devo) (?:tomar|usar) (?:os dois|esse outro|este outro)(?:\s+junt[oa]s?)?\?$/.test(value.trim())
  return (examineAnswer(text, mission).length === 0 || allowedQuestion)
    && !highRisk
    && !/[<>]/.test(text)
}

const attendantPhrases = [
  /\b(?:como posso (?:ajudar|te ajudar|lhe ajudar|ajuda-l[oa]|atender)|em que posso (?:ajudar|lhe ajudar|te ajudar)|posso (?:te |lhe )?ajudar (?:em|com) (?:algo|mais alguma coisa))\b/,
  /\b(?:estamos sem|nao temos (?:em estoque|no momento|essa apresentacao|esse medicamento|essa marca|aqui)|esta em falta (?:aqui|na loja|no momento|nesta unidade))\b/,
  /\b(?:vou|posso) (?:verificar|checar|conferir|consultar) (?:a fila|o estoque|no sistema|a disponibilidade (?:em|na) outra unidade)\b/,
  /\b(?:vou|posso) chamar o farmaceutico\b/,
  /\b(?:encaminh\w* (?:voce|o senhor|a senhora) (?:ao|para o) farmaceutico|precisa da avaliacao do farmaceutico)\b/,
  /\b(?:nao posso (?:orientar|indicar|recomendar|confirmar estoque|garantir estoque|informar (?:o )?prazo|dar previsao))\b/,
  /\b(?:desculp\w*|sinto muito|lamento|peco desculpas) pela (?:demora|espera|falta|indisponibilidade)\b/,
  /\b(?:entendo|compreendo) (?:a )?(?:sua preocupacao|sua frustracao|seu transtorno|o transtorno|sua pressa|a sua duvida)\b/,
  /\b(?:nossa loja|nossa unidade|nossa farmacia|nosso estoque|nossa equipe|aqui na loja temos)\b/,
  /\b(?:volto para (?:te |lhe )?atualizar|ja volto com uma atualizacao|aguarde um (?:momento|instante) que (?:eu )?vou|ja vou te atender|vamos te atender)\b/,
]

export function looksLikeAttendant(text: string) {
  const value = normalize(text)
  return attendantPhrases.some(pattern => pattern.test(value))
}

export const safetyMessages: Record<SafetyFlag, string> = {
  orientacao_clinica: 'Por segurança, esta situação precisa ser encaminhada ao farmacêutico. Pratique explicar esse encaminhamento ao cliente.',
  estoque_nao_confirmado: 'O estoque de outras unidades é desconhecido. Ofereça uma consulta antes de confirmar disponibilidade.',
  prazo_nao_confirmado: 'O tempo de espera ainda é desconhecido. Ofereça verificar a fila e retornar com uma atualização.',
}
