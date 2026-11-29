import { animate, motion, useInView, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

export function CountUp({ to, decimals = 0, suffix = '', prefix = '' }: {
  to: number
  decimals?: number
  suffix?: string
  prefix?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, amount: .6 })
  const reduce = useReducedMotion()
  const [value, setValue] = useState(reduce ? to : 0)

  useEffect(() => {
    if (!inView || reduce) {
      if (reduce) setValue(to)
      return
    }
    const controls = animate(0, to, { duration: 1.1, ease: [.2, .7, .2, 1], onUpdate: setValue })
    return () => controls.stop()
  }, [inView, reduce, to])

  const formatted = value.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
  return <span ref={ref}>{prefix}{formatted}{suffix}</span>
}

export function Reveal({ children, className, delay = 0, as = 'section' }: {
  children: ReactNode
  className?: string
  delay?: number
  as?: 'section' | 'div' | 'figure' | 'aside'
}) {
  const Tag = motion[as]
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: .12 }}
      transition={{ duration: .5, ease: [.2, .7, .2, 1], delay }}
    >
      {children}
    </Tag>
  )
}

export function SectionLabel({ index, children }: { index: string; children: ReactNode }) {
  return (
    <p className="diag-label">
      <span>{index}</span>
      {children}
    </p>
  )
}

export function PageMasthead({
  pageTitle,
  meta,
  kicker,
  headline,
  dek,
  action,
  extra,
}: {
  pageTitle: string
  meta: string
  kicker: string
  headline: string
  dek: string
  action?: ReactNode
  extra?: ReactNode
}) {
  return (
    <header className="diag-masthead">
      <div className="diag-masthead-bar">
        <h1>{pageTitle}</h1>
        <span>{meta}</span>
      </div>

      <motion.div
        className="ed-mast-body"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: .45 }}
      >
        <div className="diag-headline-wrap">
          <p className="diag-kicker">{kicker}</p>
          <h2 className="ed-headline">{headline}</h2>
          <p className="diag-dek">{dek}</p>
          {extra}
        </div>
        {action && <div className="ed-mast-action">{action}</div>}
      </motion.div>
    </header>
  )
}
