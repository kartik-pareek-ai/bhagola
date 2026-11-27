// Transition flash audit: samples frames during every screen handoff and
// flags any frame whose mean luminance spikes (white/blue flash detector).
import { chromium } from 'playwright-core'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = 'http://localhost:4173'
const errors = []

async function lum(page) {
  return page.evaluate(() => {
    const c = document.querySelector('canvas')
    // Sample the DOM background + any canvas pixel row via a 2d snapshot is
    // complex; instead measure the computed body background and check for
    // bright elements. Cheap proxy: count near-white pixels via screenshot.
    return null
  })
}

const browser = await chromium.launch({ executablePath: EXE, headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(String(e)))

// Helper: burst-screenshot during an action, report max luminance frame.
async function flashCheck(label, action) {
  const shots = []
  const done = action()
  for (let i = 0; i < 14; i++) {
    shots.push(await page.screenshot({ type: 'png' }))
    await page.waitForTimeout(60)
  }
  await done
  // Decode PNGs cheaply: use page.evaluate with an offscreen canvas per shot
  let maxLum = 0, maxIdx = -1
  for (let i = 0; i < shots.length; i++) {
    const b64 = shots[i].toString('base64')
    const l = await page.evaluate(async (b) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b
      await img.decode()
      const c = document.createElement('canvas')
      c.width = 64; c.height = 36
      const g = c.getContext('2d')
      g.drawImage(img, 0, 0, 64, 36)
      const d = g.getImageData(0, 0, 64, 36).data
      let sum = 0
      for (let p = 0; p < d.length; p += 4) sum += 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]
      return sum / (d.length / 4)
    }, b64)
    if (l > maxLum) { maxLum = l; maxIdx = i }
  }
  const flash = maxLum > 60 // deep-space frames sit well under this
  console.log(`${flash ? 'FLASH!' : 'ok   '} ${label} — peak luminance ${maxLum.toFixed(1)} @frame ${maxIdx}`)
  return !flash
}

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForTimeout(2500)

let allOk = true
// Launchpad -> select mode -> preloader -> explore
await page.getByText('Mode 01').first().click().catch(() => page.locator('button', { hasText: 'EXPLORE REALITY' }).first().click())
allOk &= await flashCheck('launchpad->preloader', async () => {
  await page.getByText('▶').first().click().catch(() => {})
  const start = page.locator('button', { hasText: /INITIALIZE|START/i }).first()
  if (await start.count()) await start.click()
})
await page.waitForSelector('canvas', { timeout: 30000 }).catch(() => {})
await page.waitForTimeout(3000)

// Explore -> MENU -> launchpad -> Mode 02 -> genesis -> back
const menu = page.locator('button', { hasText: 'MENU' }).first()
if (await menu.count()) {
  allOk &= await flashCheck('explore->menu->launchpad', () => menu.click())
  await page.waitForTimeout(1200)
  allOk &= await flashCheck('launchpad->genesis', async () => {
    await page.locator('button', { hasText: /GENESIS/i }).first().click()
    const start = page.locator('button', { hasText: /INITIALIZE|START/i }).first()
    if (await start.count()) await start.click()
  })
  await page.waitForTimeout(2500)
  const back = page.locator('button', { hasText: /LAUNCHPAD|BACK/i }).first()
  if (await back.count()) {
    allOk &= await flashCheck('genesis->launchpad', () => back.click())
  }
}

// Surface explorer round-trip on Earth
await page.goto(BASE + '/?autostart=1&surface=earth', { waitUntil: 'networkidle' })
await page.waitForTimeout(6000)
const exitBtn = page.locator('button', { hasText: /EXIT|ORBIT|MENU/i }).first()
console.log('surface explorer loaded:', await page.locator('canvas').count() > 0)

console.log('\nconsole errors:', errors.length ? errors.slice(0, 5) : 'none')
console.log(allOk ? 'ALL TRANSITIONS CLEAN' : 'FLASH DETECTED')
await browser.close()
process.exit(errors.length || !allOk ? 1 : 0)
