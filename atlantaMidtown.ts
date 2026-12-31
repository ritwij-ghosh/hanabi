import { clouds } from './midtown/clouds'
import { hash } from './math'
import type { Backdrop } from './types'

const SKYLINE_RATIO = 1 / 3

type BuildingKind =
  | 'slab'
  | 'pencil'
  | 'atlantic'
  | 'promenade'
  | 'ncr'
  | 'google'
  | 'truist'
  | 'step'

interface Building {
  id: string
  name: string
  x: number
  w: number
  h: number
  kind: BuildingKind
  body: string
  window: string
  accent?: string
  layer: 0 | 1
}

const BUILDINGS: Building[] = [
  { id: 'far-1', name: 'Midtown slab', x: 0.0, w: 0.07, h: 0.34, kind: 'slab', body: '#0b1220', window: '#d7c48a', layer: 0 },
  { id: 'far-2', name: 'Midtown slab', x: 0.06, w: 0.055, h: 0.42, kind: 'step', body: '#0d1524', window: '#c9b57a', layer: 0 },
  { id: 'far-3', name: 'Midtown slab', x: 0.12, w: 0.06, h: 0.38, kind: 'slab', body: '#0a111c', window: '#e0cc90', layer: 0 },
  { id: 'far-4', name: 'Midtown slab', x: 0.2, w: 0.05, h: 0.46, kind: 'slab', body: '#0c1422', window: '#d2be84', layer: 0 },
  { id: 'far-5', name: 'Midtown slab', x: 0.27, w: 0.07, h: 0.4, kind: 'step', body: '#0b1320', window: '#cbb67c', layer: 0 },
  { id: 'far-6', name: 'Midtown slab', x: 0.36, w: 0.055, h: 0.5, kind: 'slab', body: '#0d1626', window: '#e4d09a', layer: 0 },
  { id: 'far-7', name: 'Midtown slab', x: 0.45, w: 0.06, h: 0.44, kind: 'slab', body: '#0a121e', window: '#d6c288', layer: 0 },
  { id: 'far-8', name: 'Midtown slab', x: 0.53, w: 0.05, h: 0.48, kind: 'step', body: '#0c1524', window: '#c8b478', layer: 0 },
  { id: 'far-9', name: 'Midtown slab', x: 0.61, w: 0.065, h: 0.41, kind: 'slab', body: '#0b1321', window: '#ddc892', layer: 0 },
  { id: 'far-10', name: 'Midtown slab', x: 0.7, w: 0.05, h: 0.47, kind: 'slab', body: '#0d1625', window: '#d0bc82', layer: 0 },
  { id: 'far-11', name: 'Midtown slab', x: 0.78, w: 0.07, h: 0.39, kind: 'step', body: '#0a121f', window: '#e2cc94', layer: 0 },
  { id: 'far-12', name: 'Midtown slab', x: 0.87, w: 0.055, h: 0.45, kind: 'slab', body: '#0c1423', window: '#cdb87e', layer: 0 },
  { id: 'far-13', name: 'Midtown slab', x: 0.94, w: 0.07, h: 0.36, kind: 'slab', body: '#0b1220', window: '#d8c58c', layer: 0 },

  { id: 'ncr-a', name: 'NCR', x: 0.055, w: 0.085, h: 0.5, kind: 'ncr', body: '#121a28', window: '#9ad7ff', accent: '#7ec8ff', layer: 1 },
  { id: 'ncr-b', name: 'NCR', x: 0.155, w: 0.068, h: 0.4, kind: 'ncr', body: '#101824', window: '#8ecfff', accent: '#6bb8f0', layer: 1 },
  { id: 'glass-1', name: 'Midtown tower', x: 0.195, w: 0.055, h: 0.56, kind: 'slab', body: '#141c2a', window: '#f0d48a', layer: 1 },
  { id: 'google', name: 'Google', x: 0.255, w: 0.1, h: 0.54, kind: 'google', body: '#151d2c', window: '#cfe8ff', accent: '#5ee0c5', layer: 1 },
  { id: 'atlantic', name: 'One Atlantic Center', x: 0.365, w: 0.075, h: 0.78, kind: 'atlantic', body: '#2a1c22', window: '#f3c98a', accent: '#c9844a', layer: 1 },
  { id: 'promenade', name: 'Promenade II', x: 0.45, w: 0.07, h: 0.68, kind: 'promenade', body: '#10151f', window: '#b9d4f0', accent: '#8fb4d8', layer: 1 },
  { id: 'pencil', name: 'Bank of America Plaza', x: 0.542, w: 0.048, h: 0.94, kind: 'pencil', body: '#16120f', window: '#f2d48a', accent: '#f0c14a', layer: 1 },
  { id: 'truist', name: 'Truist Plaza', x: 0.608, w: 0.092, h: 0.84, kind: 'truist', body: '#171c26', window: '#f0d9a0', accent: '#d7c08a', layer: 1 },
  { id: 'glass-2', name: 'Midtown tower', x: 0.71, w: 0.06, h: 0.6, kind: 'step', body: '#141b28', window: '#efd08a', layer: 1 },
  { id: 'glass-3', name: 'Midtown tower', x: 0.78, w: 0.07, h: 0.52, kind: 'slab', body: '#121925', window: '#9fd0ff', layer: 1 },
  { id: 'glass-4', name: 'Midtown tower', x: 0.86, w: 0.055, h: 0.58, kind: 'step', body: '#151c29', window: '#f0d48a', layer: 1 },
  { id: 'glass-5', name: 'Midtown tower', x: 0.925, w: 0.07, h: 0.46, kind: 'slab', body: '#111824', window: '#cfe0ff', layer: 1 },
]

