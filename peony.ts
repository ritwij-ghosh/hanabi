import { pick, rand } from './math'
import { stars } from './shared'
import type { FireworkType } from './types'

const colors = ['#ff244d', '#ff4a19', '#38ff92', '#ad57ff', '#308cff']

export const peony: FireworkType = {
  id: 'peony',
  name: 'Peony',
  blurb: 'Round burst of even stars',
  accent: '#ff6b8a',
  rocketColor: '#ffd6a5',
  burstColors: colors,
  burstSound: 'boom',
  burst(origin, scale) {
    const color = pick(colors)
    const particles = stars({
      count: Math.round(168 * scale), speed: rand(72, 83), spread: 0.085,
      drag: 0.034, life: [1.04, 1.48], size: 1.55, color,
    })
    particles.push(...stars({
      count: 32, speed: 28, spread: 0.26,
      drag: 0.05, life: [0.45, 0.94], size: 1.05, color: '#ffca78',
    }))
    return { origin, scale, color, particles }
  },
}
