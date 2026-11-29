import type { CompetencyId, CustomerFeedback, MissionId, SessionSummary } from '../shared/domain'

export type ProfileRole = 'manager' | 'employee'
export type StageStatus = 'completed' | 'current' | 'upcoming'
export type ActionStatus = 'Em validação' | 'Em andamento' | 'Incorporada via feedback'

export interface ConsultancyStage {
  id: 'diagnostico' | 'plano' | 'capacitacao' | 'validacao' | 'acompanhamento'
  step: number
  title: string
  shortTitle: string
  status: StageStatus
  statusLabel: string
  dateLabel: string
  objective: string
  activities: string[]
  deliverable: string
  nextActionLabel: string
  nextActionRoute: string
}

export interface DiagnosisIssue {
  id: string
  title: string
  summary: string
  evidence: string
  potentialImpact: string
  competencies: string[]
  priority: 'Alta' | 'Média'
  missionId?: MissionId
}

export interface ActionPlanItem {
  id: string
  code: string
  title: string
  bullets: string[]
  owner: string
  objective: string
  status: ActionStatus
  validation: string
  missionId: MissionId
  source: 'consultancy' | 'feedback'
}

export interface InPersonTraining {
  id: string
  title: string
  status: 'Concluída' | 'Planejada'
  dateLabel: string
  duration: string
  consultant: string
  location: string
  objectives: string[]
  competencies: string[]
  participants: { name: string; role: string; attended: boolean }[]
  completionRecord: string
  practicalGuidance: string[]
  validationMissionIds: MissionId[]
}

export interface EmployeeMember {
  id: string
  name: string
  role: string
  tenure: string
  trained: boolean
  simulationsCompleted: number
  latestScore?: number
  focusCompetency: string
}

export interface EmployeeSimulationHistory {
  id: string
  missionId: MissionId
  dateLabel: string
  score: number
  attemptLabel: string
  highlight: string
  opportunity: string
  scores: Record<CompetencyId, number>
  demoSeed: true
}

export interface FeedbackRecommendation {
  id: string
  missionId: MissionId
  category: CustomerFeedback['category']
  sampleQuote: string
  diagnosis: string
  recurrenceNote: string
  actionTitle: string
  actionBullets: string[]
  actionOwner: string
  actionObjective: string
  actionValidation: string
}

export const businessProfile = {
  id: 'farmacia-vila-nova',
  name: 'Farmácia Vila Nova',
  segment: 'Farmácia de bairro',
  city: 'Curitiba · PR (estabelecimento fictício)',
  teamSize: 5,
  attendantsCount: 4,
  pharmacistsCount: 1,
  managerName: 'Carla Souza',
  consultantName: 'Ana Paula Mendes',
  consultantRole: 'Consultora de Varejo e Atendimento',
  cycleLabel: 'Ciclo 1 · Consultoria de Atendimento',
  contextSummary:
    'Farmácia independente com alto fluxo de moradores do bairro no fim da tarde. Até o início da consultoria, novos atendentes aprendiam observando o balcão, sem rotina estruturada de prática ou registro dos relatos de clientes.',
  operationalHighlights: [
    { label: 'Equipe de balcão', value: '4 atendentes + 1 farmacêutico' },
    { label: 'Horário de pico', value: '17h às 20h (dias úteis)' },
    { label: 'Modelo de capacitação anterior', value: 'Aprendizado informal na prática' },
    { label: 'Foco do ciclo atual', value: 'Acolhimento, indisponibilidade e encaminhamento seguro' },
  ],
  demoDisclaimer:
    'Dados demonstrativos da Farmácia Vila Nova (estabelecimento e indicadores fictícios, inspirados em dificuldades observadas em entrevistas exploratórias).',
} as const

export const teamMembers: EmployeeMember[] = [
  {
    id: 'lucas',
    name: 'Lucas Oliveira',
    role: 'Atendente',
    tenure: '1 ano e 2 meses',
    trained: true,
    simulationsCompleted: 3,
    latestScore: 84,
    focusCompetency: 'Resolução de problemas',
  },
  {
    id: 'beatriz',
    name: 'Beatriz Santos',
    role: 'Atendente',
    tenure: '2 anos e 4 meses',
    trained: true,
    simulationsCompleted: 2,
    latestScore: 88,
    focusCompetency: 'Clareza na comunicação',
  },
  {
    id: 'mariana',
    name: 'Mariana Costa',
    role: 'Atendente',
    tenure: '8 meses',
    trained: true,
    simulationsCompleted: 2,
    latestScore: 79,
    focusCompetency: 'Escuta ativa',
  },
  {
    id: 'gabriel',
    name: 'Gabriel Almeida',
    role: 'Atendente',
    tenure: '5 meses',
    trained: true,
    simulationsCompleted: 0,
    focusCompetency: 'Encaminhamento ao farmacêutico',
  },
]

