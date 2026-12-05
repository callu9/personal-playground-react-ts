import { execFileSync } from 'node:child_process'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import os from 'node:os'
import { extname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { gzipSync } from 'node:zlib'
import { chromium } from '@playwright/test'
import { build, preview } from 'vite'
import { experimentPath } from '../experiments/framework-tickets/shared/contract.ts'

const arg = (name, fallback) => process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const loads = Number(arg('loads', 5))
const cpuRate = Number(arg('cpu', 4))
const pageSizes = arg('page-sizes', '20,1000').split(',').map(Number)
const outFile = arg('out', 'test-results/framework-tickets.json')
const outDir = 'test-results/framework-tickets-dist'
const rows = 1000
const settleMs = 500
const keyword = 'TKT-10'
const candidates = [
  { id: 'react', framework: 'react', variant: null },
  { id: 'react-memo', framework: 'react', variant: 'memo' },
  { id: 'vue', framework: 'vue', variant: null },
  { id: 'vue-string-href', framework: 'vue', variant: 'string-href' },
  { id: 'angular', framework: 'angular', variant: null },
]
// Same text as ticketMessages.saved in shared/tickets.ts.
const savedMessage = '저장했습니다.'

const median = (values) => {
  const sorted = values.filter((value) => value !== null).sort((a, b) => a - b)
  return sorted.length ? (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2 : null
}

// Code lines per concern: blank lines and comment-only lines are not counted.
const react = (file) => `experiments/framework-tickets/react/${file}`
const vue = (file) => `frameworks/vue/experiments/framework-tickets/${file}`
const angular = (file) => `frameworks/angular/experiments/framework-tickets/${file}`
const concernFiles = {
  react: {
    server: [react('ticketQueries.ts')], url: [react('listQuery.ts')], store: [react('uiStore.ts')],
    list: [react('TicketList.tsx')], form: [react('TicketDetail.tsx')],
    shell: [react('App.tsx'), react('main.tsx'), react('conditions.ts'), react('index.html')], config: [],
  },
  vue: {
    server: [vue('ticketQueries.ts')], url: [vue('listQuery.ts')], store: [vue('uiStore.ts')],
    list: [vue('TicketFilters.vue'), vue('TicketList.vue'), vue('TicketRow.vue')], form: [vue('TicketDetail.vue')],
    shell: [vue('App.vue'), vue('main.ts'), vue('conditions.ts'), vue('index.html')],
    config: ['frameworks/vue/vite.config.ts', 'frameworks/vue/tsconfig.json', 'frameworks/vue/typecheck.cjs'],
  },
  angular: {
    server: [angular('tickets-store.ts')], url: [angular('list-query.ts')], store: [angular('ui-store.ts')],
    list: [angular('ticket-filters.ts'), angular('ticket-list.ts'), angular('ticket-row.ts')], form: [angular('ticket-detail.ts')],
    shell: [angular('app.ts'), angular('main.ts'), angular('conditions.ts'), angular('index.html')],
    config: ['frameworks/angular/angular.json', 'frameworks/angular/tsconfig.json'],
  },
}

async function codeLines(file) {
  const text = await readFile(file, 'utf8')
  return text.split('\n').filter((line) => {
    const trimmed = line.trim()
    return trimmed && !/^(\/\/|\/\*|\*|<!--)/.test(trimmed)
  }).length
}

async function lines() {
  const result = {}
  for (const [framework, concerns] of Object.entries(concernFiles)) {
    result[framework] = {}
    for (const [concern, files] of Object.entries(concerns)) {
      result[framework][concern] = { lines: (await Promise.all(files.map(codeLines))).reduce((sum, value) => sum + value, 0), files }
    }
  }
  return result
}

async function sizes(files) {
  const total = { js: { raw: 0, gzip: 0 }, css: { raw: 0, gzip: 0 }, files: [] }
  for (const file of files) {
    const body = await readFile(file)
    const kind = extname(file) === '.css' ? 'css' : 'js'
    total[kind].raw += body.length
    total[kind].gzip += gzipSync(body).length
    total.files.push(file)
  }
  return total
}

async function bundles() {
  // React: follow the entry's static imports in the Vite manifest.
  const manifest = JSON.parse(await readFile(join(outDir, '.vite/manifest.json'), 'utf8'))
  const reactFiles = new Set()
  const visit = (key) => {
    const chunk = manifest[key]
    if (!chunk || reactFiles.has(join(outDir, chunk.file))) return
    reactFiles.add(join(outDir, chunk.file))
    for (const css of chunk.css ?? []) reactFiles.add(join(outDir, css))
    for (const imported of chunk.imports ?? []) visit(imported)
  }
  visit('experiments/framework-tickets/react/index.html')
  const listAssets = async (directory) => (await readdir(directory)).filter((file) => /\.(js|css)$/.test(file)).map((file) => join(directory, file))
  return {
    react: await sizes([...reactFiles]),
    vue: await sizes(await listAssets('frameworks/vue/dist/framework-tickets/assets')),
    angular: await sizes(await listAssets('frameworks/angular/dist/framework-tickets/browser')),
  }
}

async function versions() {
  const version = async (name, from = '.') => JSON.parse(await readFile(join(from, 'node_modules', name, 'package.json'), 'utf8')).version
  return {
    react: await version('react'), '@tanstack/react-query': await version('@tanstack/react-query'), zustand: await version('zustand'),
    vue: await version('vue'), pinia: await version('pinia'), '@tanstack/vue-query': await version('@tanstack/vue-query'), 'vue-router': await version('vue-router'),
    '@angular/core': await version('@angular/core'), rxjs: await version('rxjs'),
    vite: await version('vite'), '@angular/build': await version('@angular/build', 'frameworks/angular'),
    'typescript (frameworks)': await version('typescript', 'frameworks/angular'),
  }
}

async function load(browser, origin, candidate, pageSize, round) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  try {
    const page = await context.newPage()
    await page.addInitScript(() => {
      const measure = window.__measure = { events: [], mutations: 0, firstRowsAt: null, clickAt: null, listChangedAt: null, watching: false }
      // Save only: from the press to the first change inside the list, which may land after the next paint.
      document.addEventListener('pointerdown', (event) => { if (measure.watching && measure.clickAt === null) measure.clickAt = event.timeStamp }, true)
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          measure.events.push({ startTime: entry.startTime, processingStart: entry.processingStart, processingEnd: entry.processingEnd, duration: entry.duration, interactionId: entry.interactionId })
        }
      }).observe({ type: 'event', durationThreshold: 16, buffered: true })
      // Changed nodes and attributes, counted the same way for every framework.
      new MutationObserver((records) => {
        for (const record of records) measure.mutations += record.type === 'childList' ? record.addedNodes.length + record.removedNodes.length : 1
        if (measure.firstRowsAt === null && document.querySelector('.tickets-table tbody tr')) measure.firstRowsAt = performance.now()
        const inList = (record) => (record.target.nodeType === 1 ? record.target : record.target.parentElement)?.closest('.tickets-table tbody')
        if (measure.clickAt !== null && measure.listChangedAt === null && records.some(inList)) measure.listChangedAt = performance.now()
      }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
    })
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuRate })
    const params = new URLSearchParams({ rows: String(rows), pageSize: String(pageSize), ...(candidate.variant ? { variant: candidate.variant } : {}) })
    await page.goto(`${origin}${experimentPath}${candidate.framework}/?${params}`)
    const tableRows = page.locator('.tickets-table tbody tr')
    await tableRows.nth(Math.min(pageSize, rows) - 1).waitFor()
    await delay(800)

    const snapshot = () => page.evaluate(() => ({
      at: performance.now(), rowRenders: window.__ticketProbe.rowRenders, filterCalls: window.__ticketProbe.filterCalls, mutations: window.__measure.mutations,
    }))
    const steps = []
    // Every step waits for its visible effect, so an input that silently did nothing fails the run instead of looking fast.
    const step = async (kind, action, settled) => {
      const before = await snapshot()
      if (kind === 'save') await page.evaluate(() => Object.assign(window.__measure, { watching: true, clickAt: null, listChangedAt: null }))
      await action()
      await settled()
      await delay(settleMs)
      const after = await snapshot()
      const listMs = kind === 'save'
        ? await page.evaluate(() => { const { clickAt, listChangedAt } = window.__measure; window.__measure.watching = false; return clickAt !== null && listChangedAt !== null ? listChangedAt - clickAt : null })
        : undefined
      steps.push({ kind, from: before.at, to: after.at, rowRenders: after.rowRenders - before.rowRenders, filterCalls: after.filterCalls - before.filterCalls, mutations: after.mutations - before.mutations, ...(listMs !== undefined && { listMs }) })
    }
    const textChanges = (selector, before) => page.waitForFunction(([target, text]) => document.querySelector(target)?.textContent !== text, [selector, before])

    const toggle = page.getByRole('button', { name: '촘촘하게 보기' })
    for (let index = 0; index < 4; index++) {
      const density = await page.locator('.tickets-table').getAttribute('data-density')
      await step('density', () => toggle.click(), () => page.waitForFunction((value) => document.querySelector('.tickets-table')?.getAttribute('data-density') !== value, density))
    }

    const form = page.getByRole('form', { name: '티켓 처리' })
    for (let index = 0; index < 4; index++) {
      // A saved ticket moves to the top, so the sixth row is always a ticket not saved yet.
      const row = tableRows.nth(5)
      const id = (await row.locator('td').first().textContent()).trim()
      await step('open', () => row.getByRole('link').click(), () => page.locator('.ticket-detail').filter({ hasText: id }).waitFor())
      // A reply is a valid change for every status, so no save stops at validation.
      await form.getByLabel('답변').fill(`측정 저장 ${index + 1}`)
      await delay(300)
      await step('save', () => form.getByRole('button', { name: '저장', exact: true }).click(), () => form.getByText(savedMessage).waitFor())
    }

    if (pageSize < rows) {
      const next = page.getByRole('navigation', { name: '페이지 이동' }).getByRole('button', { name: '다음' })
      for (let index = 0; index < 4; index++) {
        const position = await page.locator('.tickets-pager').textContent()
        await step('page', () => next.click(), () => textChanges('.tickets-pager', position))
      }
    }

    await page.getByRole('searchbox').click()
    await delay(300)
    for (let index = 0; index < keyword.length; index++) {
      const typed = keyword.slice(0, index + 1)
      await step('search', () => page.keyboard.press(keyword[index]), () => page.waitForFunction((value) => new URL(location.href).searchParams.get('q') === value, typed))
    }

    const { events, firstRowsAt, hidden } = await page.evaluate(() => ({ events: window.__measure.events, firstRowsAt: window.__measure.firstRowsAt, hidden: document.visibilityState !== 'visible' }))
    if (hidden) throw new Error('Measurement page was hidden')
    const byInteraction = new Map()
    for (const entry of events.filter(({ interactionId }) => interactionId > 0)) {
      const kept = byInteraction.get(entry.interactionId)
      if (!kept || entry.duration > kept.duration) byInteraction.set(entry.interactionId, entry)
    }
    for (const entry of byInteraction.values()) {
      const owner = steps.find(({ from, to }) => entry.startTime >= from && entry.startTime <= to)
      if (owner) owner.durationMs = Math.max(owner.durationMs ?? 0, entry.duration)
    }
    return { candidate: candidate.id, framework: candidate.framework, variant: candidate.variant, pageSize, rows, cpuRate, round, firstRowsMs: firstRowsAt, steps }
  } finally {
    await context.close()
  }
}

