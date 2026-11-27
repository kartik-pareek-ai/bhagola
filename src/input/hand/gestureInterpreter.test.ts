import { describe, it, expect, beforeEach } from 'vitest'
import { GestureInterpreter, type HandFrame, type Landmark } from './gestureInterpreter'

const W = 640
const H = 480

function makeHand(opts: {
  cx: number
  cy: number
  open?: boolean
  pinch?: boolean
  point?: boolean
}): Landmark[] {
  const { cx, cy, open = false, pinch = false, point = false } = opts
  const lm: Landmark[] = new Array(21).fill({ x: cx, y: cy, z: 0 })
  lm[0] = { x: cx, y: cy, z: 0 } // wrist
  lm[1] = { x: cx - 0.03, y: cy - 0.005, z: 0 }
  lm[2] = { x: cx - 0.045, y: cy - 0.02, z: 0 }
  lm[3] = { x: cx - 0.05, y: cy - 0.04, z: 0 }
  // Pinch = thumb tip touching an EXTENDED index fingertip (real pose);
  // other fingers stay folded. This keeps pinch distinct from a fist.
  lm[4] = pinch
    ? { x: cx - 0.03, y: cy - 0.095, z: 0 } // thumb tip at index tip
    : { x: cx - 0.055, y: cy - 0.09, z: 0 }
  lm[5] = { x: cx - 0.03, y: cy - 0.02, z: 0 } // index MCP
  lm[6] = { x: cx - 0.035, y: cy - 0.05, z: 0 } // index PIP
  lm[7] = { x: cx - 0.035, y: cy - 0.07, z: 0 } // index DIP
  lm[8] = open || pinch || point
    ? { x: cx - 0.035, y: cy - 0.1, z: 0 } // index TIP extended
    : { x: cx - 0.02, y: cy - 0.045, z: 0 } // folded
  lm[9] = { x: cx, y: cy - 0.025, z: 0 } // middle MCP
  lm[10] = { x: cx, y: cy - 0.055, z: 0 }
  lm[11] = { x: cx, y: cy - 0.075, z: 0 }
  lm[12] = open
    ? { x: cx, y: cy - 0.11, z: 0 }
    : { x: cx, y: cy - 0.05, z: 0 }
  lm[13] = { x: cx + 0.03, y: cy - 0.02, z: 0 } // ring MCP
  lm[14] = { x: cx + 0.035, y: cy - 0.05, z: 0 }
  lm[15] = { x: cx + 0.035, y: cy - 0.07, z: 0 }
  lm[16] = open
    ? { x: cx + 0.035, y: cy - 0.105, z: 0 }
    : { x: cx + 0.02, y: cy - 0.045, z: 0 }
  lm[17] = { x: cx + 0.055, y: cy - 0.005, z: 0 } // pinky MCP
  lm[18] = { x: cx + 0.06, y: cy - 0.03, z: 0 }
  lm[19] = { x: cx + 0.06, y: cy - 0.045, z: 0 }
  lm[20] = open
    ? { x: cx + 0.06, y: cy - 0.065, z: 0 }
    : { x: cx + 0.045, y: cy - 0.03, z: 0 }
  return lm
}

function frame(hands: Landmark[][], t: number): HandFrame {
  return { hands, width: W, height: H, timestamp: t }
}

// Uniformly scales a hand's landmarks about its center — simulates the hand
// moving toward/away from the camera (apparent size change).
function scaledHand(hand: Landmark[], k: number, cx: number, cy: number): Landmark[] {
  return hand.map((l) => ({
    x: cx + (l.x - cx) * k,
    y: cy + (l.y - cy) * k,
    z: l.z,
  }))
}

let interp: GestureInterpreter

beforeEach(() => {
  interp = new GestureInterpreter({ diveHoldMs: 500 })
})

