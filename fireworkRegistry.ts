import type { FireworkType } from './types'
import { chrysanthemum } from './chrysanthemum'
import { peony } from './peony'
import { willow } from './willow'

export const fireworkTypes: FireworkType[] = [peony, willow, chrysanthemum]

export const DEFAULT_FIREWORK_ID = peony.id

const fireworkById = new Map(fireworkTypes.map((type) => [type.id, type]))

export function getFireworkType(id: string): FireworkType | undefined {
  return fireworkById.get(id)
}

export function resolveEnabledTypes(enabledTypeIds: readonly string[]): FireworkType[] {
  const resolved = enabledTypeIds
    .map((id) => fireworkById.get(id))
    .filter((type): type is FireworkType => type !== undefined)
  return resolved.length > 0 ? resolved : [peony]
}

export function pickEnabledType(enabledTypeIds: readonly string[]): FireworkType {
  const enabled = resolveEnabledTypes(enabledTypeIds)
  return enabled[Math.floor(Math.random() * enabled.length)]!
}
