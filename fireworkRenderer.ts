import { irradiance } from './lighting'
import { WIND, PIXELS_PER_METRE } from './air'
import type { Smoke } from './smoke'
import { hash } from './math'
import { CAMERA_DISTANCE, HISTORY_INTERVAL, STEP } from './shared'
import type { BurstLight, Particle } from './types'
import type { Embers, Shell } from './shell'

function texture(size: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  return canvas.getContext('2d')!
}

// Bake the white-hot centre, coloured corona and lens bloom into one sprite.
function light(color: string, diffuse = false): HTMLCanvasElement {
  const ctx = texture(96)
  const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  if (diffuse) {
    g.addColorStop(0, color)
    g.addColorStop(0.35, color + '68')
    g.addColorStop(0.7, color + '14')
  } else {
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.045, '#fff9ec')
    g.addColorStop(0.09, color)
    g.addColorStop(0.14, color + '98')
    g.addColorStop(0.26, color + '31')
    g.addColorStop(0.5, color + '0f')
  }
  g.addColorStop(1, color + '00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 96, 96)
  return ctx.canvas
}

// Soft, irregular density map shared by all the drifting smoke puffs.
function smoke(): HTMLCanvasElement {
  const size = 128
  const ctx = texture(size)
  const pixels = ctx.createImageData(size, size)
  const noise = Float32Array.from({ length: 4161 }, (_, i) => hash(i))
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let density = 0
      for (let period = 32; period >= 2; period /= 2) {
        const u = x / period
        const v = y / period
        const a = u % 1
        const b = v % 1
        const i = Math.floor(u) + 64 * Math.floor(v)
        const top = noise[i]! * (1 - a) + noise[i + 1]! * a
        const bottom = noise[i + 64]! * (1 - a) + noise[i + 65]! * a
        density += ((1 - b) * top + b * bottom - 0.5) * Math.sqrt(period / 32)
      }
      const r = Math.hypot(x - 64, y - 64) / 64
      const offset = (x + y * size) * 4
      pixels.data[offset] = 193
      pixels.data[offset + 1] = 182
      pixels.data[offset + 2] = 178
      pixels.data[offset + 3] = 255 * Math.max(0, 1 - r * r) ** 2 * (0.45 + density)
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return ctx.canvas
}

function stamp(ctx: CanvasRenderingContext2D, image: HTMLCanvasElement, x: number, y: number, r: number, alpha: number): void {
  ctx.globalAlpha = Math.min(1, alpha)
  ctx.drawImage(image, x - r, y - r, 2 * r, 2 * r)
}

function streak(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, width: number, color: string, alpha: number): void {
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x - dx, y - dy)
  ctx.stroke()
}

// Trace the actual curved flight path, advecting the cooling filament with
// the wind. Four progressively dimmer bands avoid per-star gradient allocation.
function filament(ctx: CanvasRenderingContext2D, shell: Shell, star: Particle, x: number, y: number, brightness: number): void {
  const history = star.history
  if (!history) return
  const sample = Math.floor(shell.tick / HISTORY_INTERVAL)
  const capacity = history.length / 2
  const points = Math.min(sample, capacity - 1)
  const gold = star.trail === 'gold'
  const width = star.size * Math.sqrt(shell.scale)
  ctx.strokeStyle = gold ? '#ff9a24' : star.color
  let j = 1
  for (let band = 0; band < 4 && j <= points; band++) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    const end = Math.min(points, (band + 1) * capacity / 4)
    for (; j <= end; j++) {
      const index = 2 * ((sample - j) % capacity)
      const elapsed = (shell.tick - (sample - j) * HISTORY_INTERVAL) * STEP
      x = shell.origin.x + history[index]! + WIND * elapsed * shell.ppm
      y = shell.origin.y + history[index + 1]!
      ctx.lineTo(x, y)
    }
    ctx.lineWidth = width * (0.87 - 0.13 * band)
    ctx.globalAlpha = brightness * (gold ? 0.55 : 0.8) * (1 - band / 4) ** 2
    ctx.stroke()
  }
}

export class FireworkRenderer {
  private lights = new Map<string, HTMLCanvasElement>()
  private haze = new Map<string, HTMLCanvasElement>()
  private cloud = smoke()
  private litSmoke = new Map<string, HTMLCanvasElement>()
  private gold = light('#ff991d')
  private coal = light('#ff4b09')
  private silver = light('#fff2db')
  private flash = light('#ffdfac', true)

  prepareColor(color: string): void {
    if (!this.lights.has(color)) this.lights.set(color, light(color))
    if (!this.haze.has(color)) this.haze.set(color, light(color, true))
    this.tintedSmoke(color)
  }

  private tintedSmoke(color: string): HTMLCanvasElement {
    let sprite = this.litSmoke.get(color)
    if (!sprite) {
      const ctx = texture(this.cloud.width)
      ctx.drawImage(this.cloud, 0, 0)
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = color
      ctx.fillRect(0, 0, this.cloud.width, this.cloud.height)
      sprite = ctx.canvas
      this.litSmoke.set(color, sprite)
    }
    return sprite
  }

