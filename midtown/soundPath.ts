const SOUND_SPEED = 343 // m/s in air at about 20 °C
export const REFERENCE_RANGE = 210
// When true, burst reports wait for travel time. When false, they play with the flash.
export const soundDelay = false

export function soundPath(distance: number, pan: number, reflection = 1) {
  // Pressure falls as 1/r. Approximate air absorption with a progressively
  // darker low-pass, with extra high-frequency loss at a reflecting surface.
  const ratio = REFERENCE_RANGE / distance
  return {
    delay: soundDelay ? distance / SOUND_SPEED : 0,
    pan,
    gain: ratio * reflection,
    cutoff: Math.max(650, 9800 * ratio * ratio) * (reflection < 1 ? 0.68 : 1),
  }
}
