import { traffic } from './traffic'
import { receivers } from './illumination'
import { streets } from './ground'
import { clamp, hash } from '../math'
import { tower, facade } from './facade'
import { surface, line, polygon, halo, type Context, type Point } from './paint'
import map from './map.json'
import { eye, eyeHeight, cameraBearing, distance, bearing, panorama } from './camera'

export { panorama } from './camera'

const midpoint = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

type Project = (p: Point, z: number) => Point
type Building = ReturnType<typeof building>

function building([id, h, floors, residential, coords]: [number, number, number, number, number[]]) {
  const ring: Point[] = []
  for (let i = 0; i < coords.length; i += 2) ring.push([coords[i], coords[i + 1]])
  const xs = ring.map((p) => p[0])
  const ys = ring.map((p) => p[1])
  const center: Point = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
  // Counterclockwise winding makes back face culling independent of OSM direction.
  if (
    ring.reduce((sum, [x, y], i) => {
      const next = ring[(i + 1) % ring.length]
      return sum + x * next[1] - y * next[0]
    }, 0) < 0
  )
    ring.reverse()
  if (id === tower.truist) {
    // The street outline includes the entrance canopies. Recess the shaft.
    for (const p of ring) {
      p[0] = center[0] + clamp(p[0] - center[0], -28, 28)
      p[1] = center[1] + clamp(p[1] - center[1], -28, 28)
    }
  }
  const depth = distance(center)
  const sides = ring
    .map((a, i) => {
      const b = ring[(i + 1) % ring.length]
      return { a, b, i, depth: distance(midpoint(a, b)) }
    })
    .filter(({ a, b }) => bearing(a) > bearing(b))
    .sort((a, b) => b.depth - a.depth)
  return { id, h, floors, residential, ring, sides, center, depth }
}

export const blocks = (map.buildings as Parameters<typeof building>[0][])
  .map(building)
  .sort((a, b) => b.depth - a.depth)

function beacon(ctx: Context, [x, y]: Point, scale: number) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  halo(ctx, x, y, 7 * scale, '#ff2a13', 0.6)
  ctx.fillStyle = '#ff6951'
  ctx.fillRect(x - 0.8 * scale, y - 0.8 * scale, 1.6 * scale, 1.6 * scale)
  ctx.restore()
}

function crown(ctx: Context, b: Building, project: Project, base: number, scale: number) {
  const { id, center, h } = b
  const [x, y] = project(center, base)
  const top = project(center, h)
  const height = y - top[1]
  const w = scale * (id === tower.truist ? 54 : 48)
  const pencil = id === tower.pencil
  const copper = id === tower.atlantic
  const gold = '#ffcd75'
  function band(t: number, width: number, thickness: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(x - (w * width) / 2, y - height * t, w * width, thickness)
  }
  if (pencil || copper) {
    // Project the pyramid ridges and the exposed steel lattice to the spire.
    const peak = project(center, h - (pencil ? 27 : 4))
    const r = pencil ? 20 : 22
    const corners = [
      [-r, -r],
      [r, -r],
      [r, r],
      [-r, r],
    ].map(([u, v]) => project([center[0] + u, center[1] + v], base + 5))
    const left = Math.min(...corners.map((p) => p[0]))
    const right = Math.max(...corners.map((p) => p[0]))
    polygon(ctx, [[left, y], peak, [right, y]], pencil ? '#c57128' : '#15303d')
    for (let i = 0; i < 4; i++) {
      const a = corners[i]
      const b = corners[(i + 1) % 4]
      if (a[0] >= b[0]) continue
      polygon(ctx, [a, b, peak], pencil ? '#8f421a' : i === 3 ? '#2c525b' : '#173847')
      line(ctx, a, peak, pencil ? '#fff39b' : '#b8e1d9', 1.5 * scale)
      line(ctx, b, peak, pencil ? gold : '#72adac', 1.3 * scale)
      const along = (p: Point, t: number): Point => [
        p[0] + t * (peak[0] - p[0]),
        p[1] + t * (peak[1] - p[1]),
      ]
      for (let j = 0; j < 7 && pencil; j++) {
        const t = j / 7
        line(ctx, along(a, t), along(b, t), gold, 1.2 * scale)
        line(ctx, along(a, t), along(b, t + 1 / 7), '#ffb445', 1.15 * scale)
        line(ctx, along(b, t), along(a, t + 1 / 7), '#ffcf58', 1.15 * scale)
      }
    }
    band(0.1, 1, 0.1 * height, pencil ? '#bd642a' : '#724533')
    band(0.1, 1, 1.4 * scale, gold)
    if (pencil) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      halo(ctx, x, y - height * 0.25, w * 1.75, '#ff8315', 0.55)
      halo(ctx, x, peak[1], w * 0.65, '#ffb83d', 0.66)
      ctx.restore()
    }
    line(ctx, peak, top, '#fff1a4', Math.max(0.9, scale * 2))
  } else if (id === tower.symphony) {
    for (const direction of [-1, 1]) {
      const tip: Point = [x + direction * w * 0.5, top[1]]
      polygon(ctx, [[x + direction * w * 0.58, y], tip, [x, y]], '#40608a')
      line(ctx, tip, [x, y], '#b5dfff', 1.5 * scale)
    }
  } else {
    const truist = id === tower.truist
    const count = truist ? 5 : 7
    for (let j = 0; j < count; j++) {
      const t = (j + 1) / count
      const span = 1.22 - t * (truist ? 0.86 : 1.09)
      band(t, span, height / count + 1, truist ? '#635c63' : '#192b46')
      band(t, span, 2.5 * scale, truist ? '#ffedbf' : '#c2e2ff')
      if (truist) {
        for (let k = -3; k <= 3; k++) {
          ctx.fillStyle = '#fff1cd'
          ctx.fillRect(x + (w * span * k) / 7, y - height * t, 1.7 * scale, height / count)
        }
      }
    }
    if (truist) {
      halo(ctx, x, y - height * 0.6, w, '#ffbc63', 0.34)
      line(ctx, top, project(center, h + 10), '#e3daca', scale)
    }
  }
  beacon(ctx, project(center, h + (id === tower.truist ? 10 : 0)), Math.max(0.6, scale))
}

