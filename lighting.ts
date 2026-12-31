import { PIXELS_PER_METRE } from './air'
import { CAMERA_DISTANCE } from './shared'
import type { Shell } from './shell'
import type { BurstLight } from './types'

// The steep initial pulse gives way to the combined output of burning stars.
// Track the luminous centre so long-lived willow reflections descend with it.
export function updateLight(shell: Shell): void {
  let energy = 0, x = 0, y = 0, z = 0
  for (const star of shell.stars) {
    const power = star.size * star.size * Math.min(1, 3.4 * star.life / star.maxLife)
    energy += power
    x += power * star.x
    y += power * star.y
    z += power * star.z
  }
  const { light, age, ppm, depth, origin } = shell
  const density = shell.scale * depth / CAMERA_DISTANCE
  const pulse = Math.exp(-age * 15)
  const emission = energy / (360 * density)
  const offset = (1 - pulse) / Math.max(energy, 0.001)
  light.color = shell.color
  light.intensity = 0.95 * pulse + 0.52 * Math.sqrt(emission) * Math.exp(-age * 1.26)
  light.x = origin.x + x * offset * ppm
  light.y = origin.y + y * offset * ppm
  light.depth = depth + z * offset
}

// Keep the cost of lighting independent of the size of a rapid volley.
export function collectLights(shells: readonly Shell[], output: BurstLight[]): void {
  output.length = 0
  for (const { light } of shells) {
    if (light.intensity >= 0.009) output.push(light)
  }
  if (output.length > 8) {
    output.sort((a, b) => b.intensity - a.intensity)
    output.length = 8
  }
}

// Inverse square falloff with a finite emitting radius. The transverse
// component uses the angular separation of the two camera rays.
export function irradiance(
  light: BurstLight, x: number, y: number, depth: number, scale: number, radius: number,
): number {
  const dx = x - light.x
  const dy = y - light.y
  const dz = depth - light.depth
  const focal = PIXELS_PER_METRE * CAMERA_DISTANCE * scale
  const distanceSq = dz * dz + (dx * dx + dy * dy) * depth * light.depth / (focal * focal)
  return light.intensity * radius * radius / (radius * radius + distanceSq)
}
