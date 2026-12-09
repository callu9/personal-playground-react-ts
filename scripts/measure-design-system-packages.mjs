import { spawnSync } from 'node:child_process'
import { cp, lstat, mkdir, readdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import { join, relative, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const arg = (name, fallback) => process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const runs = Number(arg('runs', 5))
const flows = Number(arg('flows', 3))
const outFile = arg('out', 'test-results/design-system-packages.json')

const root = resolve('.')
const fixtures = join(root, 'experiments/design-system-packages')
// Inside the repository so react, vite and typescript resolve from the root node_modules, as if the consumer had its own copy.
const work = join(root, 'test-results/design-system-packages-work')
const viteBin = join(root, 'node_modules/vite/bin/vite.js')
const tscBin = join(root, 'node_modules/typescript/bin/tsc')
// npm exports its own config to scripts; a nested npm would read the repository's prefix from it.
const baseEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('npm_') && key !== 'INIT_CWD'))
const npmFlags = ['--offline', '--legacy-peer-deps', '--no-audit', '--no-fund']
const primaryRgb = 'rgb(59, 76, 202)'

const round = (value) => Math.round(value * 10) / 10
function stats(values) {
  const sorted = [...values].sort((a, b) => a - b)
  return { median: round((sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2), min: round(sorted[0]), max: round(sorted.at(-1)), runs: sorted.length }
}

function run(command, args, cwd, env = {}) {
  const start = performance.now()
  const result = spawnSync(command, args, { cwd, env: { ...baseEnv, ...env }, encoding: 'utf8', maxBuffer: 1 << 26 })
  return { ok: result.status === 0, ms: performance.now() - start, stdout: result.stdout, output: `${result.stdout}${result.stderr}` }
}
const node = (script, args, cwd, env) => run(process.execPath, [script, ...args], cwd, env)
const viteBuild = (cwd, env) => node(viteBin, ['build', '--logLevel', 'error'], cwd, env)
const tsc = (cwd, project) => node(tscBin, ['-p', project], cwd)
const npm = (args, cwd, env) => run('npm', args, cwd, env)

const tsErrors = (output) => (output.match(/error TS\d+/g) ?? []).length
function firstError(output) {
  const lines = output.split('\n').map((line) => line.trim()).filter(Boolean)
  const line = lines.find((item) => /error TS\d+|resolve|ENOENT|not exported|Missing|Cannot find|EUNSUPPORTEDPROTOCOL|ETARGET|ENOTCACHED|E404/i.test(item)) ?? lines.find((item) => /error/i.test(item))
  // The repository path is the only machine-specific part of an error line.
  return line?.replaceAll(root, '<repo>').slice(0, 220) ?? null
}
const outcome = (result) => ({ ok: result.ok, error: result.ok ? null : firstError(result.output) })

const skipGenerated = (source) => !/[\\/](node_modules|dist)([\\/]|$)/.test(source)
const edit = async (file, change) => writeFile(file, change(await readFile(file, 'utf8')))
const patchJson = (file, change) => edit(file, (text) => `${JSON.stringify(change(JSON.parse(text)), null, 2)}\n`)

async function snapshot(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true })
  const files = entries.filter((entry) => entry.isFile() && skipGenerated(join(entry.parentPath, entry.name)))
  return Object.fromEntries(await Promise.all(files.map(async (entry) => {
    const path = join(entry.parentPath, entry.name)
    return [relative(directory, path), await readFile(path, 'utf8')]
  })))
}
const changed = (before, after) => [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((key) => before[key] !== after[key]).sort()

// A real npm workspace root: npm itself links @playground/ds-ui into node_modules.
async function monorepo(name, { workspaces = ['packages/*', 'apps/*'], spec = '*', buildScript = false } = {}) {
  const dir = join(work, name)
  await rm(dir, { recursive: true, force: true })
  await mkdir(dir, { recursive: true })
  await cp(join(fixtures, 'packages'), join(dir, 'packages'), { recursive: true, filter: skipGenerated })
  await cp(join(fixtures, 'apps'), join(dir, 'apps'), { recursive: true, filter: skipGenerated })
  const app = join(dir, 'apps/consumer')
  await patchJson(join(app, 'package.json'), (json) => ({
    ...json,
    dependencies: { '@playground/ds-ui': spec },
    ...(buildScript && { scripts: { ...json.scripts, build: 'vite build' } }),
  }))
  await writeFile(join(dir, 'package.json'), JSON.stringify({ name, private: true, workspaces }))
  const install = npm(['install', ...npmFlags], dir)
  const linked = await lstat(join(dir, 'node_modules/@playground/ds-ui')).then((info) => info.isSymbolicLink(), () => false)
  return { dir, ui: join(dir, 'packages/ui'), app, install, linked }
}

const ready = (sandbox) => {
  if (!sandbox.install.ok) throw new Error(`npm install failed in ${sandbox.dir}\n${sandbox.install.output}`)
  return sandbox
}

// The multirepo consumer: its own package.json, no workspace, only a tarball of the package.
async function standalone(name, tarball) {
  const dir = join(work, name)
  await rm(dir, { recursive: true, force: true })
  await cp(join(fixtures, 'apps/consumer'), dir, { recursive: true, filter: skipGenerated })
  await writeFile(join(dir, 'package.json'), JSON.stringify({ name, private: true, type: 'module' }, null, 2))
  const install = npm(['install', tarball, ...npmFlags], dir)
  if (!install.ok) throw new Error(`npm install failed in ${dir}\n${install.output}`)
  return dir
}

const buildUi = (ui, env) => npm(['run', 'build'], ui, env)

async function pack(ui, name) {
  const destination = join(work, 'tarballs', name)
  await mkdir(destination, { recursive: true })
  const result = npm(['pack', '--json', '--pack-destination', destination], ui)
  if (!result.ok) throw new Error(`npm pack failed in ${ui}\n${result.output}`)
  const [{ filename, files }] = JSON.parse(result.stdout)
  return { ms: result.ms, file: join(destination, filename), files: files.map((file) => file.path) }
}

const typecheck = (app, mode) => tsc(app, mode === 'source' ? 'tsconfig.json' : 'tsconfig.dist.json')
const consumerBuild = (app, mode) => viteBuild(app, mode === 'source' ? { DS_RESOLVE: 'source' } : {})

async function inspect(app) {
  const directory = join(app, 'dist/assets')
  let js = ''
  let css = ''
  let jsGzipBytes = 0
  for (const name of await readdir(directory)) {
    const body = await readFile(join(directory, name))
    if (name.endsWith('.js')) { js += body.toString(); jsGzipBytes += gzipSync(body).length }
    if (name.endsWith('.css')) css += body.toString()
  }
  return { jsGzipBytes, cssHasToken: css.includes('--ds-color-primary'), uiBuild: js.match(/["'`](build-\d+)["'`]/)?.[1] ?? null }
}

async function render(browser, app) {
  const server = await preview({ root: app, configFile: false, logLevel: 'silent', preview: { host: '127.0.0.1', port: 0, strictPort: true } })
  const page = await browser.newPage()
  const errors = []
  await page.route('**/favicon.ico', (route) => route.fulfill({ status: 204 }))
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  try {
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`)
    await page.waitForSelector('h1', { timeout: 2000 }).catch(() => {})
    const primary = page.locator('.ds-button--primary').first()
    return {
      rendered: (await page.locator('h1').count()) > 0,
      styled: (await primary.count()) > 0 && (await primary.evaluate((element) => getComputedStyle(element).backgroundColor)) === primaryRgb,
      errors: [...new Set(errors)].map((message) => message.slice(0, 160)),
    }
  } finally {
    await page.close()
    await new Promise((done) => server.httpServer.close(done))
  }
}

// One consumer, one way of receiving the package: types, build, bundle contents and a rendered page.
async function observe(browser, app, mode) {
  const types = typecheck(app, mode)
  await rm(join(app, 'dist'), { recursive: true, force: true })
  const build = consumerBuild(app, mode)
  const cell = { typecheck: { ok: types.ok, errors: tsErrors(types.output), error: types.ok ? null : firstError(types.output) }, build: outcome(build) }
  if (!build.ok) return cell
  const bundle = await inspect(app)
  return { ...cell, cssHasToken: bundle.cssHasToken, page: await render(browser, app) }
}

// What the consumer's node_modules/@playground/ds-ui is in each environment, and what a bundler can read through it.
async function premises(monorepoRoot, multirepoConsumer) {
  const entry = async (directory) => {
    const link = join(directory, 'node_modules/@playground/ds-ui')
    const real = await realpath(link)
    return {
      type: (await lstat(link)).isSymbolicLink() ? 'symlink' : 'directory',
      resolvesTo: relative(directory, real),
      visibleEntries: (await readdir(real)).filter((name) => name !== 'node_modules').sort(),
    }
  }
  return { monorepo: await entry(monorepoRoot), multirepo: await entry(multirepoConsumer) }
}

async function consumption(browser) {
  const mono = ready(await monorepo('consumption-mono'))
  if (!buildUi(mono.ui).ok) throw new Error('ui build failed')
  const indexJsBytes = (await stat(join(mono.ui, 'dist/index.js'))).size
  const tarball = await pack(mono.ui, 'consumption')
  const packed = await standalone('consumption-packed', tarball.file)
  const rows = []
  for (const [mode, app] of [['source', mono.app], ['dist', mono.app], ['packed', packed]]) {
    const types = typecheck(app, mode)
    const times = []
    let build
    for (let index = 0; index < runs; index++) {
      await rm(join(app, 'dist'), { recursive: true, force: true })
      build = consumerBuild(app, mode)
      times.push(build.ms)
      if (!build.ok) break
    }
    rows.push({
      mode,
      typecheck: { ok: types.ok, errors: tsErrors(types.output) },
      build: build.ok ? { ok: true, ms: stats(times) } : outcome(build),
      ...(build.ok && { bundle: await inspect(app), page: await render(browser, app) }),
    })
  }
  return { uiDistIndexJsBytes: indexJsBytes, tarball: { fileCount: tarball.files.length, files: tarball.files }, premises: await premises(mono.dir, packed), rows }
}

async function propagation() {
  const mono = ready(await monorepo('propagation-mono'))
  if (!buildUi(mono.ui).ok) throw new Error('ui build failed')
  const packed = await standalone('propagation-packed', (await pack(mono.ui, 'propagation-0')).file)
  const samples = { source: [], dist: [], packed: [] }
  let release = 0
  for (let flow = 1; flow <= flows; flow++) {
    for (const mode of ['source', 'dist', 'packed']) {
      release++
      const marker = `build-${release}`
      await writeFile(join(mono.ui, 'src/meta.ts'), `export const uiBuild = '${marker}'\n`)
      const steps = []
      const step = (name, result) => { steps.push({ name, ms: result.ms, ok: result.ok }); return result.ok }
      let app = mono.app
      let finished = false
      if (mode === 'source') finished = step('consumer build', consumerBuild(app, 'source'))
      if (mode === 'dist') finished = step('ui build', buildUi(mono.ui)) && step('consumer build', consumerBuild(app, 'dist'))
      if (mode === 'packed') {
        app = packed
        finished = step('version bump', npm(['version', `1.0.${release}`, '--no-git-tag-version'], mono.ui)) && step('ui build', buildUi(mono.ui))
        if (finished) {
          const tarball = await pack(mono.ui, `propagation-${release}`)
          finished = step('pack', { ok: true, ms: tarball.ms })
            && step('install', npm(['install', tarball.file, ...npmFlags], packed))
            && step('consumer build', consumerBuild(app, 'packed'))
        }
      }
      samples[mode].push({ steps, totalMs: steps.reduce((sum, item) => sum + item.ms, 0), reflected: finished && (await inspect(app)).uiBuild === marker })
    }
  }
  return Object.entries(samples).map(([mode, list]) => ({
    mode,
    flows: list.length,
    reflected: list.filter((sample) => sample.reflected).length,
    steps: list[0].steps.map((item, index) => ({ name: item.name, ms: stats(list.map((sample) => sample.steps[index]?.ms ?? 0)) })),
    totalMs: stats(list.map((sample) => sample.totalMs)),
  }))
}

async function breaking() {
  const mono = ready(await monorepo('breaking-mono'))
  if (!buildUi(mono.ui).ok) throw new Error('ui build failed')
  const packed = await standalone('breaking-packed', (await pack(mono.ui, 'breaking-v1')).file)
  const errors = (app, mode) => tsErrors(typecheck(app, mode).output)
  const baseline = { monorepoSource: errors(mono.app, 'source'), monorepoDist: errors(mono.app, 'dist'), packed: errors(packed, 'dist') }
  const before = { ui: await snapshot(mono.ui), monorepoApp: await snapshot(mono.app), packedApp: await snapshot(packed) }

  // Release 2.0.0 renames Button's `kind` prop to `variant`.
  for (const file of ['Button.tsx', 'Card.tsx']) await edit(join(mono.ui, 'src', file), (text) => text.replace(/\bkind\b/g, 'variant'))
  await patchJson(join(mono.ui, 'package.json'), (json) => ({ ...json, version: '2.0.0' }))
  const afterRename = { monorepoSource: errors(mono.app, 'source'), monorepoDistBeforeRebuild: errors(mono.app, 'dist'), packedStillOnV1: errors(packed, 'dist') }
  if (!buildUi(mono.ui).ok) throw new Error('ui build failed after the rename')
  afterRename.monorepoDistAfterRebuild = errors(mono.app, 'dist')
  const upgrade = npm(['install', (await pack(mono.ui, 'breaking-v2')).file, ...npmFlags], packed)
  afterRename.packedAfterUpgrade = errors(packed, 'dist')

  for (const app of [mono.app, packed]) await edit(join(app, 'src/main.tsx'), (text) => text.replace(/\bkind=/g, 'variant='))
  const fixed = {
    monorepoSource: errors(mono.app, 'source'), monorepoDist: errors(mono.app, 'dist'), packed: errors(packed, 'dist'),
    builds: consumerBuild(mono.app, 'source').ok && consumerBuild(packed, 'packed').ok,
  }
  const after = { ui: await snapshot(mono.ui), monorepoApp: await snapshot(mono.app), packedApp: await snapshot(packed) }
  return {
    baseline, afterRename, fixed, upgradeInstalled: upgrade.ok,
    changedFiles: {
      ui: changed(before.ui, after.ui),
      monorepoApp: changed(before.monorepoApp, after.monorepoApp),
      packedApp: changed(before.packedApp, after.packedApp),
    },
  }
}

// Each defect is introduced once in a monorepo sandbox, then checked through the three ways of receiving the package.
async function defects(browser) {
  const cells = async (name, change, env = {}) => {
    const mono = ready(await monorepo(`defect-${name}`))
    if (change) await patchJson(join(mono.ui, 'package.json'), change)
    if (!buildUi(mono.ui, env).ok) throw new Error(`ui build failed for ${name}`)
    const tarball = await pack(mono.ui, name)
    const packed = await standalone(`defect-${name}-packed`, tarball.file)
    return {
      tarballHasStyles: tarball.files.includes('dist/styles.css'),
      uiDistIndexJsBytes: (await stat(join(mono.ui, 'dist/index.js'))).size,
      source: await observe(browser, mono.app, 'source'),
      dist: await observe(browser, mono.app, 'dist'),
      packed: await observe(browser, packed, 'packed'),
    }
  }
  const files = await cells('files', (json) => ({ ...json, files: ['dist/index.js', 'dist/*.d.ts'] }))
  const bundledReact = await cells('react', null, { DS_BUNDLE_REACT: '1' })
  const sideEffects = await cells('side-effects', (json) => ({ ...json, sideEffects: false }))

  const deep = ready(await monorepo('defect-deep'))
  await writeFile(join(deep.app, 'src/deep.ts'), "import { Button } from '@playground/ds-ui/src/Button'\nexport const deep = Button\n")
  const withExports = tsc(deep.app, 'tsconfig.json')
  await patchJson(join(deep.ui, 'package.json'), ({ exports: _exports, ...json }) => ({ ...json, main: './src/index.ts', types: './src/index.ts' }))
  const withoutExports = tsc(deep.app, 'tsconfig.json')
  return {
    files, bundledReact, sideEffects,
    deepImport: { withExports: { ok: withExports.ok, error: firstError(withExports.output) }, withoutExports: { ok: withoutExports.ok, error: firstError(withoutExports.output) } },
  }
}

async function workspaceBehavior() {
  const specs = []
  for (const spec of ['workspace:*', '*', '^2.0.0']) {
    const sandbox = await monorepo(`spec-${spec.replace(/\W/g, '')}`, { spec })
    specs.push({ spec, install: outcome(sandbox.install), linked: sandbox.linked })
  }
  const order = []
  for (const workspaces of [['packages/*', 'apps/*'], ['apps/*', 'packages/*']]) {
    const sandbox = ready(await monorepo(`order-${workspaces[0].split('/')[0]}-first`, { workspaces, buildScript: true }))
    const build = npm(['run', 'build', '--workspaces'], sandbox.dir)
    order.push({ workspaces, ...outcome(build), built: [...build.output.matchAll(/^> (\S+)@\S+ build$/gm)].map((match) => match[1]) })
  }
  return { specs, buildOrder: order }
}

async function version(name) {
  return JSON.parse(await readFile(join(root, 'node_modules', name, 'package.json'), 'utf8')).version
}

await rm(work, { recursive: true, force: true })
await mkdir(work, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const report = {
    environment: {
      platform: `${os.platform()} ${os.release()} ${os.arch()}`, cpu: os.cpus()[0].model, cores: os.cpus().length, memoryGiB: Math.round(os.totalmem() / 2 ** 30),
      node: process.version, npm: npm(['-v'], root).stdout.trim(), chrome: browser.version(),
      react: await version('react'), vite: await version('vite'), typescript: await version('typescript'),
    },
    protocol: {
      runs, flows,
      sandbox: 'copies of the committed package and consumer under test-results/, installed with npm offline; peer dependencies are not installed, React comes from the repository root',
      build: 'vite build and tsc run as separate Node processes (CLI), so each time includes Node start and config loading',
      propagation: 'starts after the UI source edit is written and ends when the consumer build output contains the new marker; includes version bump, package build, pack and install, not dev-server reload or human time',
    },
  }
  report.consumption = await consumption(browser); console.log('consumption done')
  report.propagation = await propagation(); console.log('propagation done')
  report.breaking = await breaking(); console.log('breaking change done')
  report.defects = await defects(browser); console.log('defects done')
  report.workspace = await workspaceBehavior(); console.log('workspace behavior done')
  await mkdir(join(outFile, '..'), { recursive: true })
  await writeFile(outFile, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`wrote ${outFile}`)
} finally {
  await browser.close()
}
