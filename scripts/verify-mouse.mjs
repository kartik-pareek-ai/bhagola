// Headless mouse-interaction verification for the Cesium surface globe.
// Usage: node scripts/verify-mouse.mjs [bodyId]
import { chromium } from 'playwright-core'

const bodyId = process.argv[2] ?? 'moon'
const url = `http://localhost:5173/?surface=${bodyId}`

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=default', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
const consoleErrors = []
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text())
})
page.on('pageerror', (e) => consoleErrors.push(String(e)))

await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.cesium-widget canvas', { timeout: 30000 })
await page.waitForTimeout(6000) // let globe + tiles settle

const readout = () =>
  page.evaluate(() => {
    const m = document.body.innerText.match(
      /ALT\s*([\d.kKM]+)\s*KM[\s\S]*?LAT\s*([-\d.]+)°[\s\S]*?LON\s*([-\d.]+)°/
    )
    return m ? m.slice(1).join('/') : null
  })

const canvas = await page.$('.cesium-widget canvas')
const box = await canvas.boundingBox()
const cx = box.x + box.width / 2
const cy = box.y + box.height / 2

const before = await readout()

// 1) Left-drag rotate
await page.mouse.move(cx, cy)
await page.mouse.down()
await page.mouse.move(cx + 160, cy + 80, { steps: 12 })
await page.mouse.up()
await page.waitForTimeout(1000)
const afterDrag = await readout()

// 2) Wheel zoom in
for (let i = 0; i < 6; i++) {
  await page.mouse.wheel(0, -300)
  await page.waitForTimeout(120)
}
await page.waitForTimeout(1000)
const afterZoom = await readout()

// 3) Right-drag tilt
await page.mouse.move(cx, cy)
await page.mouse.down({ button: 'right' })
await page.mouse.move(cx, cy - 120, { steps: 10 })
await page.mouse.up({ button: 'right' })
await page.waitForTimeout(800)
const afterTilt = await readout()

console.log(JSON.stringify({ bodyId, before, afterDrag, afterZoom, afterTilt, consoleErrors: consoleErrors.slice(0, 8) }, null, 2))
await browser.close()
