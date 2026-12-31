// Shared atmosphere in CSS pixel coordinates. Speeds are in metres per second.
export const WIND = 2.1
export const PIXELS_PER_METRE = 5.2

export function sceneScale(width: number, height: number): number {
  return Math.max(0.56, Math.min(width / 680, height / 820, 1.45))
}

export interface AirParcel {
  x: number
  y: number
  seed: number
  vx: number
  vy: number
}

export function createAirParcel(x: number, y: number, seed: number): AirParcel {
  return { x, y, seed: seed >>> 0 || 1, vx: 0, vy: 0 }
}

// Independent, reproducible unit-variance kicks. Changing the number of
// fireworks must never perturb the clouds' random streams.
function kick(p: AirParcel): number {
  let n = p.seed
  n ^= n << 13
  n ^= n >>> 17
  n ^= n << 5
  p.seed = n >>> 0
  return (p.seed / 2147483648 - 1) * Math.sqrt(3)
}

export function advectAir(
  p: AirParcel, time: number, dt: number, width: number, height: number, diffusion = 1,
): void {
  if (dt <= 0) return
  const ppm = PIXELS_PER_METRE * sceneScale(width, height)
  const steps = Math.max(1, Math.round(dt * 120))
  const h = dt / steps
  // Langevin dynamics. Brownian kicks drive velocity, with 0.6 s relaxation
  // so wisps drift smoothly. Variance stays constant when the step changes.
  const damping = Math.exp(-h / 0.6)
  const noise = 0.65 * diffusion * Math.sqrt(1 - damping * damping)
  for (let i = 0; i < steps; i++) {
    const t = time - dt + (i + 0.5) * h
    // Curl of two moving sinusoidal stream functions: divergence-free eddies
    // superimposed on a prevailing breeze, shared by nearby parcels.
    const x = (p.x / ppm - WIND * t) * 0.032
    const y = p.y / ppm * 0.032
    const u = WIND + 0.66 * Math.sin(x) * Math.cos(y + t * 0.12)
      + 0.37 * Math.sin(3 * x + t * 0.29) * Math.cos(3 * y)
    const v = -0.66 * Math.cos(x) * Math.sin(y + t * 0.12)
      - 0.37 * Math.cos(3 * x + t * 0.29) * Math.sin(3 * y)
    p.vx = p.vx * damping + kick(p) * noise
    p.vy = p.vy * damping + kick(p) * noise
    p.x += (u + p.vx) * h * ppm
    p.y += (v + p.vy) * h * ppm
  }
}
