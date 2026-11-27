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
await page.goto('http://localhost:5173/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(6000)

const mode02 = page.getByRole('button', { name: /MODE 02 · GENESIS/ })
const mode01 = page.getByRole('button', { name: /MODE 01 · EXPLORE REALITY/ })
console.log('mode02 visible:', await mode02.isVisible())
await mode02.click()
await page.waitForTimeout(1500)
const genesisText = await page.evaluate(() => document.body.innerText.includes('GENESIS PHYSICS SANDBOX'))
console.log('genesis screen:', genesisText)
const amberBadge = await page.evaluate(() => document.body.innerText.includes('IN ACTIVE DEVELOPMENT'))
console.log('status badge:', amberBadge)
const pills = await page.evaluate(() => ['N-BODY GRAVITY SOLVER','CUSTOM CELESTIAL SPAWNER','ORBITAL & COLLISION TELEMETRY'].every(s => document.body.innerText.includes(s)))
console.log('module pills:', pills)
// pill active state check
const active02 = await mode02.evaluate(el => el.className.includes('hud-amber'))
console.log('mode02 pill active style:', active02)

await page.getByRole('button', { name: /RETURN TO EXPLORE REALITY/ }).click()
await page.waitForTimeout(2500)
const backExplore = await page.evaluate(() => !document.body.innerText.includes('GENESIS PHYSICS SANDBOX'))
console.log('returned to explore:', backExplore)
const canvasAlive = await page.evaluate(() => !!document.querySelector('canvas'))
console.log('webgl canvas alive:', canvasAlive)

// round-trip again via pill
await mode02.click()
await page.waitForTimeout(1200)
await mode01.click()
await page.waitForTimeout(2000)
const exploreAgain = await page.evaluate(() => !document.body.innerText.includes('GENESIS PHYSICS SANDBOX') && !!document.querySelector('canvas'))
console.log('round-trip ok:', exploreAgain)
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
