import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

// Each screen's collapsed code comparison under 선택지: its summary and the groups it holds.
const screens = [
  { id: 'state-subscription', summary: '후보별 구독 코드', groups: ['구독 방식별 훅', '구독 위치별 행 컴포넌트'], excerpts: 7 },
  {
    id: 'framework-tickets',
    summary: '습관 변형별 코드',
    groups: [
      'Vue · Pinia store를 구조분해해서 읽기',
      'Angular · signal 안의 배열·객체를 제자리에서 수정',
      'Angular · HttpClient Observable을 두 곳에서 구독',
      'Angular · @for를 $index로 추적',
      'Angular · linkedSignal을 id getter에 연결해 key처럼 쓰기',
      'Angular · @if로 상세를 그려 key 없이 재사용',
    ],
    excerpts: 12,
  },
] as const

const trimLines = (text: string) => text.split('\n').map((line) => line.trim()).join('\n')
// `…` alone or inside a comment stands for what an excerpt leaves out.
const elision = /\s*(?:\{\/\*|\/\*|\/\/|<!--)?\s*…\s*(?:\*\/\}|\*\/|-->)?\s*/

for (const { id, summary, groups, excerpts } of screens) {
  test(`${id}: the code comparison is closed at first and a keyboard opens and closes it`, async ({ page }) => {
    await page.goto(`/experiments/${id}/`)
    const code = page.getByRole('region', { name: '선택지' }).locator('details')
    const toggle = code.locator('summary')
    await expect(toggle).toHaveText(summary)
    await expect(code.locator('pre').first()).toBeHidden()
    await toggle.focus()
    await page.keyboard.press('Enter')
    await expect(code.getByRole('group')).toHaveCount(groups.length)
    for (const name of groups) await expect(code.getByRole('group', { name, exact: true }).locator('pre').first()).toBeVisible()
    await expect(code.locator('pre')).toHaveCount(excerpts)
    await page.keyboard.press('Space')
    await expect(code.locator('pre').first()).toBeHidden()
  })

  test(`${id}: every excerpt is in the lines of main its link points at`, async ({ page }) => {
    await page.goto(`/experiments/${id}/`)
    const figures = page.getByRole('region', { name: '선택지' }).locator('details figure')
    await expect(figures).toHaveCount(excerpts)
    for (const figure of await figures.all()) {
      const href = (await figure.locator('a').getAttribute('href'))!
      const [, path, from, to = from] = href.match(/^https:\/\/github\.com\/callu9\/personal-playground-react-ts\/blob\/main\/(.+)#L(\d+)(?:-L(\d+))?$/)!
      const source = trimLines(readFileSync(path, 'utf8').split('\n').slice(Number(from) - 1, Number(to)).join('\n'))
      const shown = (await figure.locator('pre').textContent())!
      expect(shown.split('\n').length, href).toBeLessThanOrEqual(14)
      // What is shown appears in the linked lines in the same order, with nothing between except where `…` says so.
      let cursor = 0
      for (const part of trimLines(shown).split(elision).filter(Boolean)) {
        const at = source.indexOf(part, cursor)
        expect(at, `${href}\n${part}`).toBeGreaterThanOrEqual(cursor)
        cursor = at + part.length
      }
    }
  })

  for (const [width, height] of [[1280, 900], [375, 812]] as const) {
    test(`${id}: the open code comparison fits ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto(`/experiments/${id}/`)
      const code = page.getByRole('region', { name: '선택지' }).locator('details')
      await code.locator('summary').click()
      await expect(code.locator('pre').last()).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      // The two sides of a comparison sit next to each other on a wide screen and stack on a phone.
      const [first, second] = await Promise.all([0, 1].map((index) => code.getByRole('group').last().locator('figure').nth(index).boundingBox()))
      expect(first!.y === second!.y).toBe(width > 1000)
    })
  }
}
