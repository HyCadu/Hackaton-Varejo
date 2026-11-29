import { AudioLines, Clock3, Headphones, MessageCircle, PackageSearch, Pill, Play, ShieldCheck, TimerReset, UserRound } from 'lucide-react'
import { motion } from 'motion/react'
import { missionIds } from '../shared/domain'
import type { MissionId } from '../shared/domain'
import { missions } from '../shared/missions'
import { Button } from './ui'

export const missionVisuals = {
  produto: { Icon: PackageSearch, skill: 'Resolução de problemas', tone: 'mint' },
  especialista: { Icon: Pill, skill: 'Responsabilidade', tone: 'lilac' },
  pressao: { Icon: TimerReset, skill: 'Empatia', tone: 'amber' },
}

export function Home({ choose, browse, resume, trainingPage }: {
  choose(id: MissionId): void; browse(): void; resume?: () => void; trainingPage: boolean;
}) {
  return <main className="shell home">
    {!trainingPage && <section className="hero" aria-labelledby="hero-title">
      <div className="stage-visual hero-art" aria-hidden="true"><img src="/scene-produto.webp" alt="" fetchPriority="high" /></div>
      <div className="hero-overlay" />
      <div className="hero-content">
        <span className="hero-label"><span /> SIMULADOR DE ATENDIMENTO</span>
        <h1 id="hero-title">O próximo cliente<br /><em>é virtual.</em></h1>
        <p>Pratique situações reais de atendimento em uma farmácia virtual e receba feedback sobre suas respostas.</p>
        <Button onClick={browse}><Play size={19} fill="currentColor" /> Começar treinamento</Button>
      </div>
      <div className="hero-caption"><Headphones size={16} /> Balcão virtual <i /> Farmácia</div>
    </section>}

    <section className="missions-section" id="missoes" aria-labelledby="mission-heading">
      <div className="section-intro">
        <div>
          <h2 id="mission-heading" className={trainingPage ? 'page-title' : ''}>Escolha sua missão.</h2>
          <p>Cada situação trabalha uma habilidade do dia a dia no balcão.</p>
        </div>
        {resume && <Button variant="secondary" onClick={resume}><Play size={16} /> Retomar missão</Button>}
      </div>
      <div className="mission-grid">
        {missionIds.map((id, index) => {
          const mission = missions[id]
          const { Icon, skill, tone } = missionVisuals[id]
          return <motion.button key={id} type="button" className={`mission-card ${tone}`} onClick={() => choose(id)}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .05 + index * .06 }}>
            <div className="mission-art">
              <div className="mission-symbol"><Icon strokeWidth={1.55} size={29} /></div>
              <span>{mission.topic}</span>
              <Icon className="mission-watermark" strokeWidth={.7} aria-hidden="true" />
            </div>
            <div className="mission-main">
              <h3>{mission.title}</h3>
              <p>{mission.description}</p>
              <div className="mission-meta">
                <span><Clock3 size={15} /> 3 min</span><span><ShieldCheck size={15} /> {skill}</span>
                <span className="mission-play"><Play size={14} fill="currentColor" /></span>
              </div>
            </div>
          </motion.button>
        })}
      </div>
    </section>

    <section className="practice-strip" aria-label="Como funciona">
      <div><span><AudioLines size={20} /></span><div><strong>Converse</strong><p>Responda por voz ou texto.</p></div></div>
      <div><span><MessageCircle size={20} /></span><div><strong>Receba feedback</strong><p>Veja cinco competências na prática.</p></div></div>
      <div><span><UserRound size={20} /></span><div><strong>Pratique de novo</strong><p>Experimente outra forma de responder.</p></div></div>
    </section>
  </main>
}
