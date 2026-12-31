import { hash } from '../math'
import { line, type Context } from './paint'

// OpenStreetMap way IDs are stable across changes in the camera and map extent.
export const tower = {
  pencil: 39449840,
  atlantic: 39450314,
  promenade: 269637575,
  truist: 41390676,
  google: 1427404721,
  ncrNorth: 886033995,
  ncrSouth: 886033999,
  mark: 949064440,
  hub: 1292463852,
  symphony: 885660351,
  square: 26800371,
}

const tungsten = ['#ffe7ae', '#ffcb87', '#ffa357', '#ffecbd', '#fff4e6']
const office = ['#d3f2ff', '#a7d9fb', '#fff8d1', '#fff0b9', '#fbf8ec', '#9ac9db']

// Local axes run along the wall and down from its parapet, in metres.
export function facade(
  ctx: Context,
  id: number,
  side: number,
  w: number,
  h: number,
  rows: number,
  home: boolean,
  shade: number,
) {
  const ncr = id === tower.ncrNorth || id === tower.ncrSouth
  const google = id === tower.google
  const warm = id === tower.pencil || id === tower.atlantic
  const stone = warm || id === tower.hub || (!ncr && !google && id % 7 === 3)
  const seed = id % 31001
  const random = (i: number) => hash(seed + side * 981 + i)
  const floor = h / rows
  const glass = ncr || google || id === tower.truist
  const columns = Math.max(1, Math.round(w / (home ? 3.65 : stone ? 3 : 2.45)))
  const bay = w / columns
  const background = ctx.createLinearGradient(0, 0, 0, h)
  background.addColorStop(0, warm ? '#503839' : glass ? '#275378' : home ? '#393848' : '#293752')
  background.addColorStop(0.46, warm ? '#2a1b23' : glass ? '#12273b' : '#141b2c')
  background.addColorStop(1, '#070d19')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#01050f'
  ctx.globalAlpha = shade * 0.76
  ctx.fillRect(0, 0, w, h)
  // Long reflections change across curtain wall panels, independently of occupancy.
  for (let col = 0; col < columns; col++) {
    ctx.fillStyle = col % 3 === 0 && stone ? '#ffb25e' : '#80c8ff'
    ctx.globalAlpha = (glass ? 0.17 : 0.08) * random(col + 641)
    ctx.fillRect(col * bay, 0, bay * 0.68, h)
  }
  for (let row = 0; row < rows; row++) {
    const y = floor * row
    const floorLight = hash(seed + row * 13)
    const open = !home && (floorLight > 0.91 - hash(seed + 112) * 0.2 || (glass && row < 2))
    const hotel = home && row % 5 === 0
    const palette = home || stone || (!glass && hash(seed) < 0.35) || floorLight < 0.24 ? tungsten : office
    ctx.fillStyle = hotel ? '#9eb8df' : '#020713'
    ctx.globalAlpha = hotel ? 0.3 : 0.65
    ctx.fillRect(0, y, w, floor * (home ? 0.24 : 0.32))
    if (open) {
      ctx.fillStyle = palette[row % palette.length]
      ctx.globalAlpha = 0.22 * random(158 + row)
      ctx.fillRect(0, y + floor * 0.3, w, floor * 0.58)
    }
    const occupancy = open ? 0.91 : home ? 0.34 : 0.07 + 0.36 * floorLight
    const offset = row * 207
    for (let col = 0; col < columns; col++) {
      const suite = offset + Math.floor((col + (row % 2)) / (home ? 1.5 : 3))
      const lit = random(suite + 667) < occupancy
      const x = col * bay
      const window = bay * (stone ? 0.53 : home ? 0.66 : 0.87)
      const luck = random(offset + col + 335)
      const light = lit ? palette[Math.floor(random(suite + 996) * palette.length)] : '#010616'
      ctx.fillStyle = light
      ctx.globalAlpha = lit ? (0.26 + 0.7 * luck) * (0.73 + random(suite + 699) * 0.27) : 0.28 + 0.45 * luck
      ctx.fillRect(x, y + floor * 0.32, window, floor * (0.28 + 0.36 * random(offset + col + 61)))
      if (lit && luck > 0.4) {
        ctx.fillStyle = palette === tungsten ? '#ffe099' : '#fff9e2'
        ctx.globalAlpha = 0.3 + luck * 0.63
        ctx.fillRect(x, y + floor * 0.33, window * (0.4 + 0.55 * luck), floor * 0.14)
      }
    }
  }
  ctx.globalAlpha = 1
  if (!glass && !warm && id !== tower.mark && id !== tower.hub) {
    ctx.fillStyle = '#040912'
    ctx.globalAlpha = hash(seed + 84) * 0.44
    ctx.fillRect(0, 0, w, h)
    ctx.globalAlpha = 1
  }
  if (stone || glass || id === tower.mark) {
    ctx.fillStyle = stone ? '#ecac6c68' : '#adccff50'
    const interval = bay * (stone ? 2 : 4)
    for (let x = w - 0.58; x > 0; x -= interval) ctx.fillRect(x, 0, stone ? 0.7 : 0.34, h)
  }
  if (id === tower.mark || id === tower.hub) {
    // Concrete window surrounds, brick piers, and the recessed amenity floor.
    ctx.fillStyle = id === tower.mark ? '#b4b2aa94' : '#996752ad'
    for (let x = 0; x < w; x += bay * 4) ctx.fillRect(x, 0, 1.15, h)
    ctx.fillRect(0, 0, w, 1.6)
    ctx.fillRect(0, 0.72 * h, w, 1.5)
    ctx.fillStyle = '#ffdb9e'
    ctx.fillRect(w * 0.06, floor, w * 0.88, 0.65)
  }
  if (google && w > 20) {
    const bands = ['#64efff', '#60bdff', '#a683ff', '#ffa4de']
    const bottom = h - 26
    for (let j = 0; j < 4; j++) {
      const a = (bottom * j) / 4
      const b = (bottom * (j + 1)) / 4
      for (const x of [0, w / 2]) {
        line(ctx, [x, a], [x + w / 2, b], bands[j], 1.15)
        line(ctx, [x + w / 2, a], [x, b], bands[j], 1.15)
      }
      line(ctx, [0, a], [w, a], bands[j], 0.8)
    }
    for (const x of [0.6, w / 2, w - 0.6]) line(ctx, [x, 0], [x, bottom], '#89e6ff', 1.2)
  }
  if (ncr) {
    ctx.fillStyle = '#9cf9ff'
    ctx.fillRect(0, 0, w, 0.85)
    ctx.fillRect(0, h * 0.72, w, 0.68)
    ctx.fillStyle = '#adff7b'
    ctx.font = 'bold 5px Arial'
    ctx.fillText('NCR', w * 0.58, 6.5, w * 0.38)
  }
  if (!home && !warm && !glass && h > 75 && w > 14 && seed % 3 === 0) {
    ctx.fillStyle = ['#85eaff', '#ff9e48', '#9d9aff', '#ffd7a6'][seed % 4]
    ctx.fillRect(0, 0, w, 1.6)
    ctx.fillRect(0, 0, 0.85, h * 0.24)
  }
  if (id === tower.square || id === tower.truist) {
    ctx.fillStyle = '#d3eaffab'
    for (let x = 1; x < w; x += 7) ctx.fillRect(x, 0, 0.6, h)
  }
}