  draw(ctx: CanvasRenderingContext2D, shells: Shell[], embers: Embers, smoke: Smoke, lights: readonly BurstLight[]): void {
    if (!shells.length && !embers.items.length && !smoke.puffs.length) return
    ctx.save()
    // Unlit residual smoke attenuates the sky and dims as it disperses.
    for (const puff of smoke.puffs) {
      const { air, age, lifetime, radius, trail } = puff
      const opacity = (trail ? 0.049 : 0.085 + 0.13 * Math.exp(-age * 7))
        * (1 - age / lifetime) ** 1.55
      stamp(ctx, this.cloud, air.x, air.y, radius, opacity)
    }
    ctx.globalCompositeOperation = 'lighter'
    // Retain the original puff's turbulent opacity, even when re-lit by a
    // different shell several seconds after its own stars have gone out.
    for (const light of lights) {
      const sprite = this.tintedSmoke(light.color)
      for (const puff of smoke.puffs) {
        const { air, radius, age, lifetime, depth, ppm, trail } = puff
        const scale = ppm * depth / (PIXELS_PER_METRE * CAMERA_DISTANCE)
        const incident = irradiance(light, air.x, air.y, depth, scale, 51)
        const opacity = incident * (1 - age / lifetime) * (trail ? 0.21 : 0.30)
        if (opacity > 0.004) stamp(ctx, sprite, air.x, air.y, radius, opacity)
      }
    }
    ctx.lineCap = 'round'
    for (const shell of shells) {
      if (shell.age < 0) this.ascent(ctx, shell)
      else if (shell.age < 3.5) this.atmosphere(ctx, shell)
    }

    for (const e of embers.items) {
      const { ppm, origin, scale, depth, transmission } = e.shell
      const p = ppm * depth / (depth + e.z)
      const x = origin.x + e.x * p
      const y = origin.y + e.y * p
      const t = e.life / e.maxLife
      const flicker = 0.66 + 0.34 * Math.sin(e.phase + e.life * (32 + e.phase * 5))
      const sprite = e.gold ? (t < 0.37 ? this.coal : this.gold) : this.silver
      stamp(ctx, sprite, x, y, (2 + 4 * t) * e.size * Math.sqrt(scale), t * flicker * transmission)
    }

    for (const shell of shells) {
      const { origin, ppm, scale, transmission } = shell
      for (const star of shell.stars) {
        const depth = shell.depth / (shell.depth + star.z)
        const p = ppm * depth
        const x = origin.x + star.x * p
        const y = origin.y + star.y * p
        const age = star.maxLife - star.life
        const burn = star.life / star.maxLife
        const fade = Math.min(1, burn * 3.4)
        const shimmer = Math.sin(star.phase + age * (19 + star.phase * 3))
        const intensity = transmission * fade * (0.88 + shimmer * (0.10 + 0.24 * (1 - burn)))
        const radius = star.size * Math.sqrt(scale) * depth * (0.6 + 0.4 * fade)
        if (star.history) filament(ctx, shell, star, x, y, fade * transmission)
        const color = star.trail === 'gold' && burn < 0.22 ? '#ff7618' : star.color
        if (!this.lights.has(color)) this.lights.set(color, light(color))
        // Project the velocity over a short exposure. Fast stars draw longer streaks.
        const exposure = Math.min(age, star.trail === 'none' ? 0.021 : 0.066)
        const recession = star.vz / (shell.depth + star.z)
        const dx = p * (star.vx - star.x * recession) * exposure
        const dy = p * (star.vy - star.y * recession) * exposure
        streak(ctx, x, y, dx, dy, radius * 1.05, color, intensity * 0.69)
        stamp(ctx, this.lights.get(color)!, x, y, radius * 10, intensity)
      }
    }
    ctx.restore()
  }

  private ascent(ctx: CanvasRenderingContext2D, shell: Shell): void {
    const { origin, ppm, scale, age, flight } = shell
    const x = origin.x + shell.x * ppm
    const y = origin.y + shell.y * ppm
    const elapsed = flight + age
    const exposure = Math.min(elapsed, 0.027) * ppm
    const brightness = shell.transmission * (0.8 + 0.19 * Math.cos(age * 64))
    if (elapsed < 0.14) {
      stamp(ctx, this.flash, origin.x - shell.vx * flight * ppm, y - elapsed * shell.vy * ppm,
        84 * scale, 0.75 * (1 - elapsed / 0.14) ** 2)
    }
    streak(ctx, x, y, shell.vx * exposure, shell.vy * exposure, scale * 1.5, shell.color, brightness)
    stamp(ctx, this.gold, x, y, 20 * scale, brightness)
    stamp(ctx, this.silver, x, y, 9 * scale, shell.transmission)
  }

  private atmosphere(ctx: CanvasRenderingContext2D, shell: Shell): void {
    const { age, ppm, origin, color, scale } = shell
    const x = origin.x + WIND * age * ppm
    const y = origin.y - age * ppm
    const flash = shell.transmission * Math.exp(-age * 19)
    if (!this.haze.has(color)) this.haze.set(color, light(color, true))
    stamp(ctx, this.haze.get(color)!, x, y, scale * (190 + 85 * age),
      0.31 * flash + 0.092 * shell.transmission * Math.exp(-age * 1.8))

    if (age < 0.28) {
      stamp(ctx, this.flash, x, y, (75 + 250 * age) * scale, flash)
      stamp(ctx, this.silver, x, y, 138 * scale, flash)
    }
  }
}
