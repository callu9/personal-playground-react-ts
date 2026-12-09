import { useState, type ReactNode } from 'react'
import { Button } from './Button'

// The state hook makes a second React copy visible: a hook called from another copy has no dispatcher.
export function Card({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true)
  return (
    <section className="ds-card">
      <header>
        <h3>{title}</h3>
        <Button kind="quiet" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '접기' : '펼치기'}</Button>
      </header>
      {open && <div>{children}</div>}
    </section>
  )
}
