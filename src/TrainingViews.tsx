import { AudioLines, BookOpen, Check, ChevronDown, CircleStop, Clock3, GraduationCap, Keyboard, Lightbulb, LoaderCircle, Mic, ShieldAlert, Volume2, VolumeX, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { competencies, maxTurns, participantTurns } from '../shared/domain'
import type { AIProviderId, MissionId, Mode } from '../shared/domain'
import { buildLiveCoachTip } from '../shared/coach'
import { missions } from '../shared/missions'
import { safetyMessages } from '../shared/safety'
import { recordSpeech } from './audio'
import type { ApiStatus } from './data'
import { missionVisuals } from './Home'
import { Stage } from './scene/Stage'
import type { CharacterState } from './scene/Scene'
import { isGeminiSession, useTraining } from './training'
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
  const showDevSwitch = import.meta.env.DEV && Boolean(status.dev)
  const canUseLive = status.live || showDevSwitch
  const defaultProvider: AIProviderId = status.providers?.groq
    ? 'groq'
    : status.providers?.geminiLive
      ? 'gemini-live'
      : showDevSwitch ? 'gemini-mock' : 'groq'
  const [mode, setMode] = useState<Mode>(status.live ? 'live' : 'demo')
  const [provider, setProvider] = useState<AIProviderId>(defaultProvider)
  const [code, setCode] = useState('')
  const [confirmReplace, setConfirmReplace] = useState(false)
  const { phase, error, session, start, discard } = useTraining()
  const [submitting, setSubmitting] = useState(false)
  const busy = phase === 'preparing' || submitting
  const active = session?.status === 'active'
  const needsCode = mode === 'live' && provider !== 'gemini-mock'
  async function launch(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    try {
      if (active && !confirmReplace) { setConfirmReplace(true); return }
      if (active && !(await discard())) return
      if (await start(id, mode, needsCode ? code.trim() : undefined, mode === 'live' ? provider : undefined)) onStart()
    } finally { setSubmitting(false) }
  }
  return <Modal label="Preparar missão" close={() => { if (!busy) close() }}>
    <span className={`brief-icon ${tone}`}><Icon size={28} /></span>
    <p className="eyebrow">{mission.topic} <span>·</span> {mission.duration} min</p>
    <h2>{mission.title}</h2>
    <p>{mission.scenario}</p>
    <ul className="objectives">{mission.objectives.map(item => <li key={item}><Check size={17} /> {item}</li>)}</ul>
    <form onSubmit={launch} className="brief-form">
      {canUseLive ? <fieldset className="mode-options">
        <legend>Modo de treinamento</legend>
        <label><input type="radio" name="mode" checked={mode === 'live'} onChange={() => setMode('live')} /> {showDevSwitch ? 'Simulação com IA' : 'IA com Groq'}</label>
        <label><input type="radio" name="mode" checked={mode === 'demo'} onChange={() => setMode('demo')} /> Demonstração</label>
      </fieldset> : <div className="small-note"><CircleDot /> Demonstração disponível. IA aguardando configuração.</div>}
      {showDevSwitch && mode === 'live' && <fieldset className="mode-options dev-provider-options">
        <legend>Motor de IA (dev)</legend>
        {status.providers?.groq && <label><input type="radio" name="provider" checked={provider === 'groq'} onChange={() => setProvider('groq')} /> Groq</label>}
        {status.providers?.geminiLive && <label><input type="radio" name="provider" checked={provider === 'gemini-live'} onChange={() => setProvider('gemini-live')} /> Gemini Live</label>}
        <label><input type="radio" name="provider" checked={provider === 'gemini-mock'} onChange={() => setProvider('gemini-mock')} /> Gemini Live (mock gratuito)</label>
      </fieldset>}
      {mode === 'live'
        ? <>
          {needsCode && <label className="field">Código de treinamento<input required type="password" value={code} onChange={e => setCode(e.target.value)} maxLength={200} autoComplete="off" /></label>}
          <p className="fineprint">
            {provider === 'gemini-mock'
              ? 'Modo mock gratuito do Gemini Live: simula áudio em tempo real, transcrição editável e avaliação nas 5 competências sem consumir cota.'
              : provider === 'gemini-live'
                ? `Áudio em tempo real via Gemini Live (${status.providers?.geminiModel || 'gemini-2.5-flash-native-audio-preview-12-2025'}) com token efêmero de uso único. Sessão limitada a 3 minutos.`
                : 'Áudio e respostas são enviados à Groq para transcrição, conversa e avaliação. Evite nomes e dados de saúde. A conversa fica no servidor por até 7 dias.'}
          </p>
        </>
        : <p className="fineprint">A demonstração usa falas roteirizadas e uma pontuação por critérios de exemplo. Responda por texto.</p>}
      {confirmReplace && <p className="inline-error" role="alert">Há uma missão em andamento. Iniciar outra descarta essa prática.</p>}
      {error && <p className="inline-error" role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? <><LoaderCircle className="spin" size={18} /> Preparando missão</> : confirmReplace ? 'Descartar e iniciar' : 'Iniciar missão'}</Button>
      {active && <Button variant="secondary" onClick={onResume} disabled={busy}>Retomar missão atual</Button>}
    </form>
  </Modal>
}