function skylineBand(height: number): number {
  return height * SKYLINE_RATIO
}

function drawSky(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, '#04060f')
  sky.addColorStop(0.45, '#0a1430')
  sky.addColorStop(0.72, '#152448')
  sky.addColorStop(1, '#1c2740')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, height)

  const glow = ctx.createRadialGradient(
    width * 0.55,
    height * 0.78,
    20,
    width * 0.55,
    height * 0.78,
    width * 0.55,
  )
  glow.addColorStop(0, 'rgba(255, 176, 92, 0.16)')
  glow.addColorStop(1, 'rgba(255, 176, 92, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)

  for (let i = 0; i < 90; i += 1) {
    const sx = hash(i * 3.1) * width
    const sy = hash(i * 7.7) * height * 0.62
    const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 1.4 + i))
    const size = hash(i * 11.3) > 0.86 ? 1.6 : 1
    ctx.fillStyle = `rgba(255, 248, 230, ${0.25 + twinkle * 0.55})`
    ctx.fillRect(sx, sy, size, size)
  }

  const moonX = width * 0.82
  const moonY = height * 0.16
  ctx.beginPath()
  ctx.fillStyle = '#f4efe0'
  ctx.arc(moonX, moonY, Math.max(16, width * 0.018), 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.fillStyle = '#0a1430'
  ctx.arc(moonX + 8, moonY - 4, Math.max(13, width * 0.015), 0, Math.PI * 2)
  ctx.fill()
}

function drawWindows(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cols: number,
  rows: number,
  color: string,
  seed: number,
  time: number,
): void {
  if (w < 8 || h < 10 || cols < 1 || rows < 1) return
  const padX = w * 0.14
  const padY = h * 0.08
  const cellW = (w - padX * 2) / cols
  const cellH = (h - padY * 2) / rows
  const winW = Math.max(1.2, cellW * 0.42)
  const winH = Math.max(1.4, cellH * 0.38)

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const lit = hash(seed + row * 19.7 + col * 7.3)
      if (lit < 0.3) continue
      const flicker = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(time * 0.8 + lit * 18))
      ctx.fillStyle = color
      ctx.globalAlpha = 0.28 + flicker * 0.55
      ctx.fillRect(
        x + padX + col * cellW + (cellW - winW) / 2,
        y + padY + row * cellH + (cellH - winH) / 2,
        winW,
        winH,
      )
    }
  }
  ctx.globalAlpha = 1
}

function buildingBox(
  building: Building,
  width: number,
  height: number,
): { x: number; y: number; w: number; h: number; ground: number } {
  const band = skylineBand(height)
  const ground = height
  const h = band * building.h
  return {
    x: building.x * width,
    y: ground - h,
    w: building.w * width,
    h,
    ground,
  }
}

