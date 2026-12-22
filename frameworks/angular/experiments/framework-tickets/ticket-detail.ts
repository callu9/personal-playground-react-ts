import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core'
import { form, FormField, submit, validate } from '@angular/forms/signals'
import {
  assigneeName, assignees, draftFrom, formatDateTime, hasChanges, statusLabels, ticketMessages, ticketStatuses, validateDraft,
  type Ticket, type TicketDraft,
} from '@shared/tickets'
import { conditions } from './conditions'
import { ListQueryService } from './list-query'
import { TicketsStore } from './tickets-store'

type SaveResult = 'idle' | 'saved' | 'failed'

@Component({
  selector: 'app-ticket-detail',
  imports: [FormField],
  template: `
    <aside class="ticket-detail" aria-labelledby="detail-title">
      <header>
        <div>
          <p>{{ ticket().id }}</p>
          <h2 id="detail-title">{{ ticket().subject }}</h2>
        </div>
        <button type="button" (click)="listQuery.navigate({ ticket: null })">닫기</button>
      </header>
      <dl class="ticket-detail-meta">
        <div><dt>고객</dt><dd>{{ ticket().customerName }}</dd></div>
        <div><dt>상태</dt><dd>{{ statusLabels[ticket().status] }}</dd></div>
        <div><dt>담당자</dt><dd>{{ assigneeName(ticket().assigneeId) }}</dd></div>
      </dl>
      <p class="ticket-message">{{ ticket().message }}</p>
      <form class="ticket-form" aria-label="티켓 처리" novalidate (submit)="save($event)">
        <label>상태
          <select [formField]="ticketForm.status">
            @for (status of statuses; track status) {
              <option [value]="status">{{ statusLabels[status] }}</option>
            }
          </select>
        </label>
        <label>담당자
          <select [formField]="ticketForm.assigneeId">
            @for (assignee of assignees; track assignee.id) {
              <option [value]="assignee.id">{{ assignee.name }}</option>
            }
          </select>
        </label>
        <label>답변
          <textarea
            rows="4"
            [formField]="ticketForm.reply"
            [attr.aria-invalid]="replyError() ? 'true' : 'false'"
            [attr.aria-describedby]="replyError() ? 'reply-error' : null"
          ></textarea>
        </label>
        @if (replyError(); as error) {
          <p id="reply-error" class="field-error">{{ error }}</p>
        }
        <div><button type="submit" [disabled]="!changed() || ticketForm().submitting()">{{ ticketForm().submitting() ? '저장 중…' : '저장' }}</button></div>
        @if (result() === 'failed') {
          <p role="alert" class="form-alert">{{ messages.saveFailed }}</p>
        } @else if (result() === 'saved') {
          <p role="status" class="form-done">{{ messages.saved }}</p>
        }
      </form>
      <section aria-labelledby="history-title">
        <h3 id="history-title">처리 이력</h3>
        <ol class="ticket-history">
          @for (item of ticket().history; track item.id) {
            <li><p>{{ item.message }}</p><time [attr.datetime]="item.createdAt">{{ formatDateTime(item.createdAt) }}</time></li>
          }
        </ol>
      </section>
    </aside>
  `,
})
export class TicketDetail {
  readonly ticket = input.required<Ticket>()
  protected readonly listQuery = inject(ListQueryService)
  private readonly store = inject(TicketsStore)
  // linkedSignal recomputes whenever a signal read in `source` or `computation` changes and never compares what `source`
  // returns, so keeping the draft for the same ticket (React's key={ticket.id}) means comparing with `previous`.
  // Habit variant: an id getter looks keyed, yet resets on every new ticket object, the optimistic one included.
  private readonly draft = conditions.variant === 'linked-source'
    ? linkedSignal({ source: () => this.ticket().id, computation: () => draftFrom(this.ticket()) })
    : linkedSignal<Ticket, TicketDraft>({ source: this.ticket, computation: (ticket, previous) => previous?.source.id === ticket.id ? previous.value : draftFrom(ticket) })
  protected readonly result = conditions.variant === 'linked-source'
    ? linkedSignal<string, SaveResult>({ source: () => this.ticket().id, computation: () => 'idle' })
    : linkedSignal<Ticket, SaveResult>({ source: this.ticket, computation: (ticket, previous) => previous?.source.id === ticket.id ? previous.value : 'idle' })
  // required() treats only '' as empty and maxLength() counts spaces, so a reply of spaces would pass; the shared rule trims.
  protected readonly ticketForm = form(this.draft, (path) => {
    validate(path.reply, ({ valueOf }) => {
      const message = validateDraft(this.ticket(), { status: valueOf(path.status), assigneeId: valueOf(path.assigneeId), reply: valueOf(path.reply) }).reply
      return message ? { kind: 'reply', message } : undefined
    })
  })
  protected readonly changed = computed(() => hasChanges(this.ticket(), this.draft()))
  // Shown after the first save attempt, as in React and Vue. Signal Forms' touched() would show it on blur.
  private readonly submitted = signal(false)
  protected readonly replyError = computed(() => this.submitted() ? this.ticketForm.reply().errors()[0]?.message : undefined)
  protected readonly statuses = ticketStatuses
  protected readonly statusLabels = statusLabels
  protected readonly assignees = assignees
  protected readonly assigneeName = assigneeName
  protected readonly formatDateTime = formatDateTime
  protected readonly messages = ticketMessages

  protected async save(event: Event) {
    event.preventDefault()
    this.submitted.set(true)
    if (!this.changed()) return
    await submit(this.ticketForm, async () => {
      // Like a new mutation in React and Vue, a new save clears the previous result.
      this.result.set('idle')
      try {
        const saved = await this.store.save(this.ticket(), this.draft())
        this.draft.set(draftFrom(saved))
        this.submitted.set(false)
        this.result.set('saved')
      } catch {
        this.result.set('failed')
      }
      return undefined
    })
  }
}
