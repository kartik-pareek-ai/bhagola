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

beforeEach(() => {
  speak.mockClear()
  cancel.mockClear()
  // Ensure unmuted baseline regardless of test order.
  if (audioEngine.isMuted) audioEngine.toggleMute()
  Object.defineProperty(window, 'speechSynthesis', {
    value: { speak, cancel },
    configurable: true,
  })
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
})

describe('audioEngine mute behavior', () => {
  it('speaks when unmuted and cancels in-flight speech', () => {
    audioEngine.speak('Target lock. Earth.', true)
    expect(speak).toHaveBeenCalledTimes(1)
    expect(cancel).toHaveBeenCalled() // speak() cancels before queueing
  })

  it('mute cancels active narration instantly and blocks new speech', () => {
    audioEngine.speak('Mars telemetry.', true)
    speak.mockClear()
    cancel.mockClear()

    const nowMuted = audioEngine.toggleMute()
    expect(nowMuted).toBe(true)
    expect(cancel).toHaveBeenCalledTimes(1) // instant kill

    audioEngine.speak('Should never play.', true)
    expect(speak).not.toHaveBeenCalled()
  })

  it('unmute re-allows speech without replaying stale utterances', () => {
    audioEngine.toggleMute() // mute
    audioEngine.toggleMute() // unmute
    speak.mockClear()
    audioEngine.speak('Fresh narration.', true)
    expect(speak).toHaveBeenCalledTimes(1)
  })

  it('cancelSpeech is safe with no active synthesis', () => {
    expect(() => audioEngine.cancelSpeech()).not.toThrow()
    expect(cancel).toHaveBeenCalled()
  })
})
