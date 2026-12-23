// Runs against the production build: npm run build && npm test
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { preview } = require('vite')

const sizes = [
  ['desktop', 1440, 900],
  ['tablet', 820, 1180],
  ['phone', 390, 844],
]

async function check(browser, url, [name, width, height]) {
  const context = await browser.newContext({
    viewport: { width, height },
    permissions: ['camera'],
    hasTouch: name === 'phone',
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await context.route('https://geocoding-api.open-meteo.com/**', (route) =>
    route.fulfill({ json: { results: [{ name: 'Athens', latitude: 38, longitude: 23.7 }] } }),
  )
  await context.route('https://api.open-meteo.com/**', (route) =>
    route.fulfill({
      json: {
        current: {
          temperature_2m: 17.6,
          apparent_temperature: 16.2,
          wind_speed_10m: 9,
          precipitation: 0,
          weather_code: 2,
        },
      },
    }),
  )
  await page.goto(url)
  const open = async (app) => {
    if (await page.locator('#' + app).isHidden()) await page.click(`nav [aria-label="${app}"]`)
    await page.locator('#' + app).waitFor()
  }

  // Notes survive a reload, and a second note does not replace the first.
  await page.fill('textarea', 'Evening walk\nTake the ridge trail before sunset.')
  await page.click('#add')
  await page.fill('textarea', '<b>Second</b>')
  await page.reload()
  assert.equal(await page.locator('#tabs button').count(), 3)
  assert.match(await page.inputValue('textarea'), /ridge trail/)
  assert.equal(await page.locator('#tabs b').count(), 0)

  // The timer keeps running across a reload.
  await open('Focus')
  await page.click('[data-minutes="15"]')
  await page.click('#start')
  await page.waitForTimeout(1300)
  await page.reload()
  assert.match(await page.textContent('#remaining'), /^14:5\d$/)
  assert.match(await page.title(), /^14:/)
  await page.click('#rewind')
  assert.equal(await page.textContent('#remaining'), '15:00')

  await open('Weather')
  await page.fill('form input', 'Athens')
  await page.press('form input', 'Enter')
  await page.locator('#forecast b', { hasText: '18°' }).waitFor()

  await open('Music')
  await page.click('#play')
  assert.equal(await page.getAttribute('#play', 'aria-label'), 'Pause music')
  await page.click('#forward')
  assert.equal(await page.textContent('#piece'), 'Glass tide')
  await page.click('#play')

  await open('Studio')
  await page.locator('#model canvas').waitFor()
  await open('Gallery')
  await open('Cinema')
  await page.click('#dim')
  assert(await page.locator('#clock').isHidden())
  await page.click('#dim')

  // Keyboard: palette, filtering, app shortcut and quiet mode.
  await page.locator('#sky').evaluate(() => document.activeElement.blur())
  await page.keyboard.press('ControlOrMeta+k')
  await page.keyboard.type('go aurora')
  assert.equal(await page.locator('#results li').count(), 1)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => localStorage['od-world'] === '1')
  await page.keyboard.press('6')
  assert(await page.locator('#Studio').isHidden())
  await page.keyboard.press('z')
  await page.locator('main').waitFor({ state: 'hidden' })
  await page.keyboard.press('Escape')
  await page.locator('nav').waitFor()

  // Every environment loads.
  for (let i = 0; i < 6; i++) {
    await page.click('#scene')
    await page.click(`[data-world="${i}"]`)
    await page.waitForTimeout(500)
    assert.equal(await page.textContent('#toast').then((t) => /could not/.test(t)), false)
  }

  if (name === 'desktop') {
    // A dragged window returns to the same place, and stays on screen when the viewport shrinks.
    const bar = await page.locator('#Focus h2').boundingBox()
    await page.locator('#Focus h2').focus()
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft')
    const moved = await page.locator('#Focus').evaluate((el) => el.offsetLeft)
    assert(moved < bar.x, 'arrow keys move a window')
    await page.reload()
    const after = await page.locator('#Focus').evaluate((el) => el.offsetLeft)
    assert(Math.abs(after - moved) < 2, `layout restored: ${moved} -> ${after}`)
    await page.setViewportSize({ width: 1000, height: 700 })
    const edge = await page.locator('#Focus').evaluate((el) => el.offsetLeft + el.offsetWidth)
    assert(edge <= 1000)
    await page.setViewportSize({ width, height })

    // Hand tracking loads its model from this origin, then releases the camera.
    await page.click('#xr')
    await page.click('#hands')
    await page.waitForFunction(() => document.body.classList.contains('mirror'))
    await page.waitForResponse(/hands\.task/)
    await page.waitForTimeout(2500)
    assert(await page.locator('body.passthrough').count(), 'tracking stays active')
    await page.click('#xr')
    await page.click('#off')
    assert.equal(await page.locator('body.passthrough').count(), 0)
  }

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert(overflow <= 0, `no sideways scroll, got ${overflow}`)
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter(
        (el) =>
          el.checkVisibility() && el.offsetWidth && Math.min(el.offsetWidth, el.offsetHeight) < 44,
      )
      .map((el) => el.getAttribute('aria-label') || el.textContent),
  )
  assert.deepEqual(small, [], 'touch targets are at least 44 px')

  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await page.waitForTimeout(1500)
  await context.setOffline(true)
  await page.reload()
  assert.match(await page.inputValue('textarea'), /ridge trail/)
  assert(
    await page.evaluate(() =>
      document.fonts.ready.then(() => document.fonts.check('16px "Hanken Grotesk Variable"')),
    ),
  )

  assert.deepEqual(errors, [])
  await context.close()
  console.log(name, 'passed')
}

;(async () => {
  const server = await preview({ preview: { port: 4199, strictPort: true }, logLevel: 'error' })
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [
      '--enable-unsafe-swiftshader',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  })
  try {
    for (const size of sizes) await check(browser, 'http://localhost:4199/', size)
  } finally {
    await browser.close()
    await server.close()
  }
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
