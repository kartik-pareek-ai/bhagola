// Procedural sci-fi audio: Web Audio drones/whooshes/ticks + speech telemetry.
// No audio assets — everything synthesized.

type Listener = (muted: boolean) => void

class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private ambientGain: GainNode | null = null
  private muted = false
  private listeners = new Set<Listener>()
  private lastVoiceAt = 0
  private lastSpoken = ''
  private speakTimer: number | null = null
  private primed = false

  get isMuted() {
    return this.muted
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private emit() {
    this.listeners.forEach((fn) => fn(this.muted))
  }

  /** Must be called from a user gesture at least once. */
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new Ctx()
    this.master = this.ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 0.5
    this.master.connect(this.ctx.destination)
    this.startAmbient()
  }

  private noiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    return buf
  }

  private startAmbient() {
    const ctx = this.ctx!
    this.ambientGain = ctx.createGain()
    this.ambientGain.gain.value = 0.0
    this.ambientGain.connect(this.master!)

    // Deep space hum: two detuned sines + slow beating
    const osc1 = ctx.createOscillator()
    osc1.type = 'sine'
    osc1.frequency.value = 54
    const osc2 = ctx.createOscillator()
    osc2.type = 'sine'
    osc2.frequency.value = 54.4
    const g1 = ctx.createGain()
    g1.gain.value = 0.16
    const g2 = ctx.createGain()
    g2.gain.value = 0.12
    osc1.connect(g1).connect(this.ambientGain)
    osc2.connect(g2).connect(this.ambientGain)
    osc1.start()
    osc2.start()

    // Filtered noise "solar wind"
    const noise = ctx.createBufferSource()
    noise.buffer = this.noiseBuffer(4)
    noise.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 220
    const ng = ctx.createGain()
    ng.gain.value = 0.05
    noise.connect(lp).connect(ng).connect(this.ambientGain)
    noise.start()

    // Slow swell LFO on ambient gain
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.06
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 0.025
    lfo.connect(lfoGain).connect(this.ambientGain.gain)
    lfo.start()

    this.ambientGain.gain.linearRampToValueAtTime(0.6, ctx.currentTime + 3)
  }

  /**
   * One-time gesture primer: the first real pointer/key interaction creates
   * or resumes the AudioContext inside a user gesture, so ambient audio is
   * never left suspended by the browser's autoplay policy.
   */
  primeOnGesture() {
    if (this.primed || typeof window === 'undefined') return
    this.primed = true
    const kick = () => {
      this.init()
      window.removeEventListener('pointerdown', kick)
      window.removeEventListener('keydown', kick)
    }
    window.addEventListener('pointerdown', kick)
    window.addEventListener('keydown', kick)
  }

  /** Rising/falling whoosh — call on zoom bursts, dives, locks. */
  whoosh(intensity = 1) {
    if (!this.ctx || !this.master || this.muted) return
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer(1.2)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.4
    const g = ctx.createGain()
    const t = ctx.currentTime
    bp.frequency.setValueAtTime(240, t)
    bp.frequency.exponentialRampToValueAtTime(2400 * intensity, t + 0.45)
    bp.frequency.exponentialRampToValueAtTime(300, t + 0.9)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.12 * intensity, t + 0.18)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
    src.connect(bp).connect(g).connect(this.master)
    src.start(t)
    src.stop(t + 1)
  }

  /** Short HUD tick for clicks/locks. */
  tick(freq = 880, dur = 0.07, vol = 0.08) {
    if (!this.ctx || !this.master || this.muted) return
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = 'square'
    osc.frequency.value = freq
    const g = ctx.createGain()
    const t = ctx.currentTime
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(g).connect(this.master)
    osc.start(t)
    osc.stop(t + dur + 0.02)
  }

  /** Replay the most recent narration line (HUD REPLAY VOICE button). */
  replay() {
    if (this.lastSpoken) this.speak(this.lastSpoken, true)
  }

  /** Kill any in-flight narration instantly — safe to call anytime. */
  cancelSpeech() {
    if (this.speakTimer !== null) {
      clearTimeout(this.speakTimer)
      this.speakTimer = null
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  toggleMute(): boolean {
    this.muted = !this.muted
    if (this.muted) {
      // Instant silence: cut narration mid-sentence and drop master gain to
      // zero in the same tick — no ramp, no tail.
      this.cancelSpeech()
      if (this.ctx && this.master) {
        const g = this.master.gain
        g.cancelScheduledValues(this.ctx.currentTime)
        g.setValueAtTime(0, this.ctx.currentTime)
      }
    } else if (this.ctx && this.master) {
      const g = this.master.gain
      g.cancelScheduledValues(this.ctx.currentTime)
      g.setValueAtTime(g.value, this.ctx.currentTime)
      g.linearRampToValueAtTime(0.5, this.ctx.currentTime + 0.15)
    }
    this.emit()
    return this.muted
  }

  /** Concise telemetry voice — throttled to avoid chatter. */
  speak(text: string, priority = false) {
    if (this.muted || !('speechSynthesis' in window)) return
    const now = performance.now()
    if (!priority && now - this.lastVoiceAt < 4000) return
    this.lastVoiceAt = now
    this.lastSpoken = text
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.rate = 1.05
    u.pitch = 0.6
    u.volume = 0.9
    const voices = window.speechSynthesis.getVoices?.() ?? []
    const en =
      voices.find((v) => v.lang === 'en-US') ??
      voices.find((v) => v.lang?.startsWith('en'))
    if (en) u.voice = en
    // Defer one tick: cancel()+speak() in the same synchronous block can be
    // swallowed by the browser's speech queue, silently dropping narration.
    if (this.speakTimer !== null) clearTimeout(this.speakTimer)
    this.speakTimer = window.setTimeout(() => {
      this.speakTimer = null
      if (this.muted) return
      window.speechSynthesis.resume?.()
      window.speechSynthesis.speak(u)
    }, 80)
  }
}

export const audioEngine = new AudioEngine()
