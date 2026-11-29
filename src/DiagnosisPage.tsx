import { ArrowRight, Clock, Heart, MessageCircle, MessageSquareQuote, Quote, Search, Star, ThumbsUp, TrendingUp, Users } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useState } from 'react'
import type { SocialPlatform, SocialReview } from './consultancy'
import {
  businessProfile, diagnosisCompetencyGap, diagnosisFeedbackThemes, diagnosisHourlyFlow,
  diagnosisIssueMetrics, diagnosisIssues, diagnosisOpportunities, diagnosisReport,
  diagnosisSocialReviews, socialListeningQuery,
} from './consultancy'
import { CountUp, Reveal, SectionLabel } from './Editorial'
import { missionVisuals } from './Home'
import { Button } from './ui'

const missionImage = (id?: string) => (id ? `/scene-${id}.webp` : undefined)
const peakHours = new Set(['17h', '18h', '19h', '20h'])

/* ---------- página ---------- */

export function DiagnosisPage({ onNavigate }: { onNavigate(href: string): void }) {
  const ranked = [...diagnosisIssues].sort(
    (a, b) => diagnosisIssueMetrics[b.id].impact - diagnosisIssueMetrics[a.id].impact,
  )
  const [selectedId, setSelectedId] = useState(ranked[0].id)
  const selected = diagnosisIssues.find(issue => issue.id === selectedId) ?? ranked[0]
  const selectedMetric = diagnosisIssueMetrics[selected.id]

  const highPriority = diagnosisIssues.filter(issue => issue.priority === 'Alta').length
  const totalFeedback = diagnosisFeedbackThemes.reduce((sum, theme) => sum + theme.value, 0)
  const maxCustomers = Math.max(...diagnosisHourlyFlow.map(h => h.customers))
  const peak = diagnosisHourlyFlow.reduce((a, b) => (b.customers > a.customers ? b : a))
  const totalComplaints = diagnosisHourlyFlow.reduce((sum, h) => sum + h.complaints, 0)
  const peakComplaints = diagnosisHourlyFlow.filter(h => peakHours.has(h.hour)).reduce((sum, h) => sum + h.complaints, 0)
  const peakShare = Math.round((peakComplaints / totalComplaints) * 100)
  const topTheme = diagnosisFeedbackThemes[0]

  return (
    <main className="view diag">
      {/* ===== Cabeçalho editorial ===== */}
      <header className="diag-masthead">
        <div className="diag-masthead-bar">
          <h1>Diagnóstico do negócio</h1>
          <span>{businessProfile.name} · {diagnosisReport.dateLabel}</span>
        </div>

        <motion.div
          className="diag-headline-wrap"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: .5 }}
        >
          <p className="diag-kicker">{diagnosisReport.kicker}</p>
          <h2 className="diag-headline">{diagnosisReport.headline}</h2>
          <p className="diag-dek">{diagnosisReport.dek}</p>
          <div className="diag-byline">
            <span className="diag-avatar" aria-hidden="true">AP</span>
            <div>
              <strong>{businessProfile.consultantName}</strong>
              <span>{businessProfile.consultantRole} · leitura de 3 min</span>
            </div>
            <Button variant="secondary" className="diag-byline-cta" onClick={() => onNavigate('/gestor/plano')}>
              Ver plano de ação <ArrowRight size={15} />
            </Button>
          </div>
        </motion.div>
      </header>

      {/* ===== Figura de abertura ===== */}
      <Reveal as="figure" className="diag-hero-figure">
        <div className="diag-hero-media">
          <motion.img
            src="/scene-produto.webp"
            alt="Cena ilustrativa de atendimento no balcão de uma farmácia"
            initial={{ scale: 1.08 }}
            animate={{ scale: 1 }}
            transition={{ duration: 6, ease: 'easeOut' }}
          />
          <div className="diag-hero-shade" aria-hidden="true" />
          <motion.div
            className="diag-hero-stat"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: .5, duration: .5 }}
          >
            <strong><CountUp to={Math.round((topTheme.value / totalFeedback) * 100)} suffix="%" /></strong>
            <span>dos relatos negativos começam com um produto em falta</span>
          </motion.div>
        </div>
        <figcaption>
          <b>Figura 1</b> — Situação de produto indisponível, a mais citada nos relatos de clientes. Cena ilustrativa do simulador.
        </figcaption>
      </Reveal>

      {/* ===== Painel de números ===== */}
      <section className="diag-kpis" aria-label="Números do diagnóstico">
        {[
          { icon: <TrendingUp size={17} />, value: <CountUp to={diagnosisIssues.length} />, label: 'dificuldades mapeadas', note: `${highPriority} de prioridade alta` },
          { icon: <MessageSquareQuote size={17} />, value: <CountUp to={totalFeedback} />, label: 'relatos de clientes', note: `${topTheme.value} sobre produto em falta` },
          { icon: <Clock size={17} />, value: <CountUp to={peak.customers} />, label: `clientes/hora às ${peak.hour}`, note: 'pico entre 17h e 20h' },
          { icon: <Users size={17} />, value: <CountUp to={3} decimals={1} suffix=" / 5" />, label: 'nota média dos relatos', note: 'meta do ciclo: 4,0' },
        ].map((kpi, i) => (
          <Reveal as="div" className="diag-kpi" key={kpi.label} delay={i * .08}>
            <span className="diag-kpi-icon">{kpi.icon}</span>
            <strong>{kpi.value}</strong>
            <span className="diag-kpi-label">{kpi.label}</span>
            <small>{kpi.note}</small>
          </Reveal>
        ))}
      </section>

      {/* ===== Matéria de abertura ===== */}
      <Reveal className="diag-story">
        <div className="diag-story-text">
          <SectionLabel index="01">Contexto</SectionLabel>
          {diagnosisReport.lede.map((paragraph, i) => (
            <p key={i} className={i === 0 ? 'diag-dropcap' : undefined}>{paragraph}</p>
          ))}
          <dl className="diag-method">
            {diagnosisReport.method.map(item => (
              <div key={item.label}>
                <dt><CountUp to={item.value} /></dt>
                <dd>{item.label}</dd>
              </div>
            ))}
          </dl>
        </div>
        <blockquote className="diag-pullquote">
          <Quote size={30} aria-hidden="true" />
          <p>{diagnosisReport.pullQuote.text}</p>
          <cite>— {diagnosisReport.pullQuote.source}</cite>
        </blockquote>
      </Reveal>

      {/* ===== Gráfico: fluxo por hora ===== */}
      <Reveal className="diag-chart-block">
        <div className="diag-chart-head">
          <div>
            <SectionLabel index="02">Onde a pressão aperta</SectionLabel>
            <h3>Fluxo de clientes por hora e relatos negativos</h3>
          </div>
          <div className="diag-legend" aria-hidden="true">
            <span><i className="lg-bar" /> Clientes/hora</span>
            <span><i className="lg-dot" /> Relatos negativos</span>
          </div>
        </div>

        <div className="diag-hours" role="img" aria-label={`Fluxo por hora; pico às ${peak.hour} com ${peak.customers} clientes. ${peakShare}% dos relatos negativos entre 17h e 20h.`}>
          {diagnosisHourlyFlow.map((h, i) => (
            <div className={`diag-hour ${peakHours.has(h.hour) ? 'is-peak' : ''}`} key={h.hour}>
              <div className="diag-hour-track">
                <span className="diag-hour-complaints">
                  {Array.from({ length: h.complaints }).map((_, k) => <i key={k} />)}
                </span>
                <motion.span
                  className="diag-hour-bar"
                  initial={{ height: 0 }}
                  whileInView={{ height: `${(h.customers / maxCustomers) * 100}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: .7, delay: i * .04, ease: [.2, .7, .2, 1] }}
                >
                  <em>{h.customers}</em>
                </motion.span>
              </div>
              <small>{h.hour}</small>
            </div>
          ))}
        </div>

        <aside className="diag-insight">
          <strong><CountUp to={peakShare} suffix="%" /></strong>
          <p>dos relatos negativos acontecem entre <b>17h e 20h</b>, quando o fluxo dobra e a equipe tende a responder antes de escutar.</p>
        </aside>
      </Reveal>

      {/* ===== Escuta de redes sociais ===== */}
      <SocialListening />

      {/* ===== Dificuldades: lista ranqueada + detalhe ===== */}
      <Reveal className="diag-findings">
        <div className="diag-chart-head">
          <div>
            <SectionLabel index="03">As cinco dificuldades</SectionLabel>
            <h3>Ranking por índice de impacto na experiência</h3>
          </div>
          <span className="quiet-label">Selecione para ver evidência e impacto</span>
        </div>

        <div className="diag-findings-grid">
          <ol className="diag-rank">
            {ranked.map((issue, i) => {
              const metric = diagnosisIssueMetrics[issue.id]
              const active = issue.id === selected.id
              return (
                <li key={issue.id}>
                  <button
                    type="button"
                    className={`diag-rank-item ${active ? 'active' : ''}`}
                    aria-pressed={active}
                    onClick={() => setSelectedId(issue.id)}
                  >
                    <span className="diag-rank-num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="diag-rank-body">
                      <strong>{issue.title}</strong>
                      <span className="diag-rank-meter">
                        <motion.i
                          initial={{ width: 0 }}
                          whileInView={{ width: `${metric.impact}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: .8, delay: .1 + i * .08 }}
                        />
                      </span>
                    </span>
                    <span className="diag-rank-score">{metric.impact}</span>
                  </button>
                </li>
              )
            })}
          </ol>

          <motion.article
            key={selected.id}
            className="diag-detail"
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: .35 }}
          >
            {missionImage(selected.missionId) ? (
              <div className="diag-detail-media">
                <img src={missionImage(selected.missionId)} alt="" />
                <span className={`pill ${selected.priority === 'Alta' ? 'pill-strong' : ''}`}>Prioridade {selected.priority.toLowerCase()}</span>
              </div>
            ) : (
              <div className="diag-detail-media diag-detail-media-empty">
                <span className="diag-detail-big">{selectedMetric.impact}</span>
                <span className={`pill ${selected.priority === 'Alta' ? 'pill-strong' : ''}`}>Prioridade {selected.priority.toLowerCase()}</span>
              </div>
            )}
            <div className="diag-detail-body">
              <h4>{selectedMetric.headline}</h4>
              <p className="diag-detail-summary">{selected.summary}</p>
              <div className="diag-detail-stats">
                <div><strong>{selectedMetric.impact}</strong><span>índice de impacto</span></div>
                <div><strong>{selectedMetric.mentions}</strong><span>citações em relatos e entrevistas</span></div>
              </div>
              <div className="diag-detail-pair">
                <div>
                  <small>Evidência observada</small>
                  <p>{selected.evidence}</p>
                </div>
                <div>
                  <small>Impacto potencial</small>
                  <p>{selected.potentialImpact}</p>
                </div>
              </div>
              <div className="diag-chips">
                {selected.competencies.map(c => <span key={c}>{c}</span>)}
                {selected.missionId && (
                  <span className="diag-chip-mission">
                    Missão no simulador · {missionVisuals[selected.missionId].skill}
                  </span>
                )}
              </div>
            </div>
          </motion.article>
        </div>
      </Reveal>

      {/* ===== Dois gráficos lado a lado ===== */}
      <div className="diag-duo">
        <Reveal className="diag-card">
          <SectionLabel index="04">Competências</SectionLabel>
          <h3>Nível observado × meta do ciclo</h3>
          <ul className="diag-gap">
            {diagnosisCompetencyGap.map((item, i) => (
              <li key={item.name}>
                <div className="diag-gap-head">
                  <span>{item.name}</span>
                  <b>{item.current.toLocaleString('pt-BR')} → {item.target.toLocaleString('pt-BR')}</b>
                </div>
                <div className="diag-gap-track">
                  <motion.span
                    className="diag-gap-range"
                    style={{ left: `${(item.current / 5) * 100}%` }}
                    initial={{ width: 0 }}
                    whileInView={{ width: `${((item.target - item.current) / 5) * 100}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: .7, delay: .2 + i * .08 }}
                  />
                  <span className="diag-gap-now" style={{ left: `${(item.current / 5) * 100}%` }} />
                  <span className="diag-gap-goal" style={{ left: `${(item.target / 5) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <div className="diag-legend diag-legend-inline" aria-hidden="true">
            <span><i className="lg-now" /> Hoje</span>
            <span><i className="lg-goal" /> Meta</span>
            <span>Escala 0–5</span>
          </div>
        </Reveal>

        <Reveal className="diag-card" delay={.1}>
          <SectionLabel index="05">Voz do cliente</SectionLabel>
          <h3>Do que falam os {totalFeedback} relatos</h3>
          <Donut total={totalFeedback} />
        </Reveal>
      </div>

      {/* ===== Recomendações ===== */}
      <Reveal className="diag-recs">
        <SectionLabel index="06">O que recomendamos</SectionLabel>
        <div className="diag-recs-grid">
          {diagnosisOpportunities.map((item, i) => (
            <motion.div
              className="diag-rec"
              key={item}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * .08, duration: .45 }}
            >
              <span>{String(i + 1).padStart(2, '0')}</span>
              <p>{item}</p>
            </motion.div>
          ))}
        </div>
      </Reveal>

      {/* ===== Análise final ===== */}
      <Reveal as="aside" className="diag-verdict">
        <p className="diag-kicker on-dark">Análise da consultora</p>
        <p className="diag-verdict-text">{diagnosisReport.analysis}</p>
        <div className="diag-verdict-foot">
          <span>{businessProfile.consultantName} · {businessProfile.cycleLabel}</span>
          <Button onClick={() => onNavigate('/gestor/plano')}>
            Transformar em plano de ação <ArrowRight size={15} />
          </Button>
        </div>
      </Reveal>

      <p className="diag-disclaimer">{businessProfile.demoDisclaimer}</p>
    </main>
  )
}

/* ---------- Gráfico de rosca (SVG) ---------- */

function Donut({ total }: { total: number }) {
  const radius = 54
  const circumference = 2 * Math.PI * radius
  let offset = 0
  return (
    <div className="diag-donut">
      <svg viewBox="0 0 140 140" role="img" aria-label="Distribuição dos relatos por tema">
        <circle cx="70" cy="70" r={radius} className="donut-bg" />
        {diagnosisFeedbackThemes.map((theme, i) => {
          const length = (theme.value / total) * circumference
          const segment = (
            <motion.circle
              key={theme.label}
              cx="70" cy="70" r={radius}
              className={`donut-seg tone-${theme.tone}`}
              strokeDashoffset={-offset}
              initial={{ strokeDasharray: `0 ${circumference}` }}
              whileInView={{ strokeDasharray: `${length} ${circumference - length}` }}
              viewport={{ once: true }}
              transition={{ duration: .6, delay: .15 + i * .12 }}
            />
          )
          offset += length
          return segment
        })}
        <text x="70" y="66" textAnchor="middle" className="donut-total">{total}</text>
        <text x="70" y="84" textAnchor="middle" className="donut-caption">relatos</text>
      </svg>
      <ul className="diag-donut-legend">
        {diagnosisFeedbackThemes.map(theme => (
          <li key={theme.label}>
            <i className={`tone-${theme.tone}`} />
            <span>{theme.label}</span>
            <b>{Math.round((theme.value / total) * 100)}%</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------- Escuta de redes: recortes de comentários ---------- */

const platformMeta: Record<SocialPlatform, { label: string }> = {
  instagram: { label: 'Instagram' },
  google: { label: 'Google' },
  facebook: { label: 'Facebook' },
}

function PlatformLogo({ platform, size = 18 }: { platform: SocialPlatform; size?: number }) {
  const gradId = useId()
  if (platform === 'instagram') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#f9ce34" /><stop offset=".5" stopColor="#ee2a7b" /><stop offset="1" stopColor="#6228d7" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="20" height="20" rx="6" fill={`url(#${gradId})`} />
        <circle cx="12" cy="12" r="4.3" fill="none" stroke="#fff" strokeWidth="2" />
        <circle cx="17.3" cy="6.7" r="1.3" fill="#fff" />
      </svg>
    )
  }
  if (platform === 'facebook') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="#1877f2" />
        <path d="M13.4 19v-6h2l.3-2.4h-2.3V9.1c0-.7.2-1.2 1.2-1.2h1.2V5.8c-.2 0-1-.1-1.8-.1-1.8 0-3 1.1-3 3.1v1.8H9V13h2v6h2.4Z" fill="#fff" />
      </svg>
    )
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z" fill="#4285f4" />
      <path d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z" fill="#34a853" />
      <path d="M6.4 14a6 6 0 0 1 0-3.9V7.4H3.1a10 10 0 0 0 0 9.1L6.4 14Z" fill="#fbbc05" />
      <path d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4l3.3 2.6C7.2 7.7 9.4 5.9 12 5.9Z" fill="#ea4335" />
    </svg>
  )
}

function ReviewClip({ review, index }: { review: SocialReview; index: number }) {
  const tilt = [-1.6, 1.1, -.6, 1.5, -1.2, .8][index % 6]
  const initials = review.author.replace('@', '').split(/[\s.]/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('')

  return (
    <motion.article
      layout
      className={`clip clip-${review.platform}`}
      style={{ rotate: tilt }}
      initial={{ opacity: 0, y: 24, scale: .96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: .94 }}
      whileHover={{ rotate: 0, y: -4, scale: 1.02 }}
      transition={{ duration: .35, delay: index * .05 }}
    >
      <span className="clip-tape" aria-hidden="true" />

      <header className="clip-head">
        <span className="clip-avatar" aria-hidden="true">{initials}</span>
        <div className="clip-who">
          <strong>{review.handle ?? review.author}</strong>
          <span>{review.timeAgo}</span>
        </div>
        <span className="clip-platform" title={platformMeta[review.platform].label}>
          <PlatformLogo platform={review.platform} />
        </span>
      </header>

      {review.platform === 'google' && review.rating !== undefined && (
        <div className="clip-stars" aria-label={`${review.rating} de 5 estrelas`}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} size={14} fill={i < review.rating! ? '#fbbc04' : 'none'} stroke={i < review.rating! ? '#fbbc04' : '#c9cfc6'} />
          ))}
        </div>
      )}

      <p className="clip-text">{review.text}</p>

      {review.replyFromStore && (
        <div className="clip-reply">
          <small>Resposta do proprietário</small>
          <p>{review.replyFromStore}</p>
        </div>
      )}

      <footer className="clip-foot">
        {review.platform === 'instagram' && <span><Heart size={14} /> {review.likes}</span>}
        {review.platform === 'facebook' && <span><ThumbsUp size={14} /> {review.likes} · Curtir · Responder</span>}
        {review.platform === 'google' && <span><ThumbsUp size={14} /> Útil ({review.likes})</span>}
        <span className={`clip-tag clip-tag-${review.sentiment}`}>{review.theme}</span>
      </footer>
    </motion.article>
  )
}

