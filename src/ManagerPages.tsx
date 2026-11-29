import {
  ArrowRight, BookOpen, Calendar, Check, ChevronDown, Clipboard,
  ExternalLink, LockKeyhole, Play, Plus, QrCode, RefreshCw,
} from 'lucide-react'
import { motion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState } from 'react'
import type { ManagerOverview, MissionId } from '../shared/domain'
import { missions } from '../shared/missions'
import {
  buildActionPlan, businessProfile, consultancyStages,
  diagnosisIssueMetrics, diagnosisIssues, equivalentComparison,
  feedbackRecommendations, inPersonTrainings, readLinkedRecommendations,
  teamMembers, toggleLinkedRecommendation,
} from './consultancy'
import type { ApiStatus } from './data'
import { api, demoOverview, feedbackLink } from './data'
import { CountUp, Reveal, SectionLabel } from './Editorial'
import { missionVisuals } from './Home'
import {
  CustomerRatingBadge, EmployeeScoreBadge, FilledEmoji, ratingToQualitative,
} from './QualitativeBadge'
import { Modal } from './TrainingViews'
import { Button } from './ui'

const formatDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })
const missionScene = (id: MissionId) => `/scene-${id}.webp`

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

/* ============================================================================
   1. VISÃO GERAL — Editorial + Dashboard + Jornada de consultoria integrada
   ============================================================================ */
