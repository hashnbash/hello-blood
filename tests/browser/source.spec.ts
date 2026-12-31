import { readFileSync } from 'node:fs'
import { expect as baseExpect, test, type Page } from '@playwright/test'

const expect = baseExpect.configure({ timeout: 30000 })
const greeting = '/lessons/hello-blood'
const original = readFileSync('lessons/hello-blood.blood', 'utf8')
const rewritten = original.trimEnd()
  .replace('let name = "Blood"', 'let batches: u64 = 3 * 4')
  .replace('Hello, $name 🩸', 'Batches: $batches 🧪')

test.beforeEach(() => {
  test.setTimeout(90000)
})

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

function editor(page: Page) {
  return page.locator('textarea').and(page.getByRole('textbox', { name: 'Blood source', exact: true }))
}

test('source mode opens and reloads without running, and keeps drafts separate', async ({ context, page }) => {
  const compilerRequests: string[] = []
  context.on('request', request => {
    if (new URL(request.url()).pathname.endsWith('.bin')) compilerRequests.push(request.url())
  })
  await page.goto(greeting)
  const name = page.getByRole('textbox', { name: 'Edit name' })
  const output = page.locator('.terminal-line')
  const source = editor(page)
  await expect(output).toHaveText('Hello, Blood 🩸')
  await name.fill('Ada')

  await button(page, 'Edit source').click()
  await expect(source).toBeEditable()
  await expect(source).toHaveValue(original.replace('"Blood"', '"Ada"'))
  await expect(name).toBeHidden()
  await expect(button(page, 'Stop run')).toBeHidden()
  await expect(output).toHaveCount(0)
  await source.fill(rewritten)

  await button(page, 'Guided mode').click()
  await expect(source).toBeHidden()
  await expect(name).toHaveValue('Ada')
  await name.fill('Sam')
  await button(page, 'Edit source').click()
  await expect(source).toHaveValue(rewritten)

  await page.reload()
  await expect(source).toHaveValue(rewritten)
  await expect(button(page, 'Guided mode')).toBeVisible()
  await expect(button(page, 'Run code')).toBeEnabled()
  await expect(button(page, 'Stop run')).toBeHidden()
  await expect(output).toHaveCount(0)
  await expect(page.locator('.error')).toHaveCount(0)
  await button(page, 'Reset code').click()
  await expect(source).toHaveValue(original)
  await button(page, 'Guided mode').click()
  await expect(name).toHaveValue('Sam')
  await expect(output).toHaveText('Hello, Sam 🩸')
  await name.fill('Jo')
  await button(page, 'Edit source').click()
  await expect(source).toHaveValue(original.replace('"Blood"', '"Jo"'))
  expect(compilerRequests).toEqual([])
})

test('exercise links select the value in a source draft, even after other edits move it', async ({ page }) => {
  await page.goto('/lessons/functions')
  await button(page, 'Edit source').click()
  const source = editor(page)
  const code = '// A rectangle\n' + await source.inputValue()
  await source.fill(code)
  await page.locator('.practice').getByRole('button', { name: 'width', exact: true }).click()
  await page.keyboard.insertText('9')
  await expect(source).toHaveValue(code.replace('width: u64 = 5', 'width: u64 = 9'))

  await page.goto(greeting)
  await button(page, 'Edit source').click()
  for (const name of ['Zoë 🩸', 'Lin']) {
    await page.locator('.practice').getByRole('button', { name: 'Blood', exact: true }).click()
    await page.keyboard.insertText(name)
    await expect(source).toHaveValue(original.replace('"Blood"', `"${name}"`))
  }
})

test('a source diagnostic points to the edit and a corrected program can rerun offline', async ({ context, page, baseURL }) => {
  const unexpectedRequests: string[] = []
  context.on('request', request => {
    const url = new URL(request.url())
    if (['http:', 'https:'].includes(url.protocol) && (url.origin !== baseURL || request.method() !== 'GET')) {
      unexpectedRequests.push(`${request.method()} ${url.href}`)
    }
  })
  await page.goto(greeting)
  await button(page, 'Edit source').click()
  const source = editor(page)
  const error = page.locator('.error')
  const output = page.locator('.terminal-line')
  const complete = page.locator('.complete-button')
  const invalid = rewritten.replace('let batches: u64 = 3 * 4', 'let _ = "🩸"; let batches: u64 = missing_count')
  await source.fill(invalid)
  await button(page, 'Run code').click()
  await expect(error).toContainText('missing_count')
  await error.getByRole('button', { name: /^hello\.blood:7:\d+$/ }).click()
  await expect(source).toBeFocused()
  await expect.poll(() => source.evaluate((input: HTMLTextAreaElement) => input.selectionStart), { timeout: 30000 })
    .toBe(invalid.indexOf('missing_count'))
  expect(await source.evaluate((field: HTMLTextAreaElement) => field.value.slice(field.selectionStart, field.selectionEnd)))
    .toBe('missing_count')
  await expect(output).toHaveCount(0)
  await expect(complete).toHaveAttribute('aria-pressed', 'false')

  await source.fill(rewritten)
  await expect(page.locator('.pending')).toBeVisible()
  await context.setOffline(true)
  await source.press('Control+Enter')
  await expect(output).toHaveText('Batches: 12 🧪')
  await expect(source).toHaveValue(rewritten)
  await expect(error).toHaveCount(0)
  await expect(page.locator('.pending')).toBeHidden()
  await expect(complete).toHaveAttribute('aria-pressed', 'true')

  await button(page, 'Clear output').click()
  await expect(output).toHaveCount(0)
  await button(page, 'Run code').click()
  await expect(output).toHaveText('Batches: 12 🧪')
  expect(unexpectedRequests).toEqual([])
})

