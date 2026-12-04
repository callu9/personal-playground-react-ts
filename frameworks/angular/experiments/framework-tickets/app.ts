import { Component, computed, inject } from '@angular/core'
import { conditions } from './conditions'
import { ListQueryService } from './list-query'
import { TicketDetail } from './ticket-detail'
import { TicketFilters } from './ticket-filters'
import { TicketList } from './ticket-list'
import { TicketsStore } from './tickets-store'
import { UiStore } from './ui-store'

@Component({
  selector: 'app-root',
  imports: [TicketDetail, TicketFilters, TicketList],
  template: `
    <div class="tickets-app" data-framework="angular">
      <header class="tickets-header">
        <div>
          <h1>티켓 목록</h1>
          <p>고객 문의를 검색하고 처리 상태를 바꿉니다.</p>
        </div>
        <button type="button" [attr.aria-pressed]="ui.density() === 'compact'" (click)="ui.toggleDensity()">촘촘하게 보기</button>
      </header>
      <app-ticket-filters />
      <div class="tickets-body">
        <app-ticket-list />
        @if (reuseDetail) {
          @if (selected(); as ticket) {
            <app-ticket-detail [ticket]="ticket" />
          }
        } @else {
          @for (ticket of selectedTickets(); track ticket.id) {
            <app-ticket-detail [ticket]="ticket" />
          }
        }
      </div>
    </div>
  `,
})
export class App {
  protected readonly ui = inject(UiStore)
  private readonly store = inject(TicketsStore)
  private readonly listQuery = inject(ListQueryService)
  protected readonly selected = computed(() => {
    const id = this.listQuery.query().ticket
    return this.store.list.hasValue() ? this.store.list.value().find((ticket) => ticket.id === id) : undefined
  })
  // @if keeps the same component, form state and pending save when another ticket is opened. Tracking a one-item list
  // by id recreates it per ticket, the way React's key does. Habit variant: plain @if.
  protected readonly reuseDetail = conditions.variant === 'reuse-detail'
  protected readonly selectedTickets = computed(() => {
    const ticket = this.selected()
    return ticket ? [ticket] : []
  })
}
