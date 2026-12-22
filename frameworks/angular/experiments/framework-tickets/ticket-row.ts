import { Component, input, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { assigneeName, formatDateTime, probe, statusLabels, type Ticket } from '@shared/tickets'

@Component({
  selector: 'tr[appTicketRow]',
  imports: [RouterLink],
  host: { '[attr.aria-current]': 'selected() ? "true" : null' },
  template: `
    <td>{{ ticket().id }}{{ countRender() }}</td>
    <td>
      <a [routerLink]="[]" [queryParams]="{ ticket: ticket().id }" queryParamsHandling="merge">{{ ticket().subject }}</a>
      <button type="button" class="preview-toggle" [attr.aria-expanded]="open()" [attr.aria-label]="ticket().id + ' 미리보기'" (click)="open.set(!open())">
        {{ open() ? '접기' : '미리보기' }}
      </button>
      @if (open()) {
        <p class="ticket-preview">{{ ticket().message }}</p>
      }
    </td>
    <td>{{ ticket().customerName }}</td>
    <td><span class="status" [attr.data-status]="ticket().status">{{ statusLabels[ticket().status] }}</span></td>
    <td>{{ assigneeName(ticket().assigneeId) }}</td>
    <td><time [attr.datetime]="ticket().updatedAt">{{ formatDateTime(ticket().updatedAt) }}</time></td>
  `,
})
export class TicketRow {
  readonly ticket = input.required<Ticket>()
  readonly selected = input(false)
  protected readonly open = signal(false)
  protected readonly statusLabels = statusLabels
  protected readonly assigneeName = assigneeName
  protected readonly formatDateTime = formatDateTime
  // Runs once each time Angular refreshes this row's template, matching the React and Vue row counts.
  protected countRender() {
    probe.rowRenders++
    return ''
  }
}
