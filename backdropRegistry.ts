import type { Backdrop } from './types'
import { atlantaMidtown } from './atlantaMidtown'

export const backdrops: Backdrop[] = [atlantaMidtown]

export const DEFAULT_BACKDROP_ID = atlantaMidtown.id

const backdropById = new Map(backdrops.map((backdrop) => [backdrop.id, backdrop]))

export function getBackdrop(id: string): Backdrop {
  return backdropById.get(id) ?? atlantaMidtown
}

export function skylineTopFor(backdrop: Backdrop, height: number): number {
  return height * (1 - backdrop.skylineRatio)
}
