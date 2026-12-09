import { Component, inject } from '@angular/core'
import { assignees, statusLabels, ticketStatuses, type ListQuery } from '@shared/tickets'
import { ListQueryService } from './list-query'

@Component({
  selector: 'app-ticket-filters',
  template: `
    <form class="tickets-filters" role="search" aria-label="티켓 검색 및 필터" (submit)="$event.preventDefault()">
      <label>검색어
        <input type="search" placeholder="티켓 번호, 제목, 고객명" [value]="listQuery.query().q" (input)="change('q', $event, 'replace')">
      </label>
      <label>상태
        <select [value]="listQuery.query().status" (change)="change('status', $event)">
          <option value="all">전체 상태</option>
          @for (status of statuses; track status) {
            <option [value]="status">{{ statusLabels[status] }}</option>
          }
        </select>
      </label>
      <label>담당자
        <select [value]="listQuery.query().assignee" (change)="change('assignee', $event)">
          <option value="all">전체 담당자</option>
          @for (assignee of assignees; track assignee.id) {
            <option [value]="assignee.id">{{ assignee.name }}</option>
          }
        </select>
      </label>
      <label>정렬
        <select [value]="listQuery.query().sort" (change)="change('sort', $event)">
          <option value="recent">최근 업데이트순</option>
          <option value="oldest">오래된순</option>
        </select>
      </label>
    </form>
  `,
})
export class TicketFilters {
  protected readonly listQuery = inject(ListQueryService)
  protected readonly statuses = ticketStatuses
  protected readonly statusLabels = statusLabels
  protected readonly assignees = assignees

  // parseQuery validates whatever lands in the URL, so the raw value is enough here.
  protected change(key: 'q' | 'status' | 'assignee' | 'sort', event: Event, mode: 'push' | 'replace' = 'push') {
    const { value } = event.target as HTMLInputElement | HTMLSelectElement
    this.listQuery.navigate({ [key]: value } as Partial<ListQuery>, mode)
  }
}
