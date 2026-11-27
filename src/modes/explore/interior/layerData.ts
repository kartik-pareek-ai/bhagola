// Interior layer models — values follow published planetary interior models
// (PREM for Earth; Khan et al. / STEPHENS-style models for Mars, Venus, Mercury;
// Guillot-style models for gas/ice giants; standard solar model for the Sun).
// Temperatures/pressures are central estimates, not directly measured.

export interface LayerData {
  id: string
  name: string
  innerFrac: number // fraction of body radius
  outerFrac: number
  tempK: [number, number] // approximate range
  pressureGPa: number // representative central value
  composition: string
  color: string
  emissive: string
  note: string
}

export interface BodyInterior {
  id: string
  name: string
  radiusKm: number
  layers: LayerData[]
  surfaceTempK: number
  surfaceGravity: number // m/s^2
  axialTiltDeg: number
}

export const BODY_INTERIORS: Record<string, BodyInterior> = {
  earth: {
    id: 'earth', name: 'Earth', radiusKm: 6371, surfaceTempK: 288, surfaceGravity: 9.81, axialTiltDeg: 23.44,
    layers: [
      { id: 'ic', name: 'Inner Core', innerFrac: 0, outerFrac: 0.192, tempK: [5200, 5700], pressureGPa: 330, composition: 'Fe ~85%, Ni ~5%, S/Si ~10%', color: '#e8c98f', emissive: '#ff9a3c', note: 'Solid iron-nickel sphere; grows ~1 mm/yr.' },
      { id: 'oc', name: 'Outer Core', innerFrac: 0.192, outerFrac: 0.546, tempK: [4000, 5200], pressureGPa: 230, composition: 'Liquid Fe-Ni-S alloy', color: '#c97b3d', emissive: '#ff6a2a', note: 'Convecting liquid iron generates the magnetic field.' },
      { id: 'mantle', name: 'Mantle', innerFrac: 0.546, outerFrac: 0.994, tempK: [500, 4000], pressureGPa: 80, composition: 'Mg-Fe silicate perovskite', color: '#8a4a3a', emissive: '#5a2418', note: 'Solid-state convection drives plate tectonics.' },
      { id: 'crust', name: 'Crust', innerFrac: 0.994, outerFrac: 1.0, tempK: [250, 1600], pressureGPa: 0.05, composition: 'Si-Al-O silicates', color: '#4a7a5a', emissive: '#1a3a2a', note: 'Oceanic ~7 km, continental ~30-70 km thick.' },
    ],
  },
  mars: {
    id: 'mars', name: 'Mars', radiusKm: 3389.5, surfaceTempK: 210, surfaceGravity: 3.71, axialTiltDeg: 25.19,
    layers: [
      { id: 'ic', name: 'Inner Core', innerFrac: 0, outerFrac: 0.2, tempK: [1900, 2400], pressureGPa: 40, composition: 'Fe-S alloy (possibly solid)', color: '#d8a05a', emissive: '#c06020', note: 'Small metallic core; InSight suggests liquid outer portion.' },
      { id: 'oc', name: 'Outer Core', innerFrac: 0.2, outerFrac: 0.5, tempK: [1700, 2100], pressureGPa: 25, composition: 'Liquid Fe-S', color: '#b07040', emissive: '#8a3a18', note: 'Liquid iron-sulfur layer.' },
      { id: 'mantle', name: 'Mantle', innerFrac: 0.5, outerFrac: 0.97, tempK: [1400, 1900], pressureGPa: 12, composition: 'Mg-Fe silicates (olivine)', color: '#9a5a42', emissive: '#4a2010', note: 'Thicker relative to radius than Earth\'s.' },
      { id: 'crust', name: 'Crust', innerFrac: 0.97, outerFrac: 1.0, tempK: [150, 300], pressureGPa: 0.02, composition: 'Basalt + hematite dust', color: '#b5533c', emissive: '#301008', note: '~50 km average; holds the Valles Marineris.' },
    ],
  },
  venus: {
    id: 'venus', name: 'Venus', radiusKm: 6051.8, surfaceTempK: 737, surfaceGravity: 8.87, axialTiltDeg: 177.4,
    layers: [
      { id: 'ic', name: 'Inner Core', innerFrac: 0, outerFrac: 0.25, tempK: [4000, 5000], pressureGPa: 200, composition: 'Fe-Ni', color: '#e8c98f', emissive: '#ff8a30', note: 'Estimated solid inner core (~1300 km radius).' },
      { id: 'oc', name: 'Outer Core', innerFrac: 0.25, outerFrac: 0.48, tempK: [3000, 4500], pressureGPa: 140, composition: 'Liquid Fe-Ni', color: '#c97b3d', emissive: '#e05018', note: 'Slow or absent dynamo — no intrinsic magnetic field.' },
      { id: 'mantle', name: 'Mantle', innerFrac: 0.48, outerFrac: 0.99, tempK: [1400, 3500], pressureGPa: 60, composition: 'Mg-Fe silicates', color: '#a05a48', emissive: '#38140c', note: 'Stagnant-lid convection; episodic resurfacing.' },
      { id: 'crust', name: 'Crust', innerFrac: 0.99, outerFrac: 1.0, tempK: [700, 800], pressureGPa: 0.1, composition: 'Basaltic rock', color: '#d9a45b', emissive: '#503018', note: '~30 km thick; surface ~460°C.' },
    ],
  },
  mercury: {
    id: 'mercury', name: 'Mercury', radiusKm: 2439.7, surfaceTempK: 440, surfaceGravity: 3.7, axialTiltDeg: 0.03,
    layers: [
      { id: 'core', name: 'Metallic Core', innerFrac: 0, outerFrac: 0.83, tempK: [1700, 1900], pressureGPa: 35, composition: 'Fe-Ni (+S)', color: '#d8a05a', emissive: '#b05018', note: 'Enormous — ~85% of radius; partially molten.' },
      { id: 'mantle', name: 'Mantle', innerFrac: 0.83, outerFrac: 0.97, tempK: [1200, 1700], pressureGPa: 8, composition: 'Mg silicates', color: '#8a6248', emissive: '#2a1008', note: 'Thin (~350 km) silicate mantle.' },
      { id: 'crust', name: 'Crust', innerFrac: 0.97, outerFrac: 1.0, tempK: [100, 700], pressureGPa: 0.01, composition: 'Silicate + graphite?', color: '#8a8378', emissive: '#181410', note: '~100-300 km; heavily cratered.' },
    ],
  },
  jupiter: {
    id: 'jupiter', name: 'Jupiter', radiusKm: 69911, surfaceTempK: 165, surfaceGravity: 24.79, axialTiltDeg: 3.13,
    layers: [
      { id: 'core', name: 'Rocky/Icy Core', innerFrac: 0, outerFrac: 0.15, tempK: [20000, 40000], pressureGPa: 4000, composition: 'Rock + ices (H₂O, NH₃, CH₄)', color: '#8a5a9a', emissive: '#5a2080', note: '~10-20 Earth masses of heavy elements.' },
      { id: 'metallic', name: 'Metallic Hydrogen', innerFrac: 0.15, outerFrac: 0.78, tempK: [6000, 20000], pressureGPa: 2000, composition: 'Liquid metallic H', color: '#b07030', emissive: '#703008', note: 'Degenerate liquid H; source of Jupiter\'s magnetosphere.' },
      { id: 'molecular', name: 'Molecular Hydrogen', innerFrac: 0.78, outerFrac: 1.0, tempK: [150, 6000], pressureGPa: 10, composition: 'H₂ + He (~10%)', color: '#c8a06a', emissive: '#402808', note: 'Gas envelope; no solid surface — bands & storms.' },
    ],
  },
  saturn: {
    id: 'saturn', name: 'Saturn', radiusKm: 58232, surfaceTempK: 134, surfaceGravity: 10.44, axialTiltDeg: 26.73,
    layers: [
      { id: 'core', name: 'Rocky/Icy Core', innerFrac: 0, outerFrac: 0.18, tempK: [15000, 30000], pressureGPa: 1500, composition: 'Rock + ices', color: '#8a5a9a', emissive: '#502078', note: '~15-18 Earth masses of heavy elements.' },
      { id: 'metallic', name: 'Metallic Hydrogen', innerFrac: 0.18, outerFrac: 0.6, tempK: [5000, 15000], pressureGPa: 900, composition: 'Liquid metallic H + He rain', color: '#b89050', emissive: '#603808', note: 'He separates and rains toward core.' },
      { id: 'molecular', name: 'Molecular Hydrogen', innerFrac: 0.6, outerFrac: 1.0, tempK: [130, 5000], pressureGPa: 5, composition: 'H₂ + He', color: '#d9c08a', emissive: '#403008', note: 'Least dense planet — would float in water.' },
    ],
  },
  uranus: {
    id: 'uranus', name: 'Uranus', radiusKm: 25362, surfaceTempK: 76, surfaceGravity: 8.87, axialTiltDeg: 97.77,
    layers: [
      { id: 'core', name: 'Rocky Core', innerFrac: 0, outerFrac: 0.2, tempK: [8000, 12000], pressureGPa: 600, composition: 'Rock + heavy elements', color: '#5a6a8a', emissive: '#1a2850', note: 'Small rocky center (~5 Earth masses).' },
      { id: 'ice', name: 'Icy Mantle', innerFrac: 0.2, outerFrac: 0.9, tempK: [2000, 7000], pressureGPa: 300, composition: 'H₂O, NH₃, CH₄ ices (ionic)', color: '#4a8a96', emissive: '#0a3838', note: '"Ice" is superionic fluid, not solid.' },
      { id: 'atmo', name: 'H-He Atmosphere', innerFrac: 0.9, outerFrac: 1.0, tempK: [50, 2000], pressureGPa: 1, composition: 'H₂ + He + CH₄', color: '#7fc4c9', emissive: '#0a2a30', note: 'Methane absorbs red → blue-green hue.' },
    ],
  },
  neptune: {
    id: 'neptune', name: 'Neptune', radiusKm: 24622, surfaceTempK: 72, surfaceGravity: 11.15, axialTiltDeg: 28.32,
    layers: [
      { id: 'core', name: 'Rocky Core', innerFrac: 0, outerFrac: 0.2, tempK: [8000, 12000], pressureGPa: 600, composition: 'Rock + heavy elements', color: '#4a5a8a', emissive: '#141a40', note: 'Rocky center (~1.2 Earth masses).' },
      { id: 'ice', name: 'Icy Mantle', innerFrac: 0.2, outerFrac: 0.9, tempK: [2500, 7000], pressureGPa: 300, composition: 'H₂O, NH₃, CH₄ ices', color: '#3a5fd9', emissive: '#0a1a60', note: 'Superionic ice mantle; deepest winds originate here.' },
      { id: 'atmo', name: 'H-He Atmosphere', innerFrac: 0.9, outerFrac: 1.0, tempK: [50, 2000], pressureGPa: 1, composition: 'H₂ + He + CH₄', color: '#3a5fd9', emissive: '#081040', note: 'Dark storms & supersonic winds ~2100 km/h.' },
    ],
  },
  sun: {
    id: 'sun', name: 'Sun', radiusKm: 696340, surfaceTempK: 5778, surfaceGravity: 274, axialTiltDeg: 7.25,
    layers: [
      { id: 'core', name: 'Fusion Core', innerFrac: 0, outerFrac: 0.25, tempK: [13000000, 15700000], pressureGPa: 23000000, composition: 'H ~34%, He ~64% (ionized)', color: '#fff3c0', emissive: '#ffd23c', note: 'Proton-proton chain fuses ~600M tonnes H/s.' },
      { id: 'radiative', name: 'Radiative Zone', innerFrac: 0.25, outerFrac: 0.7, tempK: [2000000, 13000000], pressureGPa: 1000000, composition: 'Ionized H/He plasma', color: '#ffe9a0', emissive: '#ffae30', note: 'Energy diffuses outward as gamma rays over ~170k yrs.' },
      { id: 'convective', name: 'Convective Zone', innerFrac: 0.7, outerFrac: 0.98, tempK: [5000, 2000000], pressureGPa: 10000, composition: 'H/He plasma convection cells', color: '#ffb35c', emissive: '#ff7020', note: 'Boiling plasma cells drive sunspots & granulation.' },
      { id: 'photosphere', name: 'Photosphere', innerFrac: 0.98, outerFrac: 1.0, tempK: [4000, 6000], pressureGPa: 0.001, composition: 'Neutral H atoms', color: '#ffdf8a', emissive: '#ffbf40', note: 'Visible "surface" — light escapes here.' },
    ],
  },
  pluto: {
    id: 'pluto', name: 'Pluto', radiusKm: 1188.3, surfaceTempK: 44, surfaceGravity: 0.62, axialTiltDeg: 122.53,
    layers: [
      { id: 'ic', name: 'Rocky Core', innerFrac: 0, outerFrac: 0.4, tempK: [1500, 2500], pressureGPa: 15, composition: 'Rock + Fe-Ni', color: '#8a6a50', emissive: '#2a1408', note: 'Partially differentiated silicate/metal core.' },
      { id: 'ice', name: 'Water-Ice Mantle', innerFrac: 0.4, outerFrac: 0.85, tempK: [200, 900], pressureGPa: 1, composition: 'H₂O ice + NH₃', color: '#5a7a9a', emissive: '#081828', note: 'Possible ammonia-water ocean at depth.' },
      { id: 'shell', name: 'N₂ Ice Shell', innerFrac: 0.85, outerFrac: 1.0, tempK: [30, 60], pressureGPa: 0.001, composition: 'N₂, CH₄, CO ices', color: '#b08a68', emissive: '#301808', note: 'Heart-shaped Sputnik Planitia is a nitrogen-ice basin.' },
    ],
  },
}

export function getBodyInterior(id: string): BodyInterior | undefined {
  return BODY_INTERIORS[id]
}

// Find which layer contains a given radial fraction
export function layerAtFraction(body: BodyInterior, frac: number): LayerData | undefined {
  return body.layers.find((l) => frac >= l.innerFrac && frac < l.outerFrac) ?? body.layers[body.layers.length - 1]
}

export function formatPressure(gpa: number): string {
  if (gpa >= 1e6) return `~${(gpa / 1e6).toPrecision(2)}×10⁶ GPa`
  if (gpa >= 1e3) return `~${(gpa / 1e3).toPrecision(2)}×10³ GPa`
  if (gpa >= 1) return `~${gpa.toPrecision(3)} GPa`
  return `~${(gpa * 1000).toPrecision(3)} MPa`
}