function aggregate(samples) {
  const groups = new Map()
  for (const sample of samples) {
    for (const kind of new Set(sample.steps.map((item) => item.kind))) {
      const key = [sample.candidate, sample.pageSize, kind].join('|')
      groups.set(key, [...(groups.get(key) ?? []), { sample, steps: sample.steps.filter((item) => item.kind === kind) }])
    }
  }
  return [...groups.values()].map((group) => {
    const [{ sample: { candidate, framework, variant, pageSize, rows: rowCount, cpuRate: rate }, steps: [{ kind }] }] = group
    const allSteps = group.flatMap(({ steps }) => steps)
    // Below the 16 ms Event Timing threshold nothing is reported; it counts as 0 here so those loads are not dropped.
    const ms = (item) => item.durationMs ?? 0
    // Per load, the slowest interaction of this kind (INP-style for a handful of interactions).
    const worst = group.map(({ steps }) => Math.max(...steps.map(ms)))
    const list = allSteps.filter((item) => item.listMs !== undefined).map((item) => item.listMs)
    return {
      candidate, framework, variant, pageSize, rows: rowCount, cpuRate: rate, kind, loads: group.length,
      interactions: allSteps.length, belowThreshold: allSteps.filter((item) => item.durationMs === undefined).length,
      worstMs: median(worst), worstMinMs: Math.min(...worst), worstMaxMs: Math.max(...worst),
      durationMs: median(allSteps.map(ms)),
      ...(list.length && { listMs: median(list), listMissing: list.filter((value) => value === null).length }),
      rowRenders: median(allSteps.map((item) => item.rowRenders)),
      filterCalls: median(allSteps.map((item) => item.filterCalls)),
      mutations: median(allSteps.map((item) => item.mutations)),
    }
  })
}

