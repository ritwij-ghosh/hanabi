import { advectAir, createAirParcel } from '../air'
import { clamp, hash } from '../math'

// Wind and Brownian diffusion come from the same air field as shell smoke.
// Fractional Brownian noise adds structure at scales below each parcel.
function vapour(seed: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 192
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(canvas.width, canvas.height)
  const noise = Float32Array.from({ length: 65536 }, (_, i) => hash(i + seed) - 0.5)
  const smooth = (t: number) => t * t * (3 - 2 * t)
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      let value = 0
      for (let s = 64; s >= 1; s /= 2) {
        const index = Math.floor(x / s) + 521 * Math.floor(y / s)
        const u = smooth((x / s) % 1)
        const v = smooth((y / s) % 1)
        const a = noise[index & 65535] * (1 - u) + noise[(index + 1) & 65535] * u
        const b = noise[(index + 521) & 65535] * (1 - u) + noise[(index + 522) & 65535] * u
        value += (a * (1 - v) + b * v) * Math.sqrt(s / 64)
      }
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

let textures: HTMLCanvasElement[] | undefined

export function clouds(width: number, height: number) {
  textures ??= [vapour(11), vapour(5863), vapour(35177)]
  const layers = Array.from({ length: 27 }, (_, i) => {
    const low = i >= 14
    const w = Math.max(width, height) * (0.28 + hash(307 + i) * 0.44)
    const h = w * (low ? 0.13 : 0.22)
    const y = height * (low ? 0.65 + 0.16 * hash(46 + i) : 0.18 + 0.47 * hash(83 + i))
    return {
      parcel: createAirParcel(hash(172 + i) * (width + w) - w / 2, y, 18100 + i),
      texture: textures![i % 3],
      w,
      h,
      y,
      opacity: low ? 0.15 : 0.08,
    }
  })
  let previous: number | undefined
  return (ctx: CanvasRenderingContext2D, time: number) => {
    const dt = clamp(time - (previous ?? time), 0, 0.1)
    previous = time
    ctx.save()
    for (const { parcel, texture, w, h, y, opacity } of layers) {
      if (dt) advectAir(parcel, time, dt, width, height, 0.35)
      if (parcel.x > width + w / 2 || parcel.x < -w / 2) {
        parcel.x += (parcel.x < 0 ? 1 : -1) * (width + w)
        parcel.y = y
      }
      ctx.globalAlpha = opacity
      ctx.drawImage(texture, parcel.x - w / 2, parcel.y - h / 2, w, h)
    }
    ctx.restore()
  }
}
