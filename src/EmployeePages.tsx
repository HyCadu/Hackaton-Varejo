import { Award, Check, Clock3, Headphones, Play, ShieldCheck } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { competencies, missionIds } from '../shared/domain'
import type { MissionId } from '../shared/domain'
import { missions } from '../shared/missions'
import { baseActionPlan, businessProfile, equivalentComparison, featuredEmployee } from './consultancy'
import type { ApiStatus } from './data'
import { demoOverview } from './data'
import { missionVisuals } from './Home'
import { useTraining } from './training'
import { Button } from './ui'

const formatDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })

function useLocalSessions() {
  const [sessions, setSessions] = useState(() => demoOverview().sessions.filter(item => !item.demoSeed))
  useEffect(() => {
    const sync = () => setSessions(demoOverview().sessions.filter(item => !item.demoSeed))
    window.addEventListener('storage', sync)
    window.addEventListener('atendelab-demo-updated', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('atendelab-demo-updated', sync)
    }
  }, [])
  return sessions
}

/* 1. MINHA EVOLUÇÃO — acolhedor, limpo, 1 CTA principal óbvio */
export function EmployeeOverviewPage({
  choose,
  resume,
  onNavigate,
}: {
  choose(id: MissionId): void
  resume?: () => void
  onNavigate(href: string): void
}) {
  const localSessions = useLocalSessions()
  const recommended = missions[featuredEmployee.recommendedMissionId]

  return (
    <main className="view">
      <motion.section
        className="stage-hero employee-banner"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: .25 }}
      >
        <div className="employee-banner-copy">
          <span className="stage-badge">{featuredEmployee.role}</span>
          <h1>Olá, {featuredEmployee.name}</h1>
          <p>Sua próxima prática recomendada leva 3 minutos e ajuda a consolidar o que vimos no workshop.</p>
          <div className="actions">
            <Button onClick={() => choose(featuredEmployee.recommendedMissionId)}>
              <Play size={16} fill="currentColor" /> Começar simulação de atendimento
            </Button>
            {resume && (
              <Button variant="secondary" className="button-on-dark" onClick={resume}>
                Retomar missão
              </Button>
            )}
            <Button variant="secondary" className="button-on-dark" onClick={() => onNavigate('/treinar')}>
              Ver todas as missões
            </Button>
          </div>
        </div>

        <div className="recommended-box">
          <span className="quiet-label on-dark">Missão recomendada</span>
          <strong>{recommended.title}</strong>
          <p>{recommended.description}</p>
          <small><Clock3 size={13} /> 3 min, voz ou texto</small>
        </div>
      </motion.section>

      <div className="editorial-two">
        <section className="editorial-col">
          <div className="col-head">
            <h2>Suas competências</h2>
            <span className="quiet-label">Evolução (demo)</span>
          </div>
          <div className="comp-clean-list">
            {featuredEmployee.competencyProgress.map(item => (
              <div className="comp-row" key={item.id}>
                <div><span>{item.name}</span><strong>{item.score}/{item.max}</strong></div>
                <progress value={item.score} max={item.max} aria-label={item.name} />
              </div>
            ))}
          </div>
          <div className="training-done-note">
            <Check size={15} /> Treinamento concluído: <strong>Workshop de Atendimento Humanizado</strong>
          </div>
        </section>

        <section className="editorial-col session-list" style={{ marginTop: 0 }}>
          <div className="col-head">
            <h2>Histórico recente</h2>
            <button type="button" className="text-link" onClick={() => onNavigate('/funcionario/resultados')}>
              Ver resultados
            </button>
          </div>
          <ul>
            {localSessions.map(item => (
              <li key={item.id}>
                <span>
                  <strong>{missions[item.missionId].title}</strong>
                  <small>{formatDate.format(item.date)} — {item.mode === 'live' ? 'Sessão com Groq' : 'Prática demonstrativa'}</small>
                </span>
                <b>{item.score}<small>/100</small></b>
              </li>
            ))}
            {featuredEmployee.history.map(item => (
              <li key={item.id}>
                <span>
                  <strong>{missions[item.missionId].title}</strong>
                  <small>{item.attemptLabel}</small>
                </span>
                <b>{item.score}<small>/100</small></b>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}

/* 2. MINHAS MISSÕES — limpa, conectada ao plano de ação */
export function EmployeeMissionsPage({
  choose,
  resume,
}: {
  choose(id: MissionId): void
  resume?: () => void
}) {
  return (
    <main className="view">
      <header className="view-head">
        <div>
          <h1>Minhas missões</h1>
          <p className="view-sub">Escolha uma situação de balcão para praticar em 3 minutos.</p>
        </div>
        {resume && (
          <Button variant="secondary" onClick={resume}>
            <Play size={15} /> Retomar missão
          </Button>
        )}
      </header>

      <div className="mission-grid">
        {missionIds.map(id => {
          const mission = missions[id]
          const { Icon, skill, tone } = missionVisuals[id]
          const action = baseActionPlan.find(item => item.missionId === id)
          const isRecommended = id === featuredEmployee.recommendedMissionId
          return (
            <button
              key={id}
              type="button"
              className={`mission-card ${tone}`}
              onClick={() => choose(id)}
            >
              <div className="mission-art">
                <div className="mission-symbol"><Icon strokeWidth={1.55} size={27} /></div>
                <span>{mission.topic}</span>
                {isRecommended && <span className="mission-rec-badge">Recomendada</span>}
              </div>
              <div className="mission-main">
                {action && <span className="quiet-label" style={{ marginBottom: 4 }}>{action.title}</span>}
                <h3>{mission.title}</h3>
                <p>{mission.description}</p>
                <div className="mission-meta">
                  <span><Clock3 size={14} /> 3 min</span>
                  <span><ShieldCheck size={14} /> {skill}</span>
                  <span className="mission-play"><Play size={13} fill="currentColor" /></span>
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </main>
  )
}

/* 3. SIMULAÇÃO COM IA — entrada direta no simulador preservado */
export function EmployeeSimulatorHubPage({
  status,
  choose,
  resume,
}: {
  status: ApiStatus
  choose(id: MissionId): void
  resume?: () => void
}) {
  return (
    <main className="view">
      <section className="hero" aria-labelledby="sim-hub-title">
        <div className="stage-visual hero-art" aria-hidden="true"><img src="/scene-produto.webp" alt="" /></div>
        <div className="hero-overlay" />
        <div className="hero-content">
          <span className="stage-badge">{status.live ? 'IA com Groq pronta' : 'Simulador de balcão'}</span>
          <h1 id="sim-hub-title">O próximo cliente é virtual.</h1>
          <p>Converse por voz ou texto em 3D e receba feedback educativo sobre cinco competências.</p>
          <div className="actions">
            <Button onClick={() => choose(featuredEmployee.recommendedMissionId)}>
              <Play size={17} fill="currentColor" /> Começar simulação de atendimento
            </Button>
            {resume && (
              <Button variant="secondary" className="button-on-dark" onClick={resume}>
                Retomar sessão
              </Button>
            )}
          </div>
        </div>
        <div className="hero-caption"><Headphones size={15} /> Balcão virtual, {businessProfile.name}</div>
      </section>
    </main>
  )
}

/* 4. MEUS RESULTADOS — evolução individual sem excesso de blocos */
export function EmployeeResultsPage({
  choose,
  openLatestResult,
}: {
  choose(id: MissionId): void
  openLatestResult?: () => void
}) {
  const latestEvaluation = useTraining(state => state.session?.evaluation)
  const localSessions = useLocalSessions()

  return (
    <main className="view">
      <header className="view-head">
        <div>
          <h1>Meus resultados</h1>
          <p className="view-sub">{featuredEmployee.name} — histórico de simulações e evolução por competência.</p>
        </div>
        {latestEvaluation && openLatestResult && (
          <Button onClick={openLatestResult}>
            <Award size={15} /> Ver última avaliação
          </Button>
        )}
      </header>

      <div className="editorial-two">
        <section className="surface">
          <span className="quiet-label">Evolução no mesmo cenário</span>
          <h2>{equivalentComparison.missionTitle}</h2>
          <div className="comparison-bars" style={{ marginTop: 14 }}>
            <div className="comp-row">
              <div><span>1ª prática</span><strong>{equivalentComparison.beforeScore}/100</strong></div>
              <progress value={equivalentComparison.beforeScore} max={100} />
            </div>
            <div className="comp-row">
              <div><span>2ª prática (após workshop)</span><strong>{equivalentComparison.afterScore}/100</strong></div>
              <progress value={equivalentComparison.afterScore} max={100} />
            </div>
          </div>

          <div className="comp-clean-list" style={{ marginTop: 20 }}>
            {competencies.map(({ id, name, max }) => {
              const item = featuredEmployee.competencyProgress.find(entry => entry.id === id)
              return (
                <div className="comp-row" key={id}>
                  <div><span>{name}</span><strong>{item?.score ?? 0}/{max}</strong></div>
                  <progress value={item?.score ?? 0} max={max} aria-label={name} />
                </div>
              )
            })}
          </div>
        </section>

        <section className="editorial-col">
          <h2>Práticas concluídas</h2>
          <div className="stack-sm" style={{ marginTop: 12 }}>
            {localSessions.map(item => (
              <article className="surface history-clean" key={item.id}>
                <div className="fb-row-top">
                  <strong>{missions[item.missionId].title}</strong>
                  <b className="score-pill">{item.score}/100</b>
                </div>
                <small>{formatDate.format(item.date)} — {item.mode === 'live' ? 'Sessão com Groq' : 'Prática demonstrativa'}</small>
                <button type="button" className="text-link" onClick={() => choose(item.missionId)}>Praticar novamente</button>
              </article>
            ))}

            {featuredEmployee.history.map(item => (
              <article className="surface history-clean" key={item.id}>
                <div className="fb-row-top">
                  <strong>{missions[item.missionId].title}</strong>
                  <b className="score-pill">{item.score}/100</b>
                </div>
                <p>{item.highlight}</p>
                <button type="button" className="text-link" onClick={() => choose(item.missionId)}>Praticar novamente</button>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
