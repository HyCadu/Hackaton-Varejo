import { BookOpen, CheckCircle2, Clipboard, Flag, Layers, LockKeyhole, MessageSquareText, QrCode, RefreshCw } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState } from 'react'
import { missionIds } from '../shared/domain'
import type { ManagerOverview, MissionId } from '../shared/domain'
import { missions } from '../shared/missions'
import { api, demoOverview, feedbackLink } from './data'
import type { ApiStatus } from './data'
import { missionVisuals } from './Home'
import { Modal } from './TrainingViews'
import { Button } from './ui'

const formatDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })
const observed: Record<MissionId, string> = {
  produto: 'Clientes precisam de orientação quando um produto está em falta.',
  especialista: 'Clientes precisam de um encaminhamento claro para dúvidas técnicas.',
  pressao: 'Clientes querem entender o que acontece durante a espera.',
}

export function Manager({ status, choose }: { status: ApiStatus; choose(id: MissionId): void }) {
  const [mode, setMode] = useState<'demo' | 'live'>('demo')
  const [demo, setDemo] = useState(demoOverview)
  const [live, setLive] = useState<ManagerOverview>()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showQr, setShowQr] = useState(false)
  const [copied, setCopied] = useState(false)
  const data = mode === 'demo' ? demo : live
  const link = feedbackLink(status.publicUrl, mode === 'demo')

  useEffect(() => {
    const refresh = () => setDemo(demoOverview())
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])

  async function refresh() {
    if (mode === 'demo') { setDemo(demoOverview()); return }
    setBusy(true); setError('')
    try { setLive(await api<ManagerOverview>('/manager/overview', { secret: code.trim() })) }
    catch (err) { setError(err instanceof Error ? err.message : 'O painel está indisponível.') }
    finally { setBusy(false) }
  }
  const topics = data && Object.entries(data.feedback.reduce<Record<string, number>>((counts, item) => {
    counts[item.category] = (counts[item.category] || 0) + 1
    return counts
  }, {})).sort((a, b) => b[1] - a[1])

  return <main className="shell manager">
    <header className="page-heading manager-heading">
      <div><p className="eyebrow">Capacitação da equipe</p><h1>Painel do gestor</h1>
        <p>{data?.business.name ?? status.business} {mode === 'demo' ? '· Estabelecimento fictício' : '· Dados de treinamento'}</p></div>
      <div className="actions">
        {mode === 'live' && data && <Button variant="ghost" onClick={() => { setCode(''); setLive(undefined) }}><LockKeyhole size={16} /> Bloquear painel</Button>}
        <Button variant="secondary" onClick={() => { setCopied(false); setShowQr(true) }}><QrCode size={18} /> Formulário e QR Code</Button>
      </div>
    </header>
    <div className="manager-switch" aria-label="Modo do painel">
      <button className={mode === 'demo' ? 'selected' : ''} aria-pressed={mode === 'demo'} onClick={() => { setMode('demo'); setError('') }}>Demonstração</button>
      <button className={mode === 'live' ? 'selected' : ''} aria-pressed={mode === 'live'} onClick={() => { setMode('live'); setError('') }}>Painel real</button>
    </div>
    {mode === 'demo' && <p className="small-note demo-banner">Dados fictícios identificados. As práticas e os relatos enviados neste navegador também aparecem aqui.</p>}
    {!data && <section className="panel manager-login">
      <div className="panel-icon"><LockKeyhole size={21} /></div>
      <h2>Acesso do gestor</h2>
      {status.live ? <form onSubmit={event => { event.preventDefault(); void refresh() }}>
        <label className="field">Código do gestor<input value={code} type="password" required maxLength={200} onChange={event => setCode(event.target.value)} autoComplete="off" /></label>
        {error && <p className="inline-error" role="alert">{error}</p>}
        <Button type="submit" disabled={busy}>{busy ? 'Verificando…' : 'Acessar painel'}</Button>
      </form> : <p>O painel real será habilitado com a configuração do servidor e dos códigos de acesso.</p>}
    </section>}
    {data && <>
      <div className="metric-grid">
        {[
          { name: 'Feedbacks recebidos', value: data.feedback.length, Icon: MessageSquareText },
          { name: 'Missões realizadas', value: new Set(data.sessions.map(session => session.missionId)).size, Icon: Flag },
          { name: 'Treinamentos concluídos', value: data.sessions.length, Icon: CheckCircle2 },
          { name: 'Competências praticadas', value: data.sessions.length ? 5 : 0, Icon: Layers },
        ].map(({ name, value, Icon }) => <article className="panel metric" key={name}><span className="panel-icon"><Icon size={19} /></span><strong>{value}</strong><span>{name}</span></article>)}
      </div>
      {topics && topics.length > 0 && <section className="panel themes">
        <h2>Temas mais recorrentes</h2><div className="themes-list">{topics.map(([topic, count]) => <span key={topic}>{topic} <strong>{count}</strong></span>)}</div>
      </section>}
      <div className="section-intro manager-section"><div><h2>Do feedback ao treinamento</h2><p>Relacione os temas dos clientes com situações para praticar no balcão.</p></div>
        <Button variant="secondary" disabled={busy} onClick={() => void refresh()}><RefreshCw size={16} /> {busy ? 'Atualizando…' : 'Atualizar'}</Button>
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <div className="manager-recs">
        {missionIds.map(id => {
          const mission = missions[id]
          const { Icon, skill, tone } = missionVisuals[id]
          const matching = data.feedback.filter(item => item.missionId === id)
          const sessions = data.sessions.filter(session => session.missionId === id)
          const sample = matching.find(entry => entry.improvement || entry.suggestion)
          const displaySample = sample?.improvement || sample?.suggestion
          const average = sessions.length ? Math.round(sessions.reduce((sum, session) => sum + session.score, 0) / sessions.length) : 0
          return <article className="panel rec-card" key={id}>
            <div className="rec-head"><span className={`brief-icon ${tone}`}><Icon size={21} /></span><div><p className="eyebrow">{mission.topic}</p><h3>{mission.title}</h3></div></div>
            <p>{matching.length ? observed[id] : 'Ainda não há relatos associados a este tema.'}</p>
            {displaySample && <blockquote>“{displaySample}”<small>{sample?.demoSeed ? 'Relato fictício' : sample?.mode === 'demo' ? 'Relato local da demonstração' : 'Relato anônimo'}</small></blockquote>}
            <div className="rec-stats"><span>{skill}</span><span>{sessions.length} {sessions.length === 1 ? 'sessão' : 'sessões'}{sessions.length > 0 && ` · média ${average}/100`}</span></div>
            <p>{mission.guidance}</p>
            <Button variant="secondary" onClick={() => choose(id)}><BookOpen size={16} /> Ver missão</Button>
          </article>
        })}
      </div>
      <section className="panel session-list">
        <h2>Resultados das sessões</h2><p>As notas descrevem a prática no simulador.</p>
        {data.sessions.length ? <ul>{data.sessions.slice(0, 20).map(session => <li key={session.id}>
          <span><strong>{missions[session.missionId].title}</strong><small>{formatDate.format(session.date)} · {session.demoSeed ? 'Sessão fictícia' : session.mode === 'demo' ? 'Prática demonstrativa' : 'Sessão com Groq'}</small></span>
          <b>{session.score}<small>/100</small></b>
        </li>)}</ul> : <p>Ainda não há uma sessão concluída.</p>}
      </section>
    </>}
    {showQr && <Modal label="Compartilhar formulário" close={() => setShowQr(false)}>
      <span className="brief-icon mint"><QrCode size={24} /></span><h2>Formulário de atendimento</h2>
      {link ? <>
        <p>Compartilhe o link ou peça para o cliente escanear o código com a câmera.</p>
        {/\/\/(?:localhost|127\.0\.0\.1)(?::|\/)/.test(link) && <p className="small-note">Este link é local. Configure o endereço público para compartilhar com outros aparelhos.</p>}
        <div className="qr"><QRCodeSVG value={mode === 'live' ? `${link}?real=1` : link} size={168} marginSize={3} title="QR Code do formulário do cliente" /></div>
        <label className="field">Link do formulário<input value={mode === 'live' ? `${link}?real=1` : link} readOnly onFocus={event => event.currentTarget.select()} /></label>
        <Button variant="secondary" onClick={async () => {
          try { await navigator.clipboard.writeText(mode === 'live' ? `${link}?real=1` : link); setCopied(true) }
          catch { setCopied(false) }
        }}><Clipboard size={17} /> {copied ? 'Link copiado' : 'Copiar link'}</Button>
      </> : <p>Configure o endereço HTTPS da versão web para gerar um link público.</p>}
    </Modal>}
  </main>
}
