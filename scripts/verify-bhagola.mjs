// Headless check: BHAGOLA rebrand + new Mode 01 HUD (sim clock, navigator,
// view menu, telemetry upgrades, R reset).
import { chromium } from 'playwright-core'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5173/?autostart=1'
const errors = []
let pass = 0, fail = 0
const ok = (name, cond) => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`) }

const browser = await chromium.launch({ executablePath: EXE, headless: true })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(String(e)))
await page.goto(URL, { waitUntil: 'networkidle' })
await page.waitForSelector('canvas', { timeout: 20000 })
await page.waitForTimeout(4000)

// 1. Rebrand — no COSMIC SANDBOX text anywhere in HUD
const bodyText = await page.evaluate(() => document.body.innerText)
ok('BHAGOLA title in DOM', /BHAGOLA/i.test(bodyText) || (await page.title()).includes('BHAGOLA'))
ok('no COSMIC SANDBOX', !/COSMIC\s*SANDBOX/i.test(bodyText))

// 2. Sim clock pill bottom-center
const pill = page.locator('text=UTC').first()
ok('sim clock pill visible', await pill.isVisible().catch(() => false))
const pillText = await page.locator('div.absolute.bottom-4').last().innerText().catch(() => '')
ok('rate chips present', /1K×|50K×|500K×/.test(pillText) && /NOW/.test(pillText))

// 3. TARGETS dropdown
await page.getByText('◈ TARGETS').click()
await page.waitForTimeout(300)
const navText = await page.evaluate(() => document.body.innerText)
ok('navigator groups', /DWARF & KUIPER/.test(navText) && /MOONS/.test(navText))
await page.getByText('Pluto · Dwarf').click()
await page.waitForTimeout(2500)
const allText = await page.evaluate(() => document.body.innerText)
ok('pluto telemetry after nav jump', /PLUTO/.test(allText) && /TARGET LOCK/.test(allText))

// 4. VIEW menu toggles
await page.getByText('▦ VIEW').click()
await page.waitForTimeout(200)
ok('view menu open', await page.getByText('ORBIT LINES').isVisible())
await page.getByText('ORBIT LINES').click()
await page.waitForTimeout(200)
await page.keyboard.press('Escape')

// 5. R reset — no crash, camera returns
await page.keyboard.press('r')
await page.waitForTimeout(1500)

// 6. Telemetry moons + replay + size bar — select Jupiter via navigator
await page.getByText('◈ TARGETS').click()
await page.getByText('Jupiter', { exact: true }).first().click()
await page.waitForTimeout(2500)
const allPanel = await page.evaluate(() => document.body.innerText)
ok('jupiter moons roster', /MOONS ·/.test(allPanel))
ok('size vs earth', /SIZE VS EARTH/.test(allPanel))
ok('replay button', await page.locator('[title="Replay Voice"]').isVisible().catch(() => false))
// click a moon chip
const moonChip = page.locator('button[title^="Jump to"]').first()
if (await moonChip.count()) { await moonChip.click(); await page.waitForTimeout(2000) }

console.log(`\n${pass} passed, ${fail} failed`)
console.log('console errors:', errors.length ? errors.slice(0, 5) : 'none')
await browser.close()
process.exit(fail || errors.length ? 1 : 0)
