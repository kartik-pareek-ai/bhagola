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
page.on('pageerror', () => {})
let unhandled = 0
page.on('pageerror', () => unhandled++)

const t = () => page.evaluate(() => document.body.innerText)

// --- Rapid launchpad -> explore -> genesis -> launchpad x3 ---
await page.goto('http://localhost:5173/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2000)
for (let i = 0; i < 3; i++) {
  await page.getByRole('button', { name: /MODE 01|EXPLORE REALITY/ }).first().click()
  await page.getByRole('button', { name: /▶ START/ }).click()
  await page.waitForSelector('canvas', { timeout: 60000 })
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: /← MENU/ }).click()
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: /GENESIS SANDBOX/ }).click()
  await page.getByRole('button', { name: /▶ START/ }).click()
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: /BACK TO LAUNCHPAD/ }).click()
  await page.waitForTimeout(800)
}
console.log('1 rapid mode x3 survived:', (await t()).includes('SELECT MODE'))

// --- Mute spam mid-flow ---
await page.getByRole('button', { name: /MODE 01|EXPLORE REALITY/ }).first().click()
await page.getByRole('button', { name: /▶ START/ }).click()
await page.waitForSelector('canvas', { timeout: 60000 })
await page.waitForTimeout(2000)
const muteBtn = page.locator('button[title*="Audio"], button[title*="Mute"], button[title*="Unmute"]')
for (let i = 0; i < 10; i++) { await muteBtn.first().click(); await page.waitForTimeout(60) }
console.log('2 mute spam x10:', (await t()).includes('← MENU'))

// --- Gesture guide rapid toggle ---
const q = page.locator('button[title="Gesture Guide (?)"]')
for (let i = 0; i < 8; i++) {
  await q.click(); await page.waitForTimeout(120)
  await page.keyboard.press('Escape'); await page.waitForTimeout(60)
}
console.log('3 guide toggle+escape x8 ok')

// --- Surface explorer enter/exit on tiny body (phobos) ---
await page.goto('http://localhost:5173/?surface=phobos', { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.cesium-widget canvas', { state: 'attached', timeout: 45000 }).catch(() => {})
await page.waitForTimeout(5000)
let t1 = await t()
console.log('4 phobos surface:', t1.includes('SURFACE') || t1.includes('PHOBOS') || t1.includes('RETURN TO ORBIT'))
// aggressive wheel spam zoom
await page.mouse.move(700, 450)
for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(30) }
await page.waitForTimeout(500)
t1 = await t()
const alt = t1.match(/ALT[^\d-]*(-?[\d.,]+)\s*KM/i)
console.log('5 spam zoom no crash, alt readout:', alt ? alt[1] : 'n/a')
console.log('errors:', errors.length ? errors.slice(0, 6) : 'none', '| unhandled:', unhandled)
await browser.close()