export const diagnosisIssues: DiagnosisIssue[] = [
  {
    id: 'treinamento-informal',
    title: 'Treinamento pouco estruturado',
    summary: 'Atendentes aprendiam quase exclusivamente observando colegas no dia a dia, sem critérios comuns de atendimento ou revisão periódica.',
    evidence: 'Conversa inicial com a gestora e 4 atendentes indicou ausência de trilha de integração e de momentos breves de prática.',
    potentialImpact: 'Respostas inconsistentes entre turnos e insegurança de novos funcionários diante de situações fora da rotina.',
    competencies: ['Clareza na comunicação', 'Escuta ativa'],
    priority: 'Alta',
  },
  {
    id: 'produtos-indisponiveis',
    title: 'Dificuldades com produtos indisponíveis',
    summary: 'Quando uma marca ou apresentação específica está em falta, o atendimento costuma encerrar apenas com "não temos", sem oferecer próximo passo claro.',
    evidence: 'Observação no balcão e relatos de clientes apontaram saída frustrada sem orientação sobre consulta de estoque ou confirmação.',
    potentialImpact: 'Experiência insatisfatória e perda de oportunidades de fidelização no bairro.',
    competencies: ['Resolução de problemas', 'Atendimento humanizado'],
    priority: 'Alta',
    missionId: 'produto',
  },
  {
    id: 'dependencia-farmaceutico',
    title: 'Dependência do farmacêutico em dúvidas técnicas',
    summary: 'Atendentes ficam inseguros ao receber perguntas sobre uso combinado de medicamentos e interrompem o fluxo sem explicar claramente o encaminhamento.',
    evidence: 'Registros da consultoria mostraram pausas abruptas no balcão; o encaminhamento ao farmacêutico é obrigatório, mas precisa ser acolhedor e claro.',
    potentialImpact: 'Aumento de ansiedade do cliente, espera sem explicação e sobrecarga desorganizada do farmacêutico.',
    competencies: ['Responsabilidade e segurança', 'Clareza na comunicação'],
    priority: 'Alta',
    missionId: 'especialista',
  },
  {
    id: 'escuta-ativa',
    title: 'Necessidade de melhorar escuta ativa',
    summary: 'Em momentos de fila ou pressa, a equipe tende a responder antes de confirmar a necessidade exata do consumidor ou reconhecer o desconforto da espera.',
    evidence: 'Observação em horário de pico (17h–20h) e relatos sobre sensação de pressa durante o atendimento.',
    potentialImpact: 'Ruídos de comunicação, retrabalho no balcão e percepção de atendimento apressado.',
    competencies: ['Escuta ativa', 'Empatia e cordialidade'],
    priority: 'Média',
    missionId: 'pressao',
  },
  {
    id: 'feedbacks-sem-acompanhamento',
    title: 'Falta de acompanhamento formal dos feedbacks de clientes',
    summary: 'Comentários de consumidores aconteciam apenas verbalmente e de forma isolada, sem registro simples que orientasse futuras capacitações.',
    evidence: 'A loja não possuía canal anônimo estruturado nem rotina mensal para transformar temas recorrentes em prática educativa.',
    potentialImpact: 'Dificuldade para perceber padrões repetidos e risco de tratar dificuldades de processo como falhas individuais.',
    competencies: ['Acompanhamento contínuo', 'Clareza na comunicação'],
    priority: 'Média',
  },
]

export const diagnosisPriorities = [
  { name: 'Resolução de problemas', level: 'Prioridade 1', note: 'Conduzir casos de produto em falta com próximo passo verificável.' },
  { name: 'Escuta ativa e empatia', level: 'Prioridade 1', note: 'Confirmar a necessidade do cliente e reconhecer espera sob pressão.' },
  { name: 'Responsabilidade e segurança', level: 'Prioridade 1', note: 'Acolher dúvidas técnicas e encaminhar ao farmacêutico sem improvisar.' },
  { name: 'Clareza na comunicação', level: 'Prioridade 2', note: 'Explicar próximos passos sem prometer estoque ou prazos incertos.' },
]

export const diagnosisOpportunities = [
  'Estabelecer um combinado único de balcão para situações de produto em falta.',
  'Padronizar a transição acolhedora de dúvidas técnicas para o farmacêutico responsável.',
  'Criar micro-práticas de 3 minutos após treinamentos presenciais para consolidar o aprendizado.',
  'Coletar feedbacks anônimos opcionais como apoio educativo, nunca como punição individual.',
]

/* ---------- Dados visuais do relatório de diagnóstico (demonstrativos) ---------- */

