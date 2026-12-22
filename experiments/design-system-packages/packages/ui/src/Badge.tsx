import type { ReactNode } from 'react'

export type BadgeTone = 'ok' | 'warn'

export function Badge({ tone = 'ok', children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`ds-badge ds-badge--${tone}`}>{children}</span>
}
