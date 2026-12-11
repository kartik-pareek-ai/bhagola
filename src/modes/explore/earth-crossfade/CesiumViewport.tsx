import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { CesiumViewState } from './earthCrossfade'
import { surfaceConfigFor } from './surfaceBodies'
import {
  effectiveRadiusKm,
  minOrbitRangeForAltitude,
  surfaceClearanceMeters,
} from './earthCrossfade'
import type { CameraCommandBus } from '../../../input/CameraCommandBus'
import { useHandStore } from '../../../input/hand/useHandStore'

const ION_ASSET_ID = 2275207 // Google Photorealistic 3D Tiles
const ESRI_WORLD_IMAGERY =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const OSM_TEMPLATE = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

type Status = 'loading' | 'ready' | 'error'

interface CameraReadout {
  lat: number
  lon: number
  altKm: number
}

export function CesiumViewport({
  view,
  onExit,
  bodyId = 'earth',
  bodyName = 'EARTH',
  radiusKm = 6371,
  bus,
}: {
  view: CesiumViewState | null
  onExit: () => void
  bodyId?: string
  bodyName?: string
  radiusKm?: number
  bus?: CameraCommandBus
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<import('cesium').Viewer | null>(null)
  const cesiumRef = useRef<typeof import('cesium') | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [degraded, setDegraded] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [readout, setReadout] = useState<CameraReadout | null>(null)
  const exitProgress = useHandStore((s) => s.exitProgress)
  const handActive = useHandStore((s) => s.status === 'active')
  const pendingView = useRef<CesiumViewState | null>(null)
  const lastReadoutRef = useRef(0)
  const activeEllipsoid = useRef<import('cesium').Ellipsoid | null>(null)
  const bodyRadiusM =
    bodyId === 'earth'
      ? 6371000
      : Math.max(1e5, effectiveRadiusKm(radiusKm) * 1000)
  const minAltitudeM = surfaceClearanceMeters(bodyId === 'earth', bodyRadiusM)

  useEffect(() => {
    let cancelled = false
    let viewer: import('cesium').Viewer | null = null
    let removeTick: (() => void) | null = null
    let removeWheel: (() => void) | null = null

    ;(async () => {
      try {
        const Cesium = await import('cesium')
        // Cesium's widget CSS is not auto-injected by the npm ESM build —
        // without it the viewer collapses into a small top-left box.
        await import('cesium/Build/Cesium/Widgets/widgets.css')
        cesiumRef.current = Cesium
        if (cancelled || !containerRef.current) return

        Cesium.Ion.defaultAccessToken = import.meta.env.VITE_CESIUM_ION_TOKEN ?? ''

        viewer = new Cesium.Viewer(containerRef.current, {
          animation: false,
          timeline: false,
          baseLayerPicker: false,
          geocoder: false,
          homeButton: false,
          sceneModePicker: false,
          navigationHelpButton: false,
          fullscreenButton: false,
          infoBox: false,
          selectionIndicator: false,
          baseLayer: false,
        })
        viewerRef.current = viewer
        // Kill any default-sky flash before the first frame renders.
        viewer.scene.backgroundColor = Cesium.Color.fromCssColorString('#03060c')
        // Full mouse/trackpad control — the gesture rig only borrows the
        // camera while real hand input is flowing (see CesiumGestureRig).
        const ssc = viewer.scene.screenSpaceCameraController
        ssc.enableRotate = true
        ssc.enableZoom = true
        ssc.enableTilt = true
        ssc.enableTranslate = true
        ssc.enableLook = true
        // Weighted, precise feel (Google Earth / Maps-like): Cesium's default
        // zoomFactor 5.0 is far too aggressive for wheel/trackpad input.
        ssc.zoomFactor = 1.7
        // Small bodies (Moon-sized and below) get near-zero inertia — at
        // Earth-sized defaults a tiny drag flings a 600 km moon off-screen.
        const smallBody = bodyId !== 'earth' &&
          Math.max(1e5, effectiveRadiusKm(radiusKm) * 1000) < 2e6
        ssc.inertiaSpin = smallBody ? 0.2 : 0.85
        ssc.inertiaTranslate = smallBody ? 0.2 : 0.85
        ssc.inertiaZoom = smallBody ? 0.2 : 0.82
        ssc.maximumMovementRatio = smallBody ? 0.025 : 0.04
        // Wheel zoom is handled manually for EVERY body (see onWheel below).
        // Cesium's built-in wheel path only binds plain WHEEL — trackpad pinch
        // arrives as wheel+ctrlKey and modifier matching is exact, so pinch
        // zoom was completely dead on Earth while working on every other
        // body. The manual handler accepts all modifiers and zooms toward
        // the cursor instead of the screen center.
        const zt = ssc.zoomEventTypes as (
          | import('cesium').CameraEventType
          | { eventType: import('cesium').CameraEventType }
        )[]
        ssc.zoomEventTypes = zt.filter(
          (t) =>
            (typeof t === 'object' ? t.eventType : t) !==
            Cesium.CameraEventType.WHEEL
        )
        // Body-radius-proportional zoom bounds — Cesium's defaults assume an
        // Earth-sized globe, which makes zoom erratic on 11 km moons.
        ssc.minimumZoomDistance = minAltitudeM
        ssc.maximumZoomDistance = bodyRadiusM * 12
        ;(window as unknown as { __cv?: unknown }).__cv = { viewer, ssc }

        // --- Ground-aware altitude floor -------------------------------
        // Clamping "distance from the cursor pick" is not clamping altitude:
        // an oblique camera can sit a few metres above the surface while the
        // picked point is kilometres away. Sample the RENDERED ground (Google
        // Photorealistic 3D Tiles / terrain are not part of the ellipsoid) and
        // keep the camera `minAltitudeM` above it, so zoom can never dive
        // through buildings or the globe and make Earth vanish.
        let sampleCache = {
          lon: Number.NaN,
          lat: Number.NaN,
          at: 0,
          height: 0,
        }
        const groundHeightAt = (carto: import('cesium').Cartographic): number => {
          const now = performance.now()
          // Reuse a sample only for the SAME spot. The old 2e-4 rad window is
          // ~1 km on Earth, so a cached 0 m sample from open ground could let
          // a wheel destination sit 120 m above sea level under a rooftop a
          // few hundred metres away. 1e-7 rad is ~0.6 m.
          const moved =
            !Number.isFinite(sampleCache.lon) ||
            Math.abs(carto.longitude - sampleCache.lon) > 1e-7 ||
            Math.abs(carto.latitude - sampleCache.lat) > 1e-7
          if (!moved && now - sampleCache.at < 400) return sampleCache.height
          let h = 0
          try {
            const sampled = viewer?.scene.sampleHeight(carto)
            if (typeof sampled === 'number' && Number.isFinite(sampled)) {
              h = sampled
            } else {
              const globeHeight = viewer?.scene.globe?.getHeight(carto)
              if (typeof globeHeight === 'number' && Number.isFinite(globeHeight)) {
                h = globeHeight
              }
            }
          } catch {
            // Height sampling is best-effort — fall back to sea level.
          }
          sampleCache = {
            lon: carto.longitude,
            lat: carto.latitude,
            at: now,
            height: h,
          }
          return h
        }
        const cameraFloor = (carto: import('cesium').Cartographic) =>
          Math.max(0, groundHeightAt(carto)) + minAltitudeM

        if (bodyId !== 'earth') {
          // Scaled-ellipsoid globe: Cesium's collision detection misbehaves
          // against the swapped Globe (ejects the camera kilometers outward).
          // Disabled here — the onTick handler enforces a min-altitude floor
          // instead, which reliably prevents underground zoom.
          viewer.scene.screenSpaceCameraController.enableCollisionDetection = false
          // --- Non-Earth body: scaled ellipsoid + single-tile NASA map -------
          const cfg = surfaceConfigFor(bodyId)
          const R = Math.max(1e5, effectiveRadiusKm(radiusKm) * 1000) // meters
          const ellipsoid = new Cesium.Ellipsoid(R, R, R)
          // Globe.ellipsoid is getter-only — swap the whole Globe instance.
          // The Scene setter destroys the old globe; viewer.imageryLayers
          // resolves dynamically, so layers added below land on the new globe.
          const globe = new Cesium.Globe(ellipsoid)
          viewer.scene.globe = globe
          activeEllipsoid.current = ellipsoid
          // Photographic imagery is already lit — globe.enableLighting would
          // double-shade it (black terminator patches, worst on the Sun).
          globe.enableLighting = false
          viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString('#0a0f1a')
          viewer.scene.globe.showGroundAtmosphere = false
          // WGS84 environment leftovers are built once at Viewer creation and
          // do NOT follow the globe swap: the skyAtmosphere shell (~6,500 km
          // radius) engulfs small bodies and its scattering renders blue/black
          // triangle artifacts, fog was enabled for WGS84, scene.moon orbits
          // the Earth ellipsoid, and scene.ellipsoid still reports WGS84.
          // Neutralize all of them; skyBox (starfield) and sun stay.
          viewer.scene.fog.enabled = false
          if (viewer.scene.skyAtmosphere) viewer.scene.skyAtmosphere.show = false
          if (viewer.scene.moon) viewer.scene.moon.show = false
          ;(viewer.scene as unknown as { _ellipsoid: unknown })._ellipsoid = ellipsoid
          // Tight near/far ratio is critical on small bodies: Cesium's
          // default near=1 m against far=R*40 gives a ~4e-8 depth range on
          // Charon-class bodies → z-fighting that tears the globe open.
          viewer.scene.camera.frustum.near = Math.max(0.5, R * 1e-4)
          viewer.scene.camera.frustum.far = R * 40
          if (cfg?.textureUrl) {
            viewer.imageryLayers.addImageryProvider(
              new Cesium.SingleTileImageryProvider({
                url: new URL(cfg.textureUrl, window.location.origin).href,
                rectangle: Cesium.Rectangle.fromDegrees(-180, -90, 180, 90),
                tileWidth: 256,
                tileHeight: 256,
              })
            )
          }
          for (const m of cfg?.markers ?? []) {
            const color =
              m.kind === 'storm'
                ? Cesium.Color.ORANGE
                : m.kind === 'site'
                  ? Cesium.Color.LIME
                  : Cesium.Color.CYAN
            viewer.entities.add({
              position: Cesium.Cartesian3.fromDegrees(m.lon, m.lat, 0, ellipsoid),
              point: {
                pixelSize: 9,
                color,
                outlineColor: Cesium.Color.WHITE,
                outlineWidth: 1,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
              },
              label: {
                text: m.name.toUpperCase(),
                font: '10px monospace',
                fillColor: color,
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 2,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                pixelOffset: new Cesium.Cartesian2(0, -16),
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
              },
            })
          }
        }

        if (bodyId === 'earth') {
        // --- Imagery / tileset fallback chain -------------------------------
        // 1) Photorealistic 3D Tiles via Cesium ion (needs valid token)
        // 2) ESRI World Imagery satellite tiles (key-free)
        // 3) Bundled Natural Earth II (local, low-res)
        // 4) OpenStreetMap (key-free)
        let degradedReason: string | null = null
        let tilesOk = false
        try {
          const tileset = await Cesium.Cesium3DTileset.fromIonAssetId(ION_ASSET_ID)
          if (cancelled) return
          viewer.scene.primitives.add(tileset)
          tilesOk = true
        } catch (tileErr) {
          console.error('[cesium] ion tileset failed:', tileErr)
          degradedReason = '3D Buildings require a valid VITE_CESIUM_ION_TOKEN in .env — showing World Satellite Globe'
          const providers: [string, () => InstanceType<typeof Cesium.UrlTemplateImageryProvider>][] = [
            ['esri', () => new Cesium.UrlTemplateImageryProvider({ url: ESRI_WORLD_IMAGERY })],
            [
              'natural-earth',
              () =>
                new Cesium.UrlTemplateImageryProvider({
                  url: Cesium.buildModuleUrl('Assets/Textures/NaturalEarthII') + '/{z}/{x}/{reverseY}.jpg',
                  tilingScheme: new Cesium.GeographicTilingScheme(),
                  maximumLevel: 5,
                }),
            ],
            ['osm', () => new Cesium.UrlTemplateImageryProvider({ url: OSM_TEMPLATE })],
          ]
          for (const [name, make] of providers) {
            if (cancelled) return
            try {
              viewer.imageryLayers.addImageryProvider(make())
              degradedReason =
                name === 'osm'
                  ? 'Satellite tiles offline — showing OpenStreetMap'
                  : '3D Buildings require a valid VITE_CESIUM_ION_TOKEN in .env — showing World Satellite Globe'
              break
            } catch (e) {
              console.error(`[cesium] ${name} imagery failed:`, e)
            }
          }
        }
        if (!cancelled) {
          setDegraded(tilesOk ? null : degradedReason)
        }
        }

        // --- Camera readout (altitude / lat / lon) + min-altitude clamp -----
        const onTick = () => {
          const cam = viewer?.camera
          if (!cam) return
          // Keep the camera controller bound to the active ellipsoid. Cesium
          // derives picking/zoom height thresholds from the controller's
          // ellipsoid (WGS84 by default) — with a 100 km moon the camera's
          // "height" computes as ~−6,200 km, so wheel zoom distances explode
          // and the camera is flung to thousands of km. Re-assert each tick:
          // the globe swap can reset the controller's cached ellipsoid.
          // Earth falls back to WGS84 — the thresholds land within a few
          // percent of Cesium's own defaults, except minimumTrackBallHeight
          // which drops from 7,500 km to ~127 km so sky-drags orbit instead
          // of dropping into first-person look mode through most of the
          // usable camera range (same feel as every other body).
          const activeEll = activeEllipsoid.current ?? Cesium.Ellipsoid.WGS84
          {
            const sscT = ssc as unknown as Record<string, unknown>
            const minR = activeEll.minimumRadius
            sscT._ellipsoid = activeEll
            sscT.minimumPickingTerrainHeight = minR * 0.025
            sscT._minimumPickingTerrainHeight = minR * 0.025
            sscT.minimumPickingTerrainDistanceWithInertia = minR * 63e-5
            sscT.minimumCollisionTerrainHeight = minR * 0.0025
            sscT._minimumCollisionTerrainHeight = minR * 0.0025
            // Tiny threshold: below it Cesium falls back to first-person
            // look mode. Keeping it near the surface means drags over open
            // space orbit the body (rotate3D) instead of dead-looking FPS
            // look — the Cesium default (1.175 × radius) forced look mode
            // across almost the whole usable camera range on small bodies.
            sscT.minimumTrackBallHeight = minR * 0.02
            sscT._minimumTrackBallHeight = minR * 0.02
          }
          const floorEllipsoid = activeEllipsoid.current ?? Cesium.Ellipsoid.WGS84
          let carto = Cesium.Cartographic.fromCartesian(cam.positionWC, floorEllipsoid)
          // Hard altitude floor for EVERY body — wheel spam, pinch dives or
          // steep tilts must never push the camera underground. Ground
          // sampling is only worth it near the surface, but the body minimum
          // must hold at EVERY altitude: Jupiter's 0.5% clearance is ~350 km,
          // far above the 30 km sampling threshold, so skipping the clamp up
          // there left a native tilt free to drop through it.
          const minH = carto.height < 30000 ? cameraFloor(carto) : minAltitudeM
          if (carto.height < minH) {
            const lifted = new Cesium.Cartographic(
              carto.longitude,
              carto.latitude,
              minH
            )
            // cam.position lives in the camera's local frame — convert the
            // world-space destination, otherwise a lookAt() transform (hand
            // rig) turns the clamp into a teleport.
            cam.position = cam.worldToCameraCoordinatesPoint(
              floorEllipsoid.cartographicToCartesian(lifted)
            )
            carto = Cesium.Cartographic.fromCartesian(cam.positionWC, floorEllipsoid)
          }
          const now = performance.now()
          if (now - lastReadoutRef.current < 300) return
          lastReadoutRef.current = now
          setReadout({
            lat: Cesium.Math.toDegrees(carto.latitude),
            lon: Cesium.Math.toDegrees(carto.longitude),
            // Final visual safeguard — altitude readout can never go negative.
            altKm: Math.max(0, carto.height) / 1000,
          })
        }
        viewer.clock.onTick.addEventListener(onTick)
        removeTick = () => viewer?.clock.onTick.removeEventListener(onTick)

        // Manual cursor-anchored wheel zoom for EVERY body. Multiplicative
        // distance steps keep the feel consistent from Phobos (100 km) to
        // Earth (6,371 km), pinch/ctrl+scroll works because no modifier is
        // filtered out, and the distance clamp guarantees the camera can
        // never cross the surface regardless of scroll speed. On Earth the
        // tileset-aware collision clamp still keeps the camera above rooftops.
        {
          const el = containerRef.current
          const onWheel = (e: WheelEvent) => {
            if (!viewer) return
            const cam = viewer.camera
            const boundEll = activeEllipsoid.current ?? Cesium.Ellipsoid.WGS84
            const maxH = boundEll.maximumRadius * 12
            const rect = el?.getBoundingClientRect()
            if (!rect) return
            const winPos = new Cesium.Cartesian2(
              e.clientX - rect.left,
              e.clientY - rect.top
            )
            let target = cam.pickEllipsoid(winPos, boundEll)
            if (!target) {
              // Cursor over open sky — zoom toward the surface point below
              // the camera. (Reconstructing the camera's own cartographic
              // including height collapses dist to ~0 and swallows the event.)
              const c = Cesium.Cartographic.fromCartesian(cam.positionWC, boundEll)
              c.height = 0
              target = boundEll.cartographicToCartesian(c)
            }
            const toCam = Cesium.Cartesian3.subtract(
              cam.positionWC,
              target,
              new Cesium.Cartesian3()
            )
            const dist = Cesium.Cartesian3.magnitude(toCam)
            if (dist < 1) return
            // Normalize wheel/trackpad deltas to "pixels" first: Firefox
            // reports lines (deltaMode 1) and some devices report pages
            // (deltaMode 2), which made one notch feel ~33x too weak.
            const delta =
              e.deltaMode === 1
                ? e.deltaY * 33
                : e.deltaMode === 2
                  ? e.deltaY * 100
                  : e.deltaY
            // Softer step than before (1.25 → 1.12 per wheel notch) so zoom
            // creeps instead of jumping, and one huge trackpad event can
            // never teleport the camera through the surface.
            const factor = Cesium.Math.clamp(
              Math.pow(1.12, delta / 100),
              1 / 2,
              2
            )
            const newDist = Cesium.Math.clamp(dist * factor, 1, maxH)
            const zoomingIn = newDist < dist
            const dir = Cesium.Cartesian3.divideByScalar(
              toCam,
              dist,
              new Cesium.Cartesian3()
            )
            // cam.position is in the camera's local frame — after the hand
            // gesture rig calls camera.lookAt() the transform is non-identity,
            // so the world-space destination must be converted first.
            let worldDest = Cesium.Cartesian3.add(
              target,
              Cesium.Cartesian3.multiplyByScalar(dir, newDist, new Cesium.Cartesian3()),
              new Cesium.Cartesian3()
            )
            // Stop at the ground under the destination, not at a fixed
            // distance from the pick point (see cameraFloor).
            const destCarto = Cesium.Cartographic.fromCartesian(worldDest, boundEll)
            if (destCarto) {
              const floorH = cameraFloor(destCarto)
              if (destCarto.height < floorH) {
                // Zoom-in at the floor: stop dead. Pinning only the altitude
                // still keeps the destination's lon/lat, so extra scroll
                // steps slid the camera sideways across the map (the next
                // house crept toward the viewer). Refuse the move instead.
                if (zoomingIn) {
                  e.preventDefault()
                  return
                }
                destCarto.height = floorH
                worldDest = boundEll.cartographicToCartesian(destCarto, worldDest)
              }
            }
            cam.position = cam.worldToCameraCoordinatesPoint(worldDest)
            e.preventDefault()
          }
          el?.addEventListener('wheel', onWheel, { passive: false })
          removeWheel = () => el?.removeEventListener('wheel', onWheel)
        }

        if (pendingView.current) {
          applyView(Cesium, viewer, pendingView.current)
          pendingView.current = null
        }
        setStatus('ready')
      } catch (err) {
        if (!cancelled) {
          setStatus('error')
          setError(err instanceof Error ? err.message : String(err))
        }
      }
    })()

    return () => {
      cancelled = true
      removeTick?.()
      removeWheel?.()
      viewer?.destroy()
      viewerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const applyView = (
    Cesium: typeof import('cesium'),
    viewer: import('cesium').Viewer,
    v: CesiumViewState
  ) => {
    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(
        v.lon,
        v.lat,
        v.heightMeters,
        activeEllipsoid.current ?? undefined
      ),
      orientation: {
        heading: Cesium.Math.toRadians(0),
        pitch: Cesium.Math.toRadians(-90),
        roll: 0,
      },
    })
  }

  useEffect(() => {
    if (!view) return
    const Cesium = cesiumRef.current
    const viewer = viewerRef.current
    if (Cesium && viewer && status === 'ready') {
      applyView(Cesium, viewer, view)
    } else {
      pendingView.current = view
    }
  }, [view, status])

  useEffect(() => {
    const onResize = () => viewerRef.current?.resize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return (
    <div className="fixed inset-0 z-20 h-screen w-screen">
      <div ref={containerRef} className="h-full w-full" style={{ width: '100%', height: '100%' }} />

      {/* Cesium command strip — sits below the main HUD header */}
      {status === 'ready' && (
        <div className="absolute inset-x-0 top-16 z-30 flex items-center justify-between gap-4 border-b border-hud-cyan/20 bg-hud-bg/85 px-6 py-2 backdrop-blur-md">
          <div className="flex items-center gap-4 font-mono text-[10px] tracking-[0.18em] text-hud-dim">
            <span className="text-hud-cyan">{bodyName} SURFACE // LIVE</span>
            {readout && (
              <>
                <span>ALT {readout.altKm >= 1000 ? `${(readout.altKm / 1000).toFixed(0)}k` : readout.altKm.toFixed(0)} KM</span>
                <span>LAT {readout.lat.toFixed(2)}°</span>
                <span>LON {readout.lon.toFixed(2)}°</span>
              </>
            )}
          </div>
          {degraded && (
            <span className="font-hud text-[10px] tracking-[0.15em] text-hud-amber">{degraded}</span>
          )}
          <button
            onClick={onExit}
            className="cursor-pointer border border-hud-cyan/60 bg-hud-panel/90 px-4 py-1.5 font-hud text-[11px] font-semibold tracking-[0.2em] text-hud-cyan backdrop-blur-sm transition-colors hover:bg-hud-cyan/15"
          >
            ◄ RETURN TO ORBIT
          </button>
        </div>
      )}

      {/* Fist-hold exit progress — visible feedback while ✊ is held */}
      {handActive && exitProgress > 0 && (
        <div className="absolute bottom-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 border border-hud-amber/50 bg-hud-bg/90 px-4 py-2 backdrop-blur-sm">
          <span className="font-hud text-[11px] font-bold tracking-[0.2em] text-hud-amber">
            ✊ RETURN TO ORBIT
          </span>
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-black/50">
            <div
              className="h-full bg-hud-amber transition-[width] duration-75"
              style={{ width: `${Math.round(exitProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {bus && status === 'ready' && (
        <CesiumGestureRig
          bus={bus}
          viewerRef={viewerRef}
          cesiumRef={cesiumRef}
          ellipsoidRef={activeEllipsoid}
          radiusKm={radiusKm}
          minAltitudeM={minAltitudeM}
          onExit={onExit}
        />
      )}

      {status === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#03060c]">
          <div className="font-hud text-sm tracking-[0.3em] text-hud-cyan">
            ACQUIRING {bodyName} SURFACE…
          </div>
        </div>
      )}
      {status === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#03060c]">
          <div className="font-hud text-sm tracking-[0.2em] text-hud-danger">
            CESIUM LINK FAILED
          </div>
          <div className="max-w-md px-6 text-center font-mono text-[11px] text-hud-dim">
            {error ?? 'Unknown error'}
          </div>
          <button
            onClick={onExit}
            className="cursor-pointer border border-hud-cyan/50 bg-hud-panel px-4 py-2 font-hud text-xs tracking-[0.2em] text-hud-cyan hover:bg-hud-cyan/10"
          >
            RETURN TO ORBIT
          </button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Hands-free globe control. While hand tracking is active this rig is the
// SOLE consumer of the command bus (the solar-system CameraRig/GestureProbe
// are unmounted in surface mode), disables Cesium's own mouse controller, and
// drives the camera with lookAt() around the body center. Open palm = slow
// zoom out, pinch-hold = dive in, closed fist held 1s = exit.
// ---------------------------------------------------------------------------

const PAN_RAD_PER_PX = 0.0032
const GESTURE_ZOOM_GAIN = 0.45
const PINCH_ZOOM_RATE = 0.9 // exponential range shrink per second while pinched
const DIVE_RATE = 0.8
const PULLBACK_RATE = 0.6
const CAMERA_PITCH = -1.05 // rad below horizon — oblique surface view
// Hard zoom-out ceiling — the body can never shrink to a dot or leave view.
const MAX_RANGE_FRAC = 4.5

interface RigState {
  tLon: number
  tLat: number
  range: number
}

function CesiumGestureRig({
  bus,
  viewerRef,
  cesiumRef,
  ellipsoidRef,
  radiusKm,
  minAltitudeM,
  onExit,
}: {
  bus: CameraCommandBus
  viewerRef: MutableRefObject<import('cesium').Viewer | null>
  cesiumRef: MutableRefObject<typeof import('cesium') | null>
  ellipsoidRef: MutableRefObject<import('cesium').Ellipsoid | null>
  radiusKm: number
  minAltitudeM: number
  onExit: () => void
}) {
  const rig = useRef<RigState | null>(null)
  const bodyR = Math.max(1e5, effectiveRadiusKm(radiusKm) * 1000)
  // lookAt range is a straight-line distance from a surface target, so the
  // old `radius × 1.02` floor put the oblique camera FAR UNDER the ground
  // (Earth vanished on a pinch dive). Derive the floor from the altitude we
  // want instead.
  const minRange = minOrbitRangeForAltitude(bodyR, minAltitudeM, CAMERA_PITCH)
  const maxRange = bodyR * MAX_RANGE_FRAC

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      const viewer = viewerRef.current
      const Cesium = cesiumRef.current
      if (!viewer || !Cesium) return

      if (useHandStore.getState().status !== 'active') {
        rig.current = null
        return
      }
      // Mouse/touch stay fully enabled at all times. The rig only takes over
      // the camera on frames with real gesture input; on idle frames it
      // releases control and re-seeds from the live camera pose next time,
      // so mouse and hand inputs coexist without fighting or reset jumps.

      const frame = bus.drain()
      let exitNow = false
      let pinchStart = false
      for (const ev of bus.drainEvents()) {
        if (ev === 'exit') {
          exitNow = true
        } else if (ev === 'pinch-start') {
          pinchStart = true
        }
      }
      if (exitNow) {
        onExit()
        return
      }

      const hasInput =
        pinchStart ||
        frame.pinch ||
        frame.dive ||
        frame.inspect ||
        Math.abs(frame.orbitX) > 1e-4 ||
        Math.abs(frame.orbitY) > 1e-4 ||
        Math.abs(frame.zoom) > 1e-5
      if (!hasInput) {
        rig.current = null
        return
      }

      let s = rig.current
      if (!s) {
        const ell = ellipsoidRef.current ?? undefined
        const carto = Cesium.Cartographic.fromCartesian(
          viewer.camera.positionWC,
          ell
        )
        s = {
          tLon: carto.longitude,
          tLat: clampVal(carto.latitude, -1.5, 1.5),
          range: clampVal(
            Math.max(carto.height, minAltitudeM) /
              Math.max(0.4, Math.sin(Math.abs(CAMERA_PITCH))),
            minRange,
            maxRange
          ),
        }
        rig.current = s
      }

      // Quick pinch directly on a landmark marker recenters the view on it —
      // "inspect this feature". Pinches elsewhere just zoom.
      if (pinchStart) {
        tryRecentroid(viewer, Cesium, bus, ellipsoidRef.current, s)
      }

      // Pinch = smooth zoom-in toward the surface; pan deltas are suppressed
      // while pinching so the gesture never drifts the view.
      const panX = frame.pinch ? 0 : frame.orbitX
      const panY = frame.pinch ? 0 : frame.orbitY
      s.tLon -= panX * PAN_RAD_PER_PX
      s.tLat = clampVal(s.tLat + panY * PAN_RAD_PER_PX, -1.5, 1.5)
      let range = s.range * Math.exp(-frame.zoom * GESTURE_ZOOM_GAIN)
      if (frame.pinch) range *= Math.exp(-PINCH_ZOOM_RATE * dt)
      if (frame.dive) range *= Math.exp(-DIVE_RATE * dt)
      if (frame.inspect) range *= Math.exp(PULLBACK_RATE * dt)
      s.range = Math.min(Math.max(range, minRange), maxRange)

      const ell = ellipsoidRef.current ?? undefined
      const target = Cesium.Cartesian3.fromRadians(s.tLon, s.tLat, 0, ell)
      viewer.camera.lookAt(
        target,
        new Cesium.HeadingPitchRange(0, CAMERA_PITCH, s.range)
      )
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      const v = viewerRef.current
      if (v) v.scene.screenSpaceCameraController.enableInputs = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bus, onExit, bodyR, minAltitudeM, minRange, maxRange])

  return null
}

function clampVal(v: number, lo: number, hi: number) {
  return Math.min(Math.max(v, lo), hi)
}

// Pinch directly on a landmark marker recenters the orbit target on it.
// Pinches over empty space/globe do nothing here — they stay pure zoom.
function tryRecentroid(
  viewer: import('cesium').Viewer,
  Cesium: typeof import('cesium'),
  bus: CameraCommandBus,
  ellipsoid: import('cesium').Ellipsoid | null,
  s: RigState | null
) {
  const p = bus.pointer
  if (!p || !s) return
  try {
    const win = new Cesium.Cartesian2(p.x * window.innerWidth, p.y * window.innerHeight)
    const picked = viewer.scene.pick(win) as
      | { id?: { position?: unknown } }
      | undefined
    const ent = picked?.id
    const posProp = ent?.position as
      | { getValue?: (t: unknown) => unknown }
      | import('cesium').Cartesian3
      | undefined
    // Entity positions may be a PositionProperty or a raw Cartesian3.
    const pos =
      posProp && typeof (posProp as { getValue?: unknown }).getValue === 'function'
        ? (posProp as { getValue: (t: unknown) => unknown }).getValue(Cesium.JulianDate.now())
        : posProp
    if (!pos || typeof (pos as import('cesium').Cartesian3).x !== 'number') return
    const carto = Cesium.Cartographic.fromCartesian(
      pos as import('cesium').Cartesian3,
      ellipsoid ?? undefined
    )
    s.tLon = carto.longitude
    s.tLat = clampVal(carto.latitude, -1.5, 1.5)
  } catch {
    /* picking is best-effort */
  }
}
