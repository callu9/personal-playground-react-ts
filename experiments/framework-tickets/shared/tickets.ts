// Framework-agnostic ticket model shared by the React, Vue and Angular candidates and the mock API.
export const ticketStatuses = ['new', 'in_progress', 'waiting_customer', 'resolved'] as const
export type TicketStatus = (typeof ticketStatuses)[number]

export const statusLabels: Record<TicketStatus, string> = {
  new: '신규',
  in_progress: '처리 중',
  waiting_customer: '고객 응답 대기',
  resolved: '처리 완료',
}

export const assignees = [
  { id: 'jiyun', name: '김지윤' },
  { id: 'minsu', name: '박민수' },
  { id: 'soyeon', name: '이소연' },
] as const

export const assigneeName = (id: string) => assignees.find((assignee) => assignee.id === id)?.name ?? '미배정'

export interface TicketHistoryItem { id: string; message: string; createdAt: string }

export interface Ticket {
  id: string
  subject: string
  customerName: string
  status: TicketStatus
  assigneeId: string
  updatedAt: string
  message: string
  history: TicketHistoryItem[]
}

export interface TicketDraft { status: TicketStatus; assigneeId: string; reply: string }

export const replyMaxLength = 500
export const ticketMessages = {
  replyRequired: '처리 완료로 바꾸려면 답변을 입력하세요.',
  replyTooLong: `답변은 ${replyMaxLength}자까지 쓸 수 있습니다.`,
  saveFailed: '저장하지 못해 변경을 되돌렸습니다.',
  saved: '저장했습니다.',
}

// Counters read by the tests and the measurement script; every candidate increments the same object.
interface Probe { rowRenders: number; filterCalls: number }
export const probe: Probe = ((globalThis as { __ticketProbe?: Probe }).__ticketProbe ??= { rowRenders: 0, filterCalls: 0 })

const subjects = ['결제 내역 확인 요청', '로그인 오류 문의', '권한 변경 요청', '요금제 변경 상담', '조직 초대 메일 미수신', '정산 영수증 발급 요청', '대시보드 데이터 문의', '계정 삭제 요청', 'API 사용량 확인', '프로필 정보 수정', '서비스 해지 문의', '알림 설정 문의']
const customers = ['주식회사 유니크', '스튜디오 알파', '베타 컴퍼니', '감마랩', '델타 파트너스', '에코 서비스', '플로우웍스', '그린 컴퍼니', '하이브 솔루션', '인사이트랩', '제타 주식회사', '오로라 커머스']

// Seeded so every candidate and every load sees the same tickets in the same order.
export function createTickets(count: number): Ticket[] {
  let seed = 20_261_204
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value)
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296
  }
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]
  const start = Date.UTC(2026, 10, 30, 9)
  return Array.from({ length: count }, (_, index) => {
    const subject = pick(subjects)
    const updatedAt = new Date(start - index * 37 * 60_000).toISOString()
    return {
      id: `TKT-${1001 + index}`,
      subject,
      customerName: pick(customers),
      status: pick(ticketStatuses),
      assigneeId: pick(assignees).id,
      updatedAt,
      message: `${subject} 건으로 문의드립니다. 확인 후 답변 부탁드립니다.`,
      history: [{ id: `TKT-${1001 + index}-created`, message: '티켓이 접수되었습니다.', createdAt: updatedAt }],
    }
  })
}

export type Sort = 'recent' | 'oldest'
export interface ListFilters { q: string; status: TicketStatus | 'all'; assignee: string; sort: Sort }

export function filterTickets(tickets: readonly Ticket[], filters: ListFilters): Ticket[] {
  probe.filterCalls++
  const keyword = filters.q.trim().toLocaleLowerCase()
  const found = tickets.filter((ticket) =>
    (!keyword || [ticket.id, ticket.subject, ticket.customerName].some((value) => value.toLocaleLowerCase().includes(keyword)))
    && (filters.status === 'all' || ticket.status === filters.status)
    && (filters.assignee === 'all' || ticket.assigneeId === filters.assignee))
  // ISO strings in UTC compare in time order.
  return found.sort((a, b) => filters.sort === 'oldest' ? a.updatedAt.localeCompare(b.updatedAt) : b.updatedAt.localeCompare(a.updatedAt))
}

