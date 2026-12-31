import { WIND } from './air'
import { rand } from './math'
import type { Body, Particle } from './types'

export const STEP = 1 / 120
export const GRAVITY = 9.81
export const CAMERA_DISTANCE = 280
export const HISTORY_INTERVAL = 4 // one sample every four simulation ticks

// Air-relative quadratic drag, k = rho * Cd * area / (2 * mass).
// Split gravity across the exact drag-only velocity update to avoid overshoot.
export function integrate(body: Body, dt: number): void {
  const { vx, vy, vz } = body
  const u = vx - WIND
  const v = vy + GRAVITY * dt * 0.5
  const drag = 1 / (1 + dt * body.drag * Math.sqrt(u * u + v * v + vz * vz))
  body.vx = WIND + u * drag
  body.vy = v * drag + GRAVITY * dt * 0.5
  body.vz = vz * drag
  body.x += (vx + body.vx) * 0.5 * dt
  body.y += (vy + body.vy) * 0.5 * dt
  body.z += (vz + body.vz) * 0.5 * dt
}

// Solve vertical flight backwards from a break just before apogee.
// The shell moves with the crosswind, so its air-relative ascent is vertical.
const SHELL_DRAG = 0.006
const OMEGA = Math.sqrt(GRAVITY * SHELL_DRAG)
export const BREAK_SPEED = 4
const BREAK_ANGLE = Math.atan(BREAK_SPEED * SHELL_DRAG / OMEGA)
const BREAK_COS = Math.cos(BREAK_ANGLE)

export function ascentTime(height: number): number {
  return (Math.acos(BREAK_COS * Math.exp(-height * SHELL_DRAG)) - BREAK_ANGLE) / OMEGA
}

export function belowBurst(secondsLeft: number): number {
  return Math.log(BREAK_COS / Math.cos(BREAK_ANGLE + secondsLeft * OMEGA)) / SHELL_DRAG
}

interface Layer {
  count: number
  speed: number
  spread: number
  drag: number
  life: [number, number]
  size: number
  color: string
  trail?: Particle['trail']
}

// Equal-area latitude bands with a jittered golden-angle spiral. Tilt the
// sphere to keep the poles and the projected near and far stars from lining up.
export function stars(layer: Layer): Particle[] {
  const particles: Particle[] = []
  const spin = rand(0, 2 * Math.PI)
  const tilt = rand(0, Math.PI)
  const c = Math.cos(tilt)
  const s = Math.sin(tilt)
  for (let i = 0; i < layer.count; i++) {
    const h = 2 * (i + Math.random()) / layer.count - 1
    const phi = spin + i * 2.39996323 + rand(-0.13, 0.13)
    const speed = layer.speed * rand(1 - layer.spread, 1 + layer.spread)
    const ring = Math.sqrt(1 - h * h)
    const y = ring * Math.sin(phi)
    const life = rand(...layer.life)
    particles.push({
      x: 0, y: 0, z: 0,
      vx: WIND + speed * ring * Math.cos(phi),
      vy: speed * (y * c - h * s) - BREAK_SPEED,
      vz: speed * (y * s + h * c),
      drag: layer.drag * rand(0.91, 1.09),
      life, maxLife: life,
      size: layer.size * rand(0.75, 1.22),
      color: layer.color,
      trail: layer.trail ?? 'none',
      history: layer.trail ? new Float32Array(layer.trail === 'gold' ? 80 : 40) : undefined,
      phase: rand(0, 2 * Math.PI),
      emission: Math.random(),
    })
  }
  return particles
}
