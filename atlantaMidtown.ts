import { panorama } from './midtown/camera'
import { midtown } from './midtown/load'
import { sky } from './midtown/sky'
import { prepareClouds } from './midtown/clouds'
import type { Backdrop, BurstLight } from './types'

// Build into detached surfaces. Replacing the scene on resize also drops
// unfinished work, so an old viewport can never overwrite the latest one.
function prepare(width: number, height: number, dpr: number) {
  const { horizon } = panorama(width, height)
  const night = sky(width, height, horizon, dpr)
  let drift: ((ctx: CanvasRenderingContext2D, time: number, lights: readonly BurstLight[]) => void) | undefined
  function* build() {
    drift = yield* prepareClouds(width, height)
    while (!midtown) yield 'waiting'
    return yield* midtown.city(width, height, dpr)
  }
  const work = build()
  let ready: ReturnType<typeof work.next> | undefined
  return {
    width, height, dpr, night,
    get drift() { return drift },
    advance() {
      if (ready?.done) return ready.value
      const deadline = performance.now() + 10
      do {
        ready = work.next()
        if (ready.done) return ready.value
        if (ready.value === 'waiting') return
      } while (performance.now() < deadline)
    },
  }
}

let scene: ReturnType<typeof prepare> | undefined

export const atlantaMidtown: Backdrop = {
  id: 'atlanta-midtown',
  name: 'Atlanta Midtown',
  skylineRatio: 1 / 3,
  draw(ctx, width, height, time, lights = []) {
    const dpr = ctx.getTransform().a
    if (!scene || scene.width !== width || scene.height !== height || scene.dpr !== dpr) {
      scene = prepare(width, height, dpr)
      ctx.drawImage(scene.night, 0, 0, width, height)
      return false
    }
    ctx.drawImage(scene.night, 0, 0, width, height)
    const view = scene.advance()
    scene.drift?.(ctx, time, lights)
    if (!view) return !!scene.drift && !midtown
    const { image, top, drawRoads, illuminate } = view
    drawRoads(ctx, time)
    ctx.drawImage(image, 0, top, width, height - top)
    illuminate(ctx, lights)
  },
}