function loadAggregate(samples) {
  const keys = [...new Set(samples.map((sample) => `${sample.candidate}|${sample.pageSize}`))]
  return keys.map((key) => {
    const group = samples.filter((sample) => `${sample.candidate}|${sample.pageSize}` === key)
    return { candidate: group[0].candidate, pageSize: group[0].pageSize, loads: group.length, firstRowsMs: median(group.map((sample) => sample.firstRowsMs)) }
  })
}

execFileSync('npm', ['run', 'build:frameworks'], { stdio: 'inherit' })
await build({ configFile: 'vite.config.ts', logLevel: 'warn', build: { outDir, emptyOutDir: true, manifest: true } })
const server = await preview({ logLevel: 'warn', build: { outDir }, preview: { host: '127.0.0.1', port: 0, strictPort: true } })
const origin = `http://127.0.0.1:${server.httpServer.address().port}`
try {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const samples = []
    const matrix = pageSizes.flatMap((pageSize) => candidates.map((candidate) => ({ candidate, pageSize })))
    for (let round = 1; round <= loads; round++) {
      // Rotate the order so no candidate always runs first after a cold start.
      const rotated = [...matrix.slice(round - 1), ...matrix.slice(0, round - 1)]
      for (const { candidate, pageSize } of rotated) samples.push(await load(browser, origin, candidate, pageSize, round))
      console.log(`round ${round}/${loads} done, ${samples.length} loads`)
    }
    await mkdir('test-results', { recursive: true })
    await writeFile(outFile, JSON.stringify({
      environment: {
        platform: `${os.platform()} ${os.release()} ${os.arch()}`, cpu: os.cpus()[0].model, cores: os.cpus().length, memoryGiB: Math.round(os.totalmem() / 2 ** 30),
        node: process.version, chrome: browser.version(), viewport: '1280x900', ...(await versions()),
      },
      protocol: {
        rows, pageSizes, loads, cpuRate, settleMs, keyword,
        steps: 'density x4, (open + save) x4, page x4 when paged, search one key at a time',
        duration: 'Event Timing, 16 ms threshold (below it counts as 0); per load the slowest interaction of a kind, then the median across loads',
        listMs: 'save only: pointerdown to the first DOM change inside the table body, median of all saves',
        counters: 'rowRenders = row render/refresh count, filterCalls = filterTickets calls, mutations = MutationObserver nodes and attributes, per step',
      },
      lines: await lines(), bundles: await bundles(), loads: loadAggregate(samples), aggregate: aggregate(samples), samples,
    }, null, 2))
    console.log(`wrote ${outFile}`)
  } finally {
    await browser.close()
  }
} finally {
  await new Promise((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()))
}
