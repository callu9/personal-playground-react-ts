import { AsyncPipe } from '@angular/common'
import { HttpClient } from '@angular/common/http'
import { Component, computed, inject } from '@angular/core'
import { ticketsUrl } from '@shared/api'
import { filterTickets, pageOf, type Ticket } from '@shared/tickets'
import { map } from 'rxjs'
import { conditions } from './conditions'
import { ListQueryService } from './list-query'
import { TicketRow } from './ticket-row'
import { TicketsStore } from './tickets-store'
import { UiStore } from './ui-store'

// Habit variant only: two Observables derived from one cold HttpClient call, each with its own async pipe.
function habitTotals(http: HttpClient) {
  const tickets$ = http.get<Ticket[]>(ticketsUrl(conditions.rows))
  return {
    all: tickets$.pipe(map((tickets) => tickets.length)),
    resolved: tickets$.pipe(map((tickets) => tickets.filter((ticket) => ticket.status === 'resolved').length)),
  }
}

@Component({
  selector: 'app-ticket-list',
  imports: [AsyncPipe, TicketRow],
  template: `
    <section class="tickets-results" aria-labelledby="results-title">
      <h2 id="results-title">검색 결과@if (store.list.hasValue()) {<span class="tickets-count">{{ filtered().length }}건</span>}</h2>
      @if (totals) {
        <p class="tickets-total">전체 {{ totals.all | async }}건 · 처리 완료 {{ totals.resolved | async }}건</p>
      }
      @if (store.list.error()) {
        <p role="alert">티켓을 불러오지 못했습니다.</p>
        <button type="button" (click)="store.list.reload()">다시 시도</button>
      } @else if (!store.list.hasValue()) {
        <p role="status">티켓을 불러오는 중입니다.</p>
      } @else if (filtered().length === 0) {
        <p role="status">조건에 맞는 티켓이 없습니다.</p>
      } @else {
        <div class="tickets-table-scroll" role="region" aria-label="티켓 목록 표" tabindex="0">
          <table class="tickets-table" [attr.data-density]="ui.density()">
            <thead>
              <tr><th scope="col">번호</th><th scope="col">제목</th><th scope="col">고객</th><th scope="col">상태</th><th scope="col">담당자</th><th scope="col">최종 업데이트</th></tr>
            </thead>
            <tbody>
              @for (ticket of current().items; track trackByIndex ? $index : ticket.id) {
                <tr appTicketRow [ticket]="ticket" [selected]="ticket.id === listQuery.query().ticket"></tr>
              }
            </tbody>
          </table>
        </div>
        <nav class="tickets-pager" aria-label="페이지 이동">
          <button type="button" [disabled]="current().page <= 1" (click)="listQuery.navigate({ page: current().page - 1 })">이전</button>
          <span>{{ current().page }} / {{ current().pageCount }}</span>
          <button type="button" [disabled]="current().page >= current().pageCount" (click)="listQuery.navigate({ page: current().page + 1 })">다음</button>
        </nav>
      }
    </section>
  `,
})
export class TicketList {
  protected readonly listQuery = inject(ListQueryService)
  protected readonly store = inject(TicketsStore)
  protected readonly ui = inject(UiStore)
  // Habit variant: tracking by position hands a row's local state to whichever ticket lands there next.
  protected readonly trackByIndex = conditions.variant === 'track-index'
  protected readonly totals = conditions.variant === 'double-subscribe' ? habitTotals(inject(HttpClient)) : null
  protected readonly filtered = computed(() => this.store.list.hasValue() ? filterTickets(this.store.list.value(), this.listQuery.query()) : [])
  protected readonly current = computed(() => pageOf(this.filtered(), this.listQuery.query().page, conditions.pageSize))
}
