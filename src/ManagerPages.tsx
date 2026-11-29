import {
  BookOpen, Check, ChevronDown, Clipboard, ExternalLink, LockKeyhole,
  Play, Plus, QrCode, RefreshCw, Star,
} from 'lucide-react'
import { motion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState } from 'react'
import type { ManagerOverview, MissionId } from '../shared/domain'
import { missions } from '../shared/missions'
import {
  buildActionPlan, businessIndicators, businessProfile, consultancyStages,
  diagnosisIssues, diagnosisOpportunities, diagnosisPriorities, equivalentComparison,
  feedbackRecommendations, inPersonTrainings, readLinkedRecommendations,
  teamMembers, toggleLinkedRecommendation,
} from './consultancy'
import type { ApiStatus } from './data'
import { api, demoOverview, feedbackLink } from './data'
import { missionVisuals } from './Home'
import { Modal } from './TrainingViews'
import { Button } from './ui'

const formatDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })

function useDemoData() {
  const [data, setData] = useState(demoOverview)
  useEffect(() => {
    const refresh = () => setData(demoOverview())
    window.addEventListener('storage', refresh)
    window.addEventListener('atendelab-demo-updated', refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('atendelab-demo-updated', refresh)
    }
  }, [])
  return data
}

function useLinkedPlan() {
  const [linked, setLinked] = useState(readLinkedRecommendations)
  useEffect(() => {
    const sync = () => setLinked(readLinkedRecommendations())
    window.addEventListener('storage', sync)
    window.addEventListener('atendelab-plan-updated', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('atendelab-plan-updated', sync)
    }
  }, [])
  return {
    linked,
    toggle(recId: string) {
      setLinked(toggleLinkedRecommendation(recId))
    },
  }
}

