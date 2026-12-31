import { fireworkTypes, pickEnabledType } from './fireworkRegistry'
import { rand } from './math'

export interface AutoplaySettings {
  frequency: number
  intensity: number
  size: number
  spread: number
  typeIds: string[]
}

export const defaultAutoplay: AutoplaySettings = {
  frequency: 1,
  intensity: 1,
  size: 1,
  spread: 100,
  typeIds: fireworkTypes.map(type => type.id),
}

export const autoplaySliders = [
  { key: 'frequency', label: 'Frequency', min: 0.5, max: 3, step: 0.1, unit: '×' },
  { key: 'intensity', label: 'Intensity', min: 1, max: 5, step: 1, unit: '' },
  { key: 'size', label: 'Size', min: 0.5, max: 1.5, step: 0.1, unit: '×' },
  { key: 'spread', label: 'Spread', min: 0, max: 100, step: 5, unit: '%' },
] as const

const storageKey = 'hanabi.autoplay'

export function loadAutoplay(): AutoplaySettings {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return defaultAutoplay
    const saved = JSON.parse(raw)
    const settings = { ...defaultAutoplay }
    for (const { key, min, max, step } of autoplaySliders) {
      const value = saved[key]
      if (Number.isFinite(value) && value >= min && value <= max && Number.isInteger(value * (1 / step))) {
        settings[key] = value
      }
    }
    if (Array.isArray(saved.typeIds)) {
      const ids = defaultAutoplay.typeIds.filter(id => saved.typeIds.includes(id))
      if (ids.length) settings.typeIds = ids
    }
    return settings
  } catch {
    return defaultAutoplay
  }
}

export function saveAutoplay(settings: AutoplaySettings): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings))
  } catch {
    // Keep the controls usable when browser storage is blocked.
  }
}

export class AutoplaySequence {
  private countdown = 0
  private lanes: number[] = []
  private intensity = 0

  advance(dt: number, settings: AutoplaySettings, width: number, height: number, skyline: number) {
    const { frequency, intensity, spread, typeIds } = settings
    // Count in single-shell time so live edits preserve progress to the next launch.
    this.countdown -= dt * frequency * intensity
    if (this.countdown > 0) return null
    this.countdown += rand(2.2, 4.4)

    // Visit each lane once per group in random order.
    if (!this.lanes.length || this.intensity !== intensity) {
      this.intensity = intensity
      this.lanes = Array.from({ length: intensity }, (_, i) => i)
    }
    const [lane] = this.lanes.splice(Math.floor(Math.random() * this.lanes.length), 1)
    const margin = Math.min(width, height) * 0.28
    const span = (width - 2 * margin) * spread / 100
    const jitter = intensity === 1 ? 0.5 : 0.3
    return {
      type: pickEnabledType(typeIds),
      target: {
        x: width / 2 + span * ((lane + 0.5 + rand(-jitter, jitter)) / intensity - 0.5),
        y: skyline * rand(0.36, 0.66),
      },
    }
  }
}