export interface ListQuery extends ListFilters { page: number; ticket: string | null }

export function parseQuery(get: (name: string) => string | null | undefined): ListQuery {
  const status = get('status')
  const assignee = get('assignee')
  const page = Number(get('page'))
  return {
    q: get('q') ?? '',
    status: ticketStatuses.find((value) => value === status) ?? 'all',
    assignee: assignees.find(({ id }) => id === assignee)?.id ?? 'all',
    sort: get('sort') === 'oldest' ? 'oldest' : 'recent',
    page: Number.isInteger(page) && page > 1 ? page : 1,
    ticket: get('ticket') || null,
  }
}

// A default becomes null so each router can drop the parameter from the URL.
export function queryParams(query: ListQuery): Record<keyof ListQuery, string | null> {
  return {
    q: query.q || null,
    status: query.status === 'all' ? null : query.status,
    assignee: query.assignee === 'all' ? null : query.assignee,
    sort: query.sort === 'recent' ? null : query.sort,
    page: query.page > 1 ? String(query.page) : null,
    ticket: query.ticket,
  }
}

const filterKeys = ['q', 'status', 'assignee', 'sort'] as const

// A filter change starts again from the first page.
export function changeQuery(query: ListQuery, change: Partial<ListQuery>): ListQuery {
  const filtered = filterKeys.some((key) => key in change && change[key] !== query[key])
  return { ...query, ...change, ...(filtered ? { page: 1 } : {}) }
}

export function pageOf<T>(items: readonly T[], page: number, pageSize: number) {
  const pageCount = Math.max(Math.ceil(items.length / pageSize), 1)
  const current = Math.min(Math.max(page, 1), pageCount)
  return { items: items.slice((current - 1) * pageSize, current * pageSize), page: current, pageCount }
}

export const draftFrom = (ticket: Ticket): TicketDraft => ({ status: ticket.status, assigneeId: ticket.assigneeId, reply: '' })

export const hasChanges = (ticket: Ticket, draft: TicketDraft) =>
  draft.status !== ticket.status || draft.assigneeId !== ticket.assigneeId || draft.reply.trim() !== ''

export function validateDraft(ticket: Ticket, draft: TicketDraft): { reply?: string } {
  if (draft.reply.trim().length > replyMaxLength) return { reply: ticketMessages.replyTooLong }
  if (draft.status === 'resolved' && ticket.status !== 'resolved' && !draft.reply.trim()) return { reply: ticketMessages.replyRequired }
  return {}
}

export function applyTicketUpdate(ticket: Ticket, draft: TicketDraft, updatedAt: string): Ticket {
  const added: TicketHistoryItem[] = []
  const item = (kind: string, message: string) => added.push({ id: `${ticket.id}-${updatedAt}-${kind}`, message, createdAt: updatedAt })
  if (draft.status !== ticket.status) item('status', `상태 변경: ${statusLabels[ticket.status]} → ${statusLabels[draft.status]}`)
  if (draft.assigneeId !== ticket.assigneeId) item('assignee', `담당자 변경: ${assigneeName(ticket.assigneeId)} → ${assigneeName(draft.assigneeId)}`)
  if (draft.reply.trim()) item('reply', `답변: ${draft.reply.trim()}`)
  return { ...ticket, status: draft.status, assigneeId: draft.assigneeId, updatedAt, history: [...added.reverse(), ...ticket.history] }
}

export const replaceTicket = (tickets: readonly Ticket[], next: Ticket) => tickets.map((ticket) => ticket.id === next.id ? next : ticket)

// One formatter for every row: creating it per call dominates long lists.
const dateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' })
export const formatDateTime = (value: string) => dateFormat.format(new Date(value))
