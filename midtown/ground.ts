import { hash } from '../math'
import { surface, line, halo, type Context, type Point } from './paint'
import map from './map.json'

// Irregular, backlit treetops break up the lamp pools along the Connector.
function canopy(seed: number) {
  const ctx = surface(88, 72)
  for (let i = 0; i < 450; i++) {
    const a = i * 2.4
    const r = Math.sqrt(hash(seed + i)) * 30
    const x = 44 + r * Math.cos(a)
    const y = 36 + r * Math.sin(a) * 0.79
    ctx.fillStyle = y < 20 && i % 4 === 0 ? '#514035' : i % 3 ? '#0b141c' : '#111f24'
    ctx.beginPath()
    ctx.arc(x, y, 1 + hash(seed + i + 884) * 6, 0, Math.PI * 2)
    ctx.fill()
  }
  const shade = ctx.createLinearGradient(0, 6, 0, 68)
  shade.addColorStop(0, '#02060d00')
  shade.addColorStop(1, '#02060dee')
  ctx.globalCompositeOperation = 'source-atop'
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 88, 72)
  return ctx.canvas
}

export function streets(
  ctx: Context,
  width: number,
  height: number,
  horizon: number,
  project: (p: Point, z: number) => Point,
) {
  // Beyond the mapped blocks, visibility fades into the city's sky glow.
  const depth = height - horizon
  const fog = ctx.createLinearGradient(0, horizon - 0.1 * depth, 0, horizon + depth * 0.5)
  fog.addColorStop(0, '#503e4b00')
  fog.addColorStop(0.28, '#413843f0')
  fog.addColorStop(0.58, '#181b2b')
  fog.addColorStop(1, '#080d17')
  ctx.fillStyle = fog
  ctx.fillRect(0, horizon - depth * 0.1, width, depth * 1.1)
  for (let i = 0; i < width * 7; i++) {
    const x = hash(i) * width
    const t = hash(2 * i + 49)
    const y = horizon + (0.47 * t * t + 0.015 * Math.sin(x * 0.11) + 0.023 * Math.sin(x * 0.03)) * depth
    ctx.fillStyle = i % 5 ? '#fdb16d7a' : '#f7edcbbe'
    ctx.fillRect(x, y, (0.4 + hash(7 * i + 905)) * (0.6 + t), 0.45 + t * 0.6)
  }
  const leaves = [canopy(102), canopy(761), canopy(4651)]
  for (const [kind, x, y, u, v] of map.roads) {
    const a = project([x, y], 0)
    const b = project([u, v], 0)
    if (
      Math.min(a[1], b[1]) > height + 40 ||
      Math.min(a[0], b[0]) > width + 20 ||
      Math.max(a[0], b[0]) < -20
    )
      continue
    const highway = kind === 3
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const size = Math.max(0.4, (a[1] - horizon) / depth)
    const count = Math.ceil(length / (highway ? 7 : 11))
    line(ctx, a, b, '#221f2a', size * (highway ? 10 : 4))
    line(ctx, a, b, highway ? '#ff8342aa' : '#ffaf5f66', size * (highway ? 1.8 : 0.65))
    for (let j = 0; j < count; j++) {
      const t = (j + hash(x + j)) / count
      const px = a[0] + (b[0] - a[0]) * t
      const py = a[1] + (b[1] - a[1]) * t
      const hot = hash(x + 2 * y + j) > 0.64
      if (highway && hash(y + j) > 0.16) {
        const offset = 1.6 * size
        const end: Point = [px + (b[0] - a[0]) / count, py + (b[1] - a[1]) / count + offset]
        const tails = b[0] < a[0]
        line(ctx, [px, py + offset], end, tails ? '#ff3421' : '#ffe0aa', 1.13 * size)
        if (hot)
          line(
            ctx,
            [px, py - offset],
            [end[0], end[1] - 2 * offset],
            tails ? '#ff6329' : '#fff9ea',
            0.86 * size,
          )
      }
      if (hot || !highway) {
        halo(ctx, px, py, (hot ? 17 : 7) * size, hot ? '#ff7c2b' : '#ffad4d', hot ? 0.6 : 0.4)
        ctx.fillStyle = hot ? '#fff9de' : '#ffb85d'
        ctx.fillRect(px - size, py - 0.7 * size, 2 * size, 1.4 * size)
      }
      if (size > 0.56 && hash(x + j * 7) > 0.45) {
        const r = size * (4 + hash(x + y + j) * 10)
        ctx.drawImage(leaves[j % 3], px - r, py + (highway ? 7 : 1) * size, 2 * r, 1.6 * r)
      }
    }
  }
}
