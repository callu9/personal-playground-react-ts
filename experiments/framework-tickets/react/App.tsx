import { TicketDetail } from './TicketDetail'
import { TicketFilters, TicketList } from './TicketList'
import { useListQuery } from './listQuery'
import { useTickets } from './ticketQueries'
import { useUiStore } from './uiStore'

export function App() {
  const query = useListQuery()
  const tickets = useTickets()
  const compact = useUiStore((state) => state.density === 'compact')
  const toggleDensity = useUiStore((state) => state.toggleDensity)
  const selected = tickets.data?.find((ticket) => ticket.id === query.ticket)

  return (
    <div className="tickets-app" data-framework="react">
      <header className="tickets-header">
        <div>
          <h1>티켓 목록</h1>
          <p>고객 문의를 검색하고 처리 상태를 바꿉니다.</p>
        </div>
        <button type="button" aria-pressed={compact} onClick={toggleDensity}>촘촘하게 보기</button>
      </header>
      <TicketFilters query={query} />
      <div className="tickets-body">
        <TicketList query={query} tickets={tickets} />
        {selected && <TicketDetail key={selected.id} ticket={selected} />}
      </div>
    </div>
  )
}