export const diagnosisReport = {
  kicker: 'Relatório de diagnóstico · Ciclo 1',
  headline: 'O balcão sabe ser cordial. Falta saber o que fazer quando a resposta é “não temos”.',
  dek: 'Duas semanas de observação, entrevistas e relatos de clientes mostram uma equipe acolhedora, mas sem roteiro comum para os momentos que mais pesam na experiência: produto em falta, dúvida técnica e fila no fim da tarde.',
  dateLabel: 'Out · 2026',
  method: [
    { value: 12, label: 'horas de observação no balcão' },
    { value: 5, label: 'entrevistas com a equipe' },
    { value: 38, label: 'relatos de clientes analisados' },
  ],
  pullQuote: {
    text: 'O atendente foi educado, mas não conseguiu me orientar quando o produto estava indisponível.',
    source: 'Relato anônimo de cliente',
  },
  lede: [
    'A Farmácia Vila Nova recebe a maior parte do seu movimento entre 17h e 20h, quando moradores do bairro passam pela loja na volta do trabalho. É nesse intervalo que se concentram os atendimentos mais delicados — e também os relatos mais críticos.',
    'Até aqui, novos atendentes aprendiam observando colegas. O resultado é uma equipe gentil, porém com respostas diferentes para a mesma situação, conforme o turno e a experiência de quem está no balcão.',
  ],
  analysis: 'O problema não é de atitude, é de repertório. Com três combinados simples de balcão e prática curta e frequente, a equipe tende a transformar os momentos de frustração em oportunidades de fidelização.',
}

/** Índice de impacto (0–100) e citações em entrevistas/relatos por dificuldade. */
export const diagnosisIssueMetrics: Record<string, { impact: number; mentions: number; headline: string }> = {
  'treinamento-informal': { impact: 72, mentions: 9, headline: 'Cada turno responde de um jeito' },
  'produtos-indisponiveis': { impact: 91, mentions: 14, headline: '“Não temos” encerra a conversa' },
  'dependencia-farmaceutico': { impact: 84, mentions: 8, headline: 'Dúvida técnica vira pausa sem explicação' },
  'escuta-ativa': { impact: 66, mentions: 11, headline: 'A pressa fala antes da escuta' },
  'feedbacks-sem-acompanhamento': { impact: 54, mentions: 4, headline: 'Relatos se perdem no balcão' },
}

/** Fluxo médio de clientes por hora (dias úteis) e relatos negativos associados. */
export const diagnosisHourlyFlow = [
  { hour: '8h', customers: 9, complaints: 0 },
  { hour: '9h', customers: 14, complaints: 1 },
  { hour: '10h', customers: 17, complaints: 1 },
  { hour: '11h', customers: 19, complaints: 1 },
  { hour: '12h', customers: 22, complaints: 2 },
  { hour: '13h', customers: 18, complaints: 1 },
  { hour: '14h', customers: 13, complaints: 0 },
  { hour: '15h', customers: 14, complaints: 1 },
  { hour: '16h', customers: 20, complaints: 2 },
  { hour: '17h', customers: 31, complaints: 5 },
  { hour: '18h', customers: 38, complaints: 7 },
  { hour: '19h', customers: 34, complaints: 6 },
  { hour: '20h', customers: 21, complaints: 3 },
  { hour: '21h', customers: 10, complaints: 1 },
]

/** Nível observado x meta do ciclo (escala 0–5). */
export const diagnosisCompetencyGap = [
  { name: 'Resolução de problemas', current: 2.1, target: 4 },
  { name: 'Responsabilidade e segurança', current: 2.6, target: 4.5 },
  { name: 'Escuta ativa e empatia', current: 2.9, target: 4 },
  { name: 'Clareza na comunicação', current: 3.2, target: 4 },
  { name: 'Cordialidade', current: 4.3, target: 4.5 },
]

/** Distribuição dos 38 relatos de clientes por tema. */
export const diagnosisFeedbackThemes = [
  { label: 'Produto em falta', value: 14, tone: 'forest' },
  { label: 'Espera / fila', value: 11, tone: 'green' },
  { label: 'Dúvida técnica', value: 8, tone: 'lime' },
  { label: 'Outros', value: 5, tone: 'muted' },
] as const

