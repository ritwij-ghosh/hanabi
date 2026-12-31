import { advectAir, createAirParcel, type AirParcel } from './air'
import { rand } from './math'
import { STEP } from './shared'
import type { Shell } from './shell'

interface Puff {
  air: AirParcel
  age: number
  lifetime: number
  radius: number
  dx: number
  dy: number
  depth: number
  ppm: number
  trail: boolean
}

const MAX_PUFFS = 192

export class Smoke {
  puffs: Puff[] = []

  emit(shell: Shell, trail: boolean): void {
    const { origin, ppm } = shell
    const count = trail ? 1 : 16
    if (this.puffs.length + count > MAX_PUFFS) {
      this.puffs.splice(0, this.puffs.length + count - MAX_PUFFS)
    }
    for (let i = 0; i < count; i++) {
      const angle = shell.phase + i * 2.4 + rand(-0.24, 0.24)
      const speed = trail ? 0 : rand(9, 53) * ppm
      const x = origin.x + (trail ? shell.x * ppm : 0)
      const y = origin.y + (trail ? shell.y * ppm : 0)
      this.puffs.push({
        air: createAirParcel(x, y, Math.random() * 4294967296),
        age: 0,
        lifetime: trail ? rand(3.5, 5.5) : rand(9, 14),
        radius: (trail ? rand(1, 2.5) : rand(3, 7)) * ppm,
        dx: speed * Math.cos(angle),
        dy: speed * Math.sin(angle),
        depth: shell.depth, ppm, trail,
      })
    }
  }

  update(time: number, width: number, height: number): void {
    let active = 0
    for (const puff of this.puffs) {
      puff.age += STEP
      if (puff.age >= puff.lifetime) continue
      const { air, ppm, age } = puff
      advectAir(air, time, STEP, width, height)
      // Expansion loses momentum to air. Hot gas rises until it cools.
      const impulse = Math.exp(-2.1 * age)
      air.x += puff.dx * impulse * STEP
      air.y += (puff.dy * impulse - 2.3 * ppm * Math.exp(-0.58 * age)) * STEP
      puff.radius += ppm * STEP * (puff.trail ? 1.65 : 0.85 + 15 * impulse)
      this.puffs[active++] = puff
    }
    this.puffs.length = active
  }
}
