import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { expect, test, type Page } from '@playwright/test'
import { compileScript, parse } from '@vue/compiler-sfc'
import { experimentPath, failToken, frameworks, type Framework } from '../experiments/framework-tickets/shared/contract'
import { createTickets, filterTickets, parseQuery, ticketMessages, ticketStatuses } from '../experiments/framework-tickets/shared/tickets'

const open = (page: Page, framework: Framework, params: Record<string, string> = {}) =>
  page.goto(`${experimentPath}${framework}/?${new URLSearchParams(params)}`)

const rows = (page: Page) => page.locator('.tickets-table tbody tr')
const filters = (page: Page) => page.getByRole('search', { name: '티켓 검색 및 필터' })
const ticketForm = (page: Page) => page.getByRole('form', { name: '티켓 처리' })
const firstId = async (page: Page) => (await rows(page).first().locator('td').first().textContent())!.trim()

// Holds the save request at the network layer so the optimistic state can be checked before the server answers.
async function holdSave(page: Page) {
  let release!: () => void
  let continued!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  const sent = new Promise<void>((resolve) => { continued = resolve })
  await page.route(/\/api\/framework-tickets\/[\w-]+\/tickets\/TKT-\d+$/, async (route) => {
    await gate
    await route.continue()
    continued()
  }, { times: 1 })
  return async () => { release(); await sent }
}

// Lets the page finish what is already queued: a task for pending events or responses, then a frame for rendering.
const settle = (page: Page) => page.evaluate(() => new Promise((resolve) => setTimeout(() => requestAnimationFrame(() => setTimeout(resolve)))))

async function openFirstTicket(page: Page) {
  const id = await firstId(page)
  await rows(page).first().getByRole('link').click()
  await expect(page.locator('.ticket-detail')).toContainText(id)
  return id
}