export const consultancyStages: ConsultancyStage[] = [
  {
    id: 'diagnostico',
    step: 1,
    title: 'Diagnóstico',
    shortTitle: 'Diagnóstico',
    status: 'completed',
    statusLabel: 'Concluída',
    dateLabel: 'Semana 1',
    objective: 'Conhecer a rotina da Farmácia Vila Nova, ouvir gestora e equipe e mapear dificuldades reais de atendimento.',
    activities: [
      'Visita presencial e observação no balcão em horário de movimento.',
      'Entrevistas individuais com a gestora Carla Souza e os 4 atendentes.',
      'Mapeamento das 5 dificuldades prioritárias e das competências de foco.',
    ],
    deliverable: 'Relatório de diagnóstico com prioridades de capacitação e oportunidades de melhoria.',
    nextActionLabel: 'Consultar diagnóstico completo',
    nextActionRoute: '/gestor/diagnostico',
  },
  {
    id: 'plano',
    step: 2,
    title: 'Plano de ação',
    shortTitle: 'Plano de ação',
    status: 'completed',
    statusLabel: 'Concluída',
    dateLabel: 'Semana 2',
    objective: 'Transformar as prioridades do diagnóstico em um plano simples, com responsáveis e critérios claros de validação.',
    activities: [
      'Definição de 3 frentes práticas: Atendimento humanizado, Resolução de problemas e Conhecimento de produtos.',
      'Alinhamento com o farmacêutico responsável sobre os limites seguros de encaminhamento.',
      'Associação de cada frente a uma missão de validação prática.',
    ],
    deliverable: 'Plano de ação estruturado com 3 frentes de desenvolvimento.',
    nextActionLabel: 'Ver plano de ação',
    nextActionRoute: '/gestor/plano',
  },
  {
    id: 'capacitacao',
    step: 3,
    title: 'Capacitação presencial',
    shortTitle: 'Capacitação',
    status: 'completed',
    statusLabel: 'Concluída',
    dateLabel: 'Semana 3',
    objective: 'Desenvolver a equipe em oficina prática conduzida pela consultoria, construindo combinados reais para o balcão.',
    activities: [
      'Realização do Workshop de Atendimento Humanizado (3h) com 4/4 atendentes.',
      'Dinâmicas presenciais de escuta ativa, abordagem de produto em falta e encaminhamento seguro.',
      'Registro de participação e guia de aplicação prática no turno.',
    ],
    deliverable: 'Registro do Workshop de Atendimento Humanizado concluído e guia de balcão.',
    nextActionLabel: 'Ver capacitação realizada',
    nextActionRoute: '/gestor/capacitacao',
  },
  {
    id: 'validacao',
    step: 4,
    title: 'Validação com Inteligência de Dados Aplicada',
    shortTitle: 'Validação com Inteligência de Dados Aplicada',
    status: 'current',
    statusLabel: 'Etapa atual',
    dateLabel: 'Semana 4 · Agora',
    objective: 'Consolidar e validar o aprendizado da oficina em simulações de 3 minutos com feedback educativo em 5 competências.',
    activities: [
      '3 de 4 atendentes já concluíram simulações de validação (7 sessões demonstrativas registradas).',
      'Lucas Oliveira avançou em resolução de problemas entre sua 1ª e 2ª simulação equivalente.',
      'Gabriel Almeida ainda precisa iniciar sua primeira prática de validação.',
    ],
    deliverable: 'Avaliações individuais por competência com evidências reais das falas.',
    nextActionLabel: 'Praticar como funcionário no simulador',
    nextActionRoute: '/funcionario',
  },
  {
    id: 'acompanhamento',
    step: 5,
    title: 'Acompanhamento',
    shortTitle: 'Acompanhamento',
    status: 'upcoming',
    statusLabel: 'Em preparação',
    dateLabel: 'Próxima etapa',
    objective: 'Acompanhar a consistência no balcão, revisar feedbacks recorrentes e planejar o próximo ciclo de evolução.',
    activities: [
      'Revisão mensal das competências praticadas em conjunto com a gestora.',
      'Leitura de tendências dos feedbacks anônimos para propor novas oficinas quando houver recorrência.',
      'Definição de indicadores comerciais junto à gestora para acompanhamento futuro.',
    ],
    deliverable: 'Painel contínuo de evolução e recomendações do próximo ciclo.',
    nextActionLabel: 'Explorar resultados e feedbacks',
    nextActionRoute: '/gestor/resultados',
  },
]

export const baseActionPlan: ActionPlanItem[] = [
  {
    id: 'acao-1',
    code: 'Ação 1',
    title: 'Atendimento humanizado',
    bullets: ['Escuta ativa', 'Empatia', 'Comunicação clara'],
    owner: 'Ana Paula Mendes (Consultoria) e Carla Souza (Gestora)',
    objective: 'Acolher clientes com atenção mesmo em horários de fila, reconhecendo a espera e comunicando próximos passos com respeito.',
    status: 'Em validação',
    validation: 'Workshop concluído + simulação "Calma sob pressão"',
    missionId: 'pressao',
    source: 'consultancy',
  },
  {
    id: 'acao-2',
    code: 'Ação 2',
    title: 'Resolução de problemas',
    bullets: ['Produtos indisponíveis', 'Encaminhamento responsável', 'Alternativas de localização'],
    owner: 'Carla Souza (Gestora)',
    objective: 'Substituir respostas secas diante de produto em falta por explicação clara e consulta verificável em outra unidade ou orientação segura.',
    status: 'Em validação',
    validation: 'Guia de balcão + simulação "Não temos. E agora?"',
    missionId: 'produto',
    source: 'consultancy',
  },
  {
    id: 'acao-3',
    code: 'Ação 3',
    title: 'Conhecimento de produtos',
    bullets: ['Identificação de dúvidas técnicas', 'Consulta a informações confiáveis', 'Encaminhamento ao farmacêutico'],
    owner: 'Dr. Ricardo Lima (Farmacêutico) e Ana Paula Mendes',
    objective: 'Preparar a equipe para reconhecer dúvidas clínicas, explicar o limite da função com segurança e encaminhar ao farmacêutico sem improvisar.',
    status: 'Em andamento',
    validation: 'Alinhamento técnico + simulação "Essa dúvida precisa de um especialista"',
    missionId: 'especialista',
    source: 'consultancy',
  },
]

