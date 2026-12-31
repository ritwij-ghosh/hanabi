import { city } from './midtown/city'
import { sky } from './midtown/sky'
import { clouds } from './midtown/clouds'
import type { Backdrop } from './types'

// Cache the projection, road bed and static skyline per viewport.
function prepare(width: number, height: number, dpr: number) {
  const skyline = city(width, height, dpr)
  return {
    width,
    height,
    dpr,
    skyline,
    night: sky(width, height, skyline.horizon, dpr),
    drift: clouds(width, height),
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
    }
    ctx.drawImage(scene.night, 0, 0, width, height)
    scene.drift(ctx, time, lights)
    const { image, top } = scene.skyline
    scene.skyline.drawRoads(ctx, time)
    ctx.drawImage(image, 0, top, width, height - top)
    scene.skyline.illuminate(ctx, lights)
  },
}