function drawSlab(
  ctx: CanvasRenderingContext2D,
  building: Building,
  width: number,
  height: number,
  time: number,
  seed: number,
): void {
  const box = buildingBox(building, width, height)
  ctx.fillStyle = building.body
  ctx.fillRect(box.x, box.y, box.w, box.h)
  if (building.kind === 'step') {
    ctx.fillRect(box.x + box.w * 0.18, box.y - box.h * 0.08, box.w * 0.64, box.h * 0.08)
    drawWindows(ctx, box.x, box.y, box.w, box.h, 4, Math.max(4, Math.round(box.h / 16)), building.window, seed, time)
    drawWindows(
      ctx,
      box.x + box.w * 0.18,
      box.y - box.h * 0.08,
      box.w * 0.64,
      box.h * 0.08,
      3,
      1,
      building.window,
      seed + 40,
      time,
    )
    return
  }
  drawWindows(ctx, box.x, box.y, box.w, box.h, 4, Math.max(5, Math.round(box.h / 15)), building.window, seed, time)
}

function drawNcr(
  ctx: CanvasRenderingContext2D,
  building: Building,
  width: number,
  height: number,
  time: number,
  seed: number,
): void {
  const box = buildingBox(building, width, height)
  const slant = box.w * 0.42
  ctx.beginPath()
  ctx.moveTo(box.x, box.ground)
  ctx.lineTo(box.x + box.w, box.ground)
  ctx.lineTo(box.x + box.w - slant, box.y)
  ctx.lineTo(box.x - slant, box.y)
  ctx.closePath()
  ctx.fillStyle = building.body
  ctx.fill()

  ctx.save()
  ctx.beginPath()
  ctx.moveTo(box.x, box.ground)
  ctx.lineTo(box.x + box.w, box.ground)
  ctx.lineTo(box.x + box.w - slant, box.y)
  ctx.lineTo(box.x - slant, box.y)
  ctx.closePath()
  ctx.clip()
  drawWindows(ctx, box.x, box.y, box.w, box.h, 5, Math.max(5, Math.round(box.h / 14)), building.window, seed, time)
  ctx.restore()

  ctx.strokeStyle = building.accent ?? '#7ec8ff'
  ctx.globalAlpha = 0.55
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(box.x - slant, box.y)
  ctx.lineTo(box.x + box.w - slant, box.y)
  ctx.stroke()
  ctx.globalAlpha = 1
}

function drawGoogle(
  ctx: CanvasRenderingContext2D,
  building: Building,
  width: number,
  height: number,
  time: number,
  seed: number,
): void {
  const box = buildingBox(building, width, height)
  ctx.fillStyle = building.body
  ctx.fillRect(box.x, box.y, box.w, box.h)
  drawWindows(ctx, box.x, box.y, box.w, box.h, 6, Math.max(6, Math.round(box.h / 13)), building.window, seed, time)

  const hue = (time * 28) % 360
  ctx.strokeStyle = `hsl(${hue} 80% 62%)`
  ctx.lineWidth = Math.max(1.4, box.w * 0.035)
  ctx.globalAlpha = 0.9
  ctx.strokeRect(box.x + 1, box.y + 1, box.w - 2, box.h - 2)

  ctx.beginPath()
  ctx.moveTo(box.x, box.y)
  ctx.lineTo(box.x + box.w, box.ground)
  ctx.moveTo(box.x + box.w, box.y)
  ctx.lineTo(box.x, box.ground)
  ctx.moveTo(box.x, box.y + box.h * 0.33)
  ctx.lineTo(box.x + box.w, box.y + box.h * 0.66)
  ctx.moveTo(box.x + box.w, box.y + box.h * 0.33)
  ctx.lineTo(box.x, box.y + box.h * 0.66)
  ctx.stroke()
  ctx.globalAlpha = 1

  ctx.fillStyle = `hsl(${(hue + 40) % 360} 85% 64%)`
  ctx.fillRect(box.x, box.y - 4, box.w, 4)
}

function drawAtlantic(
  ctx: CanvasRenderingContext2D,
  building: Building,
  width: number,
  height: number,
  time: number,
  seed: number,
): void {
  const box = buildingBox(building, width, height)
  const roof = box.h * 0.12
  ctx.fillStyle = building.body
  ctx.fillRect(box.x, box.y + roof, box.w, box.h - roof)
  drawWindows(
    ctx,
    box.x,
    box.y + roof,
    box.w,
    box.h - roof,
    5,
    Math.max(6, Math.round((box.h - roof) / 14)),
    building.window,
    seed,
    time,
  )

  ctx.beginPath()
  ctx.moveTo(box.x, box.y + roof)
  ctx.lineTo(box.x + box.w / 2, box.y)
  ctx.lineTo(box.x + box.w, box.y + roof)
  ctx.closePath()
  ctx.fillStyle = building.accent ?? '#c9844a'
  ctx.fill()

  ctx.strokeStyle = '#f0d7a2'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(box.x + box.w / 2, box.y)
  ctx.lineTo(box.x + box.w / 2, box.y - box.h * 0.06)
  ctx.stroke()
}

