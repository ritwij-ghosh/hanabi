import { advectAir, createAirParcel, PIXELS_PER_METRE, sceneScale } from '../air'
import { irradiance } from '../lighting'
import { CAMERA_DISTANCE } from '../shared'
import type { BurstLight } from '../types'
import { surface } from './paint'
import { clamp, hash } from '../math'

// Wind and Brownian diffusion come from the same air field as shell smoke.
// Fractional Brownian noise adds structure at scales below each parcel.
function* vapour(seed: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 192
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(canvas.width, canvas.height)
  const noise = new Float32Array(65536)
  for (let i = 0; i < noise.length; i++) noise[i] = hash(i + seed) - 0.5

  // Accumulate one octave at a time. Every row shares the same horizontal
  // interpolation weights, and the finest octave lands exactly on the grid.
  const field = new Float32Array(canvas.width * canvas.height)
  for (let s = 64; s >= 1; s /= 2) {
    yield
    const amplitude = Math.sqrt(s / 64)
    const weights = new Float32Array(s)
    for (let i = 0; i < s; i++) {
      const t = i / s
      weights[i] = t * t * (3 - 2 * t)
    }
    for (let y = 0; y < canvas.height; y++) {
      const row = 521 * Math.floor(y / s)
      const v = weights[y % s]
      let k = y * canvas.width
      if (s === 1) {
        for (let x = 0; x < canvas.width; x++) field[k++] += noise[(row + x) & 65535] * amplitude
        continue
      }
      for (let i = row; i < row + canvas.width / s; i++) {
        const a = noise[i] * (1 - v) + noise[i + 521] * v
        const b = noise[i + 1] * (1 - v) + noise[i + 522] * v
        for (let j = 0; j < s; j++) field[k++] += (a + (b - a) * weights[j]) * amplitude
      }
    }
  }
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const value = field[y * canvas.width + x]
      const k = (y * canvas.width + x) * 4
      const r = ((x - 256) / 256) ** 2 + ((y - 96) / 96) ** 2
      const density = clamp(0.42 + value - r * 0.6, 0, 1) * Math.max(0, 1 - r)
      image.data[k] = 119 + y * 0.42
      image.data[k + 1] = 133 + y * 0.15
      image.data[k + 2] = 173
      image.data[k + 3] = 255 * density
    }
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

const textures: HTMLCanvasElement[] = []
const seeds = [11, 5863, 35177]

// Accumulate incident light at low resolution and mask it by the same
// drifting density textures as the unlit clouds. Clear sky stays transparent.
function cloudLighting(width: number, height: number) {
  const scale = sceneScale(width, height)
  const resolution = Math.min(0.5, 720 / width, 440 / height)
  const mask = surface(width * resolution, height * resolution)
  const glow = surface(mask.canvas.width, mask.canvas.height)
  const w = mask.canvas.width
  const h = mask.canvas.height
  const footprints = new Map<string, HTMLCanvasElement>()

  function footprint(color: string) {
    let image = footprints.get(color)
    if (!image) {
      const light = surface(192, 192)
      const gradient = light.createRadialGradient(96, 96, 0, 96, 96, 96)
      for (let i = 0; i <= 12; i++) {
        const r = i / 12
        const alpha = Math.round(255 * (1 - r * r) ** 2 / (1 + 12 * r * r))
        gradient.addColorStop(r, color + alpha.toString(16).padStart(2, '0'))
      }
      light.fillStyle = gradient
      light.fillRect(0, 0, 192, 192)
      image = light.canvas
      footprints.set(color, image)
    }
    return image
  }

  function draw(ctx: CanvasRenderingContext2D, lights: readonly BurstLight[], depth: number) {
    glow.clearRect(0, 0, w, h)
    glow.globalCompositeOperation = 'lighter'
    for (const light of lights) {
      const radius = 85
      const gain = irradiance(light, light.x, light.y, depth, scale, radius)
      const ppm = PIXELS_PER_METRE * scale * CAMERA_DISTANCE / Math.sqrt(depth * light.depth)
      const r = 3.5 * radius * ppm * resolution
      glow.globalAlpha = Math.min(1, gain)
      glow.drawImage(footprint(light.color), light.x * resolution - r, light.y * resolution - r, 2 * r, 2 * r)
    }
    glow.globalCompositeOperation = 'destination-in'
    glow.globalAlpha = 1
    glow.drawImage(mask.canvas, 0, 0)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 1
    ctx.drawImage(glow.canvas, 0, 0, w / resolution, h / resolution)
    ctx.globalCompositeOperation = 'source-over'
    mask.clearRect(0, 0, w, h)
  }
  return { draw, mask, resolution }
}

export function* prepareClouds(width: number, height: number) {
  while (textures.length < seeds.length) {
    textures.push(yield* vapour(seeds[textures.length]))
    yield
  }
  return clouds(width, height)
}

function clouds(width: number, height: number) {
  const lighting = cloudLighting(width, height)
  const layers = Array.from({ length: 27 }, (_, i) => {
    const low = i >= 14
    const w = Math.max(width, height) * (0.28 + hash(307 + i) * 0.44)
    const h = w * (low ? 0.13 : 0.22)
    const y = height * (low ? 0.65 + 0.16 * hash(46 + i) : 0.18 + 0.47 * hash(83 + i))
    return {
      parcel: createAirParcel(hash(172 + i) * (width + w) - w / 2, y, 18100 + i),
      texture: textures[i % textures.length],
      w,
      h,
      y,
      opacity: low ? 0.15 : 0.08,
    }
  })
  let previous: number | undefined
  return (ctx: CanvasRenderingContext2D, time: number, lights: readonly BurstLight[] = []) => {
    const dt = clamp(time - (previous ?? time), 0, 0.1)
    previous = time
    ctx.save()
    for (let i = 0; i < layers.length; i++) {
      const { parcel, texture, w, h, y, opacity } = layers[i]!
      if (dt) advectAir(parcel, time, dt, width, height, 0.35)
      if (parcel.x > width + w / 2 || parcel.x < -w / 2) {
        parcel.x += (parcel.x < 0 ? 1 : -1) * (width + w)
        parcel.y = y
      }
      ctx.globalAlpha = opacity
      const left = parcel.x - w / 2
      const top = parcel.y - h / 2
      ctx.drawImage(texture, left, top, w, h)
      if (lights.length) {
        const { mask, resolution: r } = lighting
        mask.globalAlpha = opacity * 4
        mask.drawImage(texture, left * r, top * r, w * r, h * r)
        if (i === 13) lighting.draw(ctx, lights, 365)
        if (i === layers.length - 1) lighting.draw(ctx, lights, 465)
      }
    }
    ctx.restore()
  }
}
