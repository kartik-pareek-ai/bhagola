// Multi-body mouse-interaction audit for the Cesium surface globe.
// Usage: node scripts/verify-all-bodies.mjs   (requires dev server on :5173)
import { chromium } from 'playwright-core'

const BODIES = ['sun', 'jupiter', 'earth', 'mars', 'moon', 'europa', 'pluto', 'phobos']

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=default', '--enable-unsafe-swiftshader'],
})

const results = []
for (const bodyId of BODIES) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const consoleErrors = []
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 120))
  })
  page.on('pageerror', (e) => consoleErrors.push(String(e).slice(0, 120)))

  try {
    await page.goto(`http://localhost:5173/?surface=${bodyId}`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.cesium-widget canvas', { timeout: 30000 })
    await page.waitForTimeout(6000)

    const readout = () =>
      page.evaluate(() => {
        const m = document.body.innerText.match(/ALT\s*([-\d.kKM]+)\s*KM[\s\S]*?LAT\s*([-\d.]+)°[\s\S]*?LON\s*([-\d.]+)°/)
        return m ? m.slice(1).join('/') : null
      })

    const canvas = await page.$('.cesium-widget canvas')
    const box = await canvas.boundingBox()
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2

    const before = await readout()

    // Drag rotate
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    await page.mouse.move(cx + 140, cy + 60, { steps: 10 })
    await page.mouse.up()
    await page.waitForTimeout(900)
    const afterDrag = await readout()

    // Wheel zoom in (moderate)
    for (let i = 0; i < 4; i++) {
      await page.mouse.move(cx, cy)
      await page.mouse.wheel(0, -240)
      await page.waitForTimeout(150)
    }
    await page.waitForTimeout(900)
    const afterZoomIn = await readout()

    // Aggressive zoom-in spam — must clamp, never go negative
    for (let i = 0; i < 15; i++) {
      await page.mouse.move(cx, cy)
      await page.mouse.wheel(0, -300)
      await page.waitForTimeout(80)
    }
    await page.waitForTimeout(1500)
    const afterSpam = await readout()

    // Wheel zoom back out
    for (let i = 0; i < 8; i++) {
      await page.mouse.move(cx, cy)
      await page.mouse.wheel(0, 300)
      await page.waitForTimeout(120)
    }
    await page.waitForTimeout(1200)
    const afterZoomOut = await readout()

    const parseAlt = (r) => {
      if (!r) return null
      const a = r.split('/')[0]
      if (a.endsWith('k')) return parseFloat(a) * 1000
      return parseFloat(a)
    }
    const spamAlt = parseAlt(afterSpam)
    results.push({
      body: bodyId,
      before,
      afterDrag,
      afterZoomIn,
      afterSpam,
      afterZoomOut,
      negativeAlt: spamAlt !== null && spamAlt < 0,
      dragMoved: before !== afterDrag,
      zoomInMoved: afterDrag !== afterZoomIn,
      errors: consoleErrors.slice(0, 4),
    })
  } catch (e) {
    results.push({ body: bodyId, fatal: String(e).slice(0, 200), errors: consoleErrors.slice(0, 4) })
  }
  await page.close()
}
await browser.close()
console.log(JSON.stringify(results, null, 1))
