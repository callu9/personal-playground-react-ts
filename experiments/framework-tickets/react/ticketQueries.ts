import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchTickets, patchTicket } from '../shared/api'
import { applyTicketUpdate, replaceTicket, type Ticket, type TicketDraft } from '../shared/tickets'
import { conditions } from './conditions'

export const ticketKeys = {
  all: ['tickets'] as const,
  list: (rows: number) => [...ticketKeys.all, 'list', rows] as const,
}

export const useTickets = () => useQuery({ queryKey: ticketKeys.list(conditions.rows), queryFn: () => fetchTickets(conditions.rows) })

export function useSaveTicket() {
  const queryClient = useQueryClient()
  const key = ticketKeys.list(conditions.rows)
  return useMutation({
    mutationFn: ({ ticket, draft }: { ticket: Ticket; draft: TicketDraft }) => patchTicket(ticket.id, draft),
    onMutate: async ({ ticket, draft }) => {
      await queryClient.cancelQueries({ queryKey: key })
      queryClient.setQueryData<Ticket[]>(key, (current = []) => replaceTicket(current, applyTicketUpdate(ticket, draft, new Date().toISOString())))
      return { previous: ticket }
    },
    onError: (_error, _variables, context) => {
      if (context) queryClient.setQueryData<Ticket[]>(key, (current = []) => replaceTicket(current, context.previous))
    },
    onSuccess: (saved) => queryClient.setQueryData<Ticket[]>(key, (current = []) => replaceTicket(current, saved)),
  })
}
