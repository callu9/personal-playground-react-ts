import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

const evidencePath = 'docs/experiments/design-system-packages/evidence/design-system-packages.json'
const readEvidence = async () => JSON.parse(await readFile(evidencePath, 'utf8'))

test('the playground renders the package from the workspace and its card state works', async ({ page }) => {
  await page.goto('/experiments/design-system-packages/#playground')
  const gallery = page.locator('.ds-card')
  await expect(page.getByRole('button', { name: 'Save' })).toHaveClass(/ds-button--primary/)
  await expect(page.getByText('Three orders are waiting for approval.')).toBeVisible()
  // Hook state lives inside the package: it works only when one React copy serves both.
  await gallery.getByRole('button', { name: '접기' }).click()
  await expect(page.getByText('Three orders are waiting for approval.')).toBeHidden()
  await expect(gallery.getByRole('button', { name: '펼치기' })).toHaveAttribute('aria-expanded', 'false')
  const background = await page.getByRole('button', { name: 'Save' }).evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(background).toBe('rgb(59, 76, 202)')
})

test('choosing a delivery shows its path and the measured steps', async ({ page }) => {
  const evidence = await readEvidence()
  await page.goto('/experiments/design-system-packages/#playground')
  for (const [label, mode, path] of [
    ['모노레포 · 소스 읽기', 'source', 'packages/ui/src/index.ts'],
    ['모노레포 · dist 읽기', 'dist', 'packages/ui/dist/index.js'],
    ['멀티레포 · 설치한 패키지 파일', 'packed', 'consumer/node_modules/@playground/ds-ui/dist/index.js'],
  ] as const) {
    await page.getByRole('radio', { name: label }).check()
    const steps = evidence.propagation.find((item: { mode: string }) => item.mode === mode).steps
    await expect(page.locator('p', { hasText: '읽는 경로:' })).toContainText(path)
    await expect(page.getByText(`반영되기까지 ${steps.length}단계`)).toBeVisible()
    await expect(page.locator('ol li')).toHaveCount(steps.length)
  }
})

test('the verification tables match the evidence', async ({ page }) => {
  const evidence = await readEvidence()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/experiments/design-system-packages/#verification')
  const delivery = page.getByRole('table', { name: '읽는 방식별 확인' })
  await expect(delivery.getByRole('row')).toHaveCount(4)
  for (const row of evidence.consumption.rows) expect(row.page.rendered && row.page.styled && row.bundle.cssHasToken).toBe(true)
  // Cells after the row header: type errors, build, JS gzip, CSS token, page.
  for (const row of await delivery.getByRole('row').all().then((rows) => rows.slice(1))) {
    await expect(row.getByRole('cell').nth(3)).toHaveText('있음')
    await expect(row.getByRole('cell').nth(4)).toHaveText('정상')
  }

  const premises = page.getByRole('table', { name: '소비 앱이 보는 패키지' })
  const monorepoRow = premises.getByRole('row').filter({ hasText: '모노레포' })
  const multirepoRow = premises.getByRole('row').filter({ hasText: '멀티레포' })
  expect(evidence.consumption.premises.monorepo.type).toBe('symlink')
  await expect(monorepoRow).toContainText('심볼릭 링크')
  await expect(monorepoRow).toContainText(evidence.consumption.premises.monorepo.visibleEntries.join(', '))
  await expect(multirepoRow).toContainText(evidence.consumption.premises.multirepo.visibleEntries.join(', '))
  expect(evidence.consumption.premises.multirepo.visibleEntries).not.toContain('src')

  const differences = page.getByRole('table', { name: '환경 차이' })
  const filesDifference = differences.getByRole('row').filter({ hasText: '배포 파일 누락' })
  await expect(filesDifference.getByRole('cell').nth(0)).toContainText('통과')
  await expect(filesDifference.getByRole('cell').nth(1)).toContainText('빌드 실패')
  await expect(filesDifference.getByRole('cell').nth(2)).toHaveText('환경 차이')
  await expect(differences.getByRole('row').filter({ hasText: 'React를 번들에 포함' }).getByRole('cell').nth(2)).toHaveText('읽는 형태 차이')

  const propagation = page.getByRole('table', { name: '변경 전파 단계와 시간' })
  for (const item of evidence.propagation) {
    const row = propagation.getByRole('row').filter({ hasText: item.steps.map((step: { name: string }) => step.name).join(' → ').split(' ')[0] })
    await expect(row.first()).toContainText(`${item.reflected}/${item.flows}`)
  }

  const defects = page.getByRole('table', { name: '결함 변형별 결과' })
  const filesRow = defects.getByRole('row').filter({ hasText: 'files에서 dist/styles.css 제외' })
  await expect(filesRow.getByRole('cell')).toHaveText(['통과', '통과', /^빌드 실패: .*styles\.css/])
  await expect(defects.getByRole('row').filter({ hasText: 'React를 번들에 포함' })).toContainText("reading 'useState'")
  await expect(defects.getByRole('row').filter({ hasText: '내부 파일 직접 import' })).toContainText('타입 검사 실패')

  const workspaces = page.getByRole('table', { name: 'npm workspaces 동작' })
  await expect(workspaces).toContainText('EUNSUPPORTEDPROTOCOL')
  expect(evidence.workspace.buildOrder.map((item: { ok: boolean }) => item.ok)).toEqual([true, false])
})

test('the conclusion says when to choose each option, with the measured steps', async ({ page }) => {
  const evidence = await readEvidence()
  await page.goto('/experiments/design-system-packages/#conclusion')
  for (const [label, mode] of [
    ['모노레포 · 소스 읽기', 'source'],
    ['모노레포 · dist 읽기', 'dist'],
    ['멀티레포 · 설치한 패키지 파일', 'packed'],
  ] as const) {
    const card = page.locator('#conclusion dl > div').filter({ has: page.getByText(label, { exact: true }) })
    for (const heading of ['고르는 경우', '근거', '피하는 경우', '확인하지 못한 것']) await expect(card.getByText(heading, { exact: true })).toBeVisible()
    const flow = evidence.propagation.find((item: { mode: string }) => item.mode === mode)
    const total = flow.totalMs.median.toLocaleString('ko-KR', { maximumFractionDigits: 1 })
    await expect(card).toContainText(`반영 ${flow.steps.length}단계 ${total} ms`)
  }
  await expect(page.getByRole('heading', { name: '모노레포와 멀티레포는 무엇으로 고르나' })).toBeVisible()
})
