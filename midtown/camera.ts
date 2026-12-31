import type { Point } from './paint'

export const eye: Point = [-730, 175] // Georgia Tech, local east/north metres from 33.78, -84.39
export const eyeHeight = 94
export const cameraBearing = (-14 * Math.PI) / 180
export const distance = ([x, y]: Point) => Math.hypot(x - eye[0], y - eye[1])
export const bearing = ([x, y]: Point) => Math.atan2(y - eye[1], x - eye[0])

type Project = (p: Point, z: number) => Point

export function panorama(width: number, height: number) {
  // A level cylindrical panorama keeps verticals straight across the wide view.
  const fov = (111 * Math.PI) / 180
  const focal = width / fov
  const vertical = Math.min(Math.max(focal * 1.17, Math.min(focal * 1.8, height * 0.8)), height * 0.98)
  const horizon = height - Math.min(height * 0.184, vertical * 0.24)
  const project: Project = (p, z) => [
    width * 0.5 - (bearing(p) - cameraBearing) * focal,
    horizon + ((eyeHeight - z) * vertical) / distance(p),
  ]
  return { focal, horizon, project, vertical }
}