function SocialListening() {
  const [filter, setFilter] = useState<SocialPlatform | 'all'>('all')
  const visible = diagnosisSocialReviews.filter(r => filter === 'all' || r.platform === filter)
  const counts = {
    negativo: diagnosisSocialReviews.filter(r => r.sentiment === 'negativo').length,
    neutro: diagnosisSocialReviews.filter(r => r.sentiment === 'neutro').length,
    positivo: diagnosisSocialReviews.filter(r => r.sentiment === 'positivo').length,
  }
  const total = diagnosisSocialReviews.length
  const googleRatings = diagnosisSocialReviews.filter(r => r.rating !== undefined).map(r => r.rating!)
  const googleAvg = googleRatings.reduce((a, b) => a + b, 0) / googleRatings.length

  return (
    <Reveal className="social">
      <div className="diag-chart-head">
        <div>
          <SectionLabel index="02b">O que dizem nas redes</SectionLabel>
          <h3>Recortes de avaliações públicas sobre a loja</h3>
        </div>
        <span className="quiet-label">Comentários públicos coletados durante o diagnóstico</span>
      </div>

      <div className="social-console">
        <div className="social-search" role="search">
          <Search size={17} aria-hidden="true" />
          <span className="social-query">{socialListeningQuery}</span>
          <span className="social-live"><i /> {total} menções · últimos 60 dias</span>
        </div>

        <div className="social-toolbar">
          <div className="social-filters" role="group" aria-label="Filtrar por rede">
            {(['all', 'instagram', 'google', 'facebook'] as const).map(key => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                className={filter === key ? 'active' : ''}
                onClick={() => setFilter(key)}
              >
                {key === 'all' ? <MessageCircle size={15} /> : <PlatformLogo platform={key} size={15} />}
                {key === 'all' ? 'Todas' : platformMeta[key].label}
                <b>{key === 'all' ? total : diagnosisSocialReviews.filter(r => r.platform === key).length}</b>
              </button>
            ))}
          </div>

          <div className="social-sentiment" aria-label="Sentimento das menções">
            <div className="social-sentiment-bar">
              <span className="s-neg" style={{ flex: counts.negativo }} />
              <span className="s-neu" style={{ flex: counts.neutro }} />
              <span className="s-pos" style={{ flex: counts.positivo }} />
            </div>
            <small>
              <b>{Math.round((counts.negativo / total) * 100)}%</b> negativas · Google {googleAvg.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ★
            </small>
          </div>
        </div>
      </div>

      <div className="clip-board">
        <AnimatePresence mode="popLayout">
          {visible.map((review, i) => <ReviewClip key={review.id} review={review} index={i} />)}
        </AnimatePresence>
      </div>

      <aside className="diag-insight social-insight">
        <strong>{counts.negativo + counts.neutro}/{total}</strong>
        <p>menções críticas repetem os mesmos temas do balcão: <b>produto em falta</b>, <b>fila sem aviso</b> e <b>dúvida técnica sem explicação</b>. A cordialidade, por outro lado, é o ponto mais elogiado.</p>
      </aside>
    </Reveal>
  )
}
