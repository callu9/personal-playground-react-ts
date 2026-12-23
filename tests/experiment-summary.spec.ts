import { expect, test } from '@playwright/test'
import { experimentGroups, experimentNames, siteName, type Experiment } from '../experiments/shared/experiment-documents'

// `issue` is a word of the question on the home card; `evidence` is a number both the card and the summary show.
const experiments: Record<Experiment, { issue: string; evidence: string }> = {
  'brand-theme': { issue: '브랜드 색상', evidence: '73개' },
  'chart-loading': { issue: '차트', evidence: '404' },
  'dashboard-refresh': { issue: '뒤처질', evidence: '20.6' },
  'design-system-packages': { issue: '멀티레포', evidence: '5단계' },
  'framework-tickets': { issue: '습관', evidence: '64 ms' },
  'job-status': { issue: '요청 제한', evidence: '862' },
  'jonbeo-msw': { issue: '워커', evidence: '6.44초' },
  'state-subscription': { issue: '구독', evidence: '192' },
}

for (const [id, { issue, evidence }] of Object.entries(experiments)) {
  const name = experimentNames[id as Experiment]
  const group = experimentGroups.find(({ experiments }) => experiments.includes(id as Experiment))!.title
  test(`${id} shows the problem and its evidence near the top`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await expect(page.getByRole('link', { name: '프로젝트 문서 목차' })).toHaveAttribute('href', /\/blob\/.+\/README\.md$/)
    const experiment = page.getByRole('navigation', { name: '실험 목록' }).getByRole('link', { name })
    // The static start screen and the experiment screens name the group the same way.
    await expect(experiment).toContainText(group)
    await expect(experiment).toContainText(issue)
    await expect(experiment).toContainText(evidence)
    await experiment.click()

    await expect(page).toHaveTitle(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} · `))
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page.getByRole('navigation', { name: '실험 이동' }).getByRole('link', { name: siteName })).toBeInViewport()
    await expect(page.locator('main > header').getByText(group, { exact: true })).toBeVisible()
    await expect(page.getByRole('navigation', { name: '모든 실험' }).getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    const summary = page.getByRole('region', { name: '실험 요약' })
    await expect(summary).toBeInViewport({ ratio: 1 })
    await expect(summary.getByRole('term')).toHaveText(['문제', '확인한 결과', '판단'])
    await expect(summary.getByRole('definition').nth(1)).toContainText(evidence)
    // The order every experiment screen follows.
    await expect(page.locator('main > section > h2')).toHaveText(['상황', '선택지', '직접 해보기', '결과', '선택 기준', '한계와 문서'])
    await expect(page.getByRole('region', { name: '직접 해보기' }).getByRole('listitem').first()).toBeVisible()
    // The strip marks the section a reader jumped to, including the short first one and the last one.
    const strip = page.getByRole('navigation', { name: '이 페이지에서' })
    for (const section of ['한계와 문서', '결과', '상황']) {
      const link = strip.getByRole('link', { name: section, exact: true })
      // A Playground that is still loading grows after the jump and pushes the section away, so the jump is made again.
      await expect(async () => {
        await link.click()
        await expect(link).toHaveAttribute('aria-current', 'true', { timeout: 1_000 })
      }).toPass()
    }
    // The result is a table of candidates with what they were measured under stated above it.
    const results = page.getByRole('region', { name: '결과', exact: true })
    await expect(results.getByRole('term').first()).toHaveText('측정 조건')
    await expect(results.getByRole('table').first().getByRole('columnheader').first()).toHaveText('후보')
    await expect(page.getByRole('table', { name: '선택 기준' }).getByRole('columnheader')).toHaveText(['조건', '고를 것', '감수할 것'])
    const documents = page.getByRole('navigation', { name: '실험 문서' })
    await expect(documents.getByRole('link', { name: '실험 지침' })).toHaveAttribute('href', new RegExp(`/blob/.+/docs/experiments/${id}/README\\.md$`))
    await expect(documents.getByRole('link', { name: '결과 보고서' })).toHaveAttribute('href', new RegExp(`/blob/.+/docs/experiments/${id}/results\\.md$`))
    await expect(documents.getByRole('link', { name: '측정 원본' })).toHaveAttribute('href', new RegExp(`/tree/.+/docs/experiments/${id}/evidence$`))
    await expect(documents.getByRole('link', { name: '프로젝트 공통 지침' })).toHaveAttribute('href', /\/blob\/.+\/AGENTS\.md$/)
    await page.getByRole('navigation', { name: '이 페이지에서' }).getByRole('link', { name: '결과' }).click()
    await expect(page).toHaveURL(/#verification$/)
  })
}

test('the top bar links to the neighbouring experiments and stops at both ends', async ({ page }) => {
  const order = experimentGroups.flatMap(({ experiments }) => experiments)
  const neighbours = page.getByRole('navigation', { name: '실험 이동' }).getByRole('link')
  await page.goto(`/experiments/${order[0]}/`)
  await expect(neighbours).toContainText([siteName, `다음: ${experimentNames[order[1]]}`])
  await neighbours.last().click()
  await expect(neighbours).toContainText([siteName, `이전: ${experimentNames[order[0]]}`, `다음: ${experimentNames[order[2]]}`])
  await page.goto(`/experiments/${order.at(-1)}/`)
  await expect(neighbours).toContainText([siteName, `이전: ${experimentNames[order.at(-2)!]}`])
})

test('at the page end the strip marks the section the reader jumped to', async ({ page }) => {
  // On a tall screen the last two sections both show and neither reaches the top.
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/experiments/chart-loading/')
  const strip = page.getByRole('navigation', { name: '이 페이지에서' })
  for (const section of ['한계와 문서', '선택 기준', '한계와 문서', '결과']) {
    await strip.getByRole('link', { name: section, exact: true }).click()
    await expect(strip.getByRole('link', { name: section, exact: true })).toHaveAttribute('aria-current', 'true')
  }
  // A section jumped to earlier does not keep the mark once only its tail is left on screen.
  await page.goto('/experiments/job-status/')
  await strip.getByRole('link', { name: '결과', exact: true }).click()
  await expect(strip.getByRole('link', { name: '결과', exact: true })).toHaveAttribute('aria-current', 'true')
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await expect(strip.getByRole('link', { name: '한계와 문서', exact: true })).toHaveAttribute('aria-current', 'true')
})
