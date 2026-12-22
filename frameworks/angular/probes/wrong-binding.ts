import { Component, input } from '@angular/core'
import type { Ticket } from '@shared/tickets'

// A field that does not exist on Ticket (it has assigneeId, not assignee).
@Component({ selector: 'app-wrong-binding', template: `<p>{{ ticket().assignee.name }}</p>` })
export class WrongBinding {
  readonly ticket = input.required<Ticket>()
}
