import type { BurstLight } from '../types'
import { surface, type Context, type Point } from './paint'

type Face = {
  x: number
  y: number
  z: number
  nx: number
  ny: number
  nz: number
  top: number
  bottom: number
}

// Resolve visibility once, in exactly the same painter order as the city.
// A small G-buffer lets multiple bursts share one additive composite.
export function receivers(
  width: number,
  height: number,
  top: number,
  eye: Point,
  unproject: (light: BurstLight) => [number, number, number],
) {
  const scale = Math.min(1, 1200 / width, 440 / (height - top))
  const w = Math.ceil(width * scale)
  const h = Math.ceil((height - top) * scale)
  const faces: Face[] = []
  const ids = new Uint16Array(w * h)
  const visible = new Set<number>()

  function add(points: Point[], center: Point, z: number, nx = 0, ny = 0, nz = 1) {
    const xs = points.map((p) => p[0] * scale)
    const ys = points.map((p) => (p[1] - top) * scale)
    const left = Math.min(...xs),
      right = Math.max(...xs)
    const low = Math.min(...ys),
      high = Math.max(...ys)
    if (right < 0 || left >= w || high < 0 || low >= h) return 0
    const id = faces.push({
      x: center[0] - eye[0],
      y: center[1] - eye[1],
      z,
      nx,
      ny,
      nz,
      top: low,
      bottom: high,
    })
    const hits: number[] = []
    for (let row = Math.max(0, Math.ceil(low - 0.5)); row < Math.min(h, high - 0.5); row++) {
      hits.length = 0
      const y = row + 0.5
      for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
        if (ys[i] > y !== ys[j] > y) hits.push(xs[i] + ((y - ys[i]) * (xs[j] - xs[i])) / (ys[j] - ys[i]))
      }
      if (hits.length > 2) hits.sort((a, b) => a - b)
      else if (hits[0] > hits[1]) hits.reverse()
      for (let i = 0; i + 1 < hits.length; i += 2) {
        const a = Math.max(0, Math.ceil(hits[i] - 0.5))
        const b = Math.min(w, Math.ceil(hits[i + 1] - 0.5))
        if (b > a) ids.fill(id, row * w + a, row * w + b)
      }
    }
    return id
  }

  function bake() {
    const layer = surface(w, h)
    const frame = layer.createImageData(w, h)
    const pixels = frame.data
    const rgb = new Float32Array((faces.length + 1) * 3)
    const indices = new Uint32Array(w * h)
    let count = 0
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]
      if (!id) continue
      indices[count++] = i
      visible.add(id)
      const face = faces[id - 1]
      // Exposed parapets catch more light than recessed street-level glazing.
      const exposure = 1 - (Math.floor(i / w) + 0.5 - face.top) / (face.bottom - face.top)
      pixels[i * 4 + 3] = face.nz > 0 ? 138 : 68 + 120 * exposure + 62 * exposure ** 12
    }
    const active = [...visible]
    return (ctx: Context, lights: readonly BurstLight[]) => {
      if (!lights.length) return
      rgb.fill(0)
      for (const light of lights) {
        if (light.intensity <= 0) continue
        const [lx, ly, lz] = unproject(light)
        const color = parseInt(light.color.slice(1), 16)
        for (const id of active) {
          const f = faces[id - 1]
          const dx = lx - f.x,
            dy = ly - f.y,
            dz = lz - f.z
          const r2 = dx * dx + dy * dy + dz * dz
          const cosine = (dx * f.nx + dy * f.ny + dz * f.nz) / Math.sqrt(r2 + 1)
          if (cosine <= 0) continue
          // Broad scattering lobe plus a narrower reflection along the burst bearing.
          const align = Math.max(
            0,
            (lx * f.x + ly * f.y) / (light.depth * Math.sqrt(f.x * f.x + f.y * f.y)),
          )
          const falloff = 1 / (1 + r2 / 360000)
          const k = light.intensity * falloff * cosine * (0.29 + 0.84 * align ** 10)
          rgb[id * 3] += k * (color >> 16)
          rgb[id * 3 + 1] += k * ((color >> 8) & 255)
          rgb[id * 3 + 2] += k * (color & 255)
        }
      }
      for (let j = 0; j < count; j++) {
        const i = indices[j]
        const k = ids[i] * 3
        pixels[i * 4] = rgb[k]
        pixels[i * 4 + 1] = rgb[k + 1]
        pixels[i * 4 + 2] = rgb[k + 2]
      }
      layer.putImageData(frame, 0, 0)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.drawImage(layer.canvas, 0, top, w / scale, h / scale)
      ctx.restore()
    }
  }
  return { add, bake, visible }
}
