import { expect, test, type Page } from '@playwright/test'

const source = (page: Page) => page.getByRole('textbox', { name: 'Blood source', exact: true })
const activeEditor = (page: Page) => page.locator('.source-editor:not([hidden])')

test('long filenames fit the toolbar on phones and small laptops', async ({ page }) => {
  await page.goto('/lessons/standard-streams')
  const file = page.locator('.file-name span')
  await expect(file).toHaveText('standard-streams.blood')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [300, 320, 375, 405, 821, 1130]) {
    await page.setViewportSize({ width, height: 720 })
    const fits = await file.evaluate(el => {
      const toolbar = el.closest('.toolbar')!
      const lines = el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)
      return el.scrollWidth <= el.clientWidth + 1 && lines < 2.1 && toolbar.scrollWidth <= toolbar.clientWidth + 1
    })
    expect(fits, `filename at ${width}px`).toBe(true)
  }
})

test('a narrow guided editor reveals the whole field and wraps long calls between names', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/lessons/standard-streams')
  await page.evaluate(() => document.fonts.ready)
  await page.locator('.practice').getByRole('button', { name: 'input', exact: true }).press('Enter')
  const input = page.getByRole('textbox', { name: 'Edit input' })
  await expect(input).toBeFocused()
  await expect(input).toBeInViewport({ ratio: 1 })
  expect(await input.evaluate(el => innerHeight - el.getBoundingClientRect().bottom)).toBeGreaterThan(50)
  const method = page.locator('.line-source .syntax-fn').filter({ hasText: /^feed_text$/ })
  expect(await method.evaluate(el => el.getClientRects().length)).toBe(1)
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Enter')
  await expect(page.locator('.terminal-line')).toHaveText('Hello, guest 🩸')
  await expect(page.locator('.stderr')).toContainText('Missing name')
  await expect(page.locator('.stderr')).toBeInViewport({ ratio: 1 })
})

test('mobile wrapped rows align with native caret placement and linked selection', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/lessons/races')
  const input = source(page)
  const editor = activeEditor(page)
  const text = await input.inputValue()
  const comment = `\t// 🩸 ${'wide_name '.repeat(10)}   \n`
  const draft = comment.repeat(8) + text
  await input.fill(draft)
  await page.evaluate(() => document.fonts.ready)

  await expect(editor.locator('.source-editor-number')).toHaveCount(draft.split('\n').length)
  await expect.poll(() => input.evaluate((el: HTMLTextAreaElement) => {
    const mirror = el.closest('.source-editor')!.querySelector('.source-editor-lines')!
    return {
      horizontal: el.scrollWidth - el.clientWidth,
      sameHeight: Math.abs(el.scrollHeight - mirror.getBoundingClientRect().height) <= 1,
    }
  })).toEqual({ horizontal: 0, sameHeight: true })

  await input.scrollIntoViewIfNeeded()
  await input.evaluate((el: HTMLTextAreaElement) => { el.scrollTop = 0 })
  await expect.poll(() => editor.evaluate(el => (el as HTMLElement).style.getPropertyValue('--source-scroll-y'))).toBe('0px')
  const point = await input.evaluate((el: HTMLTextAreaElement) => {
    const row = el.closest('.source-editor')!.querySelector('[data-source-line="0"]')!
    const text = row.querySelector('.syntax-comment')!.firstChild!
    const continuationTop = row.getBoundingClientRect().top + parseFloat(getComputedStyle(el).lineHeight)
    const range = new Range()
    for (const { index } of text.textContent!.matchAll(/wide_name/g)) {
      range.setStart(text, index)
      range.setEnd(text, index + 1)
      const box = range.getBoundingClientRect()
      if (box.top >= continuationTop) {
        return { x: box.left + box.width / 4, y: box.top + box.height / 2, offset: index + 1 } // Leading tab.
      }
    }
    throw new Error('The first comment did not wrap')
  })
  if (isMobile) await page.touchscreen.tap(point.x, point.y)
  else await page.mouse.click(point.x, point.y)
  await expect.poll(() => input.evaluate((el: HTMLTextAreaElement) => el.selectionStart)).toBe(point.offset)

  const token = 'quote(5, 9)'
  const link = page.locator('.practice').getByRole('button', { name: token, exact: true })
  await link.hover()
  expect(await input.evaluate((el: HTMLTextAreaElement) => el.scrollTop)).toBe(0)
  await link.click()
  await expect(input).toBeFocused()
  const offset = draft.indexOf(token)
  expect(await input.evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd]))
    .toEqual([offset, offset + token.length])
  expect(await input.evaluate((el: HTMLTextAreaElement) => el.scrollTop)).toBeGreaterThan(0)
  const line = draft.slice(0, offset).split('\n').length - 1
  await expect(editor.locator(`[data-source-line="${line}"]`)).toBeInViewport()

  // Keep the same edit history when crossing the phone breakpoint in both directions.
  await page.getByRole('button', { name: 'Reset code' }).click()
  await expect(input).toHaveValue(text)
  const mounted = await input.elementHandle()
  await input.focus()
  await input.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(0, 0))
  await input.press('x')
  await expect(input).toHaveValue('x' + text)
  await page.setViewportSize({ width: 621, height: 844 })
  await expect(input).toHaveCSS('white-space', 'pre')
  await page.setViewportSize({ width: 620, height: 844 })
  await expect(input).toHaveCSS('white-space', 'pre-wrap')
  await expect(input).toBeFocused()
  expect(await input.evaluate((el, original) => el === original, mounted)).toBe(true)
  await input.press('ControlOrMeta+z')
  await expect(input).toHaveValue(text)
})

test('inactive mobile package editors take no space and keep native undo', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/lessons/packages')
  const input = source(page)
  const picker = page.getByRole('combobox', { name: 'Package file' })
  const original = await input.inputValue()
  await input.press('ControlOrMeta+a')
  await input.press('x')
  await expect(input).toHaveValue('x')
  await picker.selectOption('greetings.blood')
  await expect(input).toHaveCount(1)
  await expect(page.locator('.source-editor[hidden]')).toHaveCSS('height', '0px')
  await picker.selectOption('package.blood')
  await expect(input).toHaveCount(0)
  await picker.selectOption('main.blood')
  await expect(input).toHaveValue('x')
  await input.press('ControlOrMeta+z')
  await expect(input).toHaveValue(original)

  const oversized = 'x'.repeat(16 * 1024 + 1)
  await input.fill(oversized)
  await expect(input).toHaveValue(oversized)
  await expect(input).toHaveCSS('white-space', 'pre')
  await expect(activeEditor(page).locator('.source-editor-mirror')).toHaveCount(0)
  await input.press('ControlOrMeta+z')
  await expect(input).toHaveValue(original)
  await expect(input).toHaveCSS('white-space', 'pre-wrap')
})
