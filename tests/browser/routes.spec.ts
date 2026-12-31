import { expect, test } from '@playwright/test'
import { chapters } from '../../src/course/index.ts'

if (process.env.HELLO_BLOOD_LIVE === '1') {
  test('HTTP preserves the lesson URL on HTTPS and the edge serves only course scripts', async ({ request, baseURL }) => {
    const lesson = new URL('/lessons/hello-blood?from=index&name=Hello%20Blood', baseURL)
    const response = await request.get(lesson.href.replace(/^https:/, 'http:'), { maxRedirects: 0 })
    expect(response.status()).toBe(301)
    expect(response.headers().location).toBe(lesson.href)

    for (const path of ['/', lesson.href, '/lessons/no-such-lesson']) {
      const html = await (await request.get(path)).text()
      const scripts = [...html.matchAll(/<script\b[^>]*>/gi)].map(match => match[0])
      expect(scripts, path).toHaveLength(path === '/lessons/no-such-lesson' ? 0 : 1)
      for (const script of scripts) expect(script).toMatch(/\bsrc="\/assets\/[^"]+\.js"/)
    }
  })
}

test('every lesson has a direct static route', async ({ request }) => {
  const lessons = chapters.flatMap(chapter => chapter.lessons)
  await Promise.all(lessons.map(async ({ id }) => {
    const response = await request.get(`/lessons/${id}`, { maxRedirects: 0 })
    expect(response.status(), id).toBe(200)
    expect(response.headers()['content-type'], id).toContain('text/html')
  }))
  const greeting = await request.get('/lessons/hello-blood')
  expect(await greeting.text()).toContain('<title>Hello, Blood 🩸 · Hello Blood</title>')
  expect(greeting.headers()['cache-control']).toContain('must-revalidate')
  expect(greeting.headers()['content-security-policy']).toContain("'wasm-unsafe-eval'")
})

test('a lesson opens with a trailing slash and survives refresh', async ({ page }) => {
  const response = await page.goto('/lessons/hello-blood/')
  expect(response?.status()).toBe(200)
  await expect(page).toHaveURL(/\/lessons\/hello-blood$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello, Blood 🩸')

  const reloaded = await page.reload()
  expect([200, 304]).toContain(reloaded?.status())
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello, Blood 🩸')
})

test('unknown lessons return a useful 404 with a link to the index', async ({ page }) => {
  const response = await page.goto('/lessons/delivery-test-no-such-lesson')
  expect(response?.status()).toBe(404)
  expect(response?.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(response?.headers()['cache-control'] ?? '').not.toContain('immutable')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found')
  await page.getByRole('link', { name: 'Back to the lesson index' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Learn Blood by example')
})

test('only real fingerprinted assets get immutable caching', async ({ request }) => {
  const root = await request.get('/')
  const entry = (await root.text()).match(/<script\b[^>]+\bsrc="(\/assets\/[^"]+\.js)"/)?.[1]
  expect(entry).toBeDefined()
  const asset = await request.get(entry!)
  expect(asset.status()).toBe(200)
  expect(asset.headers()['content-type']).toContain('javascript')
  expect(asset.headers()['cache-control']).toBe('public, max-age=31536000, immutable')

  for (const extension of ['js', 'wasm', 'css', 'bin']) {
    const missing = await request.get(`/assets/delivery-test-NoSuch01.${extension}`)
    expect(missing.status()).toBe(404)
    expect(missing.headers()['cache-control'] ?? '').not.toContain('immutable')
    expect(missing.headers()['x-content-type-options']).toBe('nosniff')
  }
})
