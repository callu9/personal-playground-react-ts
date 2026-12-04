import { apiPrefix } from './contract'
import type { Ticket, TicketDraft } from './tickets'

// Each page load gets its own server-side dataset, so saves in one run or test never leak into another.
export const apiBase = `${apiPrefix}/${crypto.randomUUID()}`
export const ticketsUrl = (rows: number) => `${apiBase}/tickets?rows=${rows}`
export const ticketUrl = (id: string) => `${apiBase}/tickets/${encodeURIComponent(id)}`

async function json<T>(response: Response): Promise<T> {
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json() as Promise<T>
}

// Plain fetch functions for the TanStack Query candidates (React, Vue); Angular uses HttpClient with the same URLs.
export const fetchTickets = (rows: number) => fetch(ticketsUrl(rows)).then((response) => json<Ticket[]>(response))

export const patchTicket = (id: string, draft: TicketDraft) => fetch(ticketUrl(id), {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(draft),
}).then((response) => json<Ticket>(response))
