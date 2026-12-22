import { readFile, stat } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import type { Connect, Plugin } from 'vite'
import { apiPrefix, experimentPath, failToken, listDelayMs, rowOptions, saveDelayMs } from './shared/contract.ts'
import { applyTicketUpdate, assignees, createTickets, replaceTicket, ticketStatuses, validateDraft, type Ticket, type TicketDraft } from './shared/tickets.ts'

const root = fileURLToPath(new URL('../../', import.meta.url))
// The Vue and Angular candidates are built by their own toolchains; this server only hands out the output.
const builds: Record<string, string> = {
  vue: join(root, 'frameworks/vue/dist/framework-tickets'),
  angular: join(root, 'frameworks/angular/dist/framework-tickets/browser'),
}
const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.map': 'application/json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
}

const sessions = new Map<string, Ticket[]>()
// shortcut: keeps the latest 200 page-load datasets in memory; enough for local runs and tests.
const sessionLimit = 200

function remember(session: string, tickets: Ticket[]) {
  sessions.delete(session)
  sessions.set(session, tickets)
  if (sessions.size > sessionLimit) sessions.delete(sessions.keys().next().value!)
}

function sendJson(response: ServerResponse, status: number, value: unknown) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(value))
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  let body = ''
  for await (const chunk of request) {
    body += chunk
    if (body.length > 16_384) throw new Error('Request body too large')
  }
  return JSON.parse(body)
}

// The browser validates too, but the API must not trust it: same shape checks, then the same rule as the forms.
function parseDraft(value: unknown, ticket: Ticket): TicketDraft | null {
  if (!value || typeof value !== 'object') return null
  const { status, assigneeId, reply } = value as Record<string, unknown>
  const validStatus = ticketStatuses.find((item) => item === status)
  const validAssignee = assignees.find(({ id }) => id === assigneeId)
  if (!validStatus || !validAssignee || typeof reply !== 'string') return null
  const draft = { status: validStatus, assigneeId: validAssignee.id, reply }
  return validateDraft(ticket, draft).reply ? null : draft
}

async function handleApi(request: IncomingMessage, response: ServerResponse, session: string, id: string | undefined, url: URL) {
  if (request.method === 'GET' && !id) {
    const rows = Number(url.searchParams.get('rows'))
    if (!rowOptions.some((value) => value === rows)) return sendJson(response, 400, { error: 'Unsupported rows' })
    let tickets = sessions.get(session)
    if (tickets?.length !== rows) remember(session, tickets = createTickets(rows))
    await delay(listDelayMs)
    return sendJson(response, 200, tickets)
  }
  if (request.method === 'PATCH' && id) {
    const body = await readJson(request)
    await delay(saveDelayMs)
    // Read after the delay: a save that overlapped this one may have replaced the list meanwhile.
    const tickets = sessions.get(session)
    const ticket = tickets?.find((item) => item.id === id)
    if (!tickets || !ticket) return sendJson(response, 404, { error: 'Ticket not found' })
    const draft = parseDraft(body, ticket)
    if (!draft) return sendJson(response, 422, { error: 'Invalid update' })
    if (draft.reply.includes(failToken)) return sendJson(response, 500, { error: 'Save rejected by the mock API' })
    const saved = applyTicketUpdate(ticket, draft, new Date().toISOString())
    remember(session, replaceTicket(tickets, saved))
    return sendJson(response, 200, saved)
  }
  sendJson(response, 405, { error: 'Method not allowed' })
}

async function serveBuild(framework: string, path: string, response: ServerResponse) {
  const directory = builds[framework]
  const file = normalize(join(directory, path))
  if (!file.startsWith(directory + sep)) return sendJson(response, 404, { error: 'Not found' })
  // Unknown paths fall back to index.html so the client router can read them.
  const target = await stat(file).then((info) => info.isFile() ? file : join(directory, 'index.html'), () => join(directory, 'index.html'))
  try {
    const body = await readFile(target)
    response.writeHead(200, { 'Content-Type': contentTypes[extname(target)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' })
    response.end(body)
  } catch {
    response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end(`The ${framework} build is missing. Run npm run build:frameworks first.`)
  }
}

const buildPath = new RegExp(`^${experimentPath}(vue|angular)(/.*)?$`)
const apiPath = new RegExp(`^${apiPrefix}/([\\w-]{1,64})/tickets(?:/(TKT-\\d{1,6}))?$`)

function middleware(): Connect.NextHandleFunction {
  return (request, response, next) => {
    const url = new URL(request.url ?? '/', 'http://localhost')
    const build = url.pathname.match(buildPath)
    if (build) {
      if (!build[2]) {
        response.writeHead(302, { Location: `${experimentPath}${build[1]}/${url.search}` })
        return response.end()
      }
      let path: string
      try { path = decodeURIComponent(build[2]) } catch { return sendJson(response, 400, { error: 'Bad request' }) }
      return void serveBuild(build[1], path, response)
    }
    const api = url.pathname.match(apiPath)
    if (!api) return next()
    handleApi(request, response, api[1], api[2], url).catch(() => sendJson(response, 400, { error: 'Bad request' }))
  }
}

export function frameworkTickets(): Plugin {
  return {
    name: 'framework-tickets',
    configureServer(server) { server.middlewares.use(middleware()) },
    configurePreviewServer(server) { server.middlewares.use(middleware()) },
  }
}
