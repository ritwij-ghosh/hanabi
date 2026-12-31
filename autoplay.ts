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

export function planVolley(settings: AutoplaySettings, width: number, height: number, skyline: number) {
  const { intensity, spread, typeIds } = settings
  const margin = Math.min(width * 0.28, height * 0.28)
  const span = (width - 2 * margin) * spread / 100
  // Give each shell a lane so wider volleys don't bunch up on one side.
  const jitter = intensity === 1 ? 0.5 : 0.3
  return Array.from({ length: intensity }, (_, i) => ({
    type: pickEnabledType(typeIds),
    target: {
      x: width / 2 + span * ((i + 0.5 + rand(-jitter, jitter)) / intensity - 0.5),
      y: skyline * rand(0.36, 0.66),
    },
  }))
}
