import { AudioLines, BookOpen, Check, ChevronDown, CircleStop, Clock3, GraduationCap, Keyboard, Lightbulb, LoaderCircle, Mic, ShieldAlert, Volume2, VolumeX, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { competencies, maxTurns, participantTurns } from '../shared/domain'
import type { MissionId, Mode } from '../shared/domain'
import { missions } from '../shared/missions'
import { safetyMessages } from '../shared/safety'
import { recordSpeech } from './audio'
import type { ApiStatus } from './data'
import { missionVisuals } from './Home'
import { Stage } from './scene/Stage'
import type { CharacterState } from './scene/Scene'
import { useTraining } from './training'
import type { Phase } from './training'
import { Button } from './ui'

export function Modal({ children, label, close }: { children: ReactNode; label: string; close(): void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="modal" aria-label={label} onCancel={event => { event.preventDefault(); close() }}
    onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div className="modal-content">
      <Button className="modal-close icon-button" variant="ghost" aria-label="Fechar" onClick={close}><X size={21} /></Button>
      {children}
    </div>
  </dialog>
}

export function Briefing({ id, status, close, onStart, onResume }: {
  id: MissionId; status: ApiStatus; close(): void; onStart(): void; onResume(): void;
}) {
  const mission = missions[id]
  const { Icon, tone } = missionVisuals[id]
  const [mode, setMode] = useState<Mode>(status.live ? 'live' : 'demo')
  const [code, setCode] = useState('')
  const [confirmReplace, setConfirmReplace] = useState(false)
  const { phase, error, session, start, discard } = useTraining()
  const [submitting, setSubmitting] = useState(false)
  const busy = phase === 'preparing' || submitting
  const active = session?.status === 'active'
  async function launch(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    try {
      if (active && !confirmReplace) { setConfirmReplace(true); return }
      if (active && !(await discard())) return
      if (await start(id, mode, code.trim())) onStart()
    } finally { setSubmitting(false) }
  }
  return <Modal label="Preparar missão" close={() => { if (!busy) close() }}>
    <span className={`brief-icon ${tone}`}><Icon size={28} /></span>
    <p className="eyebrow">{mission.topic} <span>·</span> {mission.duration} min</p>
    <h2>{mission.title}</h2>
    <p>{mission.scenario}</p>
    <ul className="objectives">{mission.objectives.map(item => <li key={item}><Check size={17} /> {item}</li>)}</ul>
    <form onSubmit={launch} className="brief-form">
      {status.live ? <fieldset className="mode-options">
        <legend>Modo de treinamento</legend>
        <label><input type="radio" name="mode" checked={mode === 'live'} onChange={() => setMode('live')} /> IA com Groq</label>
        <label><input type="radio" name="mode" checked={mode === 'demo'} onChange={() => setMode('demo')} /> Demonstração</label>
      </fieldset> : <div className="small-note"><CircleDot /> Demonstração disponível. IA aguardando configuração.</div>}
      {mode === 'live'
        ? <><label className="field">Código de treinamento<input required type="password" value={code} onChange={e => setCode(e.target.value)} maxLength={200} autoComplete="off" /></label>
          <p className="fineprint">Áudio e respostas são enviados à Groq para transcrição, conversa e avaliação. Evite nomes e dados de saúde. A conversa fica no servidor por até 7 dias.</p></>
        : <p className="fineprint">A demonstração usa falas roteirizadas e uma pontuação por critérios de exemplo. Responda por texto.</p>}
      {confirmReplace && <p className="inline-error" role="alert">Há uma missão em andamento. Iniciar outra descarta essa prática.</p>}
      {error && <p className="inline-error" role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? <><LoaderCircle className="spin" size={18} /> Preparando missão</> : confirmReplace ? 'Descartar e iniciar' : 'Iniciar missão'}</Button>
      {active && <Button variant="secondary" onClick={onResume} disabled={busy}>Retomar missão atual</Button>}
    </form>
  </Modal>
}

function CircleDot() { return <span className="status-dot" aria-hidden="true" /> }

const statusLabels: Record<Phase, string> = {
  preparing: 'Preparando missão', speaking: 'Cliente falando', waiting: 'Aguardando sua resposta',
  permission: 'Aguardando acesso ao microfone', recording: 'Gravando sua resposta',
  transcribing: 'Transcrevendo áudio', review: 'Revise sua resposta', thinking: 'Cliente pensando',
  evaluating: 'Avaliando resultado', finished: 'Conversa encerrada',
}
function avatarState(phase: Phase): CharacterState {
  if (phase === 'speaking') return 'speaking'
  if (phase === 'thinking' || phase === 'transcribing') return 'thinking'
  if (phase === 'recording' || phase === 'review' || phase === 'waiting') return 'listening'
  return 'idle'
}
const loadingPhases = ['preparing', 'transcribing', 'thinking', 'evaluating']
const restrictedPhases = [...loadingPhases, 'permission', 'recording']

export function Simulation({ back, openResult }: { back(): void; openResult(): void }) {
  const training = useTraining()
  const { session, phase, draft, error, audioError, recovering, speak, stopSpeech, send, finish, transcribe } = training
  const [now, setNow] = useState(Date.now)
  const [showText, setShowText] = useState(session?.mode === 'demo')
  const [showExit, setShowExit] = useState(false)
  const [exiting, setExiting] = useState(false)
  const recorder = useRef<Awaited<ReturnType<typeof recordSpeech>> | null>(null)
  const microphoneAttempt = useRef(0)
  const microphoneStart = useRef(0)
  const autoEnd = useRef(false)
  const remaining = session ? Math.max(0, Math.ceil((session.deadline - now) / 1000)) : 0
  const busy = restrictedPhases.includes(phase)
  const count = session ? participantTurns(session).length : 0
  const active = session?.status === 'active'
  const update = useTraining.setState

  function cancelRecording() {
    microphoneAttempt.current++
    recorder.current?.cancel()
    recorder.current = null
    if (['permission', 'recording'].includes(useTraining.getState().phase)) update({ phase: 'waiting' })
  }
  useEffect(() => {
    const clock = window.setInterval(() => setNow(Date.now()), 250)
    return () => { window.clearInterval(clock); cancelRecording(); stopSpeech() }
  }, [stopSpeech])
  useEffect(() => {
    if (session?.evaluation) openResult()
  }, [session?.evaluation, openResult])
  useEffect(() => {
    if (active && remaining === 0 && !loadingPhases.includes(phase) && !autoEnd.current) {
      autoEnd.current = true
      cancelRecording()
      void finish()
    }
  }, [active, remaining, phase, finish])

  if (recovering) return <main className="shell centered"><LoaderCircle className="spin" /> Recuperando missão…</main>
  if (!session) return <main className="shell centered"><h1>Retome sua prática</h1><p>{error || 'Escolha uma missão para começar.'}</p>
    <div className="actions">{error && <Button onClick={() => void training.restore()}>Tentar reconectar</Button>}<Button variant={error ? 'secondary' : 'primary'} onClick={back}>Voltar às missões</Button></div>
  </main>

  const mission = missions[session.missionId]
  const latest = session.turns.findLast(turn => turn.role === 'client')
  const safety = session.safetyFlags[0]
  const duration = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`
  const micSeconds = Math.max(0, Math.floor((now - microphoneStart.current) / 1000))
  async function toggleMicrophone() {
    if (phase === 'recording') { recorder.current?.stop(); return }
    if (!active || busy) return
    stopSpeech()
    const attempt = ++microphoneAttempt.current
    update({ phase: 'permission', error: '', audioError: '', announcement: undefined })
    try {
      const handle = await recordSpeech(blob => {
        recorder.current = null
        if (microphoneAttempt.current !== attempt) return
        setShowText(true)
        void transcribe(blob)
      }, message => {
        if (microphoneAttempt.current !== attempt) return
        recorder.current = null
        update({ phase: 'waiting', error: message })
        setShowText(true)
      })
      if (microphoneAttempt.current !== attempt) { handle.cancel(); return }
      recorder.current = handle
      microphoneStart.current = Date.now()
      update({ phase: 'recording' })
    } catch (error) {
      if (microphoneAttempt.current !== attempt) return
      setShowText(true)
      update({ phase: 'waiting', error: error instanceof DOMException
        ? 'O microfone não está acessível. Verifique as permissões ou digite sua resposta.'
        : error instanceof Error ? error.message : 'O microfone falhou. Você pode responder por texto.' })
    }
  }

  return <main className="shell simulation">
    <header className="page-heading sim-heading">
      <div><p className="eyebrow">{mission.topic}</p><h1>{mission.title}</h1></div>
      <div className="sim-tools">
        <span className={`timer ${remaining <= 20 && active ? 'urgent' : ''}`}><Clock3 size={17} /> {duration}</span>
        <Button variant="secondary" onClick={() => setShowExit(true)} disabled={loadingPhases.includes(phase)}><X size={16} /> Sair</Button>
      </div>
    </header>
    <div className="sim-layout">
      <article className="sim-main">
        <div className="simulation-stage">
          <Stage mission={mission.id} state={avatarState(phase)} emotion={session.emotion} />
          <div className="stage-top"><span><span className="status-dot" /> Balcão virtual</span><span>{session.mode === 'demo' ? 'Demo roteirizada' : 'IA com Groq'}</span></div>
          <div className="stage-bottom">
            <div className="speech-panel">
              <div className="speech-head"><strong>{safety ? 'Segurança da missão' : <>{mission.client} <small>· Cliente</small></>}</strong>
                {!safety && <button aria-label={phase === 'speaking' ? 'Parar fala' : 'Repetir fala'} disabled={busy} onClick={() => phase === 'speaking' ? stopSpeech() : void speak()}>
                  {phase === 'speaking' ? <VolumeX size={19} /> : <Volume2 size={19} />}
                </button>}
              </div>
              <p>{safety ? safetyMessages[safety] : latest?.text}</p>
            </div>
          </div>
        </div>
        <section className="interaction" aria-label="Responder ao cliente">
          <div className="turn-progress">
            <div className="turn-track" aria-label={`${count} de até ${maxTurns} respostas`}>{Array.from({ length: maxTurns }, (_, i) => <i key={i} className={i < count ? 'done' : ''} />)}</div>
            <span>{count}/{maxTurns} respostas</span>
          </div>
          <p className={`phase phase-${phase}`} aria-live="polite">
            {loadingPhases.includes(phase) ? <LoaderCircle size={17} className="spin" /> : phase === 'recording' ? <span className="record-dot" /> : <AudioLines size={17} />}
            {statusLabels[phase]} {phase === 'recording' && `· ${micSeconds}s`}
          </p>
          {audioError && <p className="fineprint" role="status">{audioError}</p>}
          {error && <p className="inline-error" role="alert">{error}</p>}
          {training.announcement && <span className="sr-only" role="status">{training.announcement}</span>}
          {active && session.mode === 'live' && <div className="mic-actions">
            <Button className={`mic-button ${phase === 'recording' ? 'mic-active' : ''}`} disabled={busy && phase !== 'recording'} onClick={() => void toggleMicrophone()}
              aria-label={phase === 'recording' ? 'Finalizar gravação' : 'Gravar resposta'}>
              {phase === 'recording' ? <CircleStop size={24} /> : <Mic size={24} />}
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => { stopSpeech(); setShowText(value => !value) }}><Keyboard size={18} /> {showText ? 'Ocultar texto' : 'Digitar resposta'}</Button>
            {phase === 'permission' && <Button variant="ghost" onClick={() => { cancelRecording(); setShowText(true) }}>Usar texto</Button>}
          </div>}
          {active && (showText || session.mode === 'demo') && <form className="response-form" onSubmit={event => { event.preventDefault(); void send() }}>
            <label className="field">{phase === 'review' ? 'Revise sua resposta' : 'Sua resposta'}<textarea
              maxLength={850} rows={3} value={draft} onFocus={stopSpeech} onChange={event => update({ draft: event.target.value })} placeholder="Como você responderia?" disabled={busy} /></label>
            <Button type="submit" disabled={draft.trim().length < 2 || busy || phase === 'speaking'}>Enviar resposta</Button>
          </form>}
          {!active && phase !== 'evaluating' && !session.evaluation && <div className="finish-panel">
            {session.reason === 'safety' && <p><ShieldAlert size={19} /> A missão foi interrompida para revisar uma questão de segurança.</p>}
            {count > 0 ? <Button onClick={() => void finish()}>{error ? 'Tentar avaliar novamente' : 'Ver avaliação'}</Button>
              : <><p>Sem respostas enviadas, ainda não há evidências para avaliar.</p><Button variant="secondary" onClick={back}>Voltar às missões</Button></>}
          </div>}
        </section>
      </article>
      <aside className="sim-sidebar">
        <section className="panel guidance">
          <div className="panel-icon"><BookOpen size={21} /></div>
          <h2>Seu contexto</h2><p>{mission.scenario}</p>
          <h3>Objetivos da missão</h3>
          <ul className="objectives">{mission.objectives.map(item => <li key={item}><Check size={17} /> {item}</li>)}</ul>
          {active && <Button variant="ghost" disabled={busy || !count} onClick={() => setShowExit(true)}>Encerrar conversa</Button>}
        </section>
        <details className="panel transcript">
          <summary>Histórico da conversa <ChevronDown size={18} /></summary>
          <ol>{session.turns.map(turn => <li key={turn.id}><strong>{turn.role === 'client' ? mission.client : 'Você'}</strong><p>{turn.role === 'participant' && safety && turn.id === session.turns.at(-1)?.id ? 'Resposta sinalizada por segurança.' : turn.text}</p></li>)}</ol>
        </details>
      </aside>
    </div>
    {showExit && <Modal label="Sair da missão" close={() => { if (!exiting) setShowExit(false) }}>
      <h2>Encerrar esta conversa?</h2>
      <p>{count ? 'Você pode avaliar as respostas enviadas, continuar conversando ou descartar a prática.' : 'Sua missão ainda não tem respostas enviadas.'}</p>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        {count > 0 && !session.evaluation && <Button disabled={exiting} onClick={() => { cancelRecording(); setShowExit(false); void finish() }}>Encerrar e avaliar</Button>}
        <Button variant="secondary" disabled={exiting} onClick={() => setShowExit(false)}>Continuar missão</Button>
        <Button variant="ghost" disabled={exiting} onClick={async () => {
          cancelRecording()
          setExiting(true)
          if (await training.discard()) back()
          else setExiting(false)
        }}>Descartar e sair</Button>
      </div>
    </Modal>}
  </main>
}

export function Result({ back, retry, onProfile }: { back(): void; retry(id: MissionId): void; onProfile?: () => void }) {
  const { session, recovering } = useTraining()
  const result = session?.evaluation
  if (recovering) return <main className="shell centered"><LoaderCircle className="spin" /> Recuperando resultado…</main>
  if (!result) return <main className="shell centered"><h1>Seu resultado</h1><p>Conclua uma missão para ver a avaliação.</p><Button onClick={back}>Voltar às missões</Button></main>
  const mission = missions[result.missionId]
  return <main className="shell results">
    <motion.header className="result-hero" initial={{ opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }}>
      <div><span className="eyebrow"><GraduationCap size={19} /> {result.evaluationStatus === 'demonstrative' ? 'Avaliação demonstrativa' : 'Avaliação com Groq'}</span>
        <h1>Missão concluída!</h1><p>{mission.title}</p>
        <p>{result.strengths.length ? 'Sua prática mostrou pontos fortes que você pode levar para o balcão.' : 'Você concluiu a prática. Use a sugestão abaixo para experimentar uma nova abordagem.'}</p>
      </div>
      <div className="score-ring" style={{ background: `conic-gradient(var(--lime) ${result.scoreTotal}%, #395244 0)` }}>
        <div><strong>{result.scoreTotal}</strong><span>/ 100 pontos</span></div>
      </div>
    </motion.header>
    {result.safetyFlags.map(flag => <p key={flag} className="inline-error safety-result"><ShieldAlert size={20} /> {safetyMessages[flag]}</p>)}
    <div className="result-layout">
      <section className="panel competencies"><h2>Suas competências</h2><p>Indicadores pedagógicos desta conversa.</p>
        {competencies.map(({ id, name, max }) => {
          const score = result.scoresByCompetency.find(item => item.id === id)!
          return <div className="competency" key={id}>
            <div><strong>{name}</strong><span>{score.score}/{max}</span></div>
            <progress value={score.score} max={max} aria-label={name} />
            <p>{score.justification}</p>
            {score.evidence && <blockquote>“{score.evidence}”</blockquote>}
          </div>
        })}
      </section>
      <div className="result-suggestions">
        <section className="panel"><h2>O que funcionou</h2>
          {result.strengths.length ? <ul className="objectives">{result.strengths.map((item, index) => <li key={index}><Check size={17} /> {item}</li>)}</ul> : <p>Você iniciou a prática. Confira as oportunidades abaixo para preparar sua próxima resposta.</p>}
          <h3>O que pode melhorar</h3>
          {result.opportunities.length ? <ul className="plain-list">{result.opportunities.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p>Pratique a mesma abordagem em uma situação diferente.</p>}
        </section>
        <section className="panel suggestion"><div className="panel-icon"><Lightbulb size={21} /></div>
          <h2>Experimente responder assim</h2><blockquote>“{result.suggestedResponse}”</blockquote>
        </section>
        <section className="panel next-mission"><div><p className="eyebrow">Próxima prática</p><h3>{missions[result.nextTrainingRecommendation].title}</h3></div>
          <Button variant="secondary" onClick={() => retry(result.nextTrainingRecommendation)}>Experimentar</Button>
        </section>
      </div>
    </div>
    <div className="actions result-actions">
      <Button onClick={() => retry(mission.id)}>Tentar novamente</Button>
      {onProfile && <Button variant="secondary" onClick={onProfile}>Voltar ao meu perfil</Button>}
      <Button variant="ghost" onClick={back}>Voltar às missões</Button>
    </div>
  </main>
}