function drawPromenade(
  ctx: CanvasRenderingContext2D,
  building: Building,
  width: number,
  height: number,
  time: number,
  seed: number,
): void {
  const box = buildingBox(building, width, height)
  const roof = box.h * 0.1
  ctx.fillStyle = building.body
  ctx.fillRect(box.x, box.y + roof, box.w, box.h - roof)
  ctx.fillRect(box.x + box.w * 0.12, box.y + roof * 0.45, box.w * 0.76, roof * 0.55)
  drawWindows(
    ctx,
    box.x,
    box.y + roof,
    box.w,
    box.h - roof,
    4,
    Math.max(6, Math.round((box.h - roof) / 14)),
    building.window,
    seed,
    time,
  )

  ctx.beginPath()
  ctx.moveTo(box.x + box.w * 0.12, box.y + roof * 0.45)
  ctx.lineTo(box.x + box.w / 2, box.y)
  ctx.lineTo(box.x + box.w * 0.88, box.y + roof * 0.45)
  ctx.closePath()
  ctx.fillStyle = '#0b1018'
  ctx.fill()

  ctx.strokeStyle = building.accent ?? '#8fb4d8'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(box.x + box.w / 2, box.y)
  ctx.lineTo(box.x + box.w / 2, box.y - box.h * 0.05)
  ctx.stroke()
}

function drawPencil(
  ctx: CanvasRenderingContext2D,
  building: Building,
  width: number,
  height: number,
  time: number,
  seed: number,
): void {
  const box = buildingBox(building, width, height)
  const crown = box.h * 0.1
  const shaftTop = box.y + crown
  ctx.fillStyle = building.body
  ctx.fillRect(box.x, shaftTop, box.w, box.ground - shaftTop)
  ctx.fillRect(box.x + box.w * 0.12, shaftTop - box.h * 0.03, box.w * 0.76, box.h * 0.03)

  ctx.strokeStyle = 'rgba(255, 220, 150, 0.12)'
  ctx.lineWidth = 1
  for (let i = 1; i < 4; i += 1) {
    const lx = box.x + (box.w * i) / 4
    ctx.beginPath()
    ctx.moveTo(lx, shaftTop)
    ctx.lineTo(lx, box.ground)
    ctx.stroke()
  }

  drawWindows(
    ctx,
    box.x,
    shaftTop,
    box.w,
    box.ground - shaftTop,
    4,
    Math.max(10, Math.round((box.ground - shaftTop) / 13)),
    building.window,
    seed,
    time,
  )

  const glow = 0.7 + 0.3 * Math.sin(time * 2.1)
  ctx.fillStyle = `rgba(240, 176, 64, ${0.55 + glow * 0.3})`
  ctx.beginPath()
  ctx.moveTo(box.x + box.w * 0.12, shaftTop - box.h * 0.03)
  ctx.lineTo(box.x + box.w / 2, box.y)
  ctx.lineTo(box.x + box.w * 0.88, shaftTop - box.h * 0.03)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = `rgba(255, 214, 110, ${0.7 + glow * 0.25})`
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(box.x + box.w * 0.22, shaftTop - box.h * 0.03)
  ctx.lineTo(box.x + box.w / 2, box.y + crown * 0.2)
  ctx.lineTo(box.x + box.w * 0.78, shaftTop - box.h * 0.03)
  ctx.moveTo(box.x + box.w * 0.34, shaftTop - box.h * 0.03)
  ctx.lineTo(box.x + box.w / 2, box.y + crown * 0.45)
  ctx.lineTo(box.x + box.w * 0.66, shaftTop - box.h * 0.03)
  ctx.stroke()

  ctx.strokeStyle = '#ffe08a'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(box.x + box.w / 2, box.y)
  ctx.lineTo(box.x + box.w / 2, box.y - box.h * 0.055)
  ctx.stroke()
}

