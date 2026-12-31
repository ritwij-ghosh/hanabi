import { pick, rand } from './math'
import { stars } from './shared'
import type { FireworkType } from './types'

const colors = ['#ff335d', '#27baff', '#ff7028', '#ac64ff', '#44ffc4']

export const chrysanthemum: FireworkType = {
  id: 'chrysanthemum',
  name: 'Chrysanthemum',
  blurb: 'Dense flower with long rays',
  accent: '#7bdff2',
  rocketColor: '#caf0f8',
  burstColors: colors,
  burstSound: 'crackle',
  burst(origin, scale) {
    const color = pick(colors)
    const particles = stars({
      count: Math.round(115 * scale), speed: rand(78, 90), spread: 0.12,
      drag: 0.037, life: [1.54, 2.05], size: 1.32, color, trail: 'silver',
    })
    particles.push(...stars({
      count: Math.round(52 * scale), speed: 43, spread: 0.14,
      drag: 0.052, life: [1.05, 1.5], size: 1.12, color: '#ffe4a6', trail: 'gold',
    }))
    return { origin, scale, color, particles }
  },
}
