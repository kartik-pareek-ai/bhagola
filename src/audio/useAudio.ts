import { useEffect, useState } from 'react'
import { audioEngine } from '../audio/audioEngine'

export function useAudio() {
  const [muted, setMuted] = useState(audioEngine.isMuted)

  useEffect(() => {
    const unsub = audioEngine.subscribe(setMuted)
    return () => {
      unsub()
    }
  }, [])

  const ensureInit = () => audioEngine.init()

  return {
    muted,
    toggleMute: () => {
      audioEngine.init()
      setMuted(audioEngine.toggleMute())
    },
    whoosh: audioEngine.whoosh.bind(audioEngine),
    tick: audioEngine.tick.bind(audioEngine),
    speak: audioEngine.speak.bind(audioEngine),
    ensureInit,
  }
}
