import { rand } from './math'
import { stars } from './shared'
import type { FireworkType } from './types'

const color = '#ffac38'

export const willow: FireworkType = {
  id: 'willow',
  name: 'Willow',
  blurb: 'Long gold trails that droop',
  accent: '#f4c430',
  rocketColor: '#ffe8a3',
  burstColors: [color],
  burstSound: 'willow',
  burst(origin, scale) {
    const particles = stars({
      count: Math.round(86 * scale), speed: rand(52, 62), spread: 0.19,
      drag: 0.049, life: [3.15, 4.35], size: 1.12, color, trail: 'gold',
    })
    particles.push(...stars({
      count: 24, speed: 34, spread: 0.24,
      drag: 0.065, life: [2.2, 3.15], size: 0.87, color: '#ffdb89', trail: 'gold',
    }))
    return { origin, scale, color, particles }
  },
}
