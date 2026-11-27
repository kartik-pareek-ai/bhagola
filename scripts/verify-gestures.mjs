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

// Bypass straight into explore
await page.goto('http://localhost:5173/?autostart=1', { waitUntil: 'domcontentloaded' })
await page.waitForSelector('canvas', { timeout: 60000 })
await page.waitForTimeout(3000)
let t = await bodyText()

// 1) Persistent bottom legend strip is GONE
const legendGone = !t.includes('POINT: AIM') && !t.includes('Fist 1s: Exit')
console.log('1 legend strip removed:', legendGone)

// 2) ? GESTURES button exists in top HUD and opens the modal
const qBtn = page.locator('button[title="Gesture Guide (?)"]')
console.log('2 help button present:', await qBtn.count())
await qBtn.click()
await page.waitForTimeout(500)
t = await bodyText()
console.log('3 modal opens:', t.includes('GESTURE CONTROL GUIDE'))
console.log('3 solar section:', t.includes('SOLAR SYSTEM NAVIGATION'))
console.log('3 surface section:', t.includes('SURFACE EXPLORER'))
console.log('3 dismiss btn:', t.includes('GOT IT'))
console.log('3 dont-show checkbox:', t.includes("DON'T SHOW AGAIN"))

// 4) Close via GOT IT
await page.getByRole('button', { name: /GOT IT/ }).click()
await page.waitForTimeout(400)
t = await bodyText()
console.log('4 modal closes:', !t.includes('GESTURE CONTROL GUIDE'))

// 5) Reopen via ? button, close via backdrop
await qBtn.click()
await page.waitForTimeout(400)
await page.mouse.click(30, 850) // backdrop corner
await page.waitForTimeout(400)
t = await bodyText()
console.log('5 backdrop close:', !t.includes('GESTURE CONTROL GUIDE'))

console.log('console errors:', errors.length ? errors.slice(0, 5) : 'none')
await browser.close()
