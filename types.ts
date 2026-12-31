export interface Vec2 {
  x: number
  y: number
}

// Positions are in metres relative to the burst, with +y down and +z away.
export interface Body extends Vec2 {
  z: number
  vx: number
  vy: number
  vz: number
  drag: number
}

export interface Particle extends Body {
  life: number
  maxLife: number
  size: number
  color: string
  trail: 'gold' | 'silver' | 'none'
  history?: Float32Array
  phase: number
  emission: number
}

export interface BurstResult {
  origin: Vec2
  scale: number
  particles: Particle[]
  color: string
}

export interface FireworkType {
  id: string
  name: string
  blurb: string
  accent: string
  rocketColor: string
  burstColors?: readonly string[]
  burstSound: 'boom' | 'willow' | 'crackle'
  burst: (origin: Vec2, scale: number) => BurstResult
}

// Screen position in CSS pixels and camera range in metres.
export interface BurstLight extends Vec2 {
  depth: number
  color: string
  intensity: number
}

export interface Backdrop {
  id: string
  name: string
  skylineRatio: number
  // Return false while the cached backdrop is still being built.
  draw: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    time: number,
    lights?: readonly BurstLight[],
  ) => boolean | void
}

export interface ShowDebugState {
  width: number
  height: number
  skylineTop: number
  skylineRatio: number
  rockets: number
  particles: number
  bursts: number
  launches: number
  lastBurst: { x: number; y: number; typeId: string } | null
  enabledTypeIds: string[]
  muted: boolean
  backdropId: string
}
