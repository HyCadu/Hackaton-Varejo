import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { ComponentProps } from 'react'

const variants = cva('button', {
  variants: { variant: { primary: 'button-primary', secondary: 'button-secondary', ghost: 'button-ghost', dark: 'button-dark' } },
  defaultVariants: { variant: 'primary' },
})

type ButtonProps = ComponentProps<'button'> & VariantProps<typeof variants> & { asChild?: boolean }
export function Button({ variant, asChild, className, type = 'button', ...props }: ButtonProps) {
  const Tag = asChild ? Slot : 'button'
  return <Tag type={asChild ? undefined : type} className={twMerge(clsx(variants({ variant }), className))} {...props} />
}