function drawTruist(
  ctx: CanvasRenderingContext2D,
  building: Building,
  width: number,
  height: number,
  time: number,
  seed: number,
): void {
  const box = buildingBox(building, width, height)
  const crown = box.h * 0.16
  const shaftTop = box.y + crown
  ctx.fillStyle = building.body
  ctx.fillRect(box.x, shaftTop, box.w, box.ground - shaftTop)
  drawWindows(
    ctx,
    box.x,
    shaftTop,
    box.w,
    box.ground - shaftTop,
    5,
    Math.max(8, Math.round((box.ground - shaftTop) / 13)),
    building.window,
    seed,
    time,
  )

  ctx.fillStyle = '#1c2330'
  ctx.fillRect(box.x + box.w * 0.06, shaftTop - crown * 0.22, box.w * 0.88, crown * 0.22)
  ctx.fillRect(box.x + box.w * 0.16, shaftTop - crown * 0.46, box.w * 0.68, crown * 0.24)
  ctx.fillRect(box.x + box.w * 0.26, shaftTop - crown * 0.68, box.w * 0.48, crown * 0.22)

  ctx.beginPath()
  ctx.fillStyle = building.accent ?? '#d7c08a'
  ctx.ellipse(box.x + box.w / 2, shaftTop - crown * 0.68, box.w * 0.2, crown * 0.2, 0, Math.PI, 0)
  ctx.fill()
  ctx.fillRect(box.x + box.w * 0.3, box.y + crown * 0.18, box.w * 0.4, crown * 0.28)

  ctx.fillStyle = '#f3e2b0'
  ctx.fillRect(box.x + box.w * 0.46, box.y, box.w * 0.08, crown * 0.2)
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  building: Building,
  width: number,
  height: number,
  time: number,
  seed: number,
): void {
  switch (building.kind) {
    case 'ncr':
      drawNcr(ctx, building, width, height, time, seed)
      break
    case 'google':
      drawGoogle(ctx, building, width, height, time, seed)
      break
    case 'atlantic':
      drawAtlantic(ctx, building, width, height, time, seed)
      break
    case 'promenade':
      drawPromenade(ctx, building, width, height, time, seed)
      break
    case 'pencil':
      drawPencil(ctx, building, width, height, time, seed)
      break
    case 'truist':
      drawTruist(ctx, building, width, height, time, seed)
      break
    default:
      drawSlab(ctx, building, width, height, time, seed)
  }
}

function drawStreet(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  const streetH = Math.max(10, height * 0.018)
  ctx.fillStyle = '#07090f'
  ctx.fillRect(0, height - streetH, width, streetH)

  ctx.fillStyle = 'rgba(255, 196, 110, 0.18)'
  for (let i = 0; i < 14; i += 1) {
    const x = ((i + 0.5) / 14) * width
    ctx.beginPath()
    ctx.arc(x, height - streetH - 3, 2.2, 0, Math.PI * 2)
    ctx.fill()
  }
}

let layer: ReturnType<typeof clouds> | undefined
let size = ''
export const atlantaMidtown: Backdrop = {
  id: 'atlanta-midtown',
  name: 'Atlanta Midtown',
  skylineRatio: SKYLINE_RATIO,
  draw(ctx, width, height, time) {
    drawSky(ctx, width, height, time)

    if (!layer || size !== [width,height].join()) {
      layer = clouds(width, height)
      size = [width,height].join()
    }
    layer(ctx, time)
    const haze = ctx.createLinearGradient(0, height * (1 - SKYLINE_RATIO) - 40, 0, height)
    haze.addColorStop(0, 'rgba(18, 28, 48, 0)')
    haze.addColorStop(1, 'rgba(18, 28, 48, 0.35)')
    ctx.fillStyle = haze
    ctx.fillRect(0, height * (1 - SKYLINE_RATIO) - 40, width, height * SKYLINE_RATIO + 40)

    BUILDINGS.filter((building) => building.layer === 0).forEach((building, index) => {
      drawBuilding(ctx, building, width, height, time, index * 17 + 3)
    })
    BUILDINGS.filter((building) => building.layer === 1).forEach((building, index) => {
      drawBuilding(ctx, building, width, height, time, index * 29 + 11)
    })
    drawStreet(ctx, width, height)
  },
}
