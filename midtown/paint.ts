export type Context = CanvasRenderingContext2D
export type Point = [number, number]

export function surface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width)
  canvas.height = Math.ceil(height)
  return canvas.getContext('2d')!
}

export function polygon(ctx: Context, points: Point[], color: string | CanvasGradient) {
  ctx.fillStyle = color
  ctx.beginPath()
  for (const [x, y] of points) ctx.lineTo(x, y)
  ctx.closePath()
  ctx.fill()
}

export function line(ctx: Context, a: Point, b: Point, color: string, width: number) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(...a)
  ctx.lineTo(...b)
  ctx.stroke()
}

export function halo(ctx: Context, x: number, y: number, r: number, color: string, strength = 1) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r)
  gradient.addColorStop(0, color)
  gradient.addColorStop(0.15, color + '82')
  gradient.addColorStop(0.45, color + '2b')
  gradient.addColorStop(1, color + '00')
  ctx.globalAlpha = strength
  ctx.fillStyle = gradient
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  ctx.globalAlpha = 1
}
