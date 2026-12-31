import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Locator } from '@playwright/test'
import { chapters, sections } from '../../src/course/index.ts'

const lessons = chapters.flatMap(chapter => chapter.lessons)
const lessonHref = (id: string) => `/lessons/${id}`

async function expectLessonLinks(links: Locator, expected: typeof lessons) {
  await expect.poll(() => links.evaluateAll(elements => elements.map(link => link.getAttribute('href'))))
    .toEqual(expected.map(lesson => lessonHref(lesson.id)))
}

test('the homepage lists every chapter and lesson deep link in course order without opening a runner', async ({ page }) => {
  const workers: string[] = []
  const wasmRequests: string[] = []
  page.on('worker', worker => workers.push(worker.url()))
  page.on('request', request => {
    if (/\.(wasm|bin)$/.test(request.url())) wasmRequests.push(request.url())
  })
  await page.goto('/')
  await expect(page).toHaveURL('/')
  const repository = page.getByRole('link', { name: 'Hello Blood on GitHub' })
  await expect(repository).toBeVisible()
  await expect(repository).toHaveAttribute('href', 'https://github.com/hashnbash/hello-blood')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1 })).toHaveText('Learn Blood by example')
  await expect(main.getByText(`${lessons.length} lessons in ${chapters.length} chapters.`, { exact: false })).toBeVisible()
  await expect(main.getByRole('heading', { level: 2 })).toHaveText(chapters.map(chapter => chapter.title))
  await expectLessonLinks(main.getByRole('list').getByRole('link'), lessons)
  for (const chapter of chapters) {
    const region = main.getByRole('region', { name: chapter.title, exact: true })
    await expectLessonLinks(region.getByRole('link'), chapter.lessons)
  }
  await expect(main.getByRole('link', { name: 'Start the tour' })).toHaveAttribute('href', lessonHref(lessons[0].id))
  await expect(page.getByRole('region', { name: 'Code example' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Run code' })).toHaveCount(0)
  expect(workers).toEqual([])
  expect(wasmRequests).toEqual([])
})

test('the catalog filters by topic, keyword and lesson number and can clear an empty search', async ({ page }) => {
  await page.goto('/')
  const links = page.getByRole('main').getByRole('list').getByRole('link')
  const filters = page.getByRole('group', { name: 'Filter lessons' })
  const search = page.getByRole('textbox', { name: 'Search lessons' })
  const topic = sections.find(section => section.title === 'Fundamentals')!
  const arithmetic = lessons.find(lesson => lesson.id === 'arithmetic')!

  await filters.getByRole('button', { name: topic.title }).click()
  await expectLessonLinks(links, topic.chapters.flatMap(chapter => chapter.lessons))
  await search.fill('WHOLE-NUMBER division')
  await expectLessonLinks(links, [arithmetic])
  await filters.getByRole('button', { name: 'Advanced' }).click()
  await expect(page.getByText('No lessons match this search.')).toBeVisible()
  await expect(links).toHaveCount(0)
  await search.press('Enter')
  await expect(page).toHaveURL('/')
  await page.getByRole('button', { name: 'Show all lessons' }).click()
  await expect(search).toBeFocused()
  await expect(search).toHaveValue('')
  await expect(filters.getByRole('button', { name: 'All lessons' })).toHaveAttribute('aria-pressed', 'true')
  await expectLessonLinks(links, lessons)

  const last = lessons[lessons.length - 1]
  await search.fill(String(lessons.length))
  await expectLessonLinks(links, [last])
  await search.press('Enter')
  await expect(page).toHaveURL(lessonHref(last.id))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(last.title)
})

test('keyboard navigation opens a filtered lesson and Back restores the search, topic and link focus', async ({ page }) => {
  await page.goto('/')
  const topic = page.getByRole('button', { name: 'Fundamentals' })
  await topic.click()
  await page.keyboard.press('Control+k')
  const search = page.getByRole('textbox', { name: 'Search lessons' })
  await expect(search).toBeFocused()
  await search.fill('for loops')
  const link = page.getByRole('list').getByRole('link', { name: /For loops/ })
  await search.press('ArrowDown')
  await expect(link).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/lessons/ranges')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()

  await page.goBack()
  await expect(page).toHaveURL('/')
  await expect(search).toHaveValue('for loops')
  await expect(topic).toHaveAttribute('aria-pressed', 'true')
  await expect(link).toBeFocused()
})

test('search finds the concept before incidental code mentions and keeps keyboard order', async ({ page }) => {
  await page.goto('/')
  const search = page.getByRole('textbox', { name: 'Search lessons' })
  const results = page.getByRole('main').getByRole('list').getByRole('link')
  for (const [term, id] of [['let', 'variables'], ['if', 'conditions'], ['error', 'typed-errors'],
    ['mut', 'borrowing'], ['trait', 'traits'], ['WASM', 'webassembly'], ['write_out', 'hello-blood'],
    ['stdin', 'standard-streams'], ['I/O', 'standard-streams'], ['standard error', 'standard-streams'],
    ['std.sys.Stdio.write_out', 'standard-streams'], ['blood  run', 'packages'], ['blood test', 'unit-tests'],
    ['blood bench', 'benchmarks'], ['blood build', 'webassembly'],
    ['result type', 'result'], ['option type', 'options'], ['loop', 'loop-state'], ['web assembly', 'webassembly']]) {
    await search.fill(term)
    await expect(results.first()).toHaveAttribute('href', lessonHref(id))
  }
  await search.fill('let')
  await page.getByRole('button', { name: 'Advanced' }).click()
  await expect(results).toHaveCount(0)
  await page.getByRole('button', { name: 'All lessons', exact: true }).click()
  await search.fill('test')
  await search.press('Enter')
  await expect(page).toHaveURL('/lessons/unit-tests')
  await page.keyboard.press('Control+k')
  const directory = page.getByRole('combobox', { name: 'Search lessons' })
  await directory.fill('test')
  const options = page.getByRole('listbox', { name: 'Lessons' }).getByRole('option')
  const ids = await options.evaluateAll(entries => entries.map(e => e.id))
  expect(ids[0]).toBe('option-unit-tests')
  for (const id of ids) {
    await expect(directory).toHaveAttribute('aria-activedescendant', id)
    await directory.press('ArrowDown')
  }
  await expect(directory).toHaveAttribute('aria-activedescendant', ids[0])
})

test('Continue resumes an unfinished lesson, then advances to the next unfinished lesson', async ({ page }) => {
  const [first, second, third, fourth] = lessons
  await page.goto(lessonHref(third.id))
  await page.getByRole('button', { name: 'Mark complete' }).click()
  await page.goto(lessonHref(second.id))
  await page.getByRole('link', { name: 'Hello Blood home' }).click()
  await expect(page).toHaveURL('/')
  const resume = page.getByRole('link', { name: /^Continue/ })
  await expect(resume).toHaveAttribute('href', lessonHref(second.id))
  await resume.click()
  await expect(page).toHaveURL(lessonHref(second.id))
  await page.getByRole('button', { name: 'Mark complete' }).click()
  await page.goto('/')
  await expect(page).toHaveURL('/')
  await expect(resume).toHaveAttribute('href', lessonHref(fourth.id))

  const links = page.getByRole('main').getByRole('list').getByRole('link')
  await expect(links.filter({ hasText: second.title })).toHaveAccessibleName(/Completed/)
  await page.getByRole('button', { name: 'Unfinished' }).click()
  await expectLessonLinks(links, [first, fourth, ...lessons.slice(4)])
  await resume.click()
  await expect(page).toHaveURL(lessonHref(fourth.id))
})

test('reset can be canceled, then clears progress and saved edits and returns to the catalog', async ({ page }) => {
  const [first] = lessons
  await page.goto(lessonHref(first.id))
  await page.evaluate(() => localStorage.setItem('other-site-setting', 'untouched'))
  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  const name = page.getByRole('textbox', { name: 'Edit name' })
  await name.fill('Sam')
  await name.press('Enter')
  await expect(page.getByRole('button', { name: 'Completed' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Lessons', exact: true }).click()
  await page.getByRole('button', { name: 'Tour help & shortcuts' }).click()
  const help = page.getByRole('dialog', { name: 'Tour help & shortcuts' })
  const reset = help.getByRole('button', { name: 'Reset progress and edits' })
  await reset.click()
  await help.getByRole('button', { name: 'Cancel' }).click()
  await expect(page).toHaveURL(lessonHref(first.id))
  await reset.click()
  await help.getByRole('button', { name: 'Clear progress' }).click()

  await expect(page).toHaveURL('/')
  await expect(help).toBeHidden()
  await expect(page.getByRole('link', { name: /^Continue/ })).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(await page.evaluate(() => localStorage.getItem('other-site-setting'))).toBe('untouched')
  await page.getByRole('link', { name: 'Start the tour' }).click()
  await expect(name).toHaveValue('Blood')
  await expect(page.getByRole('button', { name: 'Mark complete' })).toHaveAttribute('aria-pressed', 'false')
})

test('catalog controls fit on narrow screens and reflow with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 300, height: 768 })
  await page.goto('/')
  const filters = page.getByRole('group', { name: 'Filter lessons' })
  const search = page.getByRole('search')
  await expect(filters).toBeVisible()
  const stamp = page.locator('#page-title span')
  expect(await stamp.evaluate(el => getComputedStyle(el, '::before').animationName)).toBe('none')

  for (const { width, rows, stacked } of [
    { width: 300, rows: 3, stacked: true },
    { width: 406, rows: 2, stacked: true },
    { width: 940, rows: 1, stacked: true },
    { width: 941, rows: 1, stacked: true },
    { width: 1024, rows: 1, stacked: true },
    { width: 1180, rows: 1, stacked: false },
    { width: 300, rows: 3, stacked: true },
  ]) {
    await page.setViewportSize({ width, height: 768 })
    await page.evaluate(() => document.fonts.ready)
    const filterRows = await filters.getByRole('button').evaluateAll(
      buttons => new Set(buttons.map(button => button.getBoundingClientRect().top)).size,
    )
    const filterBox = (await filters.boundingBox())!
    const searchBox = (await search.boundingBox())!
    expect(filterRows, `${width}px filter rows`).toBe(rows)
    if (stacked) {
      expect(searchBox.y + searchBox.height).toBeLessThan(filterBox.y)
    } else {
      expect(filterBox.x + filterBox.width).toBeLessThan(searchBox.x)
    }
    expect(Math.max(filterBox.x + filterBox.width, searchBox.x + searchBox.width)).toBeLessThanOrEqual(width)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
})

for (const { layout, width, height } of [
  { layout: 'desktop', width: 1366, height: 768 },
  { layout: 'mobile', width: 375, height: 812 },
]) {
  test(`the ${layout} catalog passes automated WCAG checks`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'One accessibility engine is enough for these DOM checks')
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.getByRole('main').getByRole('list').getByRole('link')).toHaveCount(lessons.length)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(results.violations.map(violation => ({
      id: violation.id,
      nodes: violation.nodes.map(node => node.target),
    }))).toEqual([])
  })
}
