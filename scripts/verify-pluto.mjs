import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=default', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
const errors = []
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)) })
page.on('pageerror', e => errors.push(String(e).slice(0, 160)))
const t = () => page.evaluate(() => document.body.innerText)

// Solar system view — let it run, check pluto telemetry via body registry probe
await page.goto('http://localhost:5173/?autostart=1', { waitUntil: 'domcontentloaded' })
await page.waitForSelector('canvas', { timeout: 60000 })
await page.waitForTimeout(5000)
// Try to find pluto in scene via raycast-free approach: check store/registry exposure
const probe = await page.evaluate(() => {
  // @ts-ignore — dev-only debug handle if present
  const reg = window.__bodyRegistry
  return reg ? [...reg.keys()] : null
})
console.log('registry keys:', probe ? probe.length : 'no hook')

// Pluto surface explorer direct
await page.goto('http://localhost:5173/?surface=pluto', { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.cesium-widget canvas', { state: 'attached', timeout: 45000 }).catch(() => {})
await page.waitForTimeout(6000)
const t1 = await t()
console.log('pluto surface:', t1.includes('PLUTO') || t1.includes('Tombaugh') || t1.includes('RETURN TO ORBIT'))
// wheel zoom sanity
await page.mouse.move(700, 450)
for (let i = 0; i < 15; i++) { await page.mouse.wheel(0, -200); await page.waitForTimeout(40) }
await page.waitForTimeout(400)
const t2 = await t()
const neg = /-\d/.test(t2.match(/ALT[^\n]*/)?.[0] ?? '')
console.log('alt readout sample:', (t2.match(/ALT[^\n]*/)?.[0] ?? 'none').slice(0, 60))
console.log('errors:', errors.length ? errors.slice(0, 6) : 'none')
await browser.close()
