import { expect, test, type Page } from '@playwright/test'

const lab = '/experiments/state-subscription/'
const approaches = ['context-one', 'context-split', 'zustand-full', 'zustand-selector'] as const
const placements = ['row', 'leaf'] as const

// Components rendered by one interaction on 100 rows; the first row selection has no previous row to clear.
const unitRenders = (approach: string, placement: string) => placement === 'row'
  ? { row: 100, amount: 0, select: 0, header: 1, toggle: 1 }
  : { row: 0, amount: 200, select: approach === 'context-one' || approach === 'zustand-full' ? 100 : 0, header: 1, toggle: 1 }

const selectRenders = (approach: string, placement: string) => {
  const wide = approach === 'context-one' || approach === 'zustand-full'
  if (placement === 'row') return { row: approach === 'zustand-selector' ? 2 : 100, amount: 0, select: 0, header: wide ? 1 : 0, toggle: wide ? 1 : 0 }
  return { row: 0, amount: wide ? 200 : 0, select: approach === 'zustand-selector' ? 2 : 100, header: wide ? 1 : 0, toggle: wide ? 1 : 0 }
}

async function counts(page: Page) {
  await page.getByRole('button', { name: '렌더 횟수 보기' }).click()
  const entries = await Promise.all(['row', 'amount', 'select', 'header', 'toggle'].map(async (name) => [name, Number(await page.getByTestId(`count-${name}`).textContent())]))
  return Object.fromEntries(entries)
}

for (const approach of approaches) {
  for (const placement of placements) {
    test(`${approach} · ${placement}: the unit toggle and row selection render what the approach promises`, async ({ page }) => {
      await page.goto(`${lab}?approach=${approach}&placement=${placement}&rows=100`)
      const toggle = page.getByTestId('unit-toggle')
      await expect(page.getByTestId('total')).toContainText('₩')
      await page.getByRole('button', { name: '횟수 초기화' }).click()
      await toggle.click()
      await expect(page.getByTestId('total')).toContainText('$')
      expect(await counts(page)).toEqual(unitRenders(approach, placement))
      await expect(page.getByRole('list', { name: 'Stocks' }).getByRole('listitem').first()).toContainText('$')

      await page.getByTestId('select-100000').click()
      await expect(page.getByTestId('select-100000')).toHaveAttribute('aria-pressed', 'true')
      await page.getByRole('button', { name: '횟수 초기화' }).click()
      await page.getByTestId('select-100001').click()
      await expect(page.getByTestId('select-100001')).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByTestId('select-100000')).toHaveAttribute('aria-pressed', 'false')
      expect(await counts(page)).toEqual(selectRenders(approach, placement))
    })
  }
}

test('every row count renders the same rows for every approach', async ({ page }) => {
  for (const rows of [7, 100, 1000]) {
    const seen: string[] = []
    for (const approach of approaches) {
      await page.goto(`${lab}?approach=${approach}&placement=leaf&rows=${rows}`)
      await expect(page.getByRole('list', { name: 'Stocks' }).getByRole('listitem')).toHaveCount(rows)
      seen.push(`${await page.getByTestId('total').textContent()}|${await page.getByRole('list', { name: 'Stocks' }).getByRole('listitem').nth(rows - 1).textContent()}`)
    }
    expect(new Set(seen).size).toBe(1)
  }
})

test('the settings stay in the address and the unknown values fall back', async ({ page }) => {
  await page.goto(`${lab}?approach=nope&placement=leaf&rows=5`)
  await expect(page.getByRole('combobox', { name: '구독 방식' })).toHaveValue('zustand-full')
  await expect(page.getByRole('combobox', { name: '행 수' })).toHaveValue('7')
  await page.getByRole('combobox', { name: '구독 방식' }).selectOption('zustand-selector')
  await expect(page).toHaveURL(/approach=zustand-selector/)
  await expect(page).toHaveURL(/placement=leaf/)
})

test('launcher opens the state subscription experiment and shows the measured results', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /전역 상태 구독과 INP/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: '전역 상태 구독과 INP' })).toBeVisible()
  const navigation = page.getByRole('navigation', { name: '모든 실험' })
  await expect(navigation.getByRole('link', { name: '전역 상태 구독과 INP' })).toHaveAttribute('aria-current', 'page')
  await page.getByRole('navigation', { name: '이 페이지에서' }).getByRole('link', { name: '직접 해보기' }).click()
  await expect(page).toHaveURL(/#playground$/)
  await expect(page.getByRole('region', { name: '선택지' })).toContainText('Zustand · selector')
  const results = page.getByRole('region', { name: '결과' })
  const table = results.getByRole('table', { name: '구독 방식별 INP' })
  await expect(table.getByRole('columnheader')).toHaveCount(4)
  const selector = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /^Zustand · selector/ }) })
  await expect(selector.getByRole('cell').last()).toHaveText('64 ms')
  // Only the value that separates a candidate from the rest is coloured.
  await expect(table.locator('td[data-best]')).toHaveText(['64 ms'])
  // The row is the subscription the Playground is on; within it, the cells measured where it subscribes.
  await page.getByRole('combobox', { name: '구독 방식' }).selectOption('zustand-selector')
  await expect(selector).toHaveAttribute('aria-current', 'true')
  await expect(table.locator('td[aria-current]')).toHaveText(['208 ms', '64 ms'])
  await page.getByRole('combobox', { name: '구독 위치' }).selectOption('leaf')
  await expect(table.locator('td[aria-current]')).toHaveText(['152 ms'])
})

test('the experiment page fits a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${lab}?rows=100`)
  await expect(page.getByTestId('unit-toggle')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('a pressed button of the measured screen takes no style from the lab', async ({ page }) => {
  await page.goto(lab)
  const toggle = page.getByTestId('unit-toggle')
  await toggle.hover()
  await page.mouse.down()
  // A press rule of the lab on these buttons added 7 ms to every measured click of the 1,000-row table.
  expect(await toggle.evaluate((button) => [button.matches(':active'), getComputedStyle(button).transform, getComputedStyle(button).transitionDuration])).toEqual([true, 'none', '0s'])
  await page.mouse.up()
})
