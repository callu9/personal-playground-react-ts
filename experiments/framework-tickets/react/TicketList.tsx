import type { UseQueryResult } from '@tanstack/react-query'
import { memo, useState } from 'react'
import {
  assigneeName, assignees, changeQuery, filterTickets, formatDateTime, pageOf, probe, statusLabels, ticketStatuses,
  type ListQuery, type Sort, type Ticket,
} from '../shared/tickets'
import { conditions } from './conditions'
import { hrefFor, navigate } from './listQuery'
import { useUiStore } from './uiStore'

export function TicketFilters({ query }: { query: ListQuery }) {
  return (
    <form className="tickets-filters" role="search" aria-label="티켓 검색 및 필터" onSubmit={(event) => event.preventDefault()}>
      <label>검색어
        <input type="search" value={query.q} placeholder="티켓 번호, 제목, 고객명" onChange={(event) => navigate({ q: event.target.value }, 'replace')} />
      </label>
      <label>상태
        <select value={query.status} onChange={(event) => navigate({ status: event.target.value as ListQuery['status'] })}>
          <option value="all">전체 상태</option>
          {ticketStatuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
        </select>
      </label>
      <label>담당자
        <select value={query.assignee} onChange={(event) => navigate({ assignee: event.target.value })}>
          <option value="all">전체 담당자</option>
          {assignees.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label>정렬
        <select value={query.sort} onChange={(event) => navigate({ sort: event.target.value as Sort })}>
          <option value="recent">최근 업데이트순</option>
          <option value="oldest">오래된순</option>
        </select>
      </label>
    </form>
  )
}

interface RowProps { ticket: Ticket; href: string; selected: boolean; onOpen: (id: string) => void }

function TicketRow({ ticket, href, selected, onOpen }: RowProps) {
  const [open, setOpen] = useState(false)
  probe.rowRenders++
  return (
    <tr aria-current={selected || undefined}>
      <td>{ticket.id}</td>
      <td>
        <a href={href} onClick={(event) => {
          // A hand-rolled link has to leave new-tab and new-window clicks to the browser, as router links do.
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          onOpen(ticket.id)
        }}>{ticket.subject}</a>
        <button type="button" className="preview-toggle" aria-expanded={open} aria-label={`${ticket.id} 미리보기`} onClick={() => setOpen(!open)}>
          {open ? '접기' : '미리보기'}
        </button>
        {open && <p className="ticket-preview">{ticket.message}</p>}
      </td>
      <td>{ticket.customerName}</td>
      <td><span className="status" data-status={ticket.status}>{statusLabels[ticket.status]}</span></td>
      <td>{assigneeName(ticket.assigneeId)}</td>
      <td><time dateTime={ticket.updatedAt}>{formatDateTime(ticket.updatedAt)}</time></td>
    </tr>
  )
}

// Comparison build only (?variant=memo): what React needs to skip unchanged rows.
const MemoRow = memo(TicketRow)
const openTicket = (id: string) => navigate({ ticket: id })

export function TicketList({ query, tickets }: { query: ListQuery; tickets: UseQueryResult<Ticket[]> }) {
  const density = useUiStore((state) => state.density)
  const heading = (count?: number) => (
    <h2 id="results-title">검색 결과{count !== undefined && <span className="tickets-count">{count}건</span>}</h2>
  )

  if (tickets.isPending) {
    return <section className="tickets-results" aria-labelledby="results-title">{heading()}<p role="status">티켓을 불러오는 중입니다.</p></section>
  }
  if (tickets.isError) {
    return (
      <section className="tickets-results" aria-labelledby="results-title">
        {heading()}
        <p role="alert">티켓을 불러오지 못했습니다.</p>
        <button type="button" onClick={() => tickets.refetch()}>다시 시도</button>
      </section>
    )
  }

  const filtered = filterTickets(tickets.data, query)
  const { items, page, pageCount } = pageOf(filtered, query.page, conditions.pageSize)
  const memoized = conditions.variant === 'memo'
  const Row = memoized ? MemoRow : TicketRow

  return (
    <section className="tickets-results" aria-labelledby="results-title">
      {heading(filtered.length)}
      {filtered.length === 0 ? <p role="status">조건에 맞는 티켓이 없습니다.</p> : (
        <>
          <div className="tickets-table-scroll" role="region" aria-label="티켓 목록 표" tabIndex={0}>
            <table className="tickets-table" data-density={density}>
              <thead>
                <tr><th scope="col">번호</th><th scope="col">제목</th><th scope="col">고객</th><th scope="col">상태</th><th scope="col">담당자</th><th scope="col">최종 업데이트</th></tr>
              </thead>
              <tbody>
                {items.map((ticket) => (
                  <Row
                    key={ticket.id}
                    ticket={ticket}
                    href={hrefFor(changeQuery(query, { ticket: ticket.id }))}
                    selected={ticket.id === query.ticket}
                    onOpen={memoized ? openTicket : (id) => navigate({ ticket: id })}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <nav className="tickets-pager" aria-label="페이지 이동">
            <button type="button" disabled={page <= 1} onClick={() => navigate({ page: page - 1 })}>이전</button>
            <span>{page} / {pageCount}</span>
            <button type="button" disabled={page >= pageCount} onClick={() => navigate({ page: page + 1 })}>다음</button>
          </nav>
        </>
      )}
    </section>
  )
}