export function ManagerOverviewPage({
  onNavigate,
  onSwitchToEmployee,
}: {
  onNavigate(href: string): void
  onSwitchToEmployee(): void
}) {
  const data = useDemoData()
  const [selectedStageId, setSelectedStageId] = useState(consultancyStages[3].id)
  const stage = consultancyStages.find(item => item.id === selectedStageId) ?? consultancyStages[3]

  const validatedCount = teamMembers.filter(member => member.simulationsCompleted > 0).length
  const completedStages = consultancyStages.filter(item => item.status === 'completed').length
  const topIssue = [...diagnosisIssues]
    .sort((a, b) => diagnosisIssueMetrics[b.id].impact - diagnosisIssueMetrics[a.id].impact)[0]

  const scoredMembers = teamMembers.filter(member => member.latestScore !== undefined)
  const avgTeamScore = scoredMembers.length
    ? Math.round(scoredMembers.reduce((sum, member) => sum + (member.latestScore ?? 0), 0) / scoredMembers.length)
    : undefined

  const avgRating = data.feedback.length
    ? data.feedback.reduce((sum, item) => sum + item.rating, 0) / data.feedback.length
    : undefined

  return (
    <main className="view ed-page ux-overview-page">
      {/* Hero fotográfico compacto no topo da Visão geral */}
      <Reveal as="figure" className="diag-hero-figure">
        <div className="diag-hero-media ov-business-hero">
          <motion.img
            src="/farmacia-vila-nova.jpg"
            alt="Interior iluminado da Farmácia Vila Nova com atendimento acolhedor no balcão no fim da tarde"
            initial={{ scale: 1.04 }}
            animate={{ scale: 1 }}
            transition={{ duration: 5, ease: 'easeOut' }}
          />
          <div className="ov-business-shade" aria-hidden="true" />
          <motion.div
            className="ov-business-copy"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: .12, duration: .45, ease: [.2, .7, .2, 1] }}
          >
            <h1 className="ov-business-title">
              Cuidar do bairro começa na <em>escuta</em> no balcão.
            </h1>
            <p className="ov-business-sub">
              Quatro atendentes, um farmacêutico e um propósito claro: transformar a cordialidade de sempre em segurança nos momentos decisivos do atendimento.
            </p>
            <dl className="ov-business-meta">
              <div>
                <dt><CountUp to={Math.round(((completedStages + 1) / consultancyStages.length) * 100)} suffix="%" /></dt>
                <dd>do ciclo em execução</dd>
              </div>
              <div>
                <dt><CountUp to={validatedCount} />/{teamMembers.length}</dt>
                <dd>em validação com IA</dd>
              </div>
              <div>
                <dt>17h–20h</dt>
                <dd>horário de maior fluxo</dd>
              </div>
            </dl>
          </motion.div>
        </div>
        <figcaption>
          <b>{businessProfile.name}</b> — {businessProfile.city} · Consultoria conduzida por {businessProfile.consultantName}.
        </figcaption>
      </Reveal>

      {/* Faixa compacta da etapa atual + ações */}
      <header className="ux-stage-bar">
        <div className="ux-stage-bar-copy">
          <p className="diag-kicker">Etapa 4 de 5 · Validação com Inteligência de Dados Aplicada</p>
          <h2>Sua equipe está na etapa de validação do aprendizado.</h2>
        </div>
        <div className="actions">
          <Button onClick={onSwitchToEmployee}>
            <Play size={15} fill="currentColor" /> Continuar jornada
          </Button>
          <Button variant="secondary" onClick={() => onNavigate('/gestor/diagnostico')}>
            Consultar diagnóstico
          </Button>
        </div>
      </header>

      {/* Faixa limpa de 3 indicadores essenciais */}
      <section className="stat-strip ux-stat-3" aria-label="Indicadores essenciais">
        <div>
          <strong>{validatedCount}/{teamMembers.length}</strong>
          <span>atendentes em validação</span>
          <small>100% presentes no workshop</small>
        </div>
        <div>
          <EmployeeScoreBadge score={avgTeamScore} prefix="Média educativa" size="lg" />
          <span>desempenho nas práticas</span>
          <small>passe o mouse no emoji para ver a nota</small>
        </div>
        <div>
          <CustomerRatingBadge
            rating={avgRating}
            isAverage
            note={`${data.feedback.length} relatos digitais`}
            size="lg"
          />
          <span>percepção dos clientes</span>
          <small>{data.feedback.length} relatos no canal anônimo</small>
        </div>
      </section>

      {/* 01. JORNADA DE CONSULTORIA INTEGRADA */}
      <Reveal className="diag-chart-block ed-journey-panel">
        <div className="diag-chart-head">
          <div>
            <SectionLabel index="01">Jornada de consultoria</SectionLabel>
            <h3>Cinco etapas do diagnóstico ao acompanhamento contínuo</h3>
          </div>
          <span className="quiet-label">Selecione uma etapa para ver atividades e entregável</span>
        </div>

        <nav className="ed-stepper" aria-label="Etapas da consultoria">
          {consultancyStages.map(item => {
            const selected = item.id === stage.id
            return (
              <button
                key={item.id}
                type="button"
                className={`ed-step status-${item.status} ${selected ? 'selected' : ''}`}
                aria-current={selected ? 'step' : undefined}
                onClick={() => setSelectedStageId(item.id)}
              >
                <div className="ed-step-top">
                  <span className="ed-step-dot">
                    {item.status === 'completed' ? <Check size={13} /> : item.step}
                  </span>
                  <span className="ed-step-date">{item.dateLabel}</span>
                </div>
                <strong>{item.shortTitle}</strong>
                <small>{item.statusLabel}</small>
              </button>
            )
          })}
        </nav>

        <motion.article
          key={stage.id}
          className="ed-stage-dossier"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: .3 }}
        >
          <div className="ed-stage-head">
            <div>
              <span className="quiet-label">Etapa {stage.step} de 5 · {stage.dateLabel}</span>
              <h4>{stage.title}</h4>
            </div>
            <span className={`pill pill-${stage.status}`}>{stage.statusLabel}</span>
          </div>

          <p className="ed-stage-lead">{stage.objective}</p>

          <div className="ed-stage-cols">
            <div>
              <h5>Atividades da etapa</h5>
              <ul className="simple-checks">
                {stage.activities.map(activity => (
                  <li key={activity}><Check size={15} /> {activity}</li>
                ))}
              </ul>
            </div>

            <div className="ed-deliverable-box">
              <small>Entregável da etapa</small>
              <p>{stage.deliverable}</p>
              <div className="actions">
                <Button
                  onClick={() => {
                    if (stage.nextActionRoute === '/funcionario') onSwitchToEmployee()
                    else onNavigate(stage.nextActionRoute)
                  }}
                >
                  {stage.nextActionLabel} <ArrowRight size={15} />
                </Button>
              </div>
            </div>
          </div>
        </motion.article>
      </Reveal>

      {/* Pulso da equipe + Principal ponto de atenção */}
      <div className="editorial-two">
        <section className="surface ux-card">
          <div className="col-head">
            <h2>Pulso da equipe</h2>
            <button type="button" className="text-link" onClick={() => onNavigate('/gestor/resultados')}>
              Ver evolução <ArrowRight size={14} />
            </button>
          </div>

          <ul className="clean-rows ux-pulse-rows">
            {teamMembers.map(member => (
              <li key={member.id}>
                <div className="ux-row-who">
                  <strong>{member.name}</strong>
                  <small>{member.simulationsCompleted}/3 práticas · {member.focusCompetency}</small>
                </div>
                <EmployeeScoreBadge score={member.latestScore} size="sm" />
              </li>
            ))}
          </ul>
        </section>

        <section className="surface ux-card ux-focus-card">
          <div className="col-head">
            <h2>Principal ponto de atenção</h2>
            <button type="button" className="text-link" onClick={() => onNavigate('/gestor/feedbacks')}>
              Voz do cliente <ArrowRight size={14} />
            </button>
          </div>

          <div className="ux-focus-body">
            <span className="pill pill-strong">Prioridade alta · Balcão</span>
            <h3>{topIssue.title}</h3>
            <p>{topIssue.summary}</p>
            <blockquote className="ed-rec-quote">
              “O atendente foi educado, mas não conseguiu me orientar quando o produto estava indisponível.”
            </blockquote>
          </div>

          <div className="ux-focus-foot">
            <Button variant="secondary" onClick={() => onNavigate('/gestor/plano')}>
              Abrir plano e capacitação <ArrowRight size={15} />
            </Button>
          </div>
        </section>
      </div>

      {/* Veredito / Próximo passo recomendado */}
      <Reveal as="aside" className="diag-verdict">
        <p className="diag-kicker on-dark">Próximo passo recomendado</p>
        <p className="diag-verdict-text">
          Validar atendimento com Lucas Oliveira e iniciar a 1ª prática de Gabriel Almeida.
        </p>
        <p className="ed-verdict-sub">
          Praticar a missão “Não temos. E agora?” para consolidar a orientação verificável diante de produtos indisponíveis.
        </p>
        <div className="diag-verdict-foot">
          <span>Plano ativo · {businessProfile.name}</span>
          <div className="actions">
            <Button onClick={onSwitchToEmployee}>
              Abrir perfil do funcionário <ArrowRight size={15} />
            </Button>
            <Button variant="secondary" className="button-on-dark" onClick={() => onNavigate('/gestor/capacitacao')}>
              Ver workshop
            </Button>
          </div>
        </div>
      </Reveal>

      <p className="diag-disclaimer">{businessProfile.demoDisclaimer}</p>
    </main>
  )
}

