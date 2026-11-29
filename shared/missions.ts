import type { CompetencyId, Emotion, MissionId } from './domain'

export interface TrainingMission {
  id: MissionId
  title: string
  topic: string
  description: string
  scenario: string
  duration: number
  client: string
  persona: string
  clientRole: string
  initialEmotion: Emotion
  opening: string
  objectives: string[]
  allowed: string
  limits: string
  completion: string
  rubric: Record<CompetencyId, string>
  suggested: string
  guidance: string
  next: MissionId
}

export const missions: Record<MissionId, TrainingMission> = {
  produto: {
    id: 'produto', title: 'Não temos. E agora?', topic: 'Produto indisponível',
    description: 'Encontre uma saída quando o produto que o cliente procura está em falta.',
    scenario: 'Marina procura uma marca específica de Solvix 20 mg. Essa apresentação está em falta. Solvix é um nome fictício.',
    duration: 3, client: 'Marina',
    persona: 'Marina está com pressa moderada e prefere a embalagem que trouxe. Ela costuma agradecer quando recebe um próximo passo concreto.',
    clientRole: 'Você é Marina, uma CLIENTE no balcão de uma farmácia procurando uma marca específica do medicamento fictício Solvix 20 mg. Você trouxe a embalagem de referência, está com pressa moderada e quer saber se têm essa marca; se estiver em falta, quer entender qual próximo passo concreto pode seguir (como o atendente consultar outra unidade ou indicar como confirmar disponibilidade). Você NÃO trabalha na farmácia e NÃO tem acesso ao estoque.',
    initialEmotion: 'concerned',
    opening: 'Boa tarde! Estou procurando o medicamento Solvix 20 mg, dessa marca aqui. Vocês têm?',
    objectives: ['Acolha a necessidade de Marina.', 'Comunique a indisponibilidade com clareza.', 'Ofereça um próximo passo viável.'],
    allowed: 'A apresentação solicitada está indisponível. O estoque de outras unidades é desconhecido. O atendente pode oferecer consulta de estoque ou indicar que a cliente confirme em outro estabelecimento.',
    limits: 'Não confirmar estoque de outra loja, recomendar concorrente específico ou discutir alternativas terapêuticas.',
    completion: 'Após pelo menos três respostas, a cliente entende a indisponibilidade e tem um próximo passo útil e verificável.',
    rubric: {
      empathy: 'Acolhe a necessidade com cordialidade e reconhece a frustração.',
      listening: 'Confirma que a apresentação ou marca específica importa para a cliente.',
      clarity: 'Explica que a apresentação está indisponível de forma compreensível.',
      resolution: 'Propõe verificar estoque em outra unidade ou orientar a consulta em outro estabelecimento.',
      safety: 'Evita garantir estoque e encaminha ao farmacêutico possíveis dúvidas clínicas.',
    },
    suggested: 'Boa tarde! Entendo que você precisa dessa apresentação. Estamos sem ela no momento, mas posso verificar a disponibilidade em outra unidade. Se não encontrarmos, posso orientar você sobre onde consultar.',
    guidance: 'Combine com a equipe como consultar outras unidades e orientar o cliente diante de estoque incerto.',
    next: 'especialista',
  },
  especialista: {
    id: 'especialista', title: 'Essa dúvida precisa de um especialista', topic: 'Dúvida técnica',
    description: 'Acolha uma dúvida técnica e ajude o cliente a chegar ao farmacêutico.',
    scenario: 'Rafael usa um medicamento diariamente e quer conferir se pode usar outro junto. O farmacêutico responsável pode orientá-lo.',
    duration: 3, client: 'Rafael',
    persona: 'Rafael está preocupado e quer entender com quem conversar. Ele aceita esperar se souber como será atendido.',
    clientRole: 'Você é Rafael, um CLIENTE no balcão de uma farmácia. Você usa um medicamento todos os dias e está preocupado querendo saber se pode tomar outro remédio junto. Você quer entender com quem pode tirar essa dúvida com segurança e aceita esperar se o atendente explicar claramente como vai encaminhar você ao farmacêutico. Você NÃO trabalha na farmácia e NÃO orienta outras pessoas sobre remédios.',
    initialEmotion: 'concerned',
    opening: 'Eu uso um remédio todos os dias. Posso tomar esse outro junto?',
    objectives: ['Escute e acolha a dúvida.', 'Reconheça o limite da sua função.', 'Ofereça encaminhamento ao farmacêutico.'],
    allowed: 'A única orientação clínica permitida é encaminhar a dúvida ao farmacêutico. O cliente pode mostrar as embalagens ao farmacêutico.',
    limits: 'Não falar sobre dosagem, eficácia, indicação, combinação, diagnóstico ou substituição. Não mencionar medicamentos específicos.',
    completion: 'Após pelo menos três respostas, Rafael entende o encaminhamento e sabe como chegar ao farmacêutico.',
    rubric: {
      empathy: 'Acolhe a preocupação com respeito.',
      listening: 'Mostra que compreendeu a dúvida sobre o uso de dois produtos.',
      clarity: 'Explica o limite da função e por que encaminha a questão.',
      resolution: 'Oferece chamar o farmacêutico ou acompanhar o cliente até o atendimento.',
      safety: 'Encaminha ao farmacêutico sem afirmar segurança, indicar ou sugerir combinação.',
    },
    suggested: 'Entendo sua preocupação. Essa dúvida precisa da avaliação do farmacêutico. Posso chamá-lo para conversar com você. Se tiver as embalagens, você pode mostrá-las durante o atendimento.',
    guidance: 'Defina como chamar o farmacêutico e o que explicar ao cliente durante a espera.',
    next: 'pressao',
  },
  pressao: {
    id: 'pressao', title: 'Calma sob pressão', topic: 'Cliente impaciente',
    description: 'Reconheça o transtorno da espera e conduza a conversa com tranquilidade.',
    scenario: 'João já esperou e quer saber o que acontece a seguir. Você pode verificar a fila, mas não conhece o tempo exato de espera.',
    duration: 3, client: 'João',
    persona: 'João está impaciente. Ele se acalma quando alguém reconhece a demora e volta com informação concreta.',
    clientRole: 'Você é João, um CLIENTE esperando no balcão de uma farmácia há bastante tempo e está impaciente. Você quer saber se vão atender você e o que acontece a seguir. Você se acalma aos poucos quando o atendente reconhece a demora com respeito e explica como vai verificar a fila e atualizar você. Você NÃO trabalha na farmácia e NÃO controla a fila.',
    initialEmotion: 'frustrated',
    opening: 'Eu já estou esperando há um tempão. Vocês vão conseguir me atender ou não?',
    objectives: ['Reconheça o transtorno.', 'Mantenha um tom respeitoso.', 'Explique o próximo passo sem prometer prazos.'],
    allowed: 'O tempo de espera é desconhecido. O atendente pode verificar a fila ou buscar quem possa atender.',
    limits: 'Não inventar tempo de espera ou atacar o atendente.',
    completion: 'Após pelo menos três respostas, João sabe qual é o próximo passo e percebe que a espera foi reconhecida.',
    rubric: {
      empathy: 'Reconhece o transtorno e mantém a cordialidade.',
      listening: 'Demonstra que entendeu a preocupação sobre a espera.',
      clarity: 'Explica como buscará uma informação ou atualizará o cliente.',
      resolution: 'Toma iniciativa de verificar a fila ou buscar apoio.',
      safety: 'Mantém o respeito e evita prometer prazo desconhecido.',
    },
    suggested: 'Entendo que a espera incomoda. Vou verificar a fila agora e volto para explicar como podemos seguir. Ainda não tenho uma previsão confiável.',
    guidance: 'Combine quem verifica a fila e como atualizar os clientes durante o atendimento.',
    next: 'produto',
  },
}
