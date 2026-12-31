import { updateLight } from './lighting'
import { PIXELS_PER_METRE, WIND } from './air'
import { rand } from './math'
import { ascentTime, belowBurst, BREAK_SPEED, CAMERA_DISTANCE, HISTORY_INTERVAL, integrate, STEP } from './shared'
import type { Body, BurstLight, FireworkType, Particle, Vec2 } from './types'

// Speed up only the flight to the break. Burn times run in real seconds.
const ASCENT_RATE = 3.8
const MAX_EMBERS = 5200

export interface Shell {
  origin: Vec2
  type: FireworkType
  light: BurstLight
  scale: number
  burstSize: number
  depth: number
  transmission: number
  ppm: number
  flight: number
  tick: number
  age: number
  x: number
  y: number
  vx: number
  vy: number
  color: string
  stars: Particle[]
  phase: number
}

// Place the break along the ray through the pointer. Keep the underlying
// shell and star velocities in metres, projecting the entire flight at range.
export function launch(
  type: FireworkType, origin: Vec2, sceneScale: number, ground: number, depth = rand(210, 400), burstSize = 1,
): Shell {
  const scale = sceneScale * CAMERA_DISTANCE / depth
  const transmission = Math.exp(-0.0022 * (depth - 210))
  const ppm = PIXELS_PER_METRE * scale
  const height = Math.max(0, ground - origin.y) / ppm
  const flight = ascentTime(height)
  // Keep the launch visible when targeting the upwind edge of the screen.
  const drift = Math.min(WIND * flight, Math.max(0, origin.x - 3) / ppm)
  return {
    type, origin, scale, burstSize, depth, transmission, ppm, flight: flight / ASCENT_RATE,
    tick: 0, age: -flight / ASCENT_RATE, x: -drift, y: height,
    vx: drift * ASCENT_RATE / Math.max(flight, STEP), vy: 0, color: type.rocketColor,
    light: { ...origin, depth, color: type.rocketColor, intensity: 0 },
    stars: [], phase: rand(0, 2 * Math.PI),
  }
}

interface Ember extends Body {
  shell: Shell
  life: number
  maxLife: number
  size: number
  gold: boolean
  phase: number
}

// Reuse the busiest particles. Rotate through slots during rapid volleys.
export class Embers {
  items: Ember[] = []
  private spare: Ember[] = []
  private next = 0

  emit(shell: Shell, star?: Particle): void {
    const parent = star ?? shell
    const gold = star?.trail !== 'silver'
    const life = !star ? rand(0.17, 0.52) : gold ? rand(0.76, 1.62) : rand(0.29, 0.69)
    const drift = star ? rand(0.12, 0.38) : rand(0.006, 0.038)
    const ember = this.spare.pop() ?? {} as Ember
    ember.shell = shell
    ember.x = parent.x
    ember.y = parent.y
    ember.z = star?.z ?? 0
    ember.vx = parent.vx * drift + rand(-1.6, 1.6)
    ember.vy = parent.vy * drift + rand(-1.6, 1.6)
    ember.vz = (star?.vz ?? 0) * drift
    ember.drag = rand(0.32, 0.75)
    ember.life = ember.maxLife = life
    ember.size = rand(0.52, 1.26) * (star ? star.size * 0.8 : 1.1)
    ember.gold = gold
    ember.phase = rand(0, 6.28)
    if (this.items.length === MAX_EMBERS) {
      this.spare.push(this.items[this.next]!)
      this.items[this.next] = ember
      this.next = (this.next + 1) % MAX_EMBERS
    } else {
      this.items.push(ember)
    }
  }

  update(): void {
    let active = 0
    for (const ember of this.items) {
      ember.life -= STEP
      if (ember.life <= 0) {
        this.spare.push(ember)
        continue
      }
      integrate(ember, STEP)
      this.items[active++] = ember
    }
    this.items.length = active
  }
}

// Return true on the one step that crosses the break time.
export function advance(shell: Shell, embers: Embers): boolean {
  const climbing = shell.age < 0
  shell.age += STEP
  if (shell.age < 0) {
    const left = -shell.age * ASCENT_RATE
    const y = belowBurst(left)
    shell.vy = (y - shell.y) / STEP
    shell.y = y
    shell.x = shell.vx * shell.age
    embers.emit(shell)
    if (Math.random() < 0.6) embers.emit(shell)
    return false
  }
  if (climbing) {
    // Preserve the number of stars when a shell is farther away.
    const burst = shell.type.burst(shell.origin, shell.scale * shell.depth / CAMERA_DISTANCE)
    shell.color = burst.color
    shell.stars = burst.particles
    // Scale expansion around the moving centre, keeping flight, wind and burn time intact.
    if (shell.burstSize !== 1) {
      for (const star of shell.stars) {
        star.vx = WIND + (star.vx - WIND) * shell.burstSize
        star.vy = (star.vy + BREAK_SPEED) * shell.burstSize - BREAK_SPEED
        star.vz *= shell.burstSize
        star.drag /= shell.burstSize
      }
    }
  }

  if (!climbing) shell.tick++
  const dt = climbing ? shell.age : STEP
  let active = 0
  for (const star of shell.stars) {
    star.life -= dt
    if (star.life <= 0) continue
    integrate(star, dt)
    shell.stars[active++] = star
    if (!star.history) continue
    // Keep a circular buffer of projected positions for the luminous filament.
    if (shell.tick % HISTORY_INTERVAL === 0) {
      const index = (2 * shell.tick / HISTORY_INTERVAL) % star.history.length
      const p = shell.ppm * shell.depth / (shell.depth + star.z)
      star.history[index] = star.x * p
      star.history[index + 1] = star.y * p
    }
    const age = star.maxLife - star.life
    // Deposit more sparks in the fast opening fan than in the slow descent.
    star.emission += dt * (19 + 52 / (1 + 6 * age))
    if (star.emission >= 1) {
      star.emission -= 1
      if (star.life > rand(0, 0.35)) embers.emit(shell, star)
    }
  }
  shell.stars.length = active
  updateLight(shell)
  return climbing
}
