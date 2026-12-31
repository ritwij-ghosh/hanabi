import { hash } from '../math'
import { halo, surface, type Context } from './paint'

function moon(ctx: Context, x: number, y: number, r: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.52)
  ctx.globalCompositeOperation = 'lighter'
  halo(ctx, 0, 0, r * 14, '#6a9dec', 0.13)
  halo(ctx, 0, 0, r * 4, '#c5ddff', 0.2)
  halo(ctx, -0.5 * r, 0, r * 1.75, '#fff0cb', 0.32)
  ctx.globalCompositeOperation = 'source-over'
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.clip()
  ctx.fillStyle = '#26354d'
  ctx.fillRect(-r, -r, r * 2, r * 2)
  ctx.beginPath()
  ctx.arc(0, 0, r, Math.PI / 2, 1.5 * Math.PI)
  ctx.ellipse(0, 0, r * 0.44, r, 0, 1.5 * Math.PI, Math.PI / 2, true)
  ctx.fillStyle = '#fff8df'
  ctx.shadowColor = '#fff3c8'
  ctx.shadowBlur = r * 0.32
  ctx.fill()
  ctx.shadowBlur = 0
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = '#2926420c'
    ctx.beginPath()
    ctx.arc((2 * hash(i) - 1) * r, (2 * hash(i + 567) - 1) * r, r * hash(i + 654) * 0.14, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

let grain: HTMLCanvasElement | undefined

function dither() {
  const ctx = surface(192, 192)
  const image = ctx.createImageData(192, 192)
  const pixels = image.data
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = pixels[i + 1] = pixels[i + 2] = hash(i) > 0.5 ? 255 : 0
    pixels[i + 3] = Math.floor(5 * hash(i + 1))
  }
  ctx.putImageData(image, 0, 0)
  return ctx.canvas
}

export function sky(width: number, height: number, horizon: number, dpr: number) {
  const ctx = surface(width * dpr, height * dpr)
  ctx.scale(dpr, dpr)
  const night = ctx.createLinearGradient(0, 0, 0, horizon)
  night.addColorStop(0, '#030712')
  night.addColorStop(0.36, '#08132c')
  night.addColorStop(0.72, '#142b50')
  night.addColorStop(0.9, '#36466a')
  night.addColorStop(1, '#906667')
  ctx.fillStyle = night
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'lighter'
  for (const [u, radius, color, strength] of [
    [0.16, 0.48, '#bc6c66', 0.24],
    [0.57, 0.4, '#3174be', 0.23],
    [0.85, 0.42, '#ef8748', 0.32],
  ] as const) {
    ctx.save()
    ctx.translate(u * width, horizon)
    ctx.scale(1, 0.52)
    halo(ctx, 0, 0, radius * Math.max(width, height), color, strength)
    ctx.restore()
  }
  for (let i = 0; i < (width * height) / 1850; i++) {
    const x = hash(i + 31) * width
    const y = hash(i + 961) * horizon
    const size = hash(i + 4856) ** 8
    if (size > 0.9) halo(ctx, x, y, 4, '#a4caff', 0.17)
    ctx.globalAlpha = (0.26 + 0.68 * size) * (1 - (y / horizon) ** 3)
    ctx.fillStyle = i % 3 ? '#cedffb' : '#ffdfbe'
    ctx.beginPath()
    ctx.arc(x, y, 0.33 + 0.53 * size, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  moon(
    ctx,
    width * 0.79,
    Math.max(height * 0.245, Math.min(175, height * 0.42)),
    Math.max(9, Math.min(width, height) * 0.019),
  )

  // Dither the dark sky to avoid visible bands on low-contrast displays.
  grain ??= dither()
  ctx.fillStyle = ctx.createPattern(grain, 'repeat')!
  ctx.fillRect(0, 0, width, height)
  return ctx.canvas
}
