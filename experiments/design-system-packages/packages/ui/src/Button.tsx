import type { ButtonHTMLAttributes } from 'react'

export type ButtonKind = 'primary' | 'quiet'

export function Button({ kind = 'primary', className, ...props }: { kind?: ButtonKind } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`ds-button ds-button--${kind}${className ? ` ${className}` : ''}`} />
}
