import * as THREE from 'three'
import type { PlanetData } from '../../../data/planetData'
import { NOISE_GLSL, PLANET_VERT } from './noise'

export interface SurfaceUniforms {
  uColorA: { value: THREE.Color }
  uColorB: { value: THREE.Color }
  uColorC: { value: THREE.Color }
  uScale: { value: number }
  uBands: { value: number }
  uEmissive: { value: number }
  uEmissiveColor: { value: THREE.Color }
  uMap: { value: THREE.Texture | null }
  uNightMap: { value: THREE.Texture | null }
  uUseMap: { value: number }
  uHasNight: { value: number }
  uNightStrength: { value: number }
  uIceSheen: { value: number }
}

export function createPlanetSurfaceMaterial(data: PlanetData): {
  material: THREE.ShaderMaterial
  uniforms: SurfaceUniforms
} {
  const isGasGiant = data.radiusKm > 20000
  const uniforms: SurfaceUniforms = {
    uColorA: { value: new THREE.Color(data.palette[0]) },
    uColorB: { value: new THREE.Color(data.palette[1]) },
    uColorC: { value: new THREE.Color(data.palette[2]) },
    uScale: { value: isGasGiant ? 5.0 : 3.2 },
    uBands: { value: isGasGiant ? 1.0 : 0.0 },
    uEmissive: { value: data.emissive ?? 0 },
    uEmissiveColor: { value: new THREE.Color(data.palette[1]) },
    uMap: { value: null },
    uNightMap: { value: null },
    uUseMap: { value: 0 },
    uHasNight: { value: 0 },
    uNightStrength: { value: 1.4 },
    uIceSheen: { value: data.iceSheen ?? 0 },
  }

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as { [uniform: string]: THREE.IUniform },
    vertexShader: PLANET_VERT,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocal;
      varying vec2 vUv;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorC;
      uniform float uScale;
      uniform float uBands;
      uniform float uEmissive;
      uniform vec3 uEmissiveColor;
      uniform sampler2D uMap;
      uniform sampler2D uNightMap;
      uniform float uUseMap;
      uniform float uHasNight;
      uniform float uNightStrength;
      uniform float uIceSheen;
      ${NOISE_GLSL}
      void main() {
        #include <clipping_planes_fragment>
        vec3 n = normalize(vNormal);
        float h = fbm(vLocal * uScale);
        vec3 col = mix(uColorA, uColorB, smoothstep(0.3, 0.72, h));
        col = mix(col, uColorC, smoothstep(0.68, 0.95, fbm(vLocal * uScale * 3.1)));
        if (uBands > 0.5) {
          float band = sin(vLocal.y * 14.0 + fbm(vLocal * 2.0) * 4.0) * 0.5 + 0.5;
          col = mix(col, uColorC, band * 0.35);
        }
        // NASA equirectangular surface map overrides the procedural palette
        if (uUseMap > 0.5) {
          col = texture2D(uMap, vUv).rgb;
        }
        // Icy limb frost — cool brightening toward the silhouette (Pluto).
        if (uIceSheen > 0.001) {
          float limb = pow(1.0 - abs(dot(n, normalize(cameraPosition - vWorldPos))), 2.2);
          col += vec3(0.10, 0.16, 0.28) * limb * uIceSheen;
        }
        vec3 sunDir = normalize(-vWorldPos);
        float diff = max(dot(n, sunDir), 0.0);
        vec3 ambient = vec3(0.05, 0.06, 0.09);
        vec3 lit = col * (ambient + diff * vec3(1.15, 1.1, 1.0));
        vec3 v = normalize(cameraPosition - vWorldPos);
        vec3 hv = normalize(sunDir + v);
        lit += pow(max(dot(n, hv), 0.0), 28.0) * 0.18 * diff * vec3(1.0, 0.98, 0.9);
        float night = 1.0 - smoothstep(0.0, 0.25, diff);
        if (uHasNight > 0.5) {
          // Earth night-lights texture on the dark side
          lit += texture2D(uNightMap, vUv).rgb * night * uNightStrength;
        } else {
          lit += uEmissiveColor * uEmissive * night;
        }
        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  })

  return { material, uniforms }
}

export function createAtmosphereMaterial(color: string, intensity: number) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
    },
    vertexShader: /* glsl */ `
      #include <clipping_planes_pars_vertex>
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        #include <clipping_planes_vertex>
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      uniform vec3 uColor;
      uniform float uIntensity;
      void main() {
        #include <clipping_planes_fragment>
        vec3 V = normalize(cameraPosition - vWorldPos);
        float rim = pow(1.0 - abs(dot(normalize(vNormal), V)), 2.2);
        float sunFacing = 0.35 + 0.65 * max(dot(normalize(vNormal), normalize(-vWorldPos)), 0.0);
        gl_FragColor = vec4(uColor * rim * uIntensity * sunFacing * 1.6, rim * uIntensity);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
}

export function createCoronaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#ffb35c') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uColor;
      ${NOISE_GLSL}
      void main() {
        vec2 c = vUv - 0.5;
        float r = length(c) * 2.0;
        float n = fbm(vec3(vUv * 5.0, uTime * 0.12));
        float a = smoothstep(1.0, 0.0, r) * (0.45 + 0.55 * n);
        a *= smoothstep(0.0, 0.12, r);
        gl_FragColor = vec4(uColor * a * 2.2, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })
}

export function createRingMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColorA: { value: new THREE.Color('#d9c9a0') },
      uColorB: { value: new THREE.Color('#8a7a5c') },
    },
    vertexShader: /* glsl */ `
      #include <clipping_planes_pars_vertex>
      varying vec3 vPos;
      void main() {
        #include <clipping_planes_vertex>
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      varying vec3 vPos;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      ${NOISE_GLSL}
      void main() {
        #include <clipping_planes_fragment>
        float r = length(vPos.xy);
        float bands = fbm(vec3(cos(atan(vPos.y, vPos.x)) * 3.0, sin(atan(vPos.y, vPos.x)) * 3.0, r * 1.4));
        float gap = smoothstep(0.48, 0.52, abs(r - 9.2));
        float alpha = (0.25 + 0.75 * bands) * (1.0 - gap);
        vec3 col = mix(uColorB, uColorA, bands);
        gl_FragColor = vec4(col, alpha * 0.85);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
}
