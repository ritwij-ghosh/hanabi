import type { Vec2 } from './types'

export function rand(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

export function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!
}

export function hypot(dx: number, dy: number): number {
  return Math.hypot(dx, dy)
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

export function pushTrail(trail: Vec2[], point: Vec2, maxLength: number): void {
  trail.push({ x: point.x, y: point.y })
  if (trail.length > maxLength) {
    trail.shift()
  }
}