function projectBuilding(
  viewportWidth: number,
  b: Building,
  project: Project,
  focal: number,
  lighting: ReturnType<typeof receivers>,
) {
  const { id, h, depth, sides, ring, center, floors, residential } = b
  const scale = focal / depth
  const roof =
    id === tower.pencil
      ? 62
      : id === tower.atlantic
        ? 41
        : id === tower.truist
          ? 45
          : id === tower.promenade
            ? 55
            : id === tower.symphony
              ? 31
              : 0
  const base = h - roof
  const lean = id === tower.ncrNorth ? 11 : id === tower.ncrSouth ? -7 : 0
  const upper = ([x, y]: Point) => project([x, y + lean], base)
  const walls = sides.flatMap(({ a, b, i }) => {
    const p = upper(a),
      q = upper(b)
    const s = project(a, 0),
      t = project(b, 0)
    const width = q[0] - p[0]
    if (width <= 0 || Math.max(q[0], t[0]) < -2 || Math.min(p[0], s[0]) > viewportWidth + 2) return []
    const length = Math.hypot(a[0] - b[0], a[1] - b[1])
    const face = lighting.add([p, q, t, s], midpoint(a, b), base / 2, (b[1] - a[1]) / length, (a[0] - b[0]) / length, 0)
    const shade = Math.abs(b[0] - a[0]) / length
    return [{ p, q, s, t, face, i, length, width, shade }]
  })
  const outline = base < eyeHeight ? ring.map(upper) : null
  const roofFace = outline ? lighting.add(outline, center, base) : 0

  // Use the lighting visibility pass to skip individual windows on walls
  // hidden by nearer buildings. Keep silhouettes and roof details in order.
  return (ctx: Context) => {
    for (const { p, q, s, t, face, i, length, width, shade } of walls) {
      polygon(ctx, [p, q, t, s], shade > 0.65 ? '#080d1c' : '#152137')
      if (width > 0.65 && lighting.visible.has(face)) {
        ctx.save()
        ctx.clip()
        // A local tangent plane carries the glazing between the projected corners.
        ctx.transform(
          width / length,
          (q[1] - p[1]) / length,
          (s[0] - p[0]) / base,
          Math.max(s[1] - p[1], t[1] - q[1]) / base,
          p[0],
          p[1],
        )
        facade(ctx, id, i, length, base, floors, !!residential, shade)
        ctx.restore()
      }
      if (depth > 1150)
        polygon(ctx, [p, q, t, s], `rgba(98,110,154,${Math.min(0.33, (depth - 1150) / 5500)})`)
      line(ctx, p, q, id === tower.pencil ? '#ffc565' : '#aecfff80', Math.min(1.5, scale * 0.8))
      if (id === tower.pencil || id === tower.atlantic) {
        line(ctx, p, s, '#ffb25761', scale * 1.2)
        line(ctx, p, [p[0], p[1] + scale * 24], '#ffb34dbb', scale * 1.8)
      }
    }
    if (outline) {
      polygon(ctx, outline, '#161d2a')
      ctx.save()
      ctx.clip()
      const [x, y] = upper(center)
      // Mechanical equipment and ridged roofing catch glancing light.
      if (scale > 0.8 && lighting.visible.has(roofFace)) {
        for (let j = 0; j < 100; j++) {
          const u = (hash(j + id) - 0.5) * 80 * scale
          const v = (hash(2 * j + id) - 0.5) * 14 * scale
          ctx.fillStyle = j % 3 ? '#67748d22' : '#070a1166'
          ctx.fillRect(x + u, y + v, 4 * scale, 0.6 * scale)
        }
      }
      ctx.restore()
      for (let j = 0; j < 5; j++) {
        const left = x + (hash(id + j) - 0.5) * 14 * scale
        const top = y - 2 * scale
        ctx.fillStyle = '#080e16'
        ctx.fillRect(left, top, 4 * scale, 2.8 * scale)
        ctx.fillStyle = '#525668'
        ctx.fillRect(left, top, 4 * scale, 0.6 * scale)
      }
    }
    if (roof) crown(ctx, b, project, base, scale)
    else if (h > 72) {
      const p = upper(center)
      if (id !== tower.google && id !== tower.ncrNorth) {
        ctx.fillStyle = '#131c2e'
        ctx.fillRect(p[0] - 8 * scale, p[1] - 3 * scale, 16 * scale, 4 * scale)
        line(ctx, [p[0] - 8 * scale, p[1] - 3 * scale], [p[0] + 8 * scale, p[1] - 3 * scale], '#93accc', 0.55)
      }
      if (id % 3 || h > 110) beacon(ctx, upper(ring[0]), Math.min(1, scale))
    }
  }
}

