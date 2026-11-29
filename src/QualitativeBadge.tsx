export type QualitativeTone = 'excellent' | 'good' | 'regular' | 'attention' | 'critical' | 'pending'

export function scoreToQualitative(score?: number): { tone: QualitativeTone; label: string } {
  if (score === undefined || Number.isNaN(score)) return { tone: 'pending', label: 'Pendente' }
  if (score >= 85) return { tone: 'excellent', label: 'Excelente' }
  if (score >= 75) return { tone: 'good', label: 'Muito bom' }
  if (score >= 60) return { tone: 'regular', label: 'Em evolução' }
  if (score >= 40) return { tone: 'attention', label: 'Atenção' }
  return { tone: 'critical', label: 'Crítico' }
}

export function ratingToQualitative(rating?: number, isAverage = false): { tone: QualitativeTone; label: string } {
  if (rating === undefined || Number.isNaN(rating) || rating <= 0) return { tone: 'pending', label: 'Sem relatos' }
  if (rating >= 4.5) return { tone: 'excellent', label: isAverage ? 'Excelente' : 'Muito satisfeito' }
  if (rating >= 3.6) return { tone: 'good', label: isAverage ? 'Positiva' : 'Satisfeito' }
  if (rating >= 2.6) return { tone: 'regular', label: 'Regular' }
  if (rating >= 1.6) return { tone: 'attention', label: 'Insatisfeito' }
  return { tone: 'critical', label: 'Muito insatisfeito' }
}

export function FilledEmoji({ tone, size = 20 }: { tone: QualitativeTone; size?: number }) {
  return (
    <svg
      className={`qual-emoji-svg tone-${tone}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="11" fill="currentColor" />
      {tone === 'excellent' && (
        <>
          <path d="M7.3 10.3c.6-1 1.8-1 2.4 0" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M14.3 10.3c.6-1 1.8-1 2.4 0" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M7.5 13.6c.8 2.8 3 4.2 4.5 4.2s3.7-1.4 4.5-4.2Z" fill="#fff" />
        </>
      )}
      {tone === 'good' && (
        <>
          <circle cx="8.8" cy="10" r="1.4" fill="#fff" />
          <circle cx="15.2" cy="10" r="1.4" fill="#fff" />
          <path d="M8.2 14.3c1 1.8 2.4 2.6 3.8 2.6s2.8-.8 3.8-2.6" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}
      {tone === 'regular' && (
        <>
          <circle cx="8.8" cy="10" r="1.4" fill="#fff" />
          <circle cx="15.2" cy="10" r="1.4" fill="#fff" />
          <line x1="8.4" y1="15.2" x2="15.6" y2="15.2" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}
      {tone === 'attention' && (
        <>
          <circle cx="8.8" cy="10" r="1.4" fill="#fff" />
          <circle cx="15.2" cy="10" r="1.4" fill="#fff" />
          <path d="M8.5 16.4c1-1.5 2.2-2.2 3.5-2.2s2.5.7 3.5 2.2" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}
      {tone === 'critical' && (
        <>
          <path d="M7.5 9.2l2.6 1.2M16.5 9.2l-2.6 1.2" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="9" cy="11.2" r="1.2" fill="#fff" />
          <circle cx="15" cy="11.2" r="1.2" fill="#fff" />
          <path d="M8.4 17c1-1.8 2.3-2.6 3.6-2.6s2.6.8 3.6 2.6" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}
      {tone === 'pending' && (
        <>
          <circle cx="8.8" cy="12" r="1.3" fill="#fff" />
          <circle cx="12" cy="12" r="1.3" fill="#fff" />
          <circle cx="15.2" cy="12" r="1.3" fill="#fff" />
        </>
      )}
    </svg>
  )
}

export function QualitativeBadge({
  tone,
  label,
  tooltip,
  size = 'md',
  hideLabel = false,
}: {
  tone: QualitativeTone
  label: string
  tooltip: string
  size?: 'sm' | 'md' | 'lg'
  hideLabel?: boolean
}) {
  const iconSize = size === 'lg' ? 26 : size === 'sm' ? 18 : 20
  return (
    <span
      className={`qual-badge tone-${tone} size-${size}`}
      tabIndex={0}
      aria-label={`${label} (${tooltip})`}
    >
      <span className="qual-emoji-wrap">
        <FilledEmoji tone={tone} size={iconSize} />
        <span className="qual-tooltip" role="tooltip">{tooltip}</span>
      </span>
      {!hideLabel && <span className="qual-label">{label}</span>}
    </span>
  )
}

export function EmployeeScoreBadge({
  score,
  prefix,
  size = 'md',
}: {
  score?: number
  prefix?: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const { tone, label } = scoreToQualitative(score)
  const tooltip = score !== undefined
    ? `${prefix ? `${prefix}: ` : ''}${score}/100`
    : 'Nenhuma simulação concluída ainda'
  return <QualitativeBadge tone={tone} label={label} tooltip={tooltip} size={size} />
}

export function CustomerRatingBadge({
  rating,
  isAverage = false,
  note,
  size = 'md',
}: {
  rating?: number
  isAverage?: boolean
  note?: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const { tone, label } = ratingToQualitative(rating, isAverage)
  const formatted = rating !== undefined
    ? (isAverage
      ? rating.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : String(rating))
    : ''
  const tooltip = rating !== undefined && rating > 0
    ? `${isAverage ? 'Média ' : ''}${formatted} / 5${note ? ` · ${note}` : ''}`
    : 'Sem avaliações registradas'
  return <QualitativeBadge tone={tone} label={label} tooltip={tooltip} size={size} />
}
