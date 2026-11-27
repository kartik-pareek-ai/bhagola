import { useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'

const LOOP_SECONDS = 26

const smooth01 = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

// ---------------------------------------------------------------------------
// Shared atmosphere shell — fresnel rim, color-configurable
// ---------------------------------------------------------------------------

function Atmosphere({
  radius,
  colorA = '#38bdf8',
  colorB = '#1d4ed8',
  intensity = 1.35,
}: {
  radius: number
  colorA?: string
  colorB?: string
  intensity?: number
}) {
  const mat = useRef<THREE.ShaderMaterial>(null)
  useFrame((_, dt) => {
    if (mat.current) mat.current.uniforms.uTime.value += dt
  })
  return (
    <mesh scale={1.16} renderOrder={5}>
      <sphereGeometry args={[radius, 48, 48]} />
      <shaderMaterial
        ref={mat}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.BackSide}
        uniforms={{
          uColorA: { value: new THREE.Color(colorA) },
          uColorB: { value: new THREE.Color(colorB) },
          uIntensity: { value: intensity },
          uTime: { value: 0 },
        }}
        vertexShader={/* glsl */ `
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vView = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `}
        fragmentShader={/* glsl */ `
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          uniform float uIntensity;
          uniform float uTime;
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.6);
            float shimmer = 0.9 + 0.1 * sin(uTime * 0.7 + vNormal.y * 6.0);
            vec3 col = mix(uColorA, uColorB, rim);
            gl_FragColor = vec4(col * rim * uIntensity * shimmer, rim * 0.85);
          }
        `}
      />
    </mesh>
  )
}

// ---------------------------------------------------------------------------
// Stage 1+2 hero: Earth (origin) with clouds, atmosphere, and orbiting Moon
// ---------------------------------------------------------------------------

const MOON_ORBIT_R = 4.6

function EarthSystem() {
  const earth = useRef<THREE.Group>(null)
  const clouds = useRef<THREE.Mesh>(null)
  const moon = useRef<THREE.Mesh>(null)
  const moonOrbit = useRef<THREE.Group>(null)
  const [day, cloudTex, moonTex] = useTexture([
    '/textures/earth_day_4096.jpg',
    '/textures/earth_clouds_1024.png',
    '/textures/moon_2k.jpg',
  ])
  day.colorSpace = THREE.SRGBColorSpace
  cloudTex.colorSpace = THREE.SRGBColorSpace
  moonTex.colorSpace = THREE.SRGBColorSpace

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    if (earth.current) earth.current.rotation.y += dt * 0.06
    if (clouds.current) clouds.current.rotation.y += dt * 0.085
    if (moonOrbit.current) moonOrbit.current.rotation.y = t * 0.55
    // Gentle orbital bob so the moon never looks glued to a rail
    if (moon.current) moon.current.position.y = Math.sin(t * 0.9) * 0.25
  })

  return (
    <group>
      {/* Earth */}
      <group ref={earth}>
        <mesh>
          <sphereGeometry args={[1.9, 64, 64]} />
          <meshStandardMaterial
            map={day}
            roughness={0.85}
            metalness={0}
            emissiveMap={day}
            emissive={new THREE.Color('#1a2f52')}
            emissiveIntensity={0.5}
          />
        </mesh>
        <mesh ref={clouds} scale={1.012}>
          <sphereGeometry args={[1.9, 48, 48]} />
          <meshStandardMaterial
            map={cloudTex}
            transparent
            opacity={0.55}
            depthWrite={false}
            roughness={1}
          />
        </mesh>
        <Atmosphere radius={1.9} />
      </group>

      {/* Moon orbit path + moon */}
      <group ref={moonOrbit} rotation={[0.32, 0, 0.12]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[MOON_ORBIT_R - 0.015, MOON_ORBIT_R + 0.015, 128]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.14} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={moon} position={[MOON_ORBIT_R, 0, 0]}>
          <sphereGeometry args={[0.42, 32, 32]} />
          <meshStandardMaterial map={moonTex} roughness={0.95} metalness={0} />
        </mesh>
      </group>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Stage 4: miniature solar system — glowing sun + six orbiting planets
// ---------------------------------------------------------------------------

const MINI_POS = new THREE.Vector3(13, -3, -38)

interface MiniPlanet {
  orbit: number
  size: number
  color: string
  speed: number
  phase: number
}

const MINI_PLANETS: MiniPlanet[] = [
  { orbit: 2.6, size: 0.13, color: '#9aa3ad', speed: 1.6, phase: 0 },
  { orbit: 3.6, size: 0.19, color: '#d8b98a', speed: 1.15, phase: 2.1 },
  { orbit: 4.8, size: 0.28, color: '#4f8ff7', speed: 0.85, phase: 4.0 },
  { orbit: 6.4, size: 0.22, color: '#c1440e', speed: 0.6, phase: 1.2 },
  { orbit: 8.2, size: 0.38, color: '#d8a24a', speed: 0.38, phase: 5.3 },
  { orbit: 10.0, size: 0.24, color: '#7dd3fc', speed: 0.26, phase: 3.4 },
]

function MiniPlanetMesh({ p }: { p: MiniPlanet }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const a = p.phase + t * p.speed
    if (ref.current) {
      ref.current.position.set(
        Math.cos(a) * p.orbit,
        Math.sin(t * 0.5 + p.phase) * 0.15,
        Math.sin(a) * p.orbit
      )
    }
  })
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[p.size, 20, 20]} />
      <meshStandardMaterial color={p.color} roughness={0.7} metalness={0.1} />
    </mesh>
  )
}

