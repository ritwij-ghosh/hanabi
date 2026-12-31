const SOUND_SPEED = 343 // m/s in air at about 20 °C
export const REFERENCE_RANGE = 210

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