/* 1. VISÃO GERAL — limpa, direta, compreensível em 10 segundos */
export function ManagerOverviewPage({
  onNavigate,
  onSwitchToEmployee,
}: {
  onNavigate(href: string): void
  onSwitchToEmployee(): void
}) {
  const data = useDemoData()
  const trainedCount = teamMembers.filter(member => member.trained).length
  const completedTrainings = inPersonTrainings.filter(item => item.status === 'Concluída').length

  return (
    <main className="view">
      <header className="view-head">
        <h1>Visão geral</h1>
        <span className="quiet-label">Dados demonstrativos</span>
      </header>

      <motion.section
        className="stage-hero"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: .25 }}
      >
        <div className="stage-hero-top">
          <span className="stage-badge">Etapa 4 de 5</span>
          <button type="button" className="text-link on-dark" onClick={() => onNavigate('/gestor/jornada')}>
            Ver todas as etapas
          </button>
        </div>

        <h2>Sua equipe está na etapa de validação do aprendizado.</h2>
        <p>
          Diagnóstico, plano de ação e workshop presencial concluídos. Agora os atendentes praticam no simulador com IA.
        </p>

        <ol className="hero-rail" aria-label="Progresso da consultoria">
          {consultancyStages.map(stage => (
            <li key={stage.id} className={`rail-item rail-${stage.status}`}>
              <span className="rail-dot">{stage.status === 'completed' ? <Check size={12} /> : stage.step}</span>
              <span>{stage.shortTitle}</span>
            </li>
          ))}
        </ol>

        <div className="actions">
          <Button onClick={onSwitchToEmployee}>
            <Play size={15} fill="currentColor" /> Continuar jornada
          </Button>
          <Button variant="secondary" className="button-on-dark" onClick={() => onNavigate('/gestor/diagnostico')}>
            Consultar diagnóstico
          </Button>
        </div>
      </motion.section>

      <section className="stat-strip" aria-label="Resumo do ciclo">
        <div>
          <strong>{trainedCount}/{teamMembers.length}</strong>
          <span>Funcionários capacitados</span>
        </div>
        <div>
          <strong>{completedTrainings}</strong>
          <span>Workshop concluído</span>
        </div>
        <div>
          <strong>{data.sessions.length}</strong>
          <span>Simulações concluídas</span>
        </div>
        <div>
          <strong>5</strong>
          <span>Competências praticadas</span>
        </div>
      </section>

      <div className="editorial-two">
        <section className="editorial-col">
          <div className="col-head">
            <h2>Principais dificuldades</h2>
            <button type="button" className="text-link" onClick={() => onNavigate('/gestor/diagnostico')}>
              Ver diagnóstico
            </button>
          </div>
          <ul className="clean-rows">
            {diagnosisIssues.slice(0, 4).map(issue => (
              <li key={issue.id}>
                <strong>{issue.title}</strong>
                <span>{issue.competencies[0]}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="editorial-col">
          <div className="col-head">
            <h2>Próximo passo recomendado</h2>
            <button type="button" className="text-link" onClick={() => onNavigate('/gestor/plano')}>
              Ver plano
            </button>
          </div>
          <div className="next-step-card">
            <strong>Validar atendimento com Lucas Oliveira</strong>
            <p>Praticar a missão “Não temos. E agora?” para reforçar orientação diante de produto em falta.</p>
            <div className="actions">
              <Button onClick={onSwitchToEmployee}>Abrir perfil do funcionário</Button>
              <Button variant="ghost" onClick={() => onNavigate('/gestor/capacitacao')}>Ver workshop</Button>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}

/* 2. DIAGNÓSTICO — escaneável, detalhes sob demanda, zero parede de texto */
export function DiagnosisPage({ onNavigate }: { onNavigate(href: string): void }) {
  const [expanded, setExpanded] = useState<string>(diagnosisIssues[1].id)

  return (
    <main className="view">
      <header className="view-head">
        <div>
          <h1>Diagnóstico do negócio</h1>
          <p className="view-sub">{businessProfile.name} — {businessProfile.segment}, equipe de 4 atendentes e 1 farmacêutico.</p>
        </div>
        <Button variant="secondary" onClick={() => onNavigate('/gestor/plano')}>Ver plano de ação</Button>
      </header>

      <dl className="meta-bar">
        {businessProfile.operationalHighlights.map(item => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>

      <section className="view-section">
        <div className="col-head">
          <h2>Cinco dificuldades identificadas</h2>
          <span className="quiet-label">Toque para ver evidência e impacto</span>
        </div>

        <div className="accordion-list">
          {diagnosisIssues.map(issue => {
            const isOpen = expanded === issue.id
            return (
              <article className={`accordion-item ${isOpen ? 'open' : ''}`} key={issue.id}>
                <button
                  type="button"
                  className="accordion-trigger"
                  aria-expanded={isOpen}
                  onClick={() => setExpanded(isOpen ? '' : issue.id)}
                >
                  <div>
                    <strong>{issue.title}</strong>
                    <span className="row-sub">{issue.competencies.join(', ')}</span>
                  </div>
                  <div className="accordion-right">
                    <span className={`pill ${issue.priority === 'Alta' ? 'pill-strong' : ''}`}>{issue.priority}</span>
                    <ChevronDown size={18} className="chev" />
                  </div>
                </button>
                {isOpen && (
                  <div className="accordion-body">
                    <p>{issue.summary}</p>
                    <div className="detail-pair">
                      <div>
                        <small>Evidência observada</small>
                        <p>{issue.evidence}</p>
                      </div>
                      <div>
                        <small>Impacto potencial</small>
                        <p>{issue.potentialImpact}</p>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </section>

      <div className="editorial-two">
        <section className="editorial-col">
          <h2>Competências prioritárias</h2>
          <ul className="clean-rows">
            {diagnosisPriorities.map(item => (
              <li key={item.name}>
                <strong>{item.name}</strong>
                <span>{item.level}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="editorial-col">
          <h2>Oportunidades de melhoria</h2>
          <ul className="simple-checks">
            {diagnosisOpportunities.map(item => (
              <li key={item}><Check size={15} /> {item}</li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}

/* 3. JORNADA DE CONSULTORIA — trilha linear única + folha limpa da etapa */
export function JourneyPage({
  onNavigate,
  onSwitchToEmployee,
}: {
  onNavigate(href: string): void
  onSwitchToEmployee(): void
}) {
  const [selectedId, setSelectedId] = useState(consultancyStages[3].id)
  const stage = consultancyStages.find(item => item.id === selectedId) ?? consultancyStages[3]

  return (
    <main className="view">
      <header className="view-head">
        <div>
          <h1>Jornada de consultoria</h1>
          <p className="view-sub">Cinco etapas lineares do diagnóstico ao acompanhamento contínuo.</p>
        </div>
        <span className="quiet-label">Etapa 4 ativa</span>
      </header>

      <nav className="journey-rail" aria-label="Etapas da consultoria">
        {consultancyStages.map(item => {
          const selected = item.id === stage.id
          return (
            <button
              key={item.id}
              type="button"
              className={`journey-step status-${item.status} ${selected ? 'selected' : ''}`}
              aria-current={selected ? 'step' : undefined}
              onClick={() => setSelectedId(item.id)}
            >
              <span className="step-num">{item.status === 'completed' ? <Check size={14} /> : item.step}</span>
              <strong>{item.title}</strong>
              <small>{item.statusLabel}</small>
            </button>
          )
        })}
      </nav>

      <section className="surface stage-sheet" key={stage.id}>
        <div className="sheet-head">
          <div>
            <span className="quiet-label">Etapa {stage.step} de 5</span>
            <h2>{stage.title}</h2>
          </div>
          <span className={`pill pill-${stage.status}`}>{stage.statusLabel}</span>
        </div>

        <p className="sheet-lead">{stage.objective}</p>

        <div className="editorial-two">
          <div>
            <h3>Atividades</h3>
            <ul className="simple-checks">
              {stage.activities.map(activity => (
                <li key={activity}><Check size={15} /> {activity}</li>
              ))}
            </ul>
          </div>
          <div className="sheet-deliverable">
            <h3>Entregável</h3>
            <p>{stage.deliverable}</p>
            <div className="actions" style={{ marginTop: 14 }}>
              <Button
                onClick={() => {
                  if (stage.nextActionRoute === '/funcionario') onSwitchToEmployee()
                  else onNavigate(stage.nextActionRoute)
                }}
              >
                {stage.nextActionLabel}
              </Button>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

/* 4. PLANO DE AÇÃO — 3 frentes limpas e objetivas */
export function ActionPlanPage({
  choose,
  onNavigate,
}: {
  choose(id: MissionId): void
  onNavigate(href: string): void
}) {
  const { linked } = useLinkedPlan()
  const plan = buildActionPlan(linked)

  return (
    <main className="view">
      <header className="view-head">
        <div>
          <h1>Plano de ação</h1>
          <p className="view-sub">Frentes práticas definidas no diagnóstico com validação no simulador.</p>
        </div>
        <Button variant="secondary" onClick={() => onNavigate('/gestor/capacitacao')}>Ver capacitação</Button>
      </header>

      <div className="plan-columns">
        {plan.map(action => {
          const mission = missions[action.missionId]
          return (
            <article className="surface plan-item" key={action.id}>
              <div className="plan-item-head">
                <span className="quiet-label">{action.code}</span>
                <span className={`pill ${action.source === 'feedback' ? 'pill-current' : ''}`}>{action.status}</span>
              </div>

              <h2>{action.title}</h2>
              <ul className="simple-checks">
                {action.bullets.map(bullet => <li key={bullet}><Check size={15} /> {bullet}</li>)}
              </ul>

              <dl className="plan-facts">
                <div><dt>Responsável</dt><dd>{action.owner}</dd></div>
                <div><dt>Validação</dt><dd>{action.validation}</dd></div>
              </dl>

              <Button variant="secondary" className="plan-cta" onClick={() => choose(action.missionId)}>
                <Play size={14} /> Simular: {mission.title}
              </Button>
            </article>
          )
        })}
      </div>
    </main>
  )
}

/* 5. CAPACITAÇÃO PRESENCIAL — destaque no Workshop concluído, visual sereno */
export function TrainingPage({
  choose,
  onSwitchToEmployee,
}: {
  choose(id: MissionId): void
  onSwitchToEmployee(): void
}) {
  const [completed, planned] = inPersonTrainings

  return (
    <main className="view">
      <header className="view-head">
        <div>
          <h1>Capacitação presencial</h1>
          <p className="view-sub">Treinamento humano conduzido pela consultoria e registrado para validação prática.</p>
        </div>
        <span className="pill pill-completed">Concluída</span>
      </header>

      <article className="surface workshop-sheet">
        <div className="sheet-head">
          <div>
            <h2>{completed.title}</h2>
            <p className="view-sub">{completed.completionRecord}</p>
          </div>
        </div>

        <dl className="meta-bar">
          <div><dt>Duração</dt><dd>{completed.duration}</dd></div>
          <div><dt>Consultoria</dt><dd>{completed.consultant}</dd></div>
          <div><dt>Participantes</dt><dd>4 de 4 atendentes</dd></div>
          <div><dt>Realização</dt><dd>{completed.dateLabel}</dd></div>
        </dl>

        <div className="editorial-two">
          <div>
            <h3>Objetivos trabalhados</h3>
            <ul className="simple-checks">
              {completed.objectives.map(item => <li key={item}><Check size={15} /> {item}</li>)}
            </ul>
          </div>
          <div>
            <h3>Orientações para o balcão</h3>
            <ul className="simple-checks">
              {completed.practicalGuidance.slice(0, 3).map(item => <li key={item}><Check size={15} /> {item}</li>)}
            </ul>
          </div>
        </div>

        <div className="workshop-roster">
          <span className="quiet-label">Presença registrada</span>
          <div className="roster-chips">
            {completed.participants.map(person => (
              <span key={person.name} className="roster-chip">
                <Check size={13} /> {person.name}
              </span>
            ))}
          </div>
        </div>

        <div className="workshop-foot">
          <Button onClick={onSwitchToEmployee}>
            <Play size={15} fill="currentColor" /> Validar aprendizado como funcionário
          </Button>
          <Button variant="secondary" onClick={() => choose('produto')}>
            <BookOpen size={15} /> Abrir missão recomendada
          </Button>
        </div>
      </article>

      {planned && (
        <section className="planned-strip">
          <div>
            <span className="quiet-label">Próxima oficina planejada</span>
            <strong>{planned.title}</strong>
            <p>{planned.duration}, com {planned.consultant}.</p>
          </div>
          <span className="pill">Planejada</span>
        </section>
      )}
    </main>
  )
}

/* 6. RESULTADOS — duas dimensões limpas em abas, comparação visual clara */
export function ResultsPage({
  status,
  choose,
  onNavigate,
}: {
  status: ApiStatus
  choose(id: MissionId): void
  onNavigate(href: string): void
}) {
  const demo = useDemoData()
  const { linked } = useLinkedPlan()
  const [tab, setTab] = useState<'development' | 'business'>('development')
  const [source, setSource] = useState<'demo' | 'live'>('demo')
  const [live, setLive] = useState<ManagerOverview>()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const data = source === 'demo' ? demo : live
  const plan = buildActionPlan(linked)

  async function loadLive() {
    setBusy(true); setError('')
    try { setLive(await api<ManagerOverview>('/manager/overview', { secret: code.trim() })) }
    catch (err) { setError(err instanceof Error ? err.message : 'Painel real indisponível.') }
    finally { setBusy(false) }
  }

  const topics = data
    ? Object.entries(data.feedback.reduce<Record<string, number>>((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + 1
      return acc
    }, {})).sort((a, b) => b[1] - a[1])
    : []

  const avgScore = data?.sessions.length
    ? Math.round(data.sessions.reduce((sum, item) => sum + item.score, 0) / data.sessions.length)
    : 0

  return (
    <main className="view">
      <header className="view-head">
        <div>
          <h1>Resultados e acompanhamento</h1>
          <p className="view-sub">Separação clara entre aprendizado nas simulações e indicadores do negócio.</p>
        </div>

        <div className="segmented" role="group" aria-label="Origem dos dados">
          <button type="button" className={source === 'demo' ? 'selected' : ''} onClick={() => { setSource('demo'); setError('') }}>
            Demo
          </button>
          <button type="button" className={source === 'live' ? 'selected' : ''} onClick={() => { setSource('live'); setError('') }}>
            Servidor real
          </button>
        </div>
      </header>

      {source === 'live' && !live && (
        <section className="surface login-box">
          <div className="col-head"><h2><LockKeyhole size={18} /> Acesso ao servidor real</h2></div>
          {status.live ? (
            <form className="stack-sm" onSubmit={event => { event.preventDefault(); void loadLive() }}>
              <label className="field">Código do gestor<input type="password" required value={code} onChange={event => setCode(event.target.value)} maxLength={200} autoComplete="off" /></label>
              {error && <p className="inline-error" role="alert">{error}</p>}
              <Button type="submit" disabled={busy}>{busy ? 'Consultando…' : 'Carregar dados reais'}</Button>
            </form>
          ) : (
            <p className="view-sub">Configure as chaves no servidor para consultar resultados em SQLite.</p>
          )}
        </section>
      )}

      {data && (
        <>
          <div className="tab-row" role="tablist" aria-label="Dimensões de resultado">
            <button type="button" role="tab" aria-selected={tab === 'development'} className={tab === 'development' ? 'selected' : ''} onClick={() => setTab('development')}>
              Desenvolvimento profissional
            </button>
            <button type="button" role="tab" aria-selected={tab === 'business'} className={tab === 'business' ? 'selected' : ''} onClick={() => setTab('business')}>
              Indicadores do negócio
            </button>
          </div>

          {tab === 'development' ? (
            <div className="stack-lg">
              <section className="stat-strip">
                <div><strong>{data.sessions.length}</strong><span>Simulações concluídas</span></div>
                <div><strong>{avgScore}/100</strong><span>Média educativa</span></div>
                <div><strong>+16 pts</strong><span>Evolução em cenário equivalente</span></div>
                <div><strong>5</strong><span>Competências avaliadas</span></div>
              </section>

              <div className="editorial-two">
                <section className="surface">
                  <span className="quiet-label">Comparação equivalente (demo)</span>
                  <h2>{equivalentComparison.missionTitle}</h2>
                  <div className="comparison-bars" style={{ marginTop: 14 }}>
                    <div className="comp-row">
                      <div><span>Antes do workshop</span><strong>{equivalentComparison.beforeScore}/100</strong></div>
                      <progress value={equivalentComparison.beforeScore} max={100} />
                    </div>
                    <div className="comp-row">
                      <div><span>Após o workshop</span><strong>{equivalentComparison.afterScore}/100</strong></div>
                      <progress value={equivalentComparison.afterScore} max={100} />
                    </div>
                  </div>
                  <div className="mini-notes">
                    <p><strong>Ponto forte:</strong> acolhimento e encaminhamento seguro ao farmacêutico.</p>
                    <p><strong>Oportunidade:</strong> concluir validação de toda a equipe em produto em falta.</p>
                  </div>
                </section>

                <section className="surface session-list" style={{ marginTop: 0 }}>
                  <div className="col-head">
                    <h2>Sessões registradas</h2>
                    {source === 'live' && (
                      <button type="button" className="text-link" onClick={() => void loadLive()} disabled={busy}>
                        <RefreshCw size={14} /> Atualizar
                      </button>
                    )}
                  </div>
                  {data.sessions.length ? (
                    <ul>
                      {data.sessions.slice(0, 8).map(session => (
                        <li key={session.id}>
                          <span>
                            <strong>{missions[session.missionId].title}</strong>
                            <small>
                              {formatDate.format(session.date)} —{' '}
                              {session.demoSeed ? 'Sessão fictícia' : session.mode === 'live' ? 'Sessão com Groq' : 'Prática demonstrativa'}
                            </small>
                          </span>
                          <b>{session.score}<small>/100</small></b>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="view-sub">Nenhuma sessão concluída neste servidor ainda.</p>
                  )}
                </section>
              </div>
            </div>
          ) : (
            <div className="stack-lg">
              <div className="indicator-clean-grid">
                {businessIndicators.map(item => (
                  <article className="surface indicator-clean" key={item.label}>
                    <span className="quiet-label">{item.status}</span>
                    <strong>{item.value}</strong>
                    <h3>{item.label}</h3>
                  </article>
                ))}
              </div>
              <p className="fineprint">
                Indicadores comerciais ficam como acompanhamento futuro; melhorar a nota na IA não comprova aumento direto de faturamento.
              </p>

              <div className="editorial-two">
                <section className="editorial-col">
                  <div className="col-head">
                    <h2>Categorias de feedback ({data.feedback.length})</h2>
                    <button type="button" className="text-link" onClick={() => onNavigate('/gestor/feedbacks')}>Abrir feedbacks</button>
                  </div>
                  <div className="themes-list">
                    {topics.map(([topic, count]) => <span key={topic}>{topic} <strong>{count}</strong></span>)}
                  </div>
                </section>

                <section className="editorial-col">
                  <div className="col-head">
                    <h2>Ações ativas ({plan.length})</h2>
                    <button type="button" className="text-link" onClick={() => onNavigate('/gestor/plano')}>Ver plano</button>
                  </div>
                  <div className="roster-chips">
                    {plan.map(action => (
                      <button key={action.id} type="button" className="roster-chip clickable" onClick={() => choose(action.missionId)}>
                        {action.title}
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  )
}

/* 7. FEEDBACKS DOS CLIENTES — citações claras + confirmação manual para o plano */
export function FeedbacksPage({
  status,
  choose,
  onNavigate,
}: {
  status: ApiStatus
  choose(id: MissionId): void
  onNavigate(href: string): void
}) {
  const data = useDemoData()
  const { linked, toggle } = useLinkedPlan()
  const [showQr, setShowQr] = useState(false)
  const [copied, setCopied] = useState(false)
  const link = feedbackLink(status.publicUrl, true)

  return (
    <main className="view">
      <header className="view-head">
        <div>
          <h1>Feedbacks dos clientes</h1>
          <p className="view-sub">Relatos recorrentes sugerem missões, sempre com confirmação da gestora.</p>
        </div>
        <div className="actions">
          <Button variant="secondary" onClick={() => onNavigate('/feedback?demo=1')}>
            <ExternalLink size={15} /> Formulário público
          </Button>
          <Button onClick={() => { setCopied(false); setShowQr(true) }}>
            <QrCode size={15} /> Formulário e QR Code
          </Button>
        </div>
      </header>

      <section className="view-section">
        <div className="col-head">
          <h2>Sugestões por recorrência</h2>
          <button type="button" className="text-link" onClick={() => onNavigate('/gestor/plano')}>Ver plano de ação</button>
        </div>

        <div className="plan-columns">
          {feedbackRecommendations.map(rec => {
            const mission = missions[rec.missionId]
            const { skill } = missionVisuals[rec.missionId]
            const matching = data.feedback.filter(item => item.missionId === rec.missionId)
            const localSample = matching.find(item => !item.demoSeed && (item.improvement || item.suggestion))
            const quote = localSample?.improvement || localSample?.suggestion || rec.sampleQuote
            const isLinked = linked.includes(rec.id)
            return (
              <article className="surface rec-clean" key={rec.id}>
                <span className="quiet-label">{rec.category} ({matching.length})</span>
                <blockquote>“{quote}”</blockquote>
                <p className="rec-meta"><strong>{skill}</strong> — Missão: {mission.title}</p>
                <div className="rec-clean-actions">
                  <Button variant={isLinked ? 'secondary' : 'primary'} onClick={() => toggle(rec.id)}>
                    {isLinked ? <><Check size={15} /> Associada ao plano</> : <><Plus size={15} /> Associar ao plano de ação</>}
                  </Button>
                  <button type="button" className="text-link" onClick={() => choose(rec.missionId)}>Ver missão</button>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section className="view-section">
        <h2>Relatos recentes ({data.feedback.length})</h2>
        <ul className="feedback-rows">
          {data.feedback.map(item => (
            <li key={item.requestId}>
              <div className="fb-row-top">
                <span className="fb-cat">{item.category}</span>
                <span className="fb-meta">
                  <Star size={13} fill="currentColor" /> {item.rating}/5
                  <span className={`pill ${item.demoSeed ? '' : 'pill-completed'}`}>
                    {item.demoSeed ? 'Fictício' : 'Enviado agora'}
                  </span>
                </span>
              </div>
              {item.improvement && <p>“{item.improvement}”</p>}
              {!item.improvement && item.suggestion && <p>“{item.suggestion}”</p>}
            </li>
          ))}
        </ul>
      </section>

      {showQr && (
        <Modal label="Compartilhar formulário" close={() => setShowQr(false)}>
          <h2>Formulário público</h2>
          {link ? (
            <>
              <p>O cliente escaneia o código e responde em 30 segundos, sem login.</p>
              <div className="qr"><QRCodeSVG value={link} size={168} marginSize={3} title="QR Code do formulário do cliente" /></div>
              <label className="field">Link do formulário<input value={link} readOnly onFocus={event => event.currentTarget.select()} /></label>
              <div className="actions">
                <Button variant="secondary" onClick={async () => {
                  try { await navigator.clipboard.writeText(link); setCopied(true) }
                  catch { setCopied(false) }
                }}>
                  <Clipboard size={15} /> {copied ? 'Copiado' : 'Copiar link'}
                </Button>
                <Button onClick={() => { setShowQr(false); onNavigate('/feedback?demo=1') }}>Abrir agora</Button>
              </div>
            </>
          ) : (
            <p>Configure o endereço HTTPS para gerar o link público.</p>
          )}
        </Modal>
      )}
    </main>
  )
}
