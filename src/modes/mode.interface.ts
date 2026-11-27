export interface ModeModule {
  id: string
  name: string
  load: () => Promise<{ default: React.ComponentType<{ bus: import('../input/CameraCommandBus').CameraCommandBus }> }>
}
