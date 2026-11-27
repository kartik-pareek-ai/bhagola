// Minimal stroke glyphs for hand gestures — crisp vector icons that replace
// the raw emoji keys in the gesture dock.
export type GestureGlyphId =
  | 'point'
  | 'pinch'
  | 'swipe'
  | 'palm'
  | 'spread'
  | 'victory'
  | 'fist'
  | 'open'

const PATHS: Record<GestureGlyphId, React.ReactNode> = {
  // Index finger raised — aim
  point: (
    <>
      <path d="M12 3.5v8.5" />
      <circle cx="12" cy="3.6" r="1.3" fill="currentColor" stroke="none" />
      <path d="M9.6 20.5c0-3.6.7-6.2 2.4-6.2s2.4 2.6 2.4 6.2" />
      <path d="M8.4 20.5h7.2" />
    </>
  ),
  // Thumb + index touching — select / dive
  pinch: (
    <>
      <path d="M7.5 5c-2.4 3.6-2.4 10.4 0 14" />
      <path d="M16.5 5c2.4 3.6 2.4 10.4 0 14" />
      <circle cx="12" cy="19" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  // Directional arrows — cycle
  swipe: (
    <>
      <path d="M4 9.5h11.5" />
      <path d="M12.5 5.5l4 4-4 4" />
      <path d="M20 14.5H8.5" />
      <path d="M11.5 10.5l-4 4 4 4" />
    </>
  ),
  // Open hand fan — deselect / reset
  palm: (
    <>
      <path d="M12 20.5V10" />
      <path d="M12 10c-3.2-3.8-8.2-3.8-9.2.4" />
      <path d="M12 10c3.2-3.8 8.2-3.8 9.2.4" />
      <path d="M7.6 20.5h8.8" />
    </>
  ),
  // Two hands parting — zoom
  spread: (
    <>
      <path d="M12 12 4.5 7.5" />
      <path d="M12 12l7.5-4.5" />
      <path d="M12 12l-7.5 4.5" />
      <path d="M12 12l7.5 4.5" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  // Two fingers up — explore surface
  victory: (
    <>
      <path d="M9.5 20.5V10l2.5-5.5 2.5 5.5v10.5" />
      <path d="M9.5 20.5h5" />
      <path d="M8 20.5h8" opacity="0.0" />
    </>
  ),
  // Clenched fist — exit hold
  fist: (
    <>
      <rect x="7" y="5" width="10" height="14.5" rx="3" />
      <path d="M7 12.5h4.5" />
    </>
  ),
  // Open palm — surface zoom out (same silhouette as palm, distinct weight)
  open: (
    <>
      <path d="M12 20.5V9.5" />
      <path d="M12 9.5C8.8 5.7 3.8 5.7 2.8 10" />
      <path d="M12 9.5c3.2-3.8 8.2-3.8 9.2.5" />
      <path d="M12 9.5V5" opacity="0.55" />
      <path d="M7.6 20.5h8.8" />
    </>
  ),
}

export function GestureGlyph({ id, className }: { id: GestureGlyphId; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className ?? 'h-3.5 w-3.5'}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[id]}
    </svg>
  )
}
