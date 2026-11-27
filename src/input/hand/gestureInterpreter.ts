export interface Landmark {
  x: number
  y: number
  z?: number
}

export interface HandFrame {
  hands: Landmark[][]
  width: number
  height: number
  timestamp: number
}

export type GestureMode = 'idle' | 'orbit' | 'zoom' | 'dive' | 'inspect' | 'explore'

export interface GestureOutput {
  mode: GestureMode
  orbitDelta: { x: number; y: number }
  zoomDelta: number
  pinchHeldMs: number
  handsVisible: number
  confidence: number
  /** Normalized pointer position (0-1, image space) for the reticle/aim. */
  pointer: Landmark | null
  /** Edge-triggered horizontal flick: -1 = left, +1 = right, 0 = none. */
  swipe: -1 | 0 | 1
  /** Edge-triggered once per open-palm hold past the deselect threshold. */
  deselectPulse: boolean
  /** Edge-triggered victory-sign (✌️) — opens the surface explorer. */
  explorePulse: boolean
  /** Edge-triggered once per closed-fist hold — deliberate surface-view exit. */
  exitPulse: boolean
  /** 0→1 progress toward the fist-hold exit (for the on-screen ring). */
  exitProgress: number
  pinchActive: boolean
}

export interface GestureInterpreterOptions {
  pinchEnterRatio?: number
  pinchExitRatio?: number
  openFingerRatio?: number
  diveHoldMs?: number
  /** Open-palm hold time before deselectPulse fires (default 500ms). */
  deselectHoldMs?: number
  /** Min interval between explore pulses (default 900ms). */
  exploreCooldownMs?: number
  /** Closed-fist hold time before exitPulse fires (default 1500ms). */
  exitHoldMs?: number
  smoothing?: number
  deadzonePx?: number
}

const WRIST = 0
const THUMB_TIP = 4
const INDEX_TIP = 8
const MIDDLE_MCP = 9
const INDEX_PIP = 6
const MIDDLE_PIP = 10
const RING_PIP = 14
const PINKY_PIP = 18
const INDEX_DIP = 7
const MIDDLE_DIP = 11
const RING_DIP = 15
const PINKY_DIP = 19
const FINGERTIPS = [INDEX_TIP, 12, 16, 20]
const PIPS = [INDEX_PIP, MIDDLE_PIP, RING_PIP, PINKY_PIP]
const DIPS = [INDEX_DIP, MIDDLE_DIP, RING_DIP, PINKY_DIP]

const dist = (a: Landmark, b: Landmark) =>
  Math.hypot(a.x - b.x, a.y - b.y)

const palmCenter = (hand: Landmark[]): Landmark => ({
  x: (hand[WRIST].x + hand[MIDDLE_MCP].x) / 2,
  y: (hand[WRIST].y + hand[MIDDLE_MCP].y) / 2,
})

const handScale = (hand: Landmark[]) =>
  Math.max(dist(hand[WRIST], hand[MIDDLE_MCP]), 1e-4)

const pinchRatio = (hand: Landmark[]) =>
  dist(hand[THUMB_TIP], hand[INDEX_TIP]) / handScale(hand)

const fingerExtended = (hand: Landmark[], tip: number, pip: number, dip: number) => {
  const wrist = hand[WRIST]
  return (
    dist(hand[tip], wrist) > dist(hand[pip], wrist) * 1.12 &&
    dist(hand[dip], wrist) > dist(hand[pip], wrist) * 1.05
  )
}

const isOpenPalm = (hand: Landmark[], pinchActive: boolean) => {
  if (pinchActive) return false
  return FINGERTIPS.every((tip, i) => fingerExtended(hand, tip, PIPS[i], DIPS[i]))
}

