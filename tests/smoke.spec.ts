import { expect, test, type Locator, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name })

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  const tracks = page.getByRole('group', { name: 'Трасса' })
  await expect(tracks.getByRole('button')).toHaveCount(4)
})

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([])
})

async function expectRace(page: Page) {
  await expect(page.locator('#loading')).toBeHidden({ timeout: 20_000 })
  await expect(page.locator('#viewport canvas')).toBeVisible()
  await expect(page.locator('#map')).toBeVisible()
  await expect(page.locator('#lap')).toHaveText('1')
  await expect(button(page, 'Пауза')).toBeVisible()
}

async function expectAcceleration(page: Page) {
  // Allow for the countdown and shader compilation with software WebGL in CI.
  await expect(page.locator('#kmh')).toHaveText(/^[1-9]\d+$/, { timeout: 25_000 })
  await expect(page.locator('#time')).not.toHaveText('0:00.00')
}

test('help and saved menu choices work after a reload', async ({ page }) => {
  await button(page, 'Как играть').click()
  const guide = page.getByRole('dialog', { name: 'Как играть' })
  await expect(guide).toContainText('Импульс')
  await button(page, 'Понятно').click()
  await expect(guide).toBeHidden()
  await button(page, 'Выключить звук').click()
  await button(page, 'Лазурный берег').click()
  await button(page, 'Сложная').click()
  await page.reload()
  await expect(button(page, 'Лазурный берег')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Сложная')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Включить звук')).toBeVisible()
  await page.keyboard.press('m')
  await expect(button(page, 'Выключить звук')).toBeVisible()
})

for (const [track, difficulty] of [
  ['Мастерская', 'Обычная'],
  ['Лазурный берег', 'Сложная'],
  ['Ночной город', 'Сложная'],
]) {
  test(`${track} · ${difficulty} — drive, pause, restart and leave`, async ({ page }) => {
    await button(page, track).click()
    await button(page, difficulty).click()
    await button(page, 'Старт').click()
    await expectRace(page)
    await page.keyboard.down('ArrowUp')
    await expectAcceleration(page)
    await page.keyboard.up('ArrowUp')
    await page.keyboard.press('Escape')
    const pause = page.getByRole('dialog', { name: 'Пауза' })
    await expect(pause).toContainText(`${track} · ${difficulty}`)
    const time = await page.locator('#time').innerText()
    await button(page, 'Как играть').click()
    await button(page, 'Понятно').click()
    await expect(pause).toBeVisible()
    await expect(page.locator('#time')).toHaveText(time)
    await button(page, 'Продолжить').click()
    await expect(page.locator('#time')).not.toHaveText(time)
    await button(page, 'Пауза').click()
    await button(page, 'Начать заново').click()
    await expectRace(page)
    await expect(page.locator('#time')).toHaveText('0:00.00')
    await button(page, 'Пауза').click()
    await button(page, 'К выбору трассы').click()
    await expect(button(page, 'Старт')).toBeVisible()
    await expect(page.locator('#viewport canvas')).toHaveCount(0)
    await expect(button(page, track)).toHaveAttribute('aria-pressed', 'true')
  })
}

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  async function finger(pad: Locator, id: number) {
    await expect(pad).toBeInViewport()
    const box = await pad.boundingBox()
    if (!box) throw new Error('Missing touch control')
    return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }

  test('hold gas and steer together, release and rotate', async ({ page, context }) => {
    await button(page, 'Перевал').tap()
    await button(page, 'Старт').tap()
    await expectRace(page)
    const gas = button(page, 'Газ')
    const right = button(page, 'Вправо')
    // Playwright's touchscreen.tap cannot hold two fingers simultaneously.
    const input = await context.newCDPSession(page)
    const touchPoints = [await finger(gas, 1), await finger(right, 2)]
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
    await expect(gas).toHaveClass(/pressed/)
    await expect(right).toHaveClass(/pressed/)
    await expectAcceleration(page)
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await input.detach()
    await expect(gas).not.toHaveClass(/pressed/)
    await expect(right).not.toHaveClass(/pressed/)
    await page.setViewportSize({ width: 844, height: 390 })
    for (const control of ['Влево', 'Вправо', 'Газ', 'Тормоз', 'Дрифт']) {
      await expect(button(page, control)).toBeInViewport()
    }
    await button(page, 'Пауза').tap()
    await expect(page.getByRole('dialog')).toContainText('Перевал')
    await button(page, 'К выбору трассы').tap()
    await expect(button(page, 'Старт')).toBeVisible()
  })
})