function CircleDot() { return <span className="status-dot" aria-hidden="true" /> }

function TypewriterText({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const [shown, setShown] = useState(text)
  const targetRef = useRef(text)
  const shownRef = useRef(text)

  useEffect(() => {
    const prev = targetRef.current
    targetRef.current = text
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced || !text) {
      shownRef.current = text
      setShown(text)
      return
    }
    // Se mudou completamente para uma nova fala, começa a revelar do início; se é continuação da mesma fala, segue da posição atual.
    if (!text.startsWith(prev.slice(0, Math.min(prev.length, 14)))) {
      shownRef.current = ''
      setShown('')
    }
    let frame = 0
    let last = performance.now()
    const step = (now: number) => {
      const target = targetRef.current
      const cur = shownRef.current
      if (cur.length >= target.length) {
        if (cur !== target) {
          shownRef.current = target
          setShown(target)
        }
        return
      }
      const gap = target.length - cur.length
      const interval = gap > 32 ? 8 : gap > 14 ? 14 : 22
      if (now - last >= interval) {
        const chars = gap > 48 ? 3 : gap > 20 ? 2 : 1
        const next = target.slice(0, cur.length + chars)
        shownRef.current = next
        setShown(next)
        last = now
      }
      frame = window.requestAnimationFrame(step)
    }
    frame = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(frame)
  }, [text])

  const typing = streaming || shown.length < text.length
  return (
    <span className="typewriter">
      {shown}
      {typing && <span className="typewriter-caret" aria-hidden="true" />}
    </span>
  )
}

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
  const {
    session, phase, draft, error, audioError, recovering, speak, stopSpeech, send, finish, transcribe,
    liveInputTranscript, liveOutputTranscript, liveAudioLevel, handsFree, liveMetrics, transcriptEdits,
    startLiveTurn, endLiveTurn, setHandsFree, disconnectLive, editTranscript,
  } = training
  const [now, setNow] = useState(Date.now)
  const [showText, setShowText] = useState(session?.mode === 'demo')
  const [showExit, setShowExit] = useState(false)
  const [exiting, setExiting] = useState(false)
  const recorder = useRef<Awaited<ReturnType<typeof recordSpeech>> | null>(null)
  const microphoneAttempt = useRef(0)
  const microphoneStart = useRef(0)
  const autoEnd = useRef(false)
  const geminiMode = isGeminiSession(session)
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
    return () => { window.clearInterval(clock); cancelRecording(); stopSpeech(); disconnectLive() }
  }, [stopSpeech, disconnectLive])
  useEffect(() => {
    if (session?.evaluation) openResult()
  }, [session?.evaluation, openResult])
  useEffect(() => {
    if (active && remaining === 0 && !loadingPhases.includes(phase) && !autoEnd.current) {
      autoEnd.current = true
      cancelRecording()
      if (geminiMode) disconnectLive()
      void finish()
    }
  }, [active, remaining, phase, finish, geminiMode, disconnectLive])

  if (recovering) return <main className="shell centered"><LoaderCircle className="spin" /> Recuperando missão…</main>
  if (!session) return <main className="shell centered"><h1>Retome sua prática</h1><p>{error || 'Escolha uma missão para começar.'}</p>
    <div className="actions">{error && <Button onClick={() => void training.restore()}>Tentar reconectar</Button>}<Button variant={error ? 'secondary' : 'primary'} onClick={back}>Voltar às missões</Button></div>
  </main>

  const mission = missions[session.missionId]
  const latest = session.turns.findLast(turn => turn.role === 'client')
  const safety = session.safetyFlags[0]
  const duration = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`
  const micSeconds = Math.max(0, Math.floor((now - microphoneStart.current) / 1000))
  const providerBadge = session.mode === 'demo'
    ? 'Demo roteirizada'
    : session.provider === 'gemini-mock'
      ? 'Gemini Live (mock)'
      : session.provider === 'gemini-live'
        ? 'Gemini Live'
        : 'IA com Groq'
  const participantList = participantTurns(session)
  const coach = buildLiveCoachTip(session)
  const avgLatencyMs = liveMetrics?.turns.length
    ? Math.round(liveMetrics.turns.reduce((sum, item) => sum + item.firstAudioMs, 0) / liveMetrics.turns.length)
    : 0
  async function toggleMicrophone() {
    if (geminiMode) {
      if (phase === 'recording') { await endLiveTurn(); return }
      if (!active || busy || phase === 'speaking') return
      microphoneStart.current = Date.now()
      await startLiveTurn()
      return
    }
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
          <Stage
            mission={mission.id}
            state={avatarState(phase)}
            emotion={session.emotion}
            presence={!active && session.reason !== 'safety' ? 'leaving' : 'at_counter'}
            leaveTarget={mission.id === 'especialista' && session.reason === 'objective' ? 'pharmacist' : 'exit'}
          />
          <div className="stage-top"><span><span className="status-dot" /> Balcão virtual</span><span>{providerBadge}</span></div>
          <div className="stage-bottom">
            <div className="speech-panel">
              <div className="speech-head"><strong>{safety ? 'Segurança da missão' : <>{mission.client} <small>· Cliente</small></>}</strong>
                {!safety && <button aria-label={phase === 'speaking' ? 'Parar fala' : 'Repetir fala'} disabled={busy} onClick={() => phase === 'speaking' ? stopSpeech() : void speak()}>
                  {phase === 'speaking' ? <VolumeX size={19} /> : <Volume2 size={19} />}
                </button>}
              </div>
              <p>{safety
                ? safetyMessages[safety]
                : session.provider === 'gemini-live' && phase === 'thinking' && count === 0 && !liveOutputTranscript
                  ? 'Iniciando atendimento no balcão…'
                  : <TypewriterText
                      text={(geminiMode && liveOutputTranscript ? liveOutputTranscript : latest?.text) || ''}
                      streaming={geminiMode && phase === 'speaking'}
                    />}</p>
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
            {geminiMode && phase === 'recording' && handsFree && <small className="handsfree-hint">envio automático ao pausar</small>}
          </p>
          {geminiMode && phase === 'recording' && (
            <div className="voice-meter" aria-hidden="true">
              <span style={{ width: `${Math.max(8, Math.round(liveAudioLevel * 100))}%` }} />
            </div>
          )}
          {geminiMode && liveInputTranscript && (
            <p className="live-caption" aria-live="polite">
              <strong>Sua fala:</strong>{' '}
              <TypewriterText text={liveInputTranscript} streaming={phase === 'recording' || phase === 'thinking'} />
            </p>
          )}
          {audioError && <p className="fineprint" role="status">{audioError}</p>}
          {error && <p className="inline-error" role="alert">{error}</p>}
          {training.announcement && <span className="sr-only" role="status">{training.announcement}</span>}
          {active && session.mode === 'live' && <div className="mic-actions">
            <Button className={`mic-button ${phase === 'recording' ? 'mic-active' : ''}`} disabled={(busy && phase !== 'recording') || (geminiMode && phase === 'speaking')} onClick={() => void toggleMicrophone()}
              aria-label={phase === 'recording' ? 'Finalizar gravação' : 'Gravar resposta'}>
              {phase === 'recording' ? <CircleStop size={24} /> : <Mic size={24} />}
            </Button>
            {geminiMode && (
              <Button
                variant={handsFree ? 'primary' : 'secondary'}
                disabled={busy && phase !== 'recording'}
                onClick={() => setHandsFree(!handsFree)}
              >
                <AudioLines size={16} /> {handsFree ? 'Mãos livres: ativo' : 'Mãos livres: manual'}
              </Button>
            )}
            <Button variant="secondary" disabled={busy || (geminiMode && phase === 'speaking')} onClick={() => { stopSpeech(); setShowText(value => !value) }}><Keyboard size={18} /> {showText ? 'Ocultar texto' : 'Digitar resposta'}</Button>
            {phase === 'permission' && <Button variant="ghost" onClick={() => { cancelRecording(); setShowText(true) }}>Usar texto</Button>}
          </div>}
          {active && (showText || session.mode === 'demo') && <form className="response-form" onSubmit={event => { event.preventDefault(); void send() }}>
            <label className="field">{phase === 'review' ? 'Revise sua resposta' : 'Sua resposta'}<textarea
              maxLength={850} rows={3} value={draft} onFocus={stopSpeech} onChange={event => update({ draft: event.target.value })} placeholder="Como você responderia?" disabled={busy} /></label>
            <Button type="submit" disabled={draft.trim().length < 2 || busy || phase === 'speaking'}>Enviar resposta</Button>
          </form>}
          {!active && phase !== 'evaluating' && !session.evaluation && <div className="finish-panel">
            {session.reason === 'safety' && <p><ShieldAlert size={19} /> A missão foi interrompida para revisar uma questão de segurança.</p>}
            {geminiMode && count > 0 && <div className="transcript-review">
              <p className="fineprint">Revise ou corrija a transcrição das suas falas antes da avaliação definitiva:</p>
              {participantList.map((turn, idx) => (
                <label className="field" key={turn.id}>
                  <span>Resposta {idx + 1}</span>
                  <textarea
                    rows={2}
                    maxLength={850}
                    value={transcriptEdits[idx] ?? turn.text}
                    onChange={event => editTranscript(idx, event.target.value)}
                  />
                </label>
              ))}
            </div>}
            {import.meta.env.DEV && liveMetrics && liveMetrics.turns.length > 0 && (
              <p className="fineprint">
                Telemetria ({liveMetrics.mock ? 'mock' : liveMetrics.model}): conexão {liveMetrics.connectMs} ms · latência média {avgLatencyMs} ms · áudio {liveMetrics.totalInputAudioSec}s in / {liveMetrics.totalOutputAudioSec}s out · ~{liveMetrics.estimatedInputTokens + liveMetrics.estimatedOutputTokens} tokens est.
              </p>
            )}
            {count > 0 ? <Button onClick={() => void finish()}>{error ? 'Tentar avaliar novamente' : 'Ver avaliação'}</Button>
              : <><p>Sem respostas enviadas, ainda não há evidências para avaliar.</p><Button variant="secondary" onClick={back}>Voltar às missões</Button></>}
          </div>}
        </section>
      </article>
      <aside className="sim-sidebar">
        <section className={`panel live-coach tone-${coach.tone}`} aria-live="polite">
          <div className="live-coach-head">
            <span className="live-coach-title"><Lightbulb size={18} /> Coach em tempo real</span>
            <span className="pill pill-completed">{coach.coveredCount}/{coach.totalCount} sinais</span>
          </div>

          <ul className="live-coach-pills" aria-label="Competências demonstradas até agora">
            {competencies.map(({ id, name }) => {
              const hit = coach.covered[id]
              return (
                <li key={id} className={hit ? 'hit' : ''}>
                  {hit ? <Check size={13} /> : <span className="coach-dot" />}
                  {name.split(' ')[0]}
                </li>
              )
            })}
          </ul>

          {coach.praise && <p className="live-coach-praise"><Check size={15} /> {coach.praise}</p>}
          <p className="live-coach-tip"><strong>Como melhorar agora:</strong> {coach.improvement}</p>
          <blockquote className="live-coach-example">“{coach.examplePhrase}”</blockquote>
        </section>

        <section className="panel guidance">
          <div className="panel-icon"><BookOpen size={21} /></div>
          <h2>Seu contexto</h2><p>{mission.scenario}</p>
          <h3>Objetivos da missão</h3>
          <ul className="objectives">{mission.objectives.map(item => <li key={item}><Check size={17} /> {item}</li>)}</ul>
          {active && <Button variant="ghost" disabled={busy || !count} onClick={() => setShowExit(true)}>Encerrar conversa</Button>}
        </section>
        <details className="panel transcript" open={count > 0}>
          <summary>Histórico da conversa ({count}/{maxTurns}) <ChevronDown size={18} /></summary>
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
  const evalBadge = result.evaluationStatus === 'demonstrative'
    ? (session?.provider === 'gemini-mock' ? 'Avaliação com Gemini Live (mock)' : 'Avaliação demonstrativa')
    : session?.provider === 'gemini-live'
      ? 'Avaliação com Gemini Live'
      : 'Avaliação com Groq'
  return <main className="shell results">
    <motion.header className="result-hero" initial={{ opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }}>
      <div><span className="eyebrow"><GraduationCap size={19} /> {evalBadge}</span>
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