// Victory / peace sign ✌️ — index + middle extended, ring + pinky folded.
// Thumb position is ignored so it works with a relaxed or raised thumb.
const isVictory = (hand: Landmark[]) => {
  const index = fingerExtended(hand, INDEX_TIP, INDEX_PIP, INDEX_DIP)
  const middle = fingerExtended(hand, 12, MIDDLE_PIP, MIDDLE_DIP)
  const ring = fingerExtended(hand, 16, RING_PIP, RING_DIP)
  const pinky = fingerExtended(hand, 20, PINKY_PIP, PINKY_DIP)
  return index && middle && !ring && !pinky
}

// Closed fist ✊ — ALL four fingertips must sit clearly AT or BELOW their PIP
// joint relative to the wrist. Extended or borderline poses (a relaxed point,
// a noisy landmark frame) land well above the joint and can never qualify —
// this is what makes the exit gesture forgiving instead of hair-trigger.
const FIST_MAX_RATIO = 1.05
const isFist = (hand: Landmark[]) =>
  FINGERTIPS.every((tip, i) => {
    const wrist = hand[WRIST]
    return dist(hand[tip], wrist) < dist(hand[PIPS[i]], wrist) * FIST_MAX_RATIO
  })

// Single index extended with the other three folded — the point & drag pose.
// Used only to keep exit classification honest; orbit behavior is identical.
const isPoint = (hand: Landmark[]) =>
  fingerExtended(hand, INDEX_TIP, INDEX_PIP, INDEX_DIP) &&
  [MIDDLE_PIP, RING_PIP, PINKY_PIP].every((pip, i) => {
    const tip = [12, 16, 20][i]
    const dip = [MIDDLE_DIP, RING_DIP, PINKY_DIP][i]
    return !fingerExtended(hand, tip, pip, dip)
  })

const pinchMidpoint = (hand: Landmark[]): Landmark => ({
  x: (hand[THUMB_TIP].x + hand[INDEX_TIP].x) / 2,
  y: (hand[THUMB_TIP].y + hand[INDEX_TIP].y) / 2,
})

const SWIPE_VELOCITY = 0.0035 // normalized units per ms — fast flick threshold
const SWIPE_COOLDOWN_MS = 650

export class GestureInterpreter {
  private pinchEnterRatio: number
  private pinchExitRatio: number
  private diveHoldMs: number
  private deselectHoldMs: number
  private exploreCooldownMs: number
  private exitHoldMs: number
  private smoothing: number
  private deadzonePx: number

  private prevOrbitPoint: Landmark | null = null
  private prevZoomDist = 0
  private prevScale = 0
  private smoothDepth = 0
  private pinchActive = false
  private pinchHeldMs = 0
  private smoothOrbit = { x: 0, y: 0 }
  private smoothZoom = 0
  private lastTimestamp = -1

  private pointer: Landmark | null = null
  private swipe: -1 | 0 | 1 = 0
  private deselectPulse = false
  private palmHoldMs = 0
  private deselectFired = false
  private prevVelPoint: Landmark | null = null
  private swipeCooldownUntil = 0
  private explorePulse = false
  private exploreCooldownUntil = 0
  private exitPulse = false
  private fistHoldMs = 0
  private exitFired = false

  constructor(opts: GestureInterpreterOptions = {}) {
    this.pinchEnterRatio = opts.pinchEnterRatio ?? 0.35
    this.pinchExitRatio = opts.pinchExitRatio ?? 0.5
    this.diveHoldMs = opts.diveHoldMs ?? 800
    this.deselectHoldMs = opts.deselectHoldMs ?? 500
    this.exploreCooldownMs = opts.exploreCooldownMs ?? 900
    this.exitHoldMs = opts.exitHoldMs ?? 1500
    this.smoothing = opts.smoothing ?? 0.35
    this.deadzonePx = opts.deadzonePx ?? 1.5
  }