function MiniSolarSystem() {
  const group = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.05
  })
  return (
    <group position={MINI_POS} ref={group}>
      {/* Sun */}
      <mesh>
        <sphereGeometry args={[1.35, 48, 48]} />
        <meshBasicMaterial color="#ffdf8a" />
      </mesh>
      <Atmosphere radius={1.35} colorA="#ffd269" colorB="#ff7a1a" intensity={1.1} />
      {/* Orbit rings */}
      {MINI_PLANETS.map((p) => (
        <mesh key={p.orbit} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[p.orbit - 0.02, p.orbit + 0.02, 96]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.12} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {MINI_PLANETS.map((p) => (
        <MiniPlanetMesh key={p.phase} p={p} />
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Galaxy skybox + red-violet nebula + two parallax star shells
// ---------------------------------------------------------------------------

function GalaxySky() {
  const tex = useTexture('/textures/milkyway_2k.jpg')
  tex.colorSpace = THREE.SRGBColorSpace
  return (
    <mesh>
      <sphereGeometry args={[90, 48, 48]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} fog={false} />
    </mesh>
  )
}

const NEBULA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const NEBULA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
  void main() {
    vec2 c = vUv - 0.5;
    float r = length(c) * 2.0;
    float n = fbm(vUv * 3.0 + vec2(uTime * 0.015, -uTime * 0.01));
    float body = smoothstep(1.0, 0.15, r) * smoothstep(0.05, 0.55, n);
    vec3 deep = vec3(0.28, 0.03, 0.18);
    vec3 mid  = vec3(0.55, 0.10, 0.45);
    vec3 hot  = vec3(0.75, 0.35, 0.85);
    vec3 col = mix(deep, mid, smoothstep(0.2, 0.7, n));
    col = mix(col, hot, smoothstep(0.75, 1.0, n) * (1.0 - r));
    float alpha = body * uOpacity;
    gl_FragColor = vec4(col * alpha * 1.6, alpha);
  }
`

function Nebula() {
  const mesh = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.ShaderMaterial>(null)
  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (mesh.current) mesh.current.quaternion.copy(state.camera.quaternion)
    if (mat.current) {
      mat.current.uniforms.uTime.value = t
      mat.current.uniforms.uOpacity.value = smooth01((t - 0.3) / 1.8) * 0.7
    }
  })
  return (
    <mesh ref={mesh} position={[-18, 6, -48]}>
      <planeGeometry args={[34, 20]} />
      <shaderMaterial
        ref={mat}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexShader={NEBULA_VERT}
        fragmentShader={NEBULA_FRAG}
        uniforms={{ uTime: { value: 0 }, uOpacity: { value: 0 } }}
      />
    </mesh>
  )
}

interface StarShellProps {
  count: number
  rMin: number
  rMax: number
  size: number
  speed: number
  tint: number
}

function StarShell({ count, rMin, rMax, size, speed, tint }: StarShellProps) {
  const ref = useRef<THREE.Points>(null)
  const { positions, colors } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const r = rMin + Math.random() * (rMax - rMin)
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      positions[i * 3 + 2] = r * Math.cos(phi)
      const warm = Math.random()
      c.setHSL(warm < 0.15 ? 0.08 : 0.58, warm < 0.15 ? 0.5 : 0.25, 0.75 + Math.random() * 0.25)
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }
    return { positions, colors }
  }, [count, rMin, rMax])

  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * speed
  })

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={size}
        vertexColors
        transparent
        opacity={tint}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

// ---------------------------------------------------------------------------
// Cinematic tour camera — closed Catmull-Rom path, ~26s seamless loop
// ---------------------------------------------------------------------------

// Keyframes: [camera position, look-at target] pairs around the loop.
const TOUR_KEYS: { pos: [number, number, number]; look: [number, number, number] }[] = [
  // Stage 1 — Earth close-up
  { pos: [3.6, 0.4, 5.4], look: [0, 0, 0] },
  // Stage 2 — pull back, Earth + Moon
  { pos: [6.8, 2.2, 9.5], look: [0, 0.3, 0] },
  // Stage 3 — wide sweep toward galaxy / nebula panorama
  { pos: [11, 5.5, 7], look: [-4, 1.5, -14] },
  { pos: [-12, 6.5, -12], look: [-14, 4, -40] },
  // Stage 4 — miniature solar system reveal
  { pos: [9, 3, -25], look: [13, -3, -38] },
  // Stage 5 — swing back, zoom into Earth to close the loop
  { pos: [4.5, 0.6, -2], look: [0, 0, -8] },
]

function TourCamera() {
  const { camera, pointer } = useThree()
  const posCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        TOUR_KEYS.map((k) => new THREE.Vector3(...k.pos)),
        true,
        'centripetal',
        0.5
      ),
    []
  )
  const lookCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        TOUR_KEYS.map((k) => new THREE.Vector3(...k.look)),
        true,
        'centripetal',
        0.5
      ),
    []
  )
  const smooth = useRef({ x: 0, y: 0 })
  const tmpPos = useMemo(() => new THREE.Vector3(), [])
  const tmpLook = useMemo(() => new THREE.Vector3(), [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const u = (t % LOOP_SECONDS) / LOOP_SECONDS
    posCurve.getPointAt(u, tmpPos)
    lookCurve.getPointAt(u, tmpLook)

    // Gentle mouse parallax on top of the tour path
    const s = smooth.current
    s.x += (pointer.x - s.x) * 0.03
    s.y += (pointer.y - s.y) * 0.03
    tmpPos.x += s.x * 0.9
    tmpPos.y += -s.y * 0.55
    tmpLook.x += s.x * 0.35
    tmpLook.y += -s.y * 0.2

    camera.position.copy(tmpPos)
    camera.lookAt(tmpLook)
  })
  return null
}

function SceneContents() {
  return (
    <>
      <color attach="background" args={['#03060c']} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[-6, 4, 6]} intensity={3.0} color="#fff4e0" />
      <directionalLight position={[5, -2, -4]} intensity={0.7} color="#7dd3fc" />
      <GalaxySky />
      <Nebula />
      <StarShell count={900} rMin={34} rMax={60} size={0.22} speed={0.004} tint={0.9} />
      <StarShell count={500} rMin={60} rMax={88} size={0.34} speed={-0.0025} tint={0.75} />
      <EarthSystem />
      <MiniSolarSystem />
      <TourCamera />
    </>
  )
}

export function LaunchpadScene() {
  return (
    <div className="absolute inset-0">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [3.6, 0.4, 5.4], fov: 42, near: 0.1, far: 200 }}
        gl={{
          antialias: true,
          alpha: false,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
          toneMappingExposure: 1.3,
        }}
      >
        <SceneContents />
      </Canvas>
    </div>
  )
}
