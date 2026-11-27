# BHAGOLA — 3D Celestial Observatory

An interactive 3D astronomy workstation — explore a living solar system in
real time, then dive into photorealistic 3D globes of any planet, moon, or the
Sun. Control it with mouse, touch, keyboard, or MediaPipe hand gestures.

Named after the ancient Indian celestial sphere — a modern instrument for
watching the sky move.

## Features

- **Cinematic launchpad** — a live 3D tour (Earth → Moon → nebula → miniature
  solar system → back to Earth) rendered with React Three Fiber behind a
  tactical-glass mission UI. Two modes: **Explore Reality** and **Genesis
  Sandbox** (in development).
- **Living solar system** — Sun, 8 planets + Pluto, 20+ moons on live
  parent-relative orbits (Pluto's 17° inclined, eccentric path included),
  asteroid belt, GPU-instanced Kuiper Belt with scattered high-inclination
  objects, comet, and a Milky Way skybox.
- **Mission clock** — bottom-center NASA-Eyes style time bar: live simulation
  date, play/pause, `1× / 1K× / 50K× / 500K×` rates, and `NOW` reset. Orbital
  motion is driven by the same clock.
- **Quick-jump navigator** — `◈ TARGETS` dropdown grouped Star / Planets /
  Dwarf & Kuiper / Moons; click any body to fly the camera and lock telemetry.
  `R` resets to the full system overview.
- **Universal surface explorer** — `◈ EXPLORE SURFACE` opens an interactive
  Cesium globe for all 22 bodies. Earth gets Google Photorealistic 3D Tiles
  (buildings + terrain); every other body gets a scaled-ellipsoid globe with
  real NASA/USGS imagery and landmark pins (Apollo sites, Olympus Mons,
  Sputnik Planitia…).
- **Telemetry card** — interior layer readouts, composition badges,
  size-vs-Earth scale bar, clickable moon roster, and voice narration with
  instant-cancel mute + replay.
- **View toggles** — `▦ VIEW` menu independently shows/hides orbit lines,
  floating body labels, and the Kuiper Belt field.
- **Hands-free control** — point to aim, pinch to select, swipe to cycle,
  open palm to deselect, two-hand spread to zoom, victory sign (✌️) to enter
  surface mode, fist-hold (✊ 1.5 s with progress bar) to exit. Hand-depth
  proximity zoom and damped pinch control inside the globe. Mouse, touch,
  and hand inputs coexist; a `?` gesture guide explains everything.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS · React Three Fiber / three.js ·
CesiumJS 1.147 · MediaPipe Tasks Vision · Zustand · Vitest · oxlint ·
Playwright (headless QA scripts)

## Getting started

```bash
npm install
cp .env.example .env   # add your free Cesium ion token (optional but recommended)
npm run dev            # http://localhost:5173
```

`VITE_CESIUM_ION_TOKEN` enables photorealistic 3D Tiles on Earth. Without it
the app falls back to key-free satellite imagery automatically.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server with HMR |
| `npm run build` | Typecheck (`tsc -b`) + production build → `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Vitest unit/integration suite (49 tests) |
| `npm run lint` | oxlint |

## Deployment

Static SPA — deploy `dist/` to any host. `vercel.json` and `netlify.toml` are
included with SPA fallback rewrites, security headers, and long-cache rules
for `/cesium` and `/textures`. Cesium's CSP requires `'unsafe-eval'` +
`'wasm-unsafe-eval'` in `script-src` (see `index.html`).

## Verification helpers

- `?surface=<bodyId>` URL param auto-opens a body's surface globe
  (e.g. `/?surface=moon`, `/?surface=mars`, `/?surface=sun`) — useful for QA.
- `?autostart=1` bypasses the launchpad and enters Mode 01 directly.
- `scripts/verify-*.mjs` — headless-Chrome walkthroughs (launchpad flow,
  gestures, mute, Pluto, stress). Require `playwright-core` (devDependency)
  and a system Chrome/Edge install.

## Project layout

```
src/
  data/       body + moon datasets (NASA-sourced values)
  modes/      explore + genesis modes — solar system scene, surface globe
  input/      camera command bus + MediaPipe hand-tracking pipeline
  hud/        launchpad, preloader, telemetry, navigator, clock, guides
  audio/      ambient engine + voice narration
  state/      zustand stores (mode, telemetry, sim clock, navigator, views)
  utils/      staggered texture loader
public/
  cesium/     vendored CesiumJS assets (CESIUM_BASE_URL=/cesium)
  textures/   planet/moon/sun surface maps
  models/     MediaPipe hand_landmarker.task
  mediapipe/  vendored WASM runtime
```

## Notes

- Celestial distances are non-linearly compressed for legibility; moon orbit
  radii are floored so tiny bodies (Phobos, Deimos) stay clickable.
- Simulated orbital periods are time-compressed for cinematic pacing; the
  mission clock maps them back to real calendar dates.
