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
    await expect(page.getByRole('list', { name: '반영 단계' }).getByRole('listitem')).toHaveCount(steps.length)
  }
})

test('the results match the evidence', async ({ page }) => {
  const evidence = await readEvidence()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/experiments/design-system-packages/#verification')
  const results = page.locator('#verification')
  for (const item of evidence.propagation) {
    await expect(results.locator('figure')).toContainText(`${item.totalMs.median.toLocaleString('ko-KR', { maximumFractionDigits: 1 })} ms`)
  }

  const mistakes = page.getByRole('table', { name: '실수가 드러나는 방식' })
  await expect(mistakes.getByRole('row').filter({ hasText: 'CSS 누락' }).getByRole('cell')).toHaveText(['통과', '통과', '빌드 실패'])
  await expect(mistakes.getByRole('row').filter({ hasText: 'React를 패키지 번들에 포함' }).getByRole('cell')).toHaveText(['통과', '화면 오류', '화면 오류'])
  const { afterRename } = evidence.breaking
  await expect(mistakes.getByRole('row').filter({ hasText: 'breaking change' }).getByRole('cell')).toHaveText([
    `${afterRename.monorepoSource}건`,
    new RegExp(`^${afterRename.monorepoDistBeforeRebuild}건`),
    new RegExp(`^${afterRename.packedStillOnV1}건`),
  ])
})

test('the criteria name every delivery and the measured multirepo steps', async ({ page }) => {
  const evidence = await readEvidence()
  await page.goto('/experiments/design-system-packages/#conclusion')
  const table = page.getByRole('table', { name: '선택 기준' })
  for (const label of ['모노레포 · 소스 읽기', '모노레포 · dist 읽기', '멀티레포 · 설치한 패키지 파일']) {
    await expect(table.getByRole('rowheader', { name: label, exact: true })).toBeVisible()
  }
  const packed = evidence.propagation.find((item: { mode: string }) => item.mode === 'packed')
  await expect(table).toContainText(`${packed.steps.length}단계`)
})
