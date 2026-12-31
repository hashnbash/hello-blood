import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import { chapters } from '../../src/course/index.ts'
import { fieldsFor, type Lesson } from '../../src/course/model.ts'
import { readPackage, readSource } from '../../scripts/source.ts'

const lessons = chapters.flatMap(c => c.lessons)

async function solve(page: Page, lesson: Lesson) {
  const { example } = lesson
  if (!('edit' in example)) throw new Error('Expected a runnable lesson')
  await expect(page.locator('.terminal-line')).toHaveText(example.initial)
  for (const field of fieldsFor(readSource(lesson), example)) {
    const control = page.locator(`[data-field="${field.name}"]`)
    const link = page.locator(`.practice p:first-of-type [title="Edit ${field.name}"]`).first()
    await link.click()
    await expect(control).toBeFocused()
    await expect(control).toBeInViewport()
    const next = example.edit[field.name]
    if (field.type === 'bool') {
      if (next !== field.initial) await control.click()
    } else await control.fill(next)
  }
  await page.getByRole('button', { name: 'Run code' }).click()
  await expect(page.locator('.terminal-line')).toHaveText(example.target)
  if (lesson.id === 'standard-streams') await expect(page.locator('.stderr')).toContainText('Missing name')
  await expect(page.locator('.timing')).toHaveText(/^<?\d+(?:\.\d+)? ms$/)
  await expect(page.locator('.expected')).toBeHidden()
}

async function runTool(page: Page, lesson: Lesson) {
  const { example } = lesson
  if (!('action' in example)) throw new Error('Expected a tool exercise')
  const isPackage = example.action !== 'run'
  const editor = page.getByRole('textbox', { name: 'Blood source' })
  if (isPackage) {
    const picker = page.getByRole('combobox', { name: 'Package file' })
    for (const [filename, source] of Object.entries(readPackage(lesson))) {
      if (filename === 'greetings.blood') {
        await page.locator('.practice').getByRole('button', { name: 'greetings.blood', exact: true }).click()
      } else await picker.selectOption(filename)
      await expect(picker).toHaveValue(filename)
      if (filename !== 'package.blood' && example.action !== 'bench') await expect(editor).toHaveValue(source)
      else expect(await page.locator('.line-source').allTextContents()).toEqual(source.trimEnd().split('\n'))
    }
    await picker.selectOption('main.blood')
  }
  const output = page.locator('.terminal-line')
  if (example.action !== 'run') await page.getByRole('button', { name: 'Run code' }).click()
  const expected = example.action === 'run' ? 'Report region: west'
    : example.action === 'bench' ? /Total: 8390656\s+Median: [\d.]+ ns\/call \(10 samples\)/
      : example.action === 'test' ? /^pass / : 'Hello, Blood!'
  await expect(output).toContainText(expected, { timeout: 35000 })
  await expect(page.locator('.error')).toHaveCount(0)
  await page.getByRole('button', { name: 'Local instructions' }).click()
  const button = page.getByRole('button', { name: isPackage ? 'Download package' : 'Download source' })
  const pending = page.waitForEvent('download')
  await button.click()
  const file = await pending
  const bytes = readFileSync(await file.path())
  const source = readSource(lesson)
  expect(file.suggestedFilename()).toBe(`${lesson.id}.${isPackage ? 'zip' : 'blood'}`)
  if (isPackage) {
    const files = unzipSync(bytes)
    expect(Object.fromEntries(Object.entries(files).map(([name, bytes]) => [name, strFromU8(bytes)]))).toEqual(readPackage(lesson))
    await expect(page.locator('.local-command code')).toHaveText(
      example.action === 'test' ? `blood test --engine ${example.engine ?? 'vm'}`
        : example.action === 'package' ? 'blood run' : 'blood bench --samples 10',
    )
  } else {
    expect(bytes.toString('utf8')).toBe(source)
    await expect(page.locator('.local-command code')).toContainText(`blood run ${file.suggestedFilename()}`)
  }
  await page.getByRole('button', { name: 'Mark complete' }).click()
}

test('the whole course runs without interruptions and preserves progress in the index', async ({ page, baseURL }) => {
  test.setTimeout(300000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('request', request => {
    if (request.url().startsWith('http') && (new URL(request.url()).origin !== baseURL || request.method() !== 'GET')) {
      errors.push(`Unexpected request: ${request.url()}`)
    }
  })
  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("'wasm-unsafe-eval'")
  await page.getByRole('link', { name: 'Start the tour' }).click()
  await expect(page.getByRole('button', { name: 'Previous lesson' })).toBeDisabled()
  let count = 0
  for (const chapter of chapters) {
    for (const lesson of chapter.lessons) {
      await test.step(lesson.id, async () => {
        await expect(page).toHaveURL(`/lessons/${lesson.id}`)
        await expect(page.locator('h1')).toHaveText(lesson.title)
        await expect(page.locator('.complete-button')).toHaveAttribute('aria-pressed', 'false')
        const overflow = await page.evaluate(() => {
          const editor = document.querySelector('.editor')!
          return [document.documentElement.scrollWidth - innerWidth, editor.scrollWidth - editor.clientWidth]
        })
        expect(overflow).toEqual([0, 0])
        if ('edit' in lesson.example) await solve(page, lesson)
        else await runTool(page, lesson)
        count++
        await expect(page.locator('.complete-button')).toHaveAttribute('aria-pressed', 'true')
        await expect(page.getByRole('dialog')).toHaveCount(0)
        if (count < lessons.length) await page.getByRole('button', { name: 'Next lesson' }).click()
      })
    }
  }
  await page.getByRole('button', { name: 'All lessons' }).click()
  await expect(page.locator('.completed')).toHaveCount(lessons.length)
  await page.getByRole('button', { name: 'Unfinished' }).click()
  await expect(page.getByText('No unfinished lessons.')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'All lessons' }).click()
  await expect(page.locator('.completed')).toHaveCount(lessons.length)
  await page.locator('.lesson-link').first().click()
  await page.locator('.lessons-button').click()
  await expect(page.locator('.progress-label')).toHaveText(`${lessons.length} of ${lessons.length} complete`)
  await expect(page.locator('.completed')).toHaveCount(lessons.length)
  await page.locator('.lesson-option').first().click()
  await expect(page).toHaveURL(`/lessons/${lessons[0].id}`)
  await expect(page.locator('.complete-button')).toHaveAttribute('aria-pressed', 'true')
  expect(errors).toEqual([])
})
