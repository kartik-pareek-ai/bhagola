import { describe, it, expect, vi, beforeEach } from 'vitest'
import { audioEngine } from './audioEngine'

const speak = vi.fn()
const cancel = vi.fn()

class FakeUtterance {
  text: string
  rate = 1
  pitch = 1
  volume = 1
  constructor(text: string) {
    this.text = text
  }
}

const flush = () => new Promise((r) => setTimeout(r, 120))

beforeEach(() => {
  speak.mockClear()
  cancel.mockClear()
  // Drop any narration still queued by a previous test.
  audioEngine.cancelSpeech()
  // Ensure unmuted baseline regardless of test order.
  if (audioEngine.isMuted) audioEngine.toggleMute()
  Object.defineProperty(window, 'speechSynthesis', {
    value: { speak, cancel },
    configurable: true,
  })
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
})

describe('audioEngine mute behavior', () => {
  it('speaks when unmuted and cancels in-flight speech', async () => {
    audioEngine.speak('Target lock. Earth.', true)
    expect(cancel).toHaveBeenCalled() // speak() cancels before queueing
    await flush()
    expect(speak).toHaveBeenCalledTimes(1)
    expect(speak.mock.calls[0][0].text).toBe('Target lock. Earth.')
  })

  it('mute cancels active narration instantly and blocks new speech', async () => {
    audioEngine.speak('Mars telemetry.', true)
    await flush()
    speak.mockClear()
    cancel.mockClear()

    const nowMuted = audioEngine.toggleMute()
    expect(nowMuted).toBe(true)
    expect(cancel).toHaveBeenCalledTimes(1) // instant kill

    audioEngine.speak('Should never play.', true)
    await flush()
    expect(speak).not.toHaveBeenCalled()
  })

  it('unmute re-allows speech without replaying stale utterances', async () => {
    audioEngine.toggleMute() // mute
    audioEngine.toggleMute() // unmute
    speak.mockClear()
    audioEngine.speak('Fresh narration.', true)
    await flush()
    expect(speak).toHaveBeenCalledTimes(1)
  })

  it('cancelSpeech is safe with no active synthesis', () => {
    expect(() => audioEngine.cancelSpeech()).not.toThrow()
    expect(cancel).toHaveBeenCalled()
  })
})
