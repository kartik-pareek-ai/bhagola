import type { ModeModule } from './mode.interface'

export const MODES: ModeModule[] = [
  {
    id: 'explore',
    name: 'EXPLORE REALITY',
    load: () => import('./explore/ExploreMode').then((m) => ({ default: m.ExploreMode })),
  },
  {
    id: 'genesis',
    name: 'GENESIS SANDBOX',
    load: () => import('./genesis/GenesisMode').then((m) => ({ default: m.GenesisMode })),
  },
]

export const DEFAULT_MODE = MODES[0].id
