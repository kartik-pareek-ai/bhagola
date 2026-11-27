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
await page.goto('http://localhost:5173/?autostart=1', { waitUntil: 'domcontentloaded' })
await page.waitForSelector('canvas', { timeout: 60000 })
await page.waitForTimeout(5000)

// Spy on speechSynthesis.cancel + speak
await page.evaluate(() => {
  window.__spies = { cancel: 0, speak: 0 }
  const origCancel = window.speechSynthesis.cancel.bind(window.speechSynthesis)
  const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis)
  window.speechSynthesis.cancel = () => { window.__spies.cancel++; origCancel() }
  window.speechSynthesis.speak = (u) => { window.__spies.speak++; origSpeak(u) }
})

// Trigger narration by selecting Earth (already default?) — click a planet body via canvas is hard;
// instead directly verify mute button toggles state + cancels.
const muteBtn = page.getByRole('button', { name: /Mute Audio|Unmute Audio/ })
console.log('mute btn title:', await muteBtn.getAttribute('title'))
await muteBtn.click()
await page.waitForTimeout(400)
const cls1 = await muteBtn.getAttribute('class')
console.log('muted style amber:', cls1.includes('hud-amber'), '| title:', await muteBtn.getAttribute('title'))
const spies1 = await page.evaluate(() => window.__spies)
console.log('after mute spies:', JSON.stringify(spies1))
await muteBtn.click()
await page.waitForTimeout(300)
console.log('unmuted title:', await muteBtn.getAttribute('title'))
console.log('console errors:', errors.length ? errors.slice(0, 5) : 'none')
await browser.close()
