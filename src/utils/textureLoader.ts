import * as THREE from 'three'

// Cache decoded textures by URL — the launchpad preloader warms this cache so
// every body material resolves instantly when the scene mounts.
THREE.Cache.enabled = true

// Startup-friendly texture loading: ~30 body textures would otherwise all
// decode + upload in the same frames, causing the initial camera stutter.
// This queue caps concurrent fetches/decodes and staggers job starts.
const MAX_CONCURRENT = 2
const STAGGER_MS = 40

interface Job {
  url: string
  onLoad: (tex: THREE.Texture) => void
  onError?: (err: unknown) => void
  cancelled: boolean
}

const queue: Job[] = []
let active = 0
let timer: ReturnType<typeof setTimeout> | null = null

function pump() {
  if (active >= MAX_CONCURRENT || queue.length === 0) {
    if (queue.length === 0) timer = null
    return
  }
  const job = queue.shift()!
  active++
  new THREE.TextureLoader().load(
    job.url,
    (tex) => {
      active--
      if (!job.cancelled) job.onLoad(tex)
      pump()
    },
    undefined,
    (err) => {
      active--
      if (!job.cancelled) job.onError?.(err)
      pump()
    }
  )
  timer = setTimeout(pump, STAGGER_MS)
}

// Enqueue a texture load. Returns a cancel function.
export function loadTextureQueued(
  url: string,
  onLoad: (tex: THREE.Texture) => void,
  onError?: (err: unknown) => void
): () => void {
  const job: Job = { url, onLoad, onError, cancelled: false }
  queue.push(job)
  if (!timer) pump()
  return () => {
    job.cancelled = true
    const i = queue.indexOf(job)
    if (i >= 0) queue.splice(i, 1)
  }
}
