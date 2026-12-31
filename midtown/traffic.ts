import { clamp, hash } from '../math'
import { halo, surface, type Context, type Point } from './paint'
import map from './map.json'

// Join directed OSM segments into continuous carriageways. At junctions prefer
// the straightest continuation of the same class. Never connect across gaps.
function routes() {
  const byStart = new Map<string, number[]>()
  const links = map.roads.map(([kind, x, y, u, v], i) => {
    const key = [kind, x, y].join()
    if (!byStart.has(key)) byStart.set(key, [])
    byStart.get(key)!.push(i)
    const metres = Math.hypot(u - x, v - y)
    return { kind, x, y, u, v, metres, dx: (u - x) / metres, dy: (v - y) / metres, next: -1, previous: -1 }
  })
  const candidates = links.flatMap((a, i) =>
    (byStart.get([a.kind, a.u, a.v].join()) ?? []).map((j) => ({
      i,
      j,
      cos: a.dx * links[j].dx + a.dy * links[j].dy,
    })),
  )
  for (const { i, j, cos } of candidates.sort((a, b) => b.cos - a.cos)) {
    if (cos < 0.74 || links[i].next >= 0 || links[j].previous >= 0) continue
    links[i].next = j
    links[j].previous = i
  }
  return links
    .filter((a) => a.previous < 0)
    .map((start) => {
      let length = 0
      const segments = []
      for (let s = start; s; s = links[s.next]) {
        segments.push({ ...s, offset: length })
        length += s.metres
      }
      return { kind: start.kind, length, segments }
    })
    .filter((path) => path.length >= 175)
}

export const paths = routes()

// Fluctuations in longitudinal velocity, in metres/second. A weak spring
// maintains headway. Randomness never displaces a car across its lane.
export function driver(seed: number, speed: number) {
  let velocity = 0
  let deviation = 0
  let step = 0
  const dt = 1 / 30
  return (time: number) => {
    const tick = Math.floor(time / dt)
    // Reinitialise after seeking or resuming rather than replaying an entire trip.
    if (tick < step || tick - step > 90) {
      step = tick
      deviation = velocity = 0
    }
    while (step < tick) {
      const noise = (hash(seed + step++) - 0.5) * Math.sqrt(12 * dt)
      velocity += (-0.96 * velocity - 0.38 * deviation) * dt + speed * 0.105 * noise
      velocity = clamp(velocity, -0.32 * speed, 0.32 * speed)
      deviation += velocity * dt
    }
    return speed * time + clamp(deviation + velocity * (time - step * dt), -10, 10)
  }
}

function car(approaching: boolean) {
  const ctx = surface(144, 48)
  ctx.translate(48, 0)
  const front = approaching ? '#b5e4ff' : '#ffaa65'
  halo(ctx, 65, 24, 28, front, approaching ? 0.82 : 0.24)
  halo(ctx, 28, 24, 24, '#ff260d', approaching ? 0.32 : 0.94)
  ctx.fillStyle = '#131b28'
  ctx.fillRect(29, 18, 34, 12)
  ctx.fillStyle = '#677281'
  ctx.fillRect(39, 19, 14, 8)
  for (const y of [18, 26]) {
    ctx.fillStyle = approaching ? '#fffef0' : '#ffc18b'
    ctx.fillRect(61, y, approaching ? 11 : 5, 4)
    ctx.fillStyle = approaching ? '#c1301c' : '#ff4833'
    ctx.fillRect(approaching ? 25 : 16, y, approaching ? 5 : 14, 4)
  }
  // Integrate the brightest lamp over the exposure, tapering behind the car.
  ctx.globalCompositeOperation = 'lighter'
  const end = approaching ? 68 : 23
  const streak = ctx.createLinearGradient(end - 62, 0, end, 0)
  const color = approaching ? '#caeaff' : '#ff2308'
  streak.addColorStop(0, color + '00')
  streak.addColorStop(1, color + 'c0')
  ctx.fillStyle = streak
  ctx.fillRect(end - 62, 21, 62, 5)
  halo(ctx, end, 24, 25, color, 1)
  ctx.fillStyle = approaching ? '#fffef2' : '#ff5421'
  ctx.fillRect(end - 7, 20, 14, 8)
  return ctx.canvas
}

export function traffic(
  width: number,
  height: number,
  horizon: number,
  project: (p: Point, z: number) => Point,
) {
  const heads = car(true),
    tails = car(false)
  const flows = paths.map(({ segments, kind, length }, index) => {
    const highway = kind === 3
    const edges = segments.map(({ x, y, u, v, offset, metres }) => {
      const a = project([x, y], 0),
        b = project([u, v], 0)
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
      return { a, b, offset, metres, angle }
    })
    const vehicles = Array.from({ length: highway ? 3 : 1 }, (_, lane) => {
      const seed = index * 717 + lane * 139
      const speed = highway ? 19 + lane * 3 : (kind === 2 ? 11 : 7) + hash(seed) * 2
      const count = Math.max(1, Math.floor(length / (highway ? 62 : kind === 2 ? 112 : 168)))
      return Array.from({ length: count }, (_, i) => {
        const initial = ((i + 0.24 + 0.52 * hash(seed + i)) * length) / count
        return {
          initial,
          lane: highway ? (lane - 1) * 2.35 : 0,
          travel: driver(seed * 9161 + i * 3023, speed),
        }
      })
    }).flat()
    return { edges, vehicles, length, highway }
  })
  let start: number | undefined
  return (ctx: Context, time: number) => {
    start ??= time
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const { edges, vehicles, length, highway } of flows) {
      for (const { initial, lane, travel } of vehicles) {
        const at = (initial + travel(time - start)) % length
        let i = 0
        while (i + 1 < edges.length && edges[i + 1].offset <= at) i++
        const { a, b, offset, metres, angle } = edges[i]
        const t = (at - offset) / metres
        const x = a[0] + (b[0] - a[0]) * t
        const y = a[1] + (b[1] - a[1]) * t
        if (x < -16 || x > width + 16 || y > height + 16) continue
        const size = clamp((y - horizon) / (height - horizon), 0.34, 1.2)
        // At skyline distance the lamps resolve more strongly than the body.
        const span = clamp(width / 1350, 0.65, 1.2) * size * (highway ? 22 : 16)
        ctx.globalAlpha = Math.min(1, at / 24, (length - at) / 24)
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(angle)
        ctx.drawImage(b[1] > a[1] ? heads : tails, -span, lane * size - span / 4, 1.5 * span, span / 2)
        ctx.restore()
      }
    }
    ctx.restore()
  }
}
