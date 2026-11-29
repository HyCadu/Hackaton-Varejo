import { Activity, Award, BookOpen, Check, Clock3, Ear, GraduationCap, Hand, Heart, Lightbulb, Meh, MessageCircle, Play, ShieldCheck, Smile, Sparkles, Sprout, TrendingUp, Trophy } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { missionIds } from '../shared/domain'
import type { MissionId } from '../shared/domain'
import { missions } from '../shared/missions'
import { baseActionPlan, businessProfile, equivalentComparison, featuredEmployee } from './consultancy'
import type { ApiStatus } from './data'
import { demoOverview } from './data'
import { missionVisuals } from './Home'
import { useTraining } from './training'
import { Button } from './ui'
import { CountUp, Reveal } from './Editorial'
import { QualitativeBadge, scoreToQualitative } from './QualitativeBadge'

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
  openLatestResult,
}: {
  choose(id: MissionId): void
  resume?: () => void
  onNavigate(href: string): void
  openLatestResult?: () => void
}) {
  const localSessions = useLocalSessions()
  const recommended = missions[featuredEmployee.recommendedMissionId]
  const latestEvaluation = useTraining(state => state.session?.evaluation)
  const history = [
    ...localSessions.map(item => ({ id: item.id, missionId: item.missionId, score: item.score, date: formatDate.format(item.date), label: item.mode === 'live' ? 'Com IA' : 'Prática recente' })),
    ...featuredEmployee.history.map(item => ({ id: item.id, missionId: item.missionId, score: item.score, date: item.dateLabel, label: item.attemptLabel })),
  ]
  const averageScore = history.length ? Math.round(history.reduce((sum, item) => sum + item.score, 0) / history.length) : 0
  const improvement = equivalentComparison.afterScore - equivalentComparison.beforeScore
  const recommendedVisual = missionVisuals[featuredEmployee.recommendedMissionId]

  return (
    <main className="view employee-dashboard">
      <motion.header className="employee-dashboard-head" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .4 }}>
        <div>
          <span className="employee-kicker"><span className="employee-kicker-dot" /> SEU PAINEL DE ATENDIMENTO</span>
          <h1>Olá, {featuredEmployee.name.split(' ')[0]} <Hand className="employee-heading-icon" size={27} strokeWidth={1.8} aria-label="Olá" /></h1>
          <p>Seu progresso, suas práticas e o próximo passo — tudo em um só lugar.</p>
        </div>
        <div className="employee-head-actions">
          {resume && <Button variant="secondary" onClick={resume}><Activity size={16} /> Retomar prática</Button>}
          <Button onClick={() => onNavigate('/funcionario/simulacao')}><Play size={16} fill="currentColor" /> Treinar com IA</Button>
        </div>
      </motion.header>

      <section className="employee-stat-grid" aria-label="Resumo do seu progresso">
        <Reveal className="employee-stat-card employee-stat-highlight" delay={.02}>
          <span className="employee-stat-icon"><Trophy size={18} /></span>
          <span className="employee-stat-label">Sua última nota</span>
          <strong>{history[0] ? <CountUp to={history[0].score} /> : '—'}<small>/100</small></strong>
          <span className="employee-stat-foot"><Smile size={16} /> {history[0] ? 'Mandou bem!' : 'Faça sua primeira prática'}</span>
        </Reveal>
        <Reveal className="employee-stat-card" delay={.08}>
          <span className="employee-stat-icon stat-icon-mint"><Activity size={18} /></span>
          <span className="employee-stat-label">Práticas concluídas</span>
          <strong><CountUp to={history.length} /></strong>
          <span className="employee-stat-foot">Sua jornada está avançando</span>
        </Reveal>
        <Reveal className="employee-stat-card" delay={.14}>
          <span className="employee-stat-icon stat-icon-lilac"><TrendingUp size={18} /></span>
          <span className="employee-stat-label">Evolução no cenário</span>
          <strong>+<CountUp to={improvement} /><small> pts</small></strong>
          <span className="employee-stat-foot">Comparando práticas equivalentes</span>
        </Reveal>
        <Reveal className="employee-stat-card" delay={.2}>
          <span className="employee-stat-icon stat-icon-amber"><Sparkles size={18} /></span>
          <span className="employee-stat-label">Média das práticas</span>
          <strong><CountUp to={averageScore} /><small>/100</small></strong>
          <span className="employee-stat-foot"><Sprout size={16} /> Um passo de cada vez</span>
        </Reveal>
      </section>

      <section className="employee-dashboard-grid">
        <Reveal className="employee-panel employee-skills-panel">
          <div className="employee-panel-heading">
            <span className="employee-panel-icon"><Heart size={18} /></span>
            <div><h2>Seu jeito de atender</h2><p>Competências que você pratica no balcão</p></div>
          </div>
          <div className="employee-skill-list">
            {featuredEmployee.competencyProgress.map((item, index) => {
              const percent = Math.round((item.score / item.max) * 100)
              const { tone, label } = scoreToQualitative(percent)
              const SkillIcon = [Smile, Ear, MessageCircle, Lightbulb, ShieldCheck][index]
              return (
                <div className="employee-skill" key={item.id}>
                  <span className="employee-skill-face" aria-hidden="true"><SkillIcon size={18} strokeWidth={1.75} /></span>
                  <div className="employee-skill-main">
                    <div className="employee-skill-title"><strong>{item.name}</strong></div>
                    <div className="employee-skill-track"><motion.i initial={{ width: 0 }} whileInView={{ width: `${percent}%` }} viewport={{ once: true }} transition={{ duration: .75, delay: index * .06 }} /></div>
                  </div>
                  <QualitativeBadge
                    tone={tone}
                    label={label}
                    tooltip={`${item.score}/${item.max} (${percent}%)`}
                    size="sm"
                  />
                </div>
              )
            })}
          </div>
          <div className="employee-workshop-chip"><Check size={16} /><span><strong>Workshop concluído</strong><small>Atendimento Humanizado</small></span><GraduationCap size={19} strokeWidth={1.7} aria-hidden="true" /></div>
        </Reveal>

        <Reveal className="employee-panel employee-progress-panel" delay={.08}>
          <div className="employee-panel-heading">
            <span className="employee-panel-icon stat-icon-lilac"><TrendingUp size={18} /></span>
            <div><h2>Olha o quanto você evoluiu!</h2><p>{equivalentComparison.missionTitle}</p></div>
          </div>
          <div className="employee-score-comparison">
            <div className="employee-score-bubble score-before"><span>ANTES</span><strong>{equivalentComparison.beforeScore}</strong><small>pontos</small><span className="score-face"><Meh size={19} strokeWidth={1.8} /></span></div>
            <div className="employee-score-connector"><span>+{improvement}</span><i /></div>
            <div className="employee-score-bubble score-after"><span>AGORA</span><strong>{equivalentComparison.afterScore}</strong><small>pontos</small><span className="score-face"><Smile size={19} strokeWidth={1.8} /></span></div>
          </div>
          <div className="employee-progress-note"><Lightbulb size={17} /><p>Você está encontrando próximos passos mais claros para ajudar o cliente. Continue assim!</p></div>
          {latestEvaluation && openLatestResult && <Button variant="secondary" className="employee-evaluation-link" onClick={openLatestResult}><Award size={16} /> Ver avaliação da última prática</Button>}
        </Reveal>
      </section>

      <Reveal className="employee-panel employee-history-panel" delay={.12}>
        <div className="employee-panel-heading employee-history-heading">
          <span className="employee-panel-icon stat-icon-amber"><BookOpen size={18} /></span>
          <div><h2>Suas práticas</h2><p>Cada conversa é mais uma chance de brilhar</p></div>
          <Button variant="ghost" onClick={() => onNavigate('/funcionario/simulacao')}><Play size={15} /> Nova prática</Button>
        </div>
        <div className="employee-history-list">
          {history.slice(0, 4).map((item, index) => {
            const { Icon, tone } = missionVisuals[item.missionId]
            return (
              <motion.article className="employee-history-item" key={item.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * .06 }}>
                <span className={`employee-history-mission ${tone}`}><Icon size={19} /></span>
                <span className="employee-history-copy"><strong>{missions[item.missionId].title}</strong><small>{item.date} · {item.label}</small></span>
                <span className={`employee-history-score ${item.score >= 80 ? 'score-happy' : 'score-growing'}`}><span aria-hidden="true">{item.score >= 80 ? <Smile size={17} strokeWidth={1.8} /> : <Meh size={17} strokeWidth={1.8} />}</span><strong>{item.score}</strong><small>/100</small></span>
                <button className="employee-repeat-button" type="button" aria-label={`Praticar novamente: ${missions[item.missionId].title}`} onClick={() => choose(item.missionId)}><Play size={15} fill="currentColor" /></button>
              </motion.article>
            )
          })}
        </div>
      </Reveal>
    </main>
  )
}

