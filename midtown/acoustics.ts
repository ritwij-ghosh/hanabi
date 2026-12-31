import type { Vec2 } from '../types'
import { blocks, cameraBearing, eye, eyeHeight, panorama } from './city'

const SOUND_SPEED = 343 // m/s in air at about 20 °C
const REFERENCE_RANGE = 210

// Cache the roof and wall centres in listener-relative metres. Each patch
// scatters sound in proportion to its projected area at both ends of the path.
function patch(x: number, y: number, height: number, area: number, nx: number, ny: number, nz: number) {
  x -= eye[0]
  y -= eye[1]
  const z = height - eyeHeight
  const range = Math.hypot(x, y, z)
  const facing = -(nx * x + ny * y + nz * z) / range
  const pan = Math.sin(cameraBearing - Math.atan2(y, x))
  return { x, y, z, nx, ny, nz, range, pan, weight: Math.min(1, Math.sqrt(area / 3000)) * facing }
}

const reflectors = blocks.filter(b => b.depth < 900).flatMap(b => {
  const surfaces = b.sides.map(({ a, b: end }) => {
    const dx = end[0] - a[0], dy = end[1] - a[1]
    const width = Math.hypot(dx, dy)
    return patch(a[0] + dx / 2, a[1] + dy / 2, b.h / 2, width * b.h, dy / width, -dx / width, 0)
  })
  if (b.h < eyeHeight) {
    const area = b.ring.reduce((sum, [x, y], i) => {
      const next = b.ring[(i + 1) % b.ring.length]!
      return sum + x * next[1] - y * next[0]
    }, 0) / 2
    surfaces.push(patch(b.center[0], b.center[1], b.h, area, 0, 0, 1))
  }
  return surfaces.filter(s => s.weight > 0.08)
})

export function soundPath(distance: number, pan: number, reflection = 1) {
  // Pressure falls as 1/r. Approximate air absorption with a progressively
  // darker low-pass, with extra high-frequency loss at a reflecting surface.
  const ratio = REFERENCE_RANGE / distance
  return {
    delay: distance / SOUND_SPEED,
    pan,
    gain: ratio * reflection,
    cutoff: Math.max(650, 9800 * ratio * ratio) * (reflection < 1 ? 0.68 : 1),
  }
}

export function burstPaths(origin: Vec2, depth: number, width: number, height: number) {
  const { focal, horizon, vertical } = panorama(width, height)
  const azimuth = (origin.x - width / 2) / focal
  const bearing = cameraBearing - azimuth
  // Depth is the listener-to-burst range. Normalize the panorama ray to it.
  const slope = (horizon - origin.y) / vertical
  const horizontal = depth / Math.sqrt(1 + slope * slope)
  const x = horizontal * Math.cos(bearing)
  const y = horizontal * Math.sin(bearing)
  const z = horizontal * slope
  const direct = soundPath(depth, Math.sin(azimuth))

  // Retain one prominent reflection per arrival band to bound Web Audio
  // voices during volleys. Arrival times come from the actual path lengths.
  const echoes: ReturnType<typeof soundPath>[] = []
  for (const s of reflectors) {
    const dx = x - s.x, dy = y - s.y, dz = z - s.z
    const incidence = dx * s.nx + dy * s.ny + dz * s.nz
    if (incidence <= 0) continue
    const outbound = Math.sqrt(dx * dx + dy * dy + dz * dz)
    const distance = outbound + s.range
    const extra = distance - depth
    if (extra < 12 || extra > 1150) continue
    const band = extra < 260 ? 0 : extra < 590 ? 1 : 2
    const strength = 0.56 * Math.sqrt(s.weight * incidence / outbound)
    const gain = strength * REFERENCE_RANGE / distance
    if (gain > (echoes[band]?.gain ?? 0.012)) echoes[band] = soundPath(distance, s.pan, strength)
  }
  return [direct, ...echoes.filter(Boolean)]
}