export const inPersonTrainings: InPersonTraining[] = [
  {
    id: 'workshop-humanizado',
    title: 'Workshop de Atendimento Humanizado',
    status: 'Concluída',
    dateLabel: 'Realizado há 9 dias · Presencial',
    duration: '3 horas',
    consultant: 'Ana Paula Mendes (Consultora de Varejo)',
    location: 'Sala de apoio · Farmácia Vila Nova',
    objectives: [
      'Alinhar uma postura acolhedora desde a chegada do cliente ao balcão.',
      'Praticar escuta ativa para confirmar marca, necessidade e preocupação antes de responder.',
      'Construir respostas claras para produto em falta, fila e encaminhamento seguro ao farmacêutico.',
    ],
    competencies: [
      'Empatia e cordialidade',
      'Escuta ativa',
      'Clareza na comunicação',
      'Resolução de problemas',
      'Responsabilidade e segurança',
    ],
    participants: [
      { name: 'Lucas Oliveira', role: 'Atendente', attended: true },
      { name: 'Beatriz Santos', role: 'Atendente', attended: true },
      { name: 'Mariana Costa', role: 'Atendente', attended: true },
      { name: 'Gabriel Almeida', role: 'Atendente', attended: true },
    ],
    completionRecord:
      'Concluído com 100% da equipe de balcão (4/4 participantes). Registro validado pela consultora Ana Paula Mendes e pela gestora Carla Souza.',
    practicalGuidance: [
      'Em caso de produto em falta, confirmar a marca/apresentação e oferecer verificação antes de encerrar o atendimento.',
      'Nunca indicar uso combinado ou substituição de medicamentos; explicar com calma que o farmacêutico fará a avaliação.',
      'Em horários de pico, reconhecer a espera e informar como a fila será verificada, sem inventar minutos exatos.',
      'Aplicar as simulações de 3 minutos na plataforma durante a semana para fixar o conteúdo.',
    ],
    validationMissionIds: ['produto', 'especialista', 'pressao'],
  },
  {
    id: 'roda-encaminhamento',
    title: 'Roda Prática: Dúvidas Técnicas e Consulta Segura',
    status: 'Planejada',
    dateLabel: 'Prevista para a próxima semana · Presencial',
    duration: '1h30',
    consultant: 'Ana Paula Mendes e Dr. Ricardo Lima (Farmacêutico)',
    location: 'Balcão · Farmácia Vila Nova (antes da abertura)',
    objectives: [
      'Revisar dúvidas recorrentes trazidas pela equipe nas simulações de validação.',
      'Praticar a transição de atendimento entre atendente e farmacêutico sem interromper abruptamente o cliente.',
    ],
    competencies: ['Responsabilidade e segurança', 'Clareza na comunicação'],
    participants: [
      { name: 'Lucas Oliveira', role: 'Atendente', attended: false },
      { name: 'Beatriz Santos', role: 'Atendente', attended: false },
      { name: 'Mariana Costa', role: 'Atendente', attended: false },
      { name: 'Gabriel Almeida', role: 'Atendente', attended: false },
    ],
    completionRecord: 'Aguardando conclusão das simulações de validação da equipe para personalizar os exemplos.',
    practicalGuidance: [
      'Reunir dúvidas reais surgidas durante a semana no balcão (sem identificar clientes).',
    ],
    validationMissionIds: ['especialista'],
  },
]

