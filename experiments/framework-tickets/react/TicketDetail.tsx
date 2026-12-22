import { useState, type FormEvent } from 'react'
import {
  assigneeName, assignees, draftFrom, formatDateTime, hasChanges, statusLabels, ticketMessages, ticketStatuses, validateDraft,
  type Ticket, type TicketStatus,
} from '../shared/tickets'
import { navigate } from './listQuery'
import { useSaveTicket } from './ticketQueries'

// The parent passes key={ticket.id}, so opening another ticket starts from a fresh draft.
export function TicketDetail({ ticket }: { ticket: Ticket }) {
  const [draft, setDraft] = useState(() => draftFrom(ticket))
  const [submitted, setSubmitted] = useState(false)
  const save = useSaveTicket()
  const errors = validateDraft(ticket, draft)
  const changed = hasChanges(ticket, draft)
  const replyError = submitted ? errors.reply : undefined

  function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    if (errors.reply || !changed) return
    save.mutate({ ticket, draft }, {
      onSuccess: (saved) => {
        setDraft(draftFrom(saved))
        setSubmitted(false)
      },
    })
  }

  return (
    <aside className="ticket-detail" aria-labelledby="detail-title">
      <header>
        <div>
          <p>{ticket.id}</p>
          <h2 id="detail-title">{ticket.subject}</h2>
        </div>
        <button type="button" onClick={() => navigate({ ticket: null })}>닫기</button>
      </header>
      <dl className="ticket-detail-meta">
        <div><dt>고객</dt><dd>{ticket.customerName}</dd></div>
        <div><dt>상태</dt><dd>{statusLabels[ticket.status]}</dd></div>
        <div><dt>담당자</dt><dd>{assigneeName(ticket.assigneeId)}</dd></div>
      </dl>
      <p className="ticket-message">{ticket.message}</p>
      <form className="ticket-form" aria-label="티켓 처리" noValidate onSubmit={submit}>
        <label>상태
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as TicketStatus })}>
            {ticketStatuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
          </select>
        </label>
        <label>담당자
          <select value={draft.assigneeId} onChange={(event) => setDraft({ ...draft, assigneeId: event.target.value })}>
            {assignees.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label>답변
          <textarea
            rows={4}
            value={draft.reply}
            aria-invalid={Boolean(replyError)}
            aria-describedby={replyError ? 'reply-error' : undefined}
            onChange={(event) => setDraft({ ...draft, reply: event.target.value })}
          />
        </label>
        {replyError && <p id="reply-error" className="field-error">{replyError}</p>}
        <div><button type="submit" disabled={!changed || save.isPending}>{save.isPending ? '저장 중…' : '저장'}</button></div>
        {save.isError && <p role="alert" className="form-alert">{ticketMessages.saveFailed}</p>}
        {save.isSuccess && <p role="status" className="form-done">{ticketMessages.saved}</p>}
      </form>
      <section aria-labelledby="history-title">
        <h3 id="history-title">처리 이력</h3>
        <ol className="ticket-history">
          {ticket.history.map((item) => (
            <li key={item.id}><p>{item.message}</p><time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time></li>
          ))}
        </ol>
      </section>
    </aside>
  )
}
