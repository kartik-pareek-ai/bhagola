// Surface camera sanity: atmosphere/fog neutralized, drag rotates view,
// camera never leaves a sane band on small bodies.
import { chromium } from 'playwright-core'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const errors = []
let pass = 0, fail = 0
const ok = (n, c) => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}`) }
const browser = await chromium.launch({ executablePath: EXE, headless: true })
for (const body of ['pluto', 'charon', 'moon']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('console', m => { if (m.type() === 'error') errors.push(`${body}: ${m.text().slice(0, 140)}`) })
  page.on('pageerror', e => errors.push(`${body}: ${String(e).slice(0, 140)}`))
  await page.goto(`http://localhost:5173/?autostart=1&surface=${body}`, { waitUntil: 'networkidle' })
  for (let i = 0; i < 50; i++) {
    await page.waitForTimeout(500)
    if (await page.locator('text=RETURN TO ORBIT').isVisible().catch(() => false)) break
  }
  await page.waitForTimeout(1200)
  const env = await page.evaluate(() => {
    const v = window.__cv?.viewer
    if (!v) return null
    return {
      atmo: v.scene.skyAtmosphere ? v.scene.skyAtmosphere.show : 'none',
      fog: v.scene.fog ? v.scene.fog.enabled : 'none',
      moon: v.scene.moon ? v.scene.moon.show : 'none',
    }
  })
  ok(`${body}: atmosphere hidden`, env?.atmo === false)
  ok(`${body}: fog disabled`, env?.fog === false)
  ok(`${body}: wgs84 moon hidden`, env?.moon === false)
  // drag rotate — measure camera direction change
  const dir0 = await page.evaluate(() => {
    const c = window.__cv?.viewer?.camera
    return c ? [c.directionWC.x, c.directionWC.y, c.directionWC.z] : null
  })
  await page.mouse.move(640, 400); await page.mouse.down()
  for (let i = 1; i <= 12; i++) { await page.mouse.move(640 + i * 15, 400 - i * 4); await page.waitForTimeout(40) }
  await page.mouse.up(); await page.waitForTimeout(1000)
  const dir1 = await page.evaluate(() => {
    const c = window.__cv?.viewer?.camera
    return c ? [c.directionWC.x, c.directionWC.y, c.directionWC.z] : null
  })
  const rot = dir0 && dir1 ? Math.acos(Math.min(1, Math.max(-1, dir0[0]*dir1[0]+dir0[1]*dir1[1]+dir0[2]*dir1[2]))) : -1
  ok(`${body}: drag rotates view (>0.02 rad)`, rot > 0.02)
  // camera still near body (not flung to infinity)
  const dist = await page.evaluate(() => {
    const v = window.__cv?.viewer
    if (!v) return -1
    return Math.hypot(v.camera.positionWC.x, v.camera.positionWC.y, v.camera.positionWC.z)
  })
  ok(`${body}: camera near body (<20000km)`, dist > 0 && dist < 2e7)
  await page.close()
}
console.log(`\n${pass} passed, ${fail} failed`)
console.log('console errors:', errors.length ? errors.slice(0, 6) : 'none')
await browser.close()
process.exit(fail || errors.length ? 1 : 0)