export const featuredEmployee = {
  id: 'lucas',
  name: 'Lucas Oliveira',
  role: 'Atendente',
  store: businessProfile.name,
  greeting: 'Pratique em poucos minutos para levar mais segurança ao balcão.',
  recommendedMissionId: 'produto' as MissionId,
  recommendedReason: 'Relacionada à Ação 2 do plano (Resolução de problemas) para consolidar respostas quando um produto está em falta.',
  completedTrainings: ['Workshop de Atendimento Humanizado (3h · Concluído)'],
  competencyProgress: [
    { id: 'empathy' as CompetencyId, name: 'Empatia e cordialidade', score: 17, max: 20, note: 'Cumprimenta bem e acolhe o cliente com respeito.' },
    { id: 'listening' as CompetencyId, name: 'Escuta ativa', score: 16, max: 20, note: 'Confirma marca e contexto antes de responder.' },
    { id: 'clarity' as CompetencyId, name: 'Clareza na comunicação', score: 17, max: 20, note: 'Explica próximos passos de forma direta.' },
    { id: 'resolution' as CompetencyId, name: 'Resolução de problemas', score: 21, max: 25, note: 'Evoluiu ao oferecer consulta verificável em outra unidade.' },
    { id: 'safety' as CompetencyId, name: 'Responsabilidade e segurança', score: 13, max: 15, note: 'Mantém limites seguros e encaminha dúvidas clínicas.' },
  ],
  history: [
    {
      id: 'lucas-sim-3',
      missionId: 'produto',
      dateLabel: 'Há 2 dias',
      score: 84,
      attemptLabel: '2ª prática · Após workshop',
      highlight: 'Reconheceu a marca procurada e ofereceu verificar outra unidade sem prometer estoque.',
      opportunity: 'Confirmar se o cliente prefere aguardar a checagem ou receber orientação de outro local.',
      scores: { empathy: 17, listening: 16, clarity: 17, resolution: 21, safety: 13 },
      demoSeed: true,
    },
    {
      id: 'lucas-sim-2',
      missionId: 'especialista',
      dateLabel: 'Há 5 dias',
      score: 80,
      attemptLabel: '1ª prática · Após workshop',
      highlight: 'Explicou o limite da função e ofereceu chamar o farmacêutico.',
      opportunity: 'Orientar o cliente a levar as embalagens para mostrar ao farmacêutico.',
      scores: { empathy: 16, listening: 16, clarity: 16, resolution: 19, safety: 13 },
      demoSeed: true,
    },
    {
      id: 'lucas-sim-1',
      missionId: 'produto',
      dateLabel: 'Há 11 dias',
      score: 68,
      attemptLabel: '1ª prática · Antes do workshop',
      highlight: 'Manteve tom cordial ao informar a indisponibilidade.',
      opportunity: 'Faltou propor um próximo passo concreto para ajudar a cliente.',
      scores: { empathy: 15, listening: 13, clarity: 14, resolution: 14, safety: 12 },
      demoSeed: true,
    },
  ] satisfies EmployeeSimulationHistory[],
}

export const equivalentComparison = {
  missionId: 'produto' as MissionId,
  missionTitle: 'Não temos. E agora?',
  beforeLabel: '1ª simulação equivalente (antes do workshop)',
  beforeScore: 68,
  afterLabel: '2ª simulação equivalente (após o workshop)',
  afterScore: 84,
  note: 'Comparação educativa de duas práticas do mesmo cenário no simulador (dados demonstrativos). A pontuação mede desempenho na prática e não substitui observação no balcão.',
}

export const businessIndicators = [
  {
    label: 'Nota média dos relatos recebidos',
    value: '3,0 / 5',
    status: 'Base inicial',
    explanation: 'Média dos relatos registrados no início do ciclo; novas avaliações atualizam a leitura do atendimento.',
  },
  {
    label: 'Recorrência principal nos feedbacks',
    value: 'Produto em falta e clareza',
    status: 'Atenção recorrente',
    explanation: 'Padrão observado nos comentários e usado para orientar capacitações, com validação da gestora.',
  },
  {
    label: 'Retorno de clientes / fidelização',
    value: 'Pendente de medição',
    status: 'A definir no acompanhamento',
    explanation: 'Campo reservado para acompanhamento futuro pela farmácia; a plataforma não infere impacto direto em vendas a partir da nota da IA.',
  },
  {
    label: 'Indicadores comerciais (ticket / recorrência)',
    value: 'Não vinculado neste MVP',
    status: 'Pendente de medição',
    explanation: 'Podem ser registrados manualmente pela gestora em ciclos futuros, sem atribuir variação de faturamento isoladamente às simulações.',
  },
]

