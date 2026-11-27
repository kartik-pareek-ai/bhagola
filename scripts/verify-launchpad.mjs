import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=default', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
const errors = []
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 140)) })
page.on('pageerror', e => errors.push(String(e).slice(0, 140)))

const bodyText = () => page.evaluate(() => document.body.innerText)

// 1) Launchpad
await page.goto('http://localhost:5173/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2500)
let t = await bodyText()
console.log('1 launchpad:', t.includes('COSMIC') && t.includes('SELECT MODE') && t.includes('ENGINEERED BY KARTIK PAREEK'))
const startBtn = page.getByRole('button', { name: /SELECT MODE|▶ START/ })
console.log('1 start disabled:', await startBtn.isDisabled())

// 2) Select Mode 01 → START → preloader → explore
await page.getByRole('button', { name: /MODE 01|EXPLORE REALITY/ }).first().click()
await page.waitForTimeout(400)
console.log('2 start armed:', await page.getByRole('button', { name: /▶ START/ }).isEnabled())
await page.getByRole('button', { name: /▶ START/ }).click()
await page.waitForTimeout(1200)
const preText = await bodyText()
console.log('3 preloader:', preText.includes('MISSION INITIALIZATION') || preText.includes('PRE-WARMING'))
await page.waitForSelector('canvas', { timeout: 60000 })
await page.waitForTimeout(4000)
t = await bodyText()
console.log('4 explore live:', t.includes('← MENU') && !t.includes('SELECT MODE'))
console.log('4 no brand header:', !t.includes('ORBITAL OBSERVATORY'))
console.log('4 canvas:', await page.evaluate(() => !!document.querySelector('canvas')))

// 3) MENU → launchpad
await page.getByRole('button', { name: /← MENU/ }).click()
await page.waitForTimeout(1200)
t = await bodyText()
console.log('5 back to launchpad:', t.includes('SELECT MODE'))

// 4) Mode 02 → genesis → back
await page.getByRole('button', { name: /GENESIS SANDBOX/ }).click()
await page.getByRole('button', { name: /▶ START/ }).click()
await page.waitForTimeout(2000)
t = await bodyText()
console.log('6 genesis:', t.includes('GENESIS PHYSICS SANDBOX') && t.includes('BACK TO LAUNCHPAD'))
await page.getByRole('button', { name: /BACK TO LAUNCHPAD/ }).click()
await page.waitForTimeout(1000)
t = await bodyText()
console.log('7 launchpad again:', t.includes('SELECT MODE'))

// 5) QA bypasses
await page.goto('http://localhost:5173/?autostart=1', { waitUntil: 'domcontentloaded' })
await page.waitForSelector('canvas', { timeout: 60000 })
await page.waitForTimeout(2000)
t = await bodyText()
console.log('8 autostart bypass:', !t.includes('SELECT MODE') && t.includes('← MENU'))

await page.goto('http://localhost:5173/?surface=moon', { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.cesium-widget canvas', { state: 'attached', timeout: 45000 })
await page.waitForTimeout(5000)
t = await bodyText()
console.log('9 surface bypass:', t.includes('SURFACE // LIVE') || t.includes('MOON'))
console.log('console errors:', errors.length ? errors.slice(0, 5) : 'none')
await browser.close()