export function* city(width: number, height: number, dpr: number) {
  const { focal, horizon, project, vertical } = panorama(width, height)
  const top = Math.floor(height * 0.61)
  const lighting = receivers(width, height, top, eye, ({ x, y, depth }) => {
    const angle = (width / 2 - x) / focal + cameraBearing
    return [
      depth * Math.cos(angle),
      depth * Math.sin(angle),
      eyeHeight + ((horizon - y) * depth) / vertical,
    ]
  })
  const density = Math.min(4608 / width, Math.max(dpr, 2))
  const ctx = surface(width * density, (height - top) * density)
  ctx.scale(density, density)
  ctx.translate(0, -top)
  // Draw moving vehicles between the cached road bed and the opaque skyline.
  const roadTop = Math.floor(horizon - (height - horizon) * 0.12)
  const road = surface(width * density, (height - roadTop) * density)
  road.scale(density, density)
  road.translate(0, -roadTop)
  yield* streets(road, width, height, horizon, project)
  yield
  const drive = traffic(width, height, horizon, project)
  function drawRoads(target: Context, time: number) {
    target.drawImage(road.canvas, 0, roadTop, width, height - roadTop)
    drive(target, time)
  }
  const buildings = []
  for (const b of blocks) {
    const [x, y] = project(b.center, b.h)
    if (x < -160 || x > width + 160 || y > height + 50) continue
    buildings.push(projectBuilding(width, b, project, focal, lighting))
    yield
  }
  const illuminate = lighting.bake()
  yield
  for (const paint of buildings) {
    paint(ctx)
    yield
  }
  // Optical scatter from bright windows and lamps, composited once per resize.
  const bloom = surface(ctx.canvas.width / 3, ctx.canvas.height / 3)
  bloom.filter = 'brightness(1.45) contrast(180%)'
  bloom.drawImage(
    road.canvas,
    0,
    (bloom.canvas.height * (roadTop - top)) / (height - top),
    bloom.canvas.width,
    (bloom.canvas.height * (height - roadTop)) / (height - top),
  )
  bloom.drawImage(ctx.canvas, 0, 0, bloom.canvas.width, bloom.canvas.height)
  ctx.globalCompositeOperation = 'lighter'
  for (const radius of [2, 10]) {
    ctx.filter = 'blur(' + radius * density + 'px)'
    ctx.globalAlpha = radius === 2 ? 0.31 : 0.17
    ctx.drawImage(bloom.canvas, 0, top, width, height - top)
  }
  return { image: ctx.canvas, top, drawRoads, illuminate }
}
