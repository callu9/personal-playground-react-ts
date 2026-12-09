import { HttpClient, httpResource } from '@angular/common/http'
import { inject, Injectable } from '@angular/core'
import { ticketsUrl, ticketUrl } from '@shared/api'
import { applyTicketUpdate, replaceTicket, type Ticket, type TicketDraft } from '@shared/tickets'
import { firstValueFrom } from 'rxjs'
import { conditions } from './conditions'

@Injectable({ providedIn: 'root' })
export class TicketsStore {
  private readonly http = inject(HttpClient)
  readonly list = httpResource<Ticket[]>(() => ticketsUrl(conditions.rows))

  async save(ticket: Ticket, draft: TicketDraft): Promise<Ticket> {
    const optimistic = applyTicketUpdate(ticket, draft, new Date().toISOString())
    if (conditions.variant === 'mutate-signal') {
      // Habit variant: the same array (and the same ticket object) goes back in, so the signal reports no change
      // and `ticket`, kept for the rollback, now holds the unsaved values too.
      const list = this.list.value()
      Object.assign(list?.find((item) => item.id === ticket.id) ?? {}, optimistic)
      this.list.value.set(list)
    } else {
      this.list.value.update((list) => list && replaceTicket(list, optimistic))
    }
    try {
      const saved = await firstValueFrom(this.http.patch<Ticket>(ticketUrl(ticket.id), draft))
      this.list.value.update((list) => list && replaceTicket(list, saved))
      return saved
    } catch (error) {
      this.list.value.update((list) => list && replaceTicket(list, ticket))
      throw error
    }
  }
}