for (const framework of frameworks) {
  test.describe(`${framework} ticket desk`, () => {
    test('keeps page, filters and keyword in the URL across reload and back', async ({ page }) => {
      await open(page, framework)
      await expect(rows(page)).toHaveCount(20)
      const pager = page.getByRole('navigation', { name: '페이지 이동' })
      await expect(pager).toContainText('1 / 5')
      await pager.getByRole('button', { name: '다음' }).click()
      await expect(pager).toContainText('2 / 5')
      await expect(rows(page).first()).toContainText('TKT-1021')

      await filters(page).getByLabel('상태').selectOption('resolved')
      await expect.poll(() => new URL(page.url()).searchParams.get('status')).toBe('resolved')
      expect(new URL(page.url()).searchParams.has('page')).toBe(false)
      await filters(page).getByLabel('검색어').fill('정산')
      await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe('정산')
      const filter = { status: 'resolved', q: '정산' } as Record<string, string>
      const count = `${filterTickets(createTickets(100), parseQuery((name) => filter[name])).length}건`
      await expect(page.locator('.tickets-count')).toHaveText(count)

      await page.reload()
      await expect(filters(page).getByLabel('상태')).toHaveValue('resolved')
      await expect(filters(page).getByLabel('검색어')).toHaveValue('정산')
      await expect(page.locator('.tickets-count')).toHaveText(count)

      // The keyword replaced the status entry, so one step back is page 2 without filters.
      await page.goBack()
      await expect(filters(page).getByLabel('상태')).toHaveValue('all')
      await expect(pager).toContainText('2 / 5')
    })

    test('validates the reply, shows a save at once and rolls back a failed one', async ({ page }) => {
      const patches: string[] = []
      page.on('request', (request) => { if (request.method() === 'PATCH') patches.push(request.url()) })
      await open(page, framework, { status: 'new' })
      await expect(rows(page).first()).toBeVisible()
      const id = await openFirstTicket(page)
      await expect(page.locator('.tickets-table tr[aria-current="true"]')).toContainText(id)
      const form = ticketForm(page)
      await form.getByLabel('상태').selectOption('resolved')
      // Leaving the empty reply is not a save attempt: the error waits for the button.
      await form.getByLabel('답변').focus()
      await form.getByLabel('답변').blur()
      await settle(page)
      await expect(form.getByText(ticketMessages.replyRequired)).toHaveCount(0)
      await form.getByRole('button', { name: '저장' }).click()
      await expect(form.getByText(ticketMessages.replyRequired)).toBeVisible()
      await expect(form.getByLabel('답변')).toHaveAttribute('aria-invalid', 'true')
      // Spaces alone are not a reply in any candidate.
      await form.getByLabel('답변').fill('   ')
      await form.getByRole('button', { name: '저장' }).click()
      await expect(form.getByText(ticketMessages.replyRequired)).toBeVisible()
      await expect(rows(page).filter({ hasText: id })).toHaveCount(1)

      await form.getByLabel('답변').fill('확인했습니다')
      let release = await holdSave(page)
      await form.getByRole('button', { name: '저장' }).click()
      // Still waiting for the server, yet the ticket already left the "new" filter.
      await expect(rows(page).filter({ hasText: id })).toHaveCount(0)
      await expect(form.getByRole('button', { name: '저장 중…' })).toBeDisabled()
      await release()
      await expect(form.getByRole('status')).toHaveText(ticketMessages.saved)
      await expect(page.locator('.ticket-history li').first()).toContainText('답변: 확인했습니다')
      await expect(form.getByLabel('답변')).toHaveValue('')

      const failedId = await openFirstTicket(page)
      await form.getByLabel('상태').selectOption('in_progress')
      await form.getByLabel('답변').fill(`${failToken} 실패 확인`)
      release = await holdSave(page)
      await form.getByRole('button', { name: '저장' }).click()
      await expect(rows(page).filter({ hasText: failedId })).toHaveCount(0)
      await release()
      await expect(form.getByRole('alert')).toHaveText(ticketMessages.saveFailed)
      await expect(rows(page).filter({ hasText: failedId }).locator('.status')).toHaveText('신규')
      await expect(form.getByLabel('답변')).toHaveValue(`${failToken} 실패 확인`)

      // Trying again clears the old failure while the new save is pending.
      await form.getByLabel('답변').fill('다시 저장')
      release = await holdSave(page)
      await form.getByRole('button', { name: '저장' }).click()
      await expect(form.getByRole('button', { name: '저장 중…' })).toBeDisabled()
      await expect(form.getByRole('alert')).toHaveCount(0)
      await release()
      await expect(form.getByRole('status')).toHaveText(ticketMessages.saved)
      // The blank reply never reached the server: the first save, the failure and the retry.
      expect(patches).toHaveLength(3)
    })

    test('filters while a Korean syllable is still being composed', async ({ page }) => {
      await open(page, framework)
      await expect(rows(page)).toHaveCount(20)
      const keyword = filters(page).getByLabel('검색어')
      const q = () => new URL(page.url()).searchParams.get('q')
      await keyword.focus()
      const cdp = await page.context().newCDPSession(page)
      // Each syllable passes through its jamo before the IME commits it, the way a Korean keyboard sends it.
      const compose = async (steps: string[]) => {
        for (const text of steps) await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
      }
      await compose(['ㅈ', '저', '정'])
      await expect.poll(q).toBe('정')
      await cdp.send('Input.insertText', { text: '정' })
      await compose(['ㅅ', '사', '산'])
      await expect.poll(q).toBe('정산')
      await cdp.send('Input.insertText', { text: '산' })
      await expect(keyword).toHaveValue('정산')
      await expect.poll(q).toBe('정산')

      await open(page, framework)
      await openFirstTicket(page)
      const reply = ticketForm(page).getByLabel('답변')
      await reply.focus()
      await compose(['ㅎ', '화', '확'])
      await expect(ticketForm(page).getByRole('button', { name: '저장', exact: true })).toBeEnabled()
      await cdp.send('Input.insertText', { text: '확' })
      await expect(reply).toHaveValue('확')
    })

    test('keeps every key of a keyword typed quickly on a slow CPU', async ({ page }) => {
      await open(page, framework)
      await expect(rows(page)).toHaveCount(20)
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      const keyword = filters(page).getByLabel('검색어')
      await keyword.pressSequentially('TKT-10')
      await expect(keyword).toHaveValue('TKT-10')
      await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe('TKT-10')
    })

    test('leaves a modified click on a row link to the browser and adds no entry for the open ticket', async ({ page, context }) => {
      await open(page, framework)
      const id = await firstId(page)
      const opened = context.waitForEvent('page', { timeout: 5_000 })
      await rows(page).first().getByRole('link').click({ modifiers: ['ControlOrMeta'] })
      expect(new URL((await opened).url()).searchParams.get('ticket')).toBe(id)
      expect(new URL(page.url()).searchParams.has('ticket')).toBe(false)

      await openFirstTicket(page)
      await rows(page).first().getByRole('link').click()
      await page.goBack()
      await expect(page.locator('.ticket-detail')).toHaveCount(0)
    })

    test('switches row density from the header and marks no row link as the current page', async ({ page }) => {
      await open(page, framework)
      const table = page.locator('.tickets-table')
      const toggle = page.getByRole('button', { name: '촘촘하게 보기' })
      await expect(table).toHaveAttribute('data-density', 'comfortable')
      await toggle.click()
      await expect(toggle).toHaveAttribute('aria-pressed', 'true')
      await expect(table).toHaveAttribute('data-density', 'compact')
      await expect(table.locator('a[aria-current]')).toHaveCount(0)
    })
  })
}