test('diagnostic prints stay separate from exercise output and runtime checks keep earlier writes', async ({ page }) => {
  await page.goto(greeting)
  await button(page, 'Edit source').click()
  const source = editor(page)
  const extra = original.replace(/\n}\s*$/, '\n    std.sys.Stdio.eprintln("Greeting sent")\n}')
  await source.fill(extra)
  await button(page, 'Run code').click()
  await expect(page.locator('.terminal-line')).toHaveText('Hello, Blood 🩸')
  await expect(page.locator('.stderr')).toContainText('Greeting sent')
  await expect(page.locator('.complete-button')).toHaveAttribute('aria-pressed', 'false')
  await source.fill(extra.replace('eprintln("Greeting sent")', 'eprintln("Stopping")\n    assert false'))
  await button(page, 'Run code').click()
  await expect(page.locator('.prior-output')).toHaveText('Hello, Blood 🩸')
  await expect(page.locator('.error')).toContainText(/Stopping\s+Runtime check: assertion_failed/)
  await button(page, 'Clear output').click()
  await expect(page.locator('.prior-output, .stderr, .error')).toHaveCount(0)
})

test('the source textarea keeps native editing keys and exports the exact draft', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: (text: string) => sessionStorage.setItem('clipboard', text) },
    })
  })
  await page.goto(greeting)
  await button(page, 'Edit source').click()
  const source = editor(page)
  await source.fill('abc')
  await source.press('ArrowLeft')
  await source.press('Shift+ArrowLeft')
  await source.press('x')
  await source.press('Enter')
  await source.press('Slash')
  await source.press('Shift+Slash')
  await expect(source).toHaveValue('ax\n/?c')
  await source.press('Backspace')
  await expect(source).toHaveValue('ax\n/c')
  await expect(source).toBeFocused()
  await expect(page).toHaveURL(greeting)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(button(page, 'Stop run')).toBeHidden()
  await expect(page.locator('.terminal-line')).toHaveCount(0)
  await expect(page.locator('.error')).toHaveCount(0)

  await source.fill(rewritten)
  await button(page, 'Copy code').click()
  expect(await page.evaluate(() => sessionStorage.getItem('clipboard'))).toBe(rewritten)
  const pending = page.waitForEvent('download')
  await button(page, 'Download source').click()
  const file = await pending
  expect(file.suggestedFilename()).toBe('hello.blood')
  expect(readFileSync(await file.path(), 'utf8')).toBe(rewritten)
})

test('editing or stopping an active source run clears its result and allows a fresh run', async ({ page }) => {
  await page.goto(greeting)
  await button(page, 'Edit source').click()
  const source = editor(page)
  const run = button(page, 'Run code')
  const stop = button(page, 'Stop run')
  const output = page.locator('.terminal-line')
  const rendered = await page.evaluateHandle(() => {
    const lines: string[] = []
    new MutationObserver(() => {
      const line = document.querySelector('.terminal-line')?.textContent
      if (line) lines.push(line)
    }).observe(document.body, { childList: true, subtree: true, characterData: true })
    return lines
  })

  await source.fill(rewritten)
  await run.click()
  await expect(stop).toBeVisible()
  const next = rewritten.replace('3 * 4', '3 * 5')
  await source.fill(next)
  await expect(stop).toBeHidden()
  await expect(output).toHaveCount(0)

  await run.click()
  await expect(stop).toBeVisible()
  await stop.click()
  await expect(stop).toBeHidden()
  await expect(output).toHaveCount(0)
  await expect(page.locator('.complete-button')).toHaveAttribute('aria-pressed', 'false')
  await expect(source).toHaveValue(next)

  await source.fill(next.replace('3 * 5', '3 * 6'))
  await run.click()
  await expect(output).toHaveText('Batches: 18 🧪')
  await expect(page.locator('.error')).toHaveCount(0)
  const lines = await rendered.jsonValue()
  expect(lines).not.toContain('Batches: 12 🧪')
  expect(lines).not.toContain('Batches: 15 🧪')
})

test('oversized source is kept for download and a failed compiler download can be retried', async ({ page }) => {
  const requests: string[] = []
  await page.route('**/*.bin', async route => {
    requests.push(route.request().url())
    await route.abort()
  })
  await page.goto(greeting)
  await button(page, 'Edit source').click()
  const source = editor(page)
  const large = '//' + '🩸'.repeat(4096)
  await source.fill(large)
  await button(page, 'Run code').click()
  await expect(page.locator('.error')).toContainText('16 KiB')
  await expect(source).toHaveValue(large)
  await expect(button(page, 'Download source')).toBeEnabled()
  expect(requests).toEqual([])
  await source.fill(rewritten)
  await button(page, 'Run code').click()
  await expect(page.locator('.error')).toContainText('Could not load Blood')
  expect(requests.length).toBeGreaterThan(0)
  await page.unroute('**/*.bin')
  await button(page, 'Run code').click()
  await expect(page.locator('.terminal-line')).toHaveText('Batches: 12 🧪')
})