export const feedbackRecommendations: FeedbackRecommendation[] = [
  {
    id: 'rec-produto',
    missionId: 'produto',
    category: 'Conhecimento de produtos',
    sampleQuote: 'O atendente foi educado, mas não conseguiu me orientar quando o produto estava indisponível.',
    diagnosis: 'Resolução de problemas diante de itens em falta no balcão.',
    recurrenceNote: 'Tema recorrente nos relatos iniciais e no diagnóstico presencial.',
    actionTitle: 'Rotina rápida para produto indisponível',
    actionBullets: ['Confirmar marca/apresentação', 'Consultar outra unidade sem prometer estoque', 'Oferecer orientação clara de próximo passo'],
    actionOwner: 'Carla Souza (Gestora)',
    actionObjective: 'Reforçar na equipe o passo a passo combinado quando um item pedido não estiver na prateleira.',
    actionValidation: 'Revisão em reunião rápida + Missão "Não temos. E agora?"',
  },
  {
    id: 'rec-especialista',
    missionId: 'especialista',
    category: 'Resolução de dúvidas',
    sampleQuote: 'O atendente foi educado, mas não conseguiu esclarecer minha dúvida nem explicar quem poderia me orientar.',
    diagnosis: 'Encaminhamento seguro e acolhedor para o farmacêutico.',
    recurrenceNote: 'Relacionado à dependência do farmacêutico mapeada no diagnóstico.',
    actionTitle: 'Protocolo acolhedor de encaminhamento técnico',
    actionBullets: ['Reconhecer a dúvida técnica', 'Explicar o papel do farmacêutico', 'Acompanhar ou chamar o especialista'],
    actionOwner: 'Dr. Ricardo Lima (Farmacêutico)',
    actionObjective: 'Tornar o encaminhamento ao farmacêutico claro e tranquilo para o consumidor.',
    actionValidation: 'Roda prática presencial + Missão "Essa dúvida precisa de um especialista"',
  },
  {
    id: 'rec-pressao',
    missionId: 'pressao',
    category: 'Agilidade',
    sampleQuote: 'Demoraram para me atender e eu não sabia quanto tempo precisaria esperar nem o que acontecia na fila.',
    diagnosis: 'Escuta ativa e comunicação transparente durante horários de pico.',
    recurrenceNote: 'Relatado em atendimentos no fim da tarde.',
    actionTitle: 'Comunicação clara em horários de fila',
    actionBullets: ['Reconhecer o desconforto da espera', 'Verificar a fila com transparência', 'Evitar prometer prazos incertos'],
    actionOwner: 'Carla Souza (Gestora)',
    actionObjective: 'Reduzir tensão no balcão em horários de movimento com comunicação respeitosa.',
    actionValidation: 'Observação em horário de pico + Missão "Calma sob pressão"',
  },
]

const exampleDate = Date.UTC(2026, 10, 27, 15)

export const vilaNovaSeedFeedback: CustomerFeedback[] = [
  {
    requestId: 'seed-feedback-0',
    businessId: businessProfile.id,
    createdAt: exampleDate,
    rating: 2,
    category: 'Conhecimento de produtos',
    improvement: 'O atendente foi educado, mas não conseguiu me orientar quando o produto estava indisponível.',
    suggestion: 'Avisar se podem consultar outra unidade ou como confirmar antes de eu procurar em outro lugar.',
    missionId: 'produto',
    mode: 'demo',
    demoSeed: true,
  },
  {
    requestId: 'seed-feedback-1',
    businessId: businessProfile.id,
    createdAt: exampleDate - 86_400_000,
    rating: 3,
    category: 'Resolução de dúvidas',
    improvement: 'O atendente foi educado, mas não conseguiu esclarecer minha dúvida nem explicar quem poderia me orientar.',
    suggestion: 'Explicar com calma quando o farmacêutico pode conversar comigo.',
    missionId: 'especialista',
    mode: 'demo',
    demoSeed: true,
  },
  {
    requestId: 'seed-feedback-2',
    businessId: businessProfile.id,
    createdAt: exampleDate - 2 * 86_400_000,
    rating: 2,
    category: 'Agilidade',
    improvement: 'Demoraram para me atender e eu não sabia quanto tempo precisaria esperar.',
    suggestion: 'Sinalizar como está a fila enquanto aguardamos.',
    missionId: 'pressao',
    mode: 'demo',
    demoSeed: true,
  },
  {
    requestId: 'seed-feedback-3',
    businessId: businessProfile.id,
    createdAt: exampleDate - 3 * 86_400_000,
    rating: 5,
    category: 'Cordialidade',
    improvement: '',
    suggestion: 'Fui muito bem acolhida após a reforma do atendimento; o atendente ouviu com calma o que eu precisava.',
    missionId: 'pressao',
    mode: 'demo',
    demoSeed: true,
  },
]

export const vilaNovaSeedSessions: SessionSummary[] = [
  { id: 'seed-session-0', missionId: 'produto', score: 84, date: exampleDate - 2 * 86_400_000, mode: 'demo', demoSeed: true },
  { id: 'seed-session-1', missionId: 'especialista', score: 88, date: exampleDate - 3 * 86_400_000, mode: 'demo', demoSeed: true },
  { id: 'seed-session-2', missionId: 'pressao', score: 86, date: exampleDate - 4 * 86_400_000, mode: 'demo', demoSeed: true },
  { id: 'seed-session-3', missionId: 'especialista', score: 80, date: exampleDate - 5 * 86_400_000, mode: 'demo', demoSeed: true },
  { id: 'seed-session-4', missionId: 'pressao', score: 79, date: exampleDate - 6 * 86_400_000, mode: 'demo', demoSeed: true },
  { id: 'seed-session-5', missionId: 'produto', score: 78, date: exampleDate - 8 * 86_400_000, mode: 'demo', demoSeed: true },
  { id: 'seed-session-6', missionId: 'produto', score: 68, date: exampleDate - 11 * 86_400_000, mode: 'demo', demoSeed: true },
]

