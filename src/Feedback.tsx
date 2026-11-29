import { Check, CircleCheck, MessageSquareText, Star } from 'lucide-react'
import { useState } from 'react'
import { feedbackCategories, feedbackSchema } from '../shared/domain'
import type { FeedbackInput } from '../shared/domain'
import { newId } from '../shared/id'
import type { ApiStatus } from './data'
import { submitFeedback } from './data'
import { Button } from './ui'

const ratings = ['Muito ruim', 'Ruim', 'Regular', 'Bom', 'Excelente']
export function Feedback({ status, checking }: { status: ApiStatus; checking: boolean }) {
  const params = new URLSearchParams(location.search)
  const live = status.live && !params.has('demo')
  const liveUnavailable = params.has('real') && !live
  const [rating, setRating] = useState(0)
  const [category, setCategory] = useState<FeedbackInput['category']>()
  const [improvement, setImprovement] = useState('')
  const [suggestion, setSuggestion] = useState('')
  const [requestId, setRequestId] = useState(newId)
  const [saved, setSaved] = useState<boolean | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  return <main className="shell feedback-page">
    <div className="feedback-intro">
      <div className="feedback-mark"><MessageSquareText size={28} /></div>
      <p className="eyebrow">{live ? status.business || 'Atendimento' : 'Farmácia Vila Nova · Demonstração'}</p>
      <h1>Como foi seu atendimento?</h1>
      <p>Seu relato ajuda a melhorar a experiência e orientar a capacitação da equipe. O formulário é anônimo.</p>
    </div>
    {saved !== null ? <section className="panel feedback-success" role="status">
      <CircleCheck size={43} /><h2>Obrigado pelo seu feedback!</h2>
      <p>{saved ? 'Seu relato foi registrado e vai ajudar a equipe a melhorar o atendimento.' : 'Seu exemplo foi salvo neste navegador para aparecer no painel demonstrativo.'}</p>
      <Button variant="secondary" onClick={() => {
        setSaved(null); setRating(0); setCategory(undefined); setImprovement(''); setSuggestion(''); setRequestId(newId())
      }}>Enviar outro feedback</Button>
    </section> : <form className="panel feedback-form" onSubmit={async event => {
      event.preventDefault()
      setError('')
      if (liveUnavailable) { setError('O servidor está indisponível. Reabra este link quando estiver conectado.'); return }
      const input = feedbackSchema.safeParse({ requestId, rating, category, improvement, suggestion })
      if (!input.success) { setError('Escolha uma nota e um tema antes de enviar.'); return }
      setSending(true)
      try { await submitFeedback(input.data, live); setSaved(live) }
      catch (err) { setError(err instanceof Error ? err.message : 'Falha ao enviar. Tente novamente.') }
      finally { setSending(false) }
    }}>
      {!live && !liveUnavailable && !checking && <p className="small-note">Demonstração. O relato fica neste navegador e aparece no painel demo.</p>}
      {liveUnavailable && !checking && <p className="inline-error" role="alert">O formulário real está indisponível. Confira a conexão e recarregue a página.</p>}
      <fieldset>
        <legend>Como você avalia a qualidade do atendimento?</legend>
        <div className="star-scale">
          {ratings.map((name, index) => <label key={name} className={rating >= index + 1 ? 'star selected' : 'star'}>
            <input type="radio" name="rating" value={index + 1} checked={rating === index + 1} onChange={() => setRating(index + 1)} aria-label={`${index + 1} · ${name}`} />
            <Star size={28} fill={rating >= index + 1 ? 'currentColor' : 'none'} />
          </label>)}
        </div>
        <p className="fineprint">{rating ? ratings[rating - 1] : 'Escolha de 1 a 5 estrelas.'}</p>
      </fieldset>
      <fieldset>
        <legend>Qual tema melhor descreve sua experiência?</legend>
        <div className="category-list">{feedbackCategories.map(item => <label className={item === category ? 'chosen' : ''} key={item}>
          <input type="radio" name="category" checked={item === category} onChange={() => setCategory(item)} />
          {item === category && <Check size={14} />} {item}
        </label>)}</div>
      </fieldset>
      <label className="field">O que poderia ter sido melhor? <small>Opcional</small><textarea rows={3} maxLength={350} value={improvement} onChange={event => setImprovement(event.target.value)} /></label>
      <label className="field">Gostaria de deixar alguma sugestão? <small>Opcional</small><textarea rows={3} maxLength={350} value={suggestion} onChange={event => setSuggestion(event.target.value)} /></label>
      <p className="fineprint">Evite incluir nomes, contatos ou informações sobre sua saúde.</p>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <Button type="submit" disabled={sending || checking || liveUnavailable}>{sending ? 'Enviando…' : 'Enviar feedback'}</Button>
    </form>}
  </main>
}