test.describe('React habits carried into Vue and Angular', () => {
  test('Vue: destructuring the Pinia store freezes the value the table reads', async ({ page }) => {
    for (const [variant, density] of [['', 'compact'], ['store-destructure', 'comfortable']] as const) {
      await open(page, 'vue', variant ? { variant } : {})
      const toggle = page.getByRole('button', { name: '촘촘하게 보기' })
      await toggle.click()
      await expect(toggle).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('.tickets-table')).toHaveAttribute('data-density', density)
    }
  })

  test('Vue: a link target computed as a new object re-renders every visible row on each navigation', async ({ page }) => {
    const rowRenders = () => page.evaluate(() => (globalThis as unknown as { __ticketProbe: { rowRenders: number } }).__ticketProbe.rowRenders)
    for (const [variant, rendered] of [['', 20], ['string-href', 1]] as const) {
      await open(page, 'vue', variant ? { variant } : {})
      await expect(rows(page)).toHaveCount(20)
      const before = await rowRenders()
      await openFirstTicket(page)
      // Only the newly selected row changes; the rest re-render only when their link target is a new object.
      await expect.poll(async () => await rowRenders() - before).toBe(rendered)
    }
  })

  test('Vue: passing a destructured prop straight to watch() is rejected by the SFC compiler', async () => {
    const source = await readFile('frameworks/vue/probes/WatchDestructuredProp.vue', 'utf8')
    expect(() => compileScript(parse(source).descriptor, { id: 'probe' })).toThrow(/destructured prop and should not be passed directly to watch\(\)/)
  })

  test('Angular: mutating the list in place hides the optimistic change and keeps unsaved values after a rollback', async ({ page }) => {
    for (const [variant, duringSave, afterRollback] of [['', 0, 1], ['mutate-signal', 1, 0]] as const) {
      await open(page, 'angular', { status: 'new', ...(variant ? { variant } : {}) })
      await expect(rows(page).first()).toBeVisible()
      const id = await openFirstTicket(page)
      await ticketForm(page).getByLabel('상태').selectOption('in_progress')
      await ticketForm(page).getByLabel('답변').fill(`${failToken} 롤백 확인`)
      const release = await holdSave(page)
      await ticketForm(page).getByRole('button', { name: '저장' }).click()
      await expect(ticketForm(page).getByRole('button', { name: '저장 중…' })).toBeVisible()
      await expect(rows(page).filter({ hasText: id })).toHaveCount(duringSave)
      await release()
      await expect(ticketForm(page).getByRole('alert')).toHaveText(ticketMessages.saveFailed)
      await expect(rows(page).filter({ hasText: id })).toHaveCount(afterRollback)
    }
  })

  test('Angular: a linkedSignal source getter resets the draft and the result on every new ticket object', async ({ page }) => {
    for (const [variant, alerts, reply] of [['', 1, `${failToken} 입력 유지`], ['linked-source', 0, '']] as const) {
      await open(page, 'angular', { status: 'new', ...(variant ? { variant } : {}) })
      await expect(rows(page).first()).toBeVisible()
      const id = await openFirstTicket(page)
      await ticketForm(page).getByLabel('상태').selectOption('in_progress')
      await ticketForm(page).getByLabel('답변').fill(`${failToken} 입력 유지`)
      const release = await holdSave(page)
      await ticketForm(page).getByRole('button', { name: '저장' }).click()
      // The optimistic update moved the ticket out of the "new" filter before the server answered.
      await expect(rows(page).filter({ hasText: id })).toHaveCount(0)
      await release()
      // Rolled back: the ticket is "new" again.
      await expect(rows(page).filter({ hasText: id }).locator('.status')).toHaveText('신규')
      await expect(ticketForm(page).getByRole('button', { name: '저장 중…' })).toHaveCount(0)
      await expect(ticketForm(page).getByRole('alert')).toHaveCount(alerts)
      await expect(ticketForm(page).getByLabel('답변')).toHaveValue(reply)
    }
  })

  test('Angular: drawing the detail with @if hands the next ticket the pending save of the previous one', async ({ page }) => {
    for (const variant of ['', 'reuse-detail'] as const) {
      await open(page, 'angular', { status: 'new', ...(variant ? { variant } : {}) })
      await expect(rows(page).first()).toBeVisible()
      const saving = await openFirstTicket(page)
      await ticketForm(page).getByLabel('상태').selectOption('in_progress')
      const release = await holdSave(page)
      const response = page.waitForResponse((item) => item.request().method() === 'PATCH')
      await ticketForm(page).getByRole('button', { name: '저장' }).click()
      // The saved ticket leaves the "new" filter at once; open the next one while the save is still pending.
      await expect(rows(page).filter({ hasText: saving })).toHaveCount(0)
      await openFirstTicket(page)
      const form = ticketForm(page)
      await expect(form.getByRole('button', { name: variant ? '저장 중…' : '저장', exact: true })).toBeVisible()
      await release()
      await (await response).finished()
      await settle(page)
      // Read once, without retrying, after the same wait: the habit build shows the previous ticket's result by then
      // (its status and the success message), so its absence in the idiomatic build is not a matter of waiting longer.
      expect(await form.getByRole('status').count()).toBe(variant ? 1 : 0)
      expect(await form.getByLabel('상태').inputValue()).toBe(variant ? 'in_progress' : 'new')
    }
  })

  test('Angular: two async pipes on one HttpClient Observable send two more list requests', async ({ page }) => {
    for (const [variant, expected] of [['', 1], ['double-subscribe', 3]] as const) {
      let requests = 0
      const count = (request: { url(): string }) => { if (/\/tickets\?rows=/.test(request.url())) requests++ }
      page.on('request', count)
      await open(page, 'angular', variant ? { variant } : {})
      await expect(rows(page)).toHaveCount(20)
      if (variant) await expect(page.locator('.tickets-total')).toContainText('전체 100건')
      page.off('request', count)
      expect(requests).toBe(expected)
    }
  })

  test('Angular: tracking rows by $index leaves an open preview on another ticket after filtering', async ({ page }) => {
    for (const [variant, expanded] of [['', 'false'], ['track-index', 'true']] as const) {
      await open(page, 'angular', variant ? { variant } : {})
      const first = rows(page).first()
      const status = await first.locator('.status').getAttribute('data-status')
      await first.getByRole('button', { name: /미리보기/ }).click()
      await expect(first.getByRole('button', { name: /미리보기/ })).toHaveAttribute('aria-expanded', 'true')
      const other = ticketStatuses.find((value) => value !== status)!
      await filters(page).getByLabel('상태').selectOption(other)
      await expect(rows(page).first().locator('.status')).toHaveAttribute('data-status', other)
      await expect(rows(page).first().getByRole('button', { name: /미리보기/ })).toHaveAttribute('aria-expanded', expanded)
    }
  })

  test('Angular: the compiler rejects a template binding to a field the model does not have', async () => {
    const result = await promisify(execFile)('npx', ['ngc', '-p', 'probes/tsconfig.json'], { cwd: 'frameworks/angular' }).then(
      () => ({ code: 0, output: '' }),
      (error: { code: number; stdout: string; stderr: string }) => ({ code: error.code, output: error.stdout + error.stderr }),
    )
    expect(result.code).not.toBe(0)
    expect(result.output).toContain("Property 'assignee' does not exist on type 'Ticket'")
  })
})