/* 2. TREINAMENTO COM IA — contexto, recomendação e missões no mesmo lugar */
export function EmployeeSimulatorHubPage({
  status,
  choose,
  resume,
}: {
  status: ApiStatus
  choose(id: MissionId): void
  resume?: () => void
}) {
  const recommended = missions[featuredEmployee.recommendedMissionId]

  return (
    <main className="view">
      <section className="stage-hero employee-banner training-ai-banner" aria-labelledby="sim-hub-title">
        <div className="employee-banner-copy">
          <span className="stage-badge">{status.live ? 'IA com Groq pronta' : 'Simulador de balcão'}</span>
          <h1 id="sim-hub-title">Treinamento com IA</h1>
          <p>Converse por voz ou texto em 3D e receba feedback educativo sobre cinco competências.</p>
          <div className="actions">
            <Button onClick={() => choose(featuredEmployee.recommendedMissionId)}>
              <Play size={17} fill="currentColor" /> Começar missão recomendada
            </Button>
            {resume && (
              <Button variant="secondary" className="button-on-dark" onClick={resume}>
                Retomar sessão
              </Button>
            )}
          </div>
        </div>
        <div className="recommended-box">
          <span className="quiet-label on-dark">Missão recomendada</span>
          <strong>{recommended.title}</strong>
          <p>{recommended.description}</p>
          <small><Clock3 size={13} /> {recommended.duration} min, voz ou texto</small>
        </div>
      </section>

      <section className="view-section" aria-labelledby="training-missions-title">
        <div className="section-intro">
          <div>
            <h2 id="training-missions-title">Escolha uma missão</h2>
            <p>Cada situação trabalha uma habilidade do dia a dia no balcão.</p>
          </div>
        </div>
        <div className="mission-grid">
          {missionIds.map(id => {
            const mission = missions[id]
            const { Icon, skill, tone } = missionVisuals[id]
            const action = baseActionPlan.find(item => item.missionId === id)
            const isRecommended = id === featuredEmployee.recommendedMissionId
            return (
              <button key={id} type="button" className={`mission-card ${tone}`} onClick={() => choose(id)}>
                <div className="mission-art">
                  <div className="mission-symbol"><Icon strokeWidth={1.55} size={27} /></div>
                  <span>{mission.topic}</span>
                  {isRecommended && <span className="mission-rec-badge">Recomendada</span>}
                  <Icon className="mission-watermark" strokeWidth={.7} aria-hidden="true" />
                </div>
                <div className="mission-main">
                  {action && <span className="quiet-label" style={{ marginBottom: 4 }}>{action.title}</span>}
                  <h3>{mission.title}</h3>
                  <p>{mission.description}</p>
                  <div className="mission-meta">
                    <span><Clock3 size={14} /> {mission.duration} min</span>
                    <span><ShieldCheck size={14} /> {skill}</span>
                    <span className="mission-play"><Play size={13} fill="currentColor" /></span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </section>
    </main>
  )
}