/* ============================================================================
   2. DIAGNÓSTICO — relatório executivo enxuto com evidências minimizáveis
   ============================================================================ */
export { DiagnosisPage } from './DiagnosisPage'

/* ============================================================================
   3. PLANO E CAPACITAÇÃO — Frentes práticas + memória expansível do workshop
   ============================================================================ */
export function ActionPlanPage({
  choose,
  onNavigate,
  onSwitchToEmployee,
  initialWorkshopOpen = false,
}: {
  choose(id: MissionId): void
  onNavigate(href: string): void
  onSwitchToEmployee(): void
  initialWorkshopOpen?: boolean
}) {
  const { linked } = useLinkedPlan()
  const [workshopOpen, setWorkshopOpen] = useState(initialWorkshopOpen)
  const plan = buildActionPlan(linked)
  const [completed, planned] = inPersonTrainings
  const attendedCount = completed.participants.filter(person => person.attended).length

  useEffect(() => {
    if (initialWorkshopOpen) setWorkshopOpen(true)
  }, [initialWorkshopOpen])

  return (
    <main className="view ux-page">
      <header className="view-head">
        <div>
          <h1>Plano e Capacitação</h1>
          <p className="view-sub">
            Combinados práticos definidos com a equipe e conectados às simulações de balcão.
          </p>
        </div>
        <div className="actions">
          <Button variant="secondary" onClick={() => onNavigate('/gestor/feedbacks')}>
            Incorporar via relatos
          </Button>
          <Button onClick={onSwitchToEmployee}>
            <Play size={15} fill="currentColor" /> Praticar como funcionário
          </Button>
        </div>
      </header>

      {/* Frentes práticas (sem KPIs redundantes e sem tabela duplicada) */}
      <section className="view-section" aria-label="Frentes práticas do plano">
        <div className="ed-plan-grid">
          {plan.map((action, index) => {
            const mission = missions[action.missionId]
            const { skill } = missionVisuals[action.missionId]
            return (
              <motion.article
                className="ed-plan-card"
                key={action.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: .3, delay: index * .05 }}
              >
                <div className="ed-plan-media">
                  <img src={missionScene(action.missionId)} alt="" />
                  <div className="ed-plan-media-shade" aria-hidden="true" />
                  <span className={`pill ${action.source === 'feedback' ? 'pill-current' : 'pill-completed'}`}>
                    {action.status}
                  </span>
                </div>

                <div className="ed-plan-body">
                  <span className="quiet-label">{skill}</span>
                  <h4>{action.title}</h4>
                  <p className="ed-plan-obj">{action.objective}</p>

                  <ul className="simple-checks">
                    {action.bullets.map(bullet => <li key={bullet}><Check size={15} /> {bullet}</li>)}
                  </ul>

                  <dl className="ed-plan-facts">
                    <div><dt>Responsável</dt><dd>{action.owner}</dd></div>
                    <div><dt>Validação</dt><dd>{action.validation}</dd></div>
                  </dl>

                  <Button variant="secondary" className="plan-cta" onClick={() => choose(action.missionId)}>
                    <Play size={14} /> Simular: {mission.title}
                  </Button>
                </div>
              </motion.article>
            )
          })}
        </div>
      </section>

      {/* Memória da Capacitação Presencial (bloco compacto e expansível) */}
      <section className="surface ux-workshop-card" aria-label="Capacitação presencial">
        <div className="ux-workshop-bar">
          <div>
            <div className="ux-inline-tags">
              <span className="pill pill-completed">Concluída · {attendedCount}/{completed.participants.length} presentes</span>
              <span className="quiet-label">{completed.dateLabel} · {completed.duration}</span>
            </div>
            <h2>{completed.title}</h2>
            <p className="view-sub" style={{ marginTop: 4 }}>
              Consultoria conduzida por {completed.consultant.split(' (')[0]} na {completed.location}.
            </p>
          </div>
          <Button
            variant="secondary"
            aria-expanded={workshopOpen}
            onClick={() => setWorkshopOpen(open => !open)}
          >
            {workshopOpen ? 'Recolher detalhes' : 'Ver pauta, combinados e presença'}
            <ChevronDown size={16} className={workshopOpen ? 'ux-chev-open' : ''} />
          </Button>
        </div>

        {workshopOpen && (
          <div className="ux-workshop-details">
            <div className="editorial-two">
              <div className="stack-sm">
                <h3>Objetivos trabalhados</h3>
                <ul className="simple-checks">
                  {completed.objectives.map(item => <li key={item}><Check size={15} /> {item}</li>)}
                </ul>
              </div>
              <div className="stack-sm">
                <h3>Combinados de balcão</h3>
                <ul className="simple-checks">
                  {completed.practicalGuidance.map(guide => <li key={guide}><Check size={15} /> {guide}</li>)}
                </ul>
              </div>
            </div>

            <div className="ux-workshop-roster">
              <h3>Presença registrada</h3>
              <div className="roster-chips">
                {completed.participants.map(person => (
                  <span className="roster-chip" key={person.name}>
                    <Check size={13} /> {person.name}
                  </span>
                ))}
              </div>
            </div>

            {planned && (
              <div className="planned-strip">
                <div>
                  <span className="quiet-label">
                    <Calendar size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                    Próxima oficina prevista · {planned.dateLabel} ({planned.duration})
                  </span>
                  <strong>{planned.title}</strong>
                  <p>{planned.completionRecord}</p>
                </div>
                <Button variant="secondary" onClick={() => choose('especialista')}>
                  <BookOpen size={15} /> Praticar missão “Especialista”
                </Button>
              </div>
            )}
          </div>
        )}
      </section>

      <p className="ux-disclaimer">{businessProfile.demoDisclaimer}</p>
    </main>
  )
}

