// Headless check: Pluto & Charon surface explorer — loads, renders, camera
// responds to wheel zoom without errors or clipping glitches.
import { chromium } from 'playwright-core'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const errors = []
let pass = 0, fail = 0
const ok = (n, c) => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}`) }

const browser = await chromium.launch({ executablePath: EXE, headless: true })

for (const body of ['pluto', 'charon']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${body}: ${m.text().slice(0, 160)}`) })
  page.on('pageerror', (e) => errors.push(`${body}: ${String(e).slice(0, 160)}`))
  await page.goto(`http://localhost:5173/?autostart=1&surface=${body}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(9000)

  ok(`${body}: cesium ready`, await page.locator('text=RETURN TO ORBIT').isVisible().catch(() => false))
  const strip = await page.evaluate(() => document.body.innerText)
  ok(`${body}: alt/lon readout live`, /ALT .*KM/.test(strip) && /LON/.test(strip))

  // Texture actually fetched?
  const texStatus = await page.evaluate(async (u) => {
    try { const r = await fetch(u, { method: 'HEAD' }); return r.status } catch { return 0 }
  }, `/textures/${body}_map.jpg`)
  ok(`${body}: texture 200`, texStatus === 200)

  // Wheel zoom spam — camera must stay sane, altitude never negative
  const canvas = page.locator('canvas').last()
  const box = await canvas.boundingBox()
  for (let i = 0; i < 20; i++) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.wheel(0, i % 2 ? -240 : 240)
    await page.waitForTimeout(60)
  }
  await page.waitForTimeout(800)
  const after = await page.evaluate(() => document.body.innerText)
  const altM = after.match(/ALT ([\d.]+) KM/)
  ok(`${body}: altitude sane after zoom spam`, altM && parseFloat(altM[1]) >= 0)
  await page.close()
}

console.log(`\n${pass} passed, ${fail} failed`)
console.log('console errors:', errors.length ? errors.slice(0, 6) : 'none')
await browser.close()
process.exit(fail || errors.length ? 1 : 0)
