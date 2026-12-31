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