/* ============================================================================
   4. EVOLUÇÃO DA EQUIPE — Tabela individual + comparativo + histórico curto
   ============================================================================ */
export function ResultsPage({
  status,
  onNavigate,
}: {
  status: ApiStatus
  onNavigate(href: string): void
}) {
  const demo = useDemoData()
  const [live, setLive] = useState<ManagerOverview>()
  const [showConnect, setShowConnect] = useState(false)
  const [showAllSessions, setShowAllSessions] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const data = live ?? demo
  const delta = equivalentComparison.afterScore - equivalentComparison.beforeScore
  const visibleSessions = showAllSessions ? data.sessions.slice(0, 12) : data.sessions.slice(0, 3)

  async function loadLive() {
    setBusy(true); setError('')
    try { setLive(await api<ManagerOverview>('/manager/overview', { secret: code.trim() })) }
    catch (err) { setError(err instanceof Error ? err.message : 'Painel real indisponível.') }
    finally { setBusy(false) }
  }

  return (
    <main className="view ux-page">
      <header className="view-head">
        <div>
          <h1>Evolução da equipe</h1>
          <p className="view-sub">
            Acompanhe as práticas e o desenvolvimento de cada atendente. Passe o mouse nos emojis para ver a pontuação detalhada.
          </p>
        </div>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => {
            if (live) void loadLive()
            else setShowConnect(open => !open)
          }}
        >
          <RefreshCw size={15} /> {live ? (busy ? 'Atualizando…' : 'Atualizar painel') : 'Conectar dados da loja'}
        </Button>
      </header>

      {showConnect && !live && (
        <section className="surface login-box">
          <h2><LockKeyhole size={18} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 8 }} />Conectar aos dados da loja</h2>
          {status.live ? (
            <form className="stack-sm" onSubmit={event => { event.preventDefault(); void loadLive() }}>
              <label className="field">Código do gestor<input type="password" required value={code} onChange={event => setCode(event.target.value)} maxLength={200} autoComplete="off" /></label>
              {error && <p className="inline-error" role="alert">{error}</p>}
              <Button type="submit" disabled={busy}>{busy ? 'Consultando…' : 'Conectar e atualizar'}</Button>
            </form>
          ) : (
            <p className="view-sub">Configure as chaves no servidor para consultar resultados reais da loja.</p>
          )}
        </section>
      )}

      {/* Acompanhamento individual dos atendentes */}
      <section className="surface" aria-label="Acompanhamento individual">
        <div className="col-head" style={{ marginBottom: 10 }}>
          <h2>Acompanhamento individual</h2>
          <button type="button" className="text-link" onClick={() => onNavigate('/gestor/plano')}>
            Ver plano de ação
          </button>
        </div>

        <div className="ed-table-wrap">
          <table className="ed-table">
            <thead>
              <tr>
                <th>Atendente</th>
                <th>Práticas</th>
                <th>Situação atual</th>
                <th>Foco de desenvolvimento</th>
              </tr>
            </thead>
            <tbody>
              {teamMembers.map(member => (
                <tr key={member.id}>
                  <td>
                    <strong>{member.name}</strong>
                    <small>{member.role} · {member.tenure}</small>
                  </td>
                  <td>
                    <div className="ed-mini-bar">
                      <span>{member.simulationsCompleted}/3</span>
                      <div>
                        <i style={{ width: `${Math.min(100, (member.simulationsCompleted / 3) * 100)}%` }} />
                      </div>
                    </div>
                  </td>
                  <td>
                    <EmployeeScoreBadge score={member.latestScore} size="sm" />
                  </td>
                  <td className="ed-table-focus">{member.focusCompetency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Comparativo antes x depois + histórico recolhível */}
      <div className="diag-duo">
        <section className="surface ux-card">
          <span className="quiet-label">Evolução no mesmo cenário</span>
          <h2>{equivalentComparison.missionTitle}</h2>
          <p className="ed-card-sub">
            Comparativo educativo entre a prática realizada antes e após o workshop presencial.
          </p>

          <div className="ed-compare-bars">
            <div className="ed-compare-row">
              <div className="ed-compare-head">
                <span>Antes do workshop</span>
                <EmployeeScoreBadge score={equivalentComparison.beforeScore} prefix="Antes do workshop" size="sm" />
              </div>
              <div className="ed-compare-track">
                <span className="ed-bar-muted" style={{ width: `${equivalentComparison.beforeScore}%` }} />
              </div>
            </div>

            <div className="ed-compare-row">
              <div className="ed-compare-head">
                <span>Após o workshop</span>
                <EmployeeScoreBadge
                  score={equivalentComparison.afterScore}
                  prefix={`Após o workshop (+${delta} pts)`}
                  size="sm"
                />
              </div>
              <div className="ed-compare-track">
                <span className="ed-bar-forest" style={{ width: `${equivalentComparison.afterScore}%` }} />
              </div>
            </div>
          </div>

          <p className="ux-soft-note">
            Ponto forte: acolhimento e encaminhamento seguro. Próximo foco: concluir a validação de toda a equipe em produto em falta.
          </p>
        </section>

        <section className="surface session-list ux-card" style={{ marginTop: 0 }}>
          <div className="col-head">
            <h2>Sessões recentes</h2>
            <span className="quiet-label">{data.sessions.length} registradas</span>
          </div>

          {data.sessions.length ? (
            <>
              <ul className="ed-session-ul">
                {visibleSessions.map(session => (
                  <li key={session.id}>
                    <span>
                      <strong>{missions[session.missionId].title}</strong>
                      <small>
                        {formatDate.format(session.date)} — {session.mode === 'live' ? 'Sessão com IA' : 'Simulação concluída'}
                      </small>
                    </span>
                    <EmployeeScoreBadge score={session.score} size="sm" />
                  </li>
                ))}
              </ul>
              {data.sessions.length > 3 && (
                <button
                  type="button"
                  className="text-link ux-expand-btn"
                  onClick={() => setShowAllSessions(open => !open)}
                >
                  {showAllSessions ? 'Mostrar menos' : `Ver histórico completo (${data.sessions.length})`}
                </button>
              )}
            </>
          ) : (
            <p className="view-sub">Nenhuma sessão concluída ainda.</p>
          )}
        </section>
      </div>

      <p className="ux-disclaimer">{businessProfile.demoDisclaimer}</p>
    </main>
  )
}

/* ============================================================================
   5. VOZ DO CLIENTE — Percepção, sugestões para o plano, relatos e QR Code
   ============================================================================ */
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
  const [showAllFeedbacks, setShowAllFeedbacks] = useState(false)
  const link = feedbackLink(status.publicUrl, true)

  const avgRating = data.feedback.length
    ? data.feedback.reduce((sum, item) => sum + item.rating, 0) / data.feedback.length
    : undefined

  const topics = Object.entries(
    data.feedback.reduce<Record<string, number>>((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + 1
      return acc
    }, {}),
  ).sort((a, b) => b[1] - a[1])
  const maxTopic = Math.max(1, ...topics.map(([, count]) => count))

  const ratingDistribution = [1, 2, 3, 4, 5].map(rating => ({
    rating,
    count: data.feedback.filter(item => item.rating === rating).length,
    ...ratingToQualitative(rating),
  }))
  const maxRatingCount = Math.max(1, ...ratingDistribution.map(item => item.count))
  const visibleFeedbacks = showAllFeedbacks ? data.feedback : data.feedback.slice(0, 3)

  return (
    <main className="view ux-page">
      <header className="view-head">
        <div>
          <h1>Voz do cliente</h1>
          <p className="view-sub">
            Relatos anônimos digitais recebidos pelo QR Code. Orientam novas práticas de balcão, sem caráter punitivo.
          </p>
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

      {/* Percepção dos clientes + Temas recorrentes */}
      <div className="diag-duo">
        <section className="surface ux-voice-card">
          <div className="col-head">
            <h2>Percepção atual</h2>
            <CustomerRatingBadge
              rating={avgRating}
              isAverage
              note={`${data.feedback.length} relatos digitais`}
              size="md"
            />
          </div>
          <p className="ed-card-sub">
            Distribuição qualitativa das {data.feedback.length} avaliações recebidas no canal digital.
          </p>

          <div className="rating-bars ux-rating-bars" role="img" aria-label="Distribuição qualitativa das avaliações">
            {ratingDistribution.map(({ rating, count, tone, label }) => (
              <div className="rating-bar-column" key={rating}>
                <span className="rating-bar-count">{count}</span>
                <div className="rating-bar-track">
                  <i style={{ height: `${(count / maxRatingCount) * 100}%` }} />
                </div>
                <span
                  className={`qual-badge tone-${tone} size-sm qual-icon-only`}
                  tabIndex={0}
                  aria-label={`${label}: ${rating} de 5 (${count} relatos)`}
                >
                  <span className="qual-emoji-wrap">
                    <FilledEmoji tone={tone} size={18} />
                    <span className="qual-tooltip" role="tooltip">
                      {label} · {rating}/5 ({count} {count === 1 ? 'relato' : 'relatos'})
                    </span>
                  </span>
                </span>
              </div>
            ))}
          </div>

          <p className="ux-soft-note">
            Passe o mouse nos emojis para ver a nota exata e a quantidade de relatos em cada faixa.
          </p>
        </section>

        <section className="surface ux-voice-card">
          <div className="col-head">
            <h2>Temas mais citados</h2>
            <button type="button" className="text-link" onClick={() => onNavigate('/gestor/plano')}>
              Ver plano
            </button>
          </div>
          <p className="ed-card-sub">
            Assuntos que mais se repetem nos comentários enviados pelos consumidores.
          </p>

          <ul className="ed-impact-list">
            {topics.map(([topic, count]) => (
              <li key={topic}>
                <div className="ed-impact-row">
                  <strong>{topic}</strong>
                  <b>{count}</b>
                </div>
                <div className="diag-rank-meter">
                  <i style={{ width: `${(count / maxTopic) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>

          <p className="ux-soft-note">
            Indicadores comerciais ficam para acompanhamento futuro da loja — a percepção de atendimento não é misturada com faturamento.
          </p>
        </section>
      </div>

      {/* Sugestões por recorrência */}
      <section className="view-section" aria-label="Transformar sinais em ações">
        <div className="col-head">
          <h2>Transformar sinais em ações</h2>
          <button type="button" className="text-link" onClick={() => onNavigate('/gestor/plano')}>
            Ver plano e capacitação <ArrowRight size={14} />
          </button>
        </div>

        <div className="ed-plan-grid">
          {feedbackRecommendations.map(rec => {
            const mission = missions[rec.missionId]
            const { skill } = missionVisuals[rec.missionId]
            const matching = data.feedback.filter(item => item.missionId === rec.missionId)
            const localSample = matching.find(item => !item.demoSeed && (item.improvement || item.suggestion))
            const quote = localSample?.improvement || localSample?.suggestion || rec.sampleQuote
            const isLinked = linked.includes(rec.id)
            return (
              <article className="surface ed-rec-card" key={rec.id}>
                <div className="ed-rec-top">
                  <span className="pill">{rec.category} · {matching.length}</span>
                  <span className="quiet-label">{skill}</span>
                </div>

                <blockquote className="ed-rec-quote">“{quote}”</blockquote>
                <p className="ed-rec-diag">{rec.diagnosis}</p>
                <p className="rec-meta"><strong>Missão sugerida:</strong> {mission.title}</p>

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

      {/* Relatos recentes (exibe 3 inicialmente + expandir) */}
      <section className="surface" aria-label="Relatos recentes">
        <div className="col-head" style={{ marginBottom: 14 }}>
          <h2>Relatos recentes</h2>
          <span className="quiet-label">{data.feedback.length} no canal digital</span>
        </div>

        <ul className="ed-fb-list">
          {visibleFeedbacks.map(item => (
            <li key={item.requestId} className="ed-fb-item">
              <div className="fb-row-top">
                <span className="fb-cat">{item.category}</span>
                <span className="fb-meta">
                  <CustomerRatingBadge rating={item.rating} size="sm" />
                  <span className={`pill ${item.demoSeed ? '' : 'pill-completed'}`}>
                    {item.demoSeed ? 'Demonstrativo' : 'Enviado agora'}
                  </span>
                </span>
              </div>
              {item.improvement && <p className="ed-fb-quote">“{item.improvement}”</p>}
              {!item.improvement && item.suggestion && <p className="ed-fb-quote">“{item.suggestion}”</p>}
              {item.improvement && item.suggestion && (
                <p className="ed-fb-sug"><b>Sugestão:</b> {item.suggestion}</p>
              )}
            </li>
          ))}
        </ul>

        {data.feedback.length > 3 && (
          <button
            type="button"
            className="text-link ux-expand-btn"
            onClick={() => setShowAllFeedbacks(open => !open)}
          >
            {showAllFeedbacks ? 'Mostrar menos' : `Ver todos os relatos (${data.feedback.length})`}
          </button>
        )}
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