  push(frame: HandFrame, now: number): GestureOutput {
    const dt = this.lastTimestamp >= 0 ? Math.min(now - this.lastTimestamp, 500) : 16
    this.lastTimestamp = now
    const { hands, width, height } = frame

    this.swipe = 0
    this.deselectPulse = false
    this.explorePulse = false
    this.exitPulse = false

    if (hands.length === 0 || hands[0].length < 21) {
      this.resetTracking()
      return this.output('idle', 0)
    }

    const ratio = pinchRatio(hands[0])
    if (this.pinchActive ? ratio > this.pinchExitRatio : ratio < this.pinchEnterRatio) {
      this.pinchActive = !this.pinchActive
    }

    if (hands.length >= 2 && hands[1].length >= 21) {
      return this.handleTwoHands(hands, width, height, now, dt)
    }

    return this.handleOneHand(hands[0], width, height, now, dt)
  }

  reset(): void {
    this.resetTracking()
    this.lastTimestamp = -1
  }

  private resetTracking(): void {
    this.prevOrbitPoint = null
    this.prevZoomDist = 0
    this.prevScale = 0
    this.smoothDepth = 0
    this.pinchActive = false
    this.pinchHeldMs = 0
    this.smoothOrbit = { x: 0, y: 0 }
    this.smoothZoom = 0
    this.pointer = null
    this.palmHoldMs = 0
    this.deselectFired = false
    this.prevVelPoint = null
    this.explorePulse = false
    this.exploreCooldownUntil = 0
    this.fistHoldMs = 0
    this.exitFired = false
  }

  private handleOneHand(
    hand: Landmark[],
    width: number,
    height: number,
    now: number,
    dt: number
  ): GestureOutput {
    const open = isOpenPalm(hand, this.pinchActive)
    // Two-hand spread state must not leak into single-hand frames.
    this.smoothZoom *= 0.8

    if (open) {
      this.prevOrbitPoint = null
      this.pinchHeldMs = 0
      this.pinchActive = false
      this.smoothOrbit = { x: 0, y: 0 }
      this.prevVelPoint = null
      this.fistHoldMs = 0
      this.exitFired = false
      this.pointer = palmCenter(hand)
      this.palmHoldMs += dt
      if (this.palmHoldMs >= this.deselectHoldMs && !this.deselectFired) {
        this.deselectFired = true
        this.deselectPulse = true
      }
      return this.output('inspect', 1)
    }

    this.palmHoldMs = 0
    this.deselectFired = false

    const point = this.pinchActive ? pinchMidpoint(hand) : hand[INDEX_TIP]
    this.pointer = point
    if (!this.pinchActive && now >= this.swipeCooldownUntil) {
      this.swipe = this.detectSwipe(point, now, dt)
    }
    this.prevVelPoint = point
    let dx = 0
    let dy = 0
    if (this.prevOrbitPoint) {
      dx = (point.x - this.prevOrbitPoint.x) * width
      dy = (point.y - this.prevOrbitPoint.y) * height
    }
    this.prevOrbitPoint = point

    const mag = Math.hypot(dx, dy)
    if (mag < this.deadzonePx) {
      dx = 0
      dy = 0
    }
    this.smoothOrbit.x += (dx - this.smoothOrbit.x) * this.smoothing
    this.smoothOrbit.y += (dy - this.smoothOrbit.y) * this.smoothing

    // Hand-depth zoom: moving the hand toward the camera grows its apparent
    // scale (zoom in); pulling away shrinks it (zoom out). Heavily damped and
    // dead-zoned so orbit drags never leak into zoom.
    const scaleNow = handScale(hand)
    if (this.prevScale > 0 && !this.pinchActive) {
      const raw = (scaleNow - this.prevScale) / this.prevScale
      if (Math.abs(raw) > 0.015) {
        this.smoothDepth +=
          (Math.max(-0.15, Math.min(0.15, raw * 3)) - this.smoothDepth) * this.smoothing
      } else {
        this.smoothDepth *= 0.9
      }
    }
    this.prevScale = scaleNow

    this.pinchHeldMs = this.pinchActive ? this.pinchHeldMs + dt : 0

    // Victory sign ✌️ — edge-triggered surface-explorer command.
    let mode: GestureMode =
      this.pinchActive && this.pinchHeldMs >= this.diveHoldMs ? 'dive' : 'orbit'
    if (!this.pinchActive && !open && isVictory(hand) && now >= this.exploreCooldownUntil) {
      this.explorePulse = true
      this.exploreCooldownUntil = now + this.exploreCooldownMs
      mode = 'explore'
    }

    // Closed fist ✊ held ~1.5s — deliberate exit from surface explore.
    // Extended index (point/pinch/victory) can never satisfy isFist.
    if (!open && !this.pinchActive && !isPoint(hand) && isFist(hand)) {
      this.fistHoldMs += dt
      if (this.fistHoldMs >= this.exitHoldMs && !this.exitFired) {
        this.exitFired = true
        this.exitPulse = true
      }
    } else {
      this.fistHoldMs = 0
      this.exitFired = false
    }

    return this.output(mode, 1)
  }

