import { expect, test } from '@playwright/test'

test('closing Lessons restores focus and choosing a lesson focuses its title', async ({ page }) => {
  await page.goto('/lessons/hello-blood')
  const lessons = page.getByRole('button', { name: 'Lessons', exact: true })
  const search = page.getByRole('combobox', { name: 'Search lessons' })

  await lessons.press('Enter')
  await expect(search).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(lessons).toBeFocused()

  await page.keyboard.press('Enter')
  await search.fill('arithmetic')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/lessons/arithmetic')
  await expect(page.locator('#page-title')).toBeFocused()
})

test('clearing search or showing all lessons returns focus to the search box', async ({ page }) => {
  await page.goto('/lessons/hello-blood')
  await page.getByRole('button', { name: 'Lessons', exact: true }).press('Enter')
  const search = page.getByRole('combobox', { name: 'Search lessons' })

  for (const action of ['Clear search', 'Show all lessons']) {
    await search.fill('no-lesson-matches-this')
    await page.getByRole('button', { name: action }).press('Enter')
    await expect(search).toBeFocused()
    await expect(search).toBeEmpty()
    await expect(search).toHaveAttribute('aria-activedescendant', 'option-hello-blood')
  }
})

test('Help opened from Lessons manages focus when confirming and cancelling reset', async ({ page }) => {
  await page.goto('/lessons/hello-blood')
  const lessons = page.getByRole('button', { name: 'Lessons', exact: true })
  await lessons.press('Enter')
  await page.getByRole('button', { name: 'Tour help & shortcuts' }).press('Enter')

  const help = page.getByRole('dialog', { name: 'Tour help & shortcuts' })
  await expect(help.getByRole('button', { name: 'Close' })).toBeFocused()
  const reset = help.getByRole('button', { name: 'Reset progress and edits' })
  const cancel = help.getByRole('button', { name: 'Cancel' })
  await reset.press('Enter')
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(reset).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(lessons).toBeFocused()

  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Tour help & shortcuts' }).press('Enter')
  await page.keyboard.press('Control+k')
  await expect(help).toBeHidden()
  await expect(page.getByRole('combobox', { name: 'Search lessons' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(lessons).toBeFocused()
})

test('a drag across the dialog edge keeps Lessons open; a backdrop click closes it', async ({ page }) => {
  await page.goto('/lessons/hello-blood')
  const lessons = page.getByRole('button', { name: 'Lessons', exact: true })
  await lessons.click()
  const search = page.getByRole('combobox', { name: 'Search lessons' })
  await search.fill('control flow')
  const box = (await search.boundingBox())!
  const inside = { x: box.x + 28, y: box.y + box.height / 2 }
  const backdrop = { x: 5, y: 5 }

  for (const [from, to] of [[inside, backdrop], [backdrop, inside]]) {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 10 })
    await page.mouse.up()
    await expect(search).toBeVisible()
    await expect(search).toHaveValue('control flow')
  }

  await page.mouse.click(backdrop.x, backdrop.y)
  await expect(search).toBeHidden()
  await expect(lessons).toBeFocused()
})

for (const blocked of [false, true]) {
  const status = blocked ? 'Clipboard blocked' : 'Copied'
  test(`a copy retry restarts the ${status} feedback timer`, async ({ page }) => {
    await page.addInitScript(deny => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => deny ? Promise.reject(new Error('Denied')) : Promise.resolve() },
      })
    }, blocked)
    await page.goto('/lessons/hello-blood')
    await page.clock.install()

    const copy = page.getByRole('button', { name: 'Copy code' })
    const feedback = copy.locator('[aria-live]')
    await copy.press('Enter')
    await expect(feedback).toHaveText(status)
    await page.clock.fastForward(1200)

    await copy.press('Enter')
    await page.clock.fastForward(700)
    await expect(feedback).toHaveText(status)
    await page.clock.fastForward(1200)
    await expect(feedback).toBeEmpty()
  })
}