describe('GestureInterpreter', () => {
  it('reports idle when no hands are visible', () => {
    const out = interp.push(frame([], 0), 0)
    expect(out.mode).toBe('idle')
    expect(out.handsVisible).toBe(0)
    expect(out.orbitDelta.x).toBe(0)
    expect(out.orbitDelta.y).toBe(0)
  })

  it('detects open palm as inspect mode with no orbit delta', () => {
    interp.push(frame([makeHand({ cx: 0.5, cy: 0.5, open: true })], 0), 0)
    const out = interp.push(
      frame([makeHand({ cx: 0.52, cy: 0.5, open: true })], 16),
      16
    )
    expect(out.mode).toBe('inspect')
    expect(out.orbitDelta.x).toBe(0)
    expect(out.orbitDelta.y).toBe(0)
  })

  it('orbits on single-hand movement (fist drag)', () => {
    interp.push(frame([makeHand({ cx: 0.4, cy: 0.5 })], 0), 0)
    const out = interp.push(
      frame([makeHand({ cx: 0.45, cy: 0.5 })], 16),
      16
    )
    expect(out.mode).toBe('orbit')
    expect(out.orbitDelta.x).toBeGreaterThan(0)
  })

  it('orbits on pinch-drag using the pinch midpoint', () => {
    interp.push(frame([makeHand({ cx: 0.4, cy: 0.5, pinch: true })], 0), 0)
    const out = interp.push(
      frame([makeHand({ cx: 0.44, cy: 0.5, pinch: true })], 16),
      16
    )
    expect(out.mode).toBe('orbit')
    expect(out.orbitDelta.x).toBeGreaterThan(0)
  })

  it('enters dive mode after pinch is held past the dwell threshold', () => {
    interp.push(frame([makeHand({ cx: 0.4, cy: 0.5, pinch: true })], 0), 0)
    let out = interp.push(
      frame([makeHand({ cx: 0.4, cy: 0.5, pinch: true })], 300),
      300
    )
    expect(out.mode).toBe('orbit')
    expect(out.pinchHeldMs).toBeGreaterThan(0)

    out = interp.push(
      frame([makeHand({ cx: 0.4, cy: 0.5, pinch: true })], 600),
      600
    )
    expect(out.mode).toBe('dive')
    expect(out.pinchHeldMs).toBeGreaterThanOrEqual(500)
  })

  it('exits dive mode when pinch is released', () => {
    interp.push(frame([makeHand({ cx: 0.4, cy: 0.5, pinch: true })], 0), 0)
    interp.push(frame([makeHand({ cx: 0.4, cy: 0.5, pinch: true })], 600), 600)
    const out = interp.push(
      frame([makeHand({ cx: 0.4, cy: 0.5 })], 700),
      700
    )
    expect(out.mode).toBe('orbit')
    expect(out.pinchHeldMs).toBe(0)
  })

  it('zooms in when two hands spread apart', () => {
    interp.push(
      frame(
        [
          makeHand({ cx: 0.35, cy: 0.5 }),
          makeHand({ cx: 0.65, cy: 0.5 }),
        ],
        0
      ),
      0
    )
    const out = interp.push(
      frame(
        [
          makeHand({ cx: 0.3, cy: 0.5 }),
          makeHand({ cx: 0.7, cy: 0.5 }),
        ],
        16
      ),
      16
    )
    expect(out.mode).toBe('zoom')
    expect(out.zoomDelta).toBeGreaterThan(0)
    expect(out.orbitDelta.x).toBe(0)
  })

  it('zooms out when two hands come together', () => {
    interp.push(
      frame(
        [
          makeHand({ cx: 0.3, cy: 0.5 }),
          makeHand({ cx: 0.7, cy: 0.5 }),
        ],
        0
      ),
      0
    )
    const out = interp.push(
      frame(
        [
          makeHand({ cx: 0.35, cy: 0.5 }),
          makeHand({ cx: 0.65, cy: 0.5 }),
        ],
        16
      ),
      16
    )
    expect(out.mode).toBe('zoom')
    expect(out.zoomDelta).toBeLessThan(0)
  })

  it('returns to idle when hands leave the frame', () => {
    interp.push(frame([makeHand({ cx: 0.4, cy: 0.5 })], 0), 0)
    const out = interp.push(frame([], 16), 16)
    expect(out.mode).toBe('idle')
    expect(out.handsVisible).toBe(0)
  })

  it('suppresses jitter below the deadzone', () => {
    interp.push(frame([makeHand({ cx: 0.4, cy: 0.5 })], 0), 0)
    const out = interp.push(
      frame([makeHand({ cx: 0.4005, cy: 0.5005 })], 16),
      16
    )
    expect(Math.abs(out.orbitDelta.x)).toBeLessThan(0.5)
    expect(Math.abs(out.orbitDelta.y)).toBeLessThan(0.5)
  })

  it('exposes the index fingertip as the pointer while pointing', () => {
    const out = interp.push(frame([makeHand({ cx: 0.4, cy: 0.5 })], 0), 0)
    expect(out.pointer).not.toBeNull()
    expect(out.pointer!.x).toBeCloseTo(0.38, 2) // index tip x (cx-0.02)
    expect(out.pointer!.y).toBeCloseTo(0.455, 2) // index tip y (cy-0.045)
  })

  it('exposes the pinch midpoint as pointer while pinching', () => {
    interp.push(frame([makeHand({ cx: 0.4, cy: 0.5, pinch: true })], 0), 0)
    const out = interp.push(frame([makeHand({ cx: 0.4, cy: 0.5, pinch: true })], 16), 16)
    expect(out.pointer).not.toBeNull()
    expect(out.pinchActive).toBe(true)
  })

  it('emits a right swipe on a fast horizontal flick', () => {
    // Prime the tracker
    interp.push(frame([makeHand({ cx: 0.3, cy: 0.5 })], 0), 0)
    interp.push(frame([makeHand({ cx: 0.32, cy: 0.5 })], 30), 30)
    // Fast flick: index tip moves ~0.09 normalized in ~33ms (>0.003/ms)
    const out = interp.push(frame([makeHand({ cx: 0.46, cy: 0.5 })], 63), 63)
    expect(out.swipe).toBe(1)
  })

  it('does not emit a swipe on slow orbit drags', () => {
    interp.push(frame([makeHand({ cx: 0.3, cy: 0.5 })], 0), 0)
    let out = interp.push(frame([makeHand({ cx: 0.35, cy: 0.5 })], 100), 100)
    expect(out.swipe).toBe(0)
    out = interp.push(frame([makeHand({ cx: 0.4, cy: 0.5 })], 200), 200)
    expect(out.swipe).toBe(0)
  })

  it('emits deselectPulse once after open palm is held past the threshold', () => {
    interp.push(frame([makeHand({ cx: 0.5, cy: 0.5, open: true })], 0), 0)
    let fired = false
    for (let t = 33; t <= 700 && !fired; t += 33) {
      const out = interp.push(frame([makeHand({ cx: 0.5, cy: 0.5, open: true })], t), t)
      if (out.deselectPulse) fired = true
    }
    expect(fired).toBe(true)
    // Does not re-fire while palm stays open
    const again = interp.push(frame([makeHand({ cx: 0.5, cy: 0.5, open: true })], 800), 800)
    expect(again.deselectPulse).toBe(false)
    expect(again.mode).toBe('inspect')
  })

  it('does not emit deselectPulse for a brief open palm', () => {
    interp.push(frame([makeHand({ cx: 0.5, cy: 0.5, open: true })], 0), 0)
    const out = interp.push(frame([makeHand({ cx: 0.5, cy: 0.5, open: true })], 100), 100)
    expect(out.deselectPulse).toBe(false)
  })

  it('reports two-hand pointer as palm midpoint and suppresses swipe', () => {
    interp.push(
      frame([makeHand({ cx: 0.3, cy: 0.5 }), makeHand({ cx: 0.7, cy: 0.5 })], 0),
      0
    )
    const out = interp.push(
      frame([makeHand({ cx: 0.35, cy: 0.5 }), makeHand({ cx: 0.75, cy: 0.5 })], 16),
      16
    )
    expect(out.mode).toBe('zoom')
    expect(out.pointer).not.toBeNull()
    expect(out.pointer!.x).toBeCloseTo(0.55, 1)
    expect(out.swipe).toBe(0)
  })

  function makeVictoryHand(cx: number, cy: number): Landmark[] {
    const hand = makeHand({ cx, cy, open: true })
    // Fold ring + pinky; keep index + middle extended (✌️).
    hand[16] = { x: cx + 0.02, y: cy - 0.045, z: 0 }
    hand[20] = { x: cx + 0.045, y: cy - 0.03, z: 0 }
    return hand
  }

  it('detects the victory sign and emits an explore pulse', () => {
    interp.push(frame([makeHand({ cx: 0.5, cy: 0.5 })], 0), 0)
    const out = interp.push(frame([makeVictoryHand(0.5, 0.5)], 33), 33)
    expect(out.mode).toBe('explore')
    expect(out.explorePulse).toBe(true)
  })

  it('does not re-fire explore during the cooldown window', () => {
    interp.push(frame([makeHand({ cx: 0.5, cy: 0.5 })], 0), 0)
    const first = interp.push(frame([makeVictoryHand(0.5, 0.5)], 33), 33)
    expect(first.explorePulse).toBe(true)
    const second = interp.push(frame([makeVictoryHand(0.5, 0.5)], 200), 200)
    expect(second.explorePulse).toBe(false)
  })

  it('does not emit explore for a fist or open palm', () => {
    interp.push(frame([makeHand({ cx: 0.5, cy: 0.5 })], 0), 0)
    const fist = interp.push(frame([makeHand({ cx: 0.5, cy: 0.5 })], 33), 33)
    expect(fist.mode).not.toBe('explore')
    expect(fist.explorePulse).toBe(false)

    const palm = interp.push(frame([makeHand({ cx: 0.5, cy: 0.5, open: true })], 60), 60)
    expect(palm.mode).toBe('inspect')
    expect(palm.explorePulse).toBe(false)
  })

  it('emits exitPulse once after a closed fist is held past the 1.5s threshold', () => {
    let fired = false
    let progressAtFire = 0
    for (let t = 0; t <= 1700 && !fired; t += 200) {
      const out = interp.push(frame([makeHand({ cx: 0.5, cy: 0.5 })], t), t)
      if (out.exitPulse) {
        fired = true
        progressAtFire = out.exitProgress
      }
    }
    expect(fired).toBe(true)
    expect(progressAtFire).toBeGreaterThanOrEqual(1)
    // Does not re-fire while the fist stays closed
    const again = interp.push(frame([makeHand({ cx: 0.5, cy: 0.5 })], 1900), 1900)
    expect(again.exitPulse).toBe(false)
  })

  it('never exits while pointing — an extended index finger is not a fist', () => {
    let fired = false
    for (let t = 0; t <= 2200 && !fired; t += 200) {
      // Drag the point around like a real orbit gesture
      const cx = 0.5 + Math.sin(t / 300) * 0.05
      const out = interp.push(
        frame([makeHand({ cx, cy: 0.5, point: true })], t),
        t
      )
      if (out.exitPulse) fired = true
      expect(out.exitProgress).toBe(0)
    }
    expect(fired).toBe(false)
  })

  it('does not emit exitPulse for a pinch (index stays extended)', () => {
    let fired = false
    for (let t = 0; t <= 1800 && !fired; t += 200) {
      const out = interp.push(
        frame([makeHand({ cx: 0.5, cy: 0.5, pinch: true })], t),
        t
      )
      if (out.exitPulse) fired = true
    }
    expect(fired).toBe(false)
  })

  it('re-arms exitPulse after the fist is released and re-made', () => {
    const hold = (t0: number) => {
      let fired = false
      for (let t = t0; t <= t0 + 1700 && !fired; t += 200) {
        const out = interp.push(frame([makeHand({ cx: 0.5, cy: 0.5 })], t), t)
        if (out.exitPulse) fired = true
      }
      return fired
    }
    expect(hold(0)).toBe(true)
    // Open palm releases the fist state
    interp.push(frame([makeHand({ cx: 0.5, cy: 0.5, open: true })], 2000), 2000)
    // A fresh fist can exit again
    expect(hold(2200)).toBe(true)
  })

  it('does not emit exitPulse for a brief fist', () => {
    interp.push(frame([makeHand({ cx: 0.5, cy: 0.5 })], 0), 0)
    const out = interp.push(frame([makeHand({ cx: 0.5, cy: 0.5 })], 300), 300)
    expect(out.exitPulse).toBe(false)
  })

  it('zooms in when the hand moves toward the camera (apparent scale grows)', () => {
    interp.push(frame([makeHand({ cx: 0.5, cy: 0.5 })], 0), 0)
    const closer = scaledHand(makeHand({ cx: 0.5, cy: 0.5 }), 1.3, 0.5, 0.5)
    const out = interp.push(frame([closer], 16), 16)
    expect(out.zoomDelta).toBeGreaterThan(0)
  })

  it('zooms out when the hand moves away from the camera (scale shrinks)', () => {
    interp.push(frame([makeHand({ cx: 0.5, cy: 0.5 })], 0), 0)
    const farther = scaledHand(makeHand({ cx: 0.5, cy: 0.5 }), 0.7, 0.5, 0.5)
    const out = interp.push(frame([farther], 16), 16)
    expect(out.zoomDelta).toBeLessThan(0)
  })

  it('ignores tiny hand-scale jitter below the deadzone', () => {
    interp.push(frame([makeHand({ cx: 0.5, cy: 0.5 })], 0), 0)
    const jit = scaledHand(makeHand({ cx: 0.5, cy: 0.5 }), 1.005, 0.5, 0.5)
    const out = interp.push(frame([jit], 16), 16)
    expect(Math.abs(out.zoomDelta)).toBeLessThan(0.02)
  })
})