  private handleTwoHands(
    hands: Landmark[][],
    width: number,
    height: number,
    now: number,
    dt: number
  ): GestureOutput {
    void now
    void dt
    void height
    const c0 = palmCenter(hands[0])
    const c1 = palmCenter(hands[1])
    const distNow = Math.hypot(c1.x - c0.x, (c1.y - c0.y) * (width / Math.max(height, 1)))

    let raw = 0
    if (this.prevZoomDist > 0) {
      raw = (distNow - this.prevZoomDist) / this.prevZoomDist
    }
    this.prevZoomDist = distNow
    this.prevOrbitPoint = null
    this.prevVelPoint = null
    this.pointer = { x: (c0.x + c1.x) / 2, y: (c0.y + c1.y) / 2 }
    this.pinchHeldMs = 0
    this.palmHoldMs = 0
    this.deselectFired = false
    this.explorePulse = false
    this.fistHoldMs = 0
    this.exitFired = false
    this.smoothDepth = 0
    this.prevScale = handScale(hands[0])
    this.smoothOrbit = { x: 0, y: 0 }
    // Amplify: raw palm-center delta is small; ×6 gives a usable zoom rate.
    this.smoothZoom += (raw * 6 - this.smoothZoom) * this.smoothing

    return this.output('zoom', Math.min(hands.length, 2))
  }

  // Fast horizontal flick detector. Only fires on sharp velocity spikes so
  // deliberate orbit drags don't trigger planet cycling.
  private detectSwipe(point: Landmark, now: number, dtMs: number): -1 | 0 | 1 {
    const prev = this.prevVelPoint
    if (!prev || dtMs <= 0) return 0
    const vx = (point.x - prev.x) / dtMs
    const vy = (point.y - prev.y) / dtMs
    if (Math.abs(vx) > SWIPE_VELOCITY && Math.abs(vx) > Math.abs(vy) * 2) {
      this.swipeCooldownUntil = now + SWIPE_COOLDOWN_MS
      return vx > 0 ? 1 : -1
    }
    return 0
  }

  private output(mode: GestureMode, confidence: number): GestureOutput {
    return {
      mode,
      orbitDelta: { ...this.smoothOrbit },
      zoomDelta: this.smoothZoom + this.smoothDepth,
      pinchHeldMs: this.pinchHeldMs,
      handsVisible: mode === 'idle' ? 0 : confidence === 2 ? 2 : 1,
      confidence,
      pointer: this.pointer ? { ...this.pointer } : null,
      swipe: this.swipe,
      deselectPulse: this.deselectPulse,
      explorePulse: this.explorePulse,
      exitPulse: this.exitPulse,
      exitProgress: Math.min(1, this.fistHoldMs / Math.max(1, this.exitHoldMs)),
      pinchActive: this.pinchActive,
    }
  }
}