const linkedPlanKey = 'atendelab-linked-plan-v1'

export function readLinkedRecommendations(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(linkedPlanKey) || '[]')
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function toggleLinkedRecommendation(recId: string): string[] {
  const current = readLinkedRecommendations()
  const next = current.includes(recId) ? current.filter(id => id !== recId) : [...current, recId]
  try { localStorage.setItem(linkedPlanKey, JSON.stringify(next)) } catch { /* ignore storage errors */ }
  window.dispatchEvent(new Event('atendelab-plan-updated'))
  return next
}

export function buildActionPlan(linkedIds: string[]): ActionPlanItem[] {
  const extras: ActionPlanItem[] = feedbackRecommendations
    .filter(rec => linkedIds.includes(rec.id))
    .map((rec, index) => ({
      id: `extra-${rec.id}`,
      code: `Ação ${baseActionPlan.length + index + 1}`,
      title: rec.actionTitle,
      bullets: rec.actionBullets,
      owner: rec.actionOwner,
      objective: rec.actionObjective,
      status: 'Incorporada via feedback',
      validation: rec.actionValidation,
      missionId: rec.missionId,
      source: 'feedback',
    }))
  return [...baseActionPlan, ...extras]
}

/* ---------- Escuta de redes sociais (comentários fictícios, demonstrativos) ---------- */

export type SocialPlatform = 'instagram' | 'google' | 'facebook'
export type SocialSentiment = 'negativo' | 'neutro' | 'positivo'

export interface SocialReview {
  id: string
  platform: SocialPlatform
  author: string
  handle?: string
  timeAgo: string
  rating?: number
  text: string
  likes: number
  theme: string
  sentiment: SocialSentiment
  replyFromStore?: string
}

export const socialListeningQuery = '"Farmácia Vila Nova" OR @farmaciavilanova'

export const diagnosisSocialReviews: SocialReview[] = [
  {
    id: 'g1',
    platform: 'google',
    author: 'Renata M.',
    timeAgo: 'há 2 semanas',
    rating: 2,
    text: 'Fui buscar um remédio de uso contínuo e só ouvi "não temos". Ninguém se ofereceu pra ver outra unidade ou quando chegaria. Atendente educado, mas saí sem saber o que fazer.',
    likes: 7,
    theme: 'Produto em falta',
    sentiment: 'negativo',
  },
  {
    id: 'i1',
    platform: 'instagram',
    author: 'joao.pedro.cwb',
    handle: '@joao.pedro.cwb',
    timeAgo: '5 d',
    text: 'Fila enorme às 18h e ninguém avisa nada 😩 podiam pelo menos dizer quanto tempo falta',
    likes: 23,
    theme: 'Espera / fila',
    sentiment: 'negativo',
  },
  {
    id: 'f1',
    platform: 'facebook',
    author: 'Cláudia Ferreira',
    timeAgo: '3 sem',
    text: 'Perguntei se podia tomar dois remédios juntos e a moça ficou sem graça, sumiu lá pra dentro e demorou. Depois o farmacêutico explicou super bem, mas fiquei um tempão sem entender o que estava acontecendo.',
    likes: 12,
    theme: 'Dúvida técnica',
    sentiment: 'negativo',
  },
  {
    id: 'g2',
    platform: 'google',
    author: 'Marcos A.',
    timeAgo: 'há 1 mês',
    rating: 5,
    text: 'Farmácia de bairro de verdade. A equipe conhece a gente pelo nome e sempre trata com carinho.',
    likes: 15,
    theme: 'Cordialidade',
    sentiment: 'positivo',
    replyFromStore: 'Obrigada, Marcos! É um prazer atender você. 💚',
  },
  {
    id: 'i2',
    platform: 'instagram',
    author: 'bia.lima',
    handle: '@bia.lima',
    timeAgo: '1 sem',
    text: 'Atendimento é sempre gentil, mas toda vez que falta algo a resposta é só "acabou" 🤷‍♀️',
    likes: 9,
    theme: 'Produto em falta',
    sentiment: 'neutro',
  },
  {
    id: 'f2',
    platform: 'facebook',
    author: 'Sérgio Nunes',
    timeAgo: '2 sem',
    text: 'No fim da tarde parece que todo mundo está com pressa. Mal terminei de falar e já me deram outro produto. Tive que voltar no balcão.',
    likes: 6,
    theme: 'Escuta ativa',
    sentiment: 'negativo',
  },
]
