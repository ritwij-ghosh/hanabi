import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'
import map from '../midtown/map.json' with { type: 'json' }

const load = async (path) => (await runnerImport(path, { configFile: false })).module
const { panorama } = await load('./midtown/city.ts')
const { tower } = await load('./midtown/facade.ts')
const { atlantaMidtown } = await load('./atlantaMidtown.ts')

function center(coords) {
  return [0, 1].map((axis) => {
    const values = coords.filter((_, i) => i % 2 === axis)
    return (Math.min(...values) + Math.max(...values)) / 2
  })
}

test('mapped buildings are unique, extrudable and use positive heights', () => {
  const seen = new Set()
  for (const [id, h, floors, , coords] of map.buildings) {
    assert.ok(!seen.has(id), 'duplicate way ' + id)
    seen.add(id)
    assert.ok(
      h > 0 && floors > 0 && coords.length >= 6 && coords.length % 2 === 0 && coords.every(Number.isFinite),
      'invalid way ' + id,
    )
  }
})

for (const [w, h] of [
  [1600, 950],
  [2560, 1080],
  [390, 844],
  [844, 390],
]) {
  test('Georgia Tech sight lines and sky clearance at ' + w + ' × ' + h, () => {
    const { project } = panorama(w, h)
    let previous = 0
    for (const name of ['atlantic', 'google', 'mark', 'hub', 'ncrNorth', 'ncrSouth', 'pencil', 'truist']) {
      const row = map.buildings.find(([id]) => id === tower[name])
      assert.ok(row, 'missing ' + name)
      const [x, y] = project(center(row[4]), row[1])
      assert.ok(x > previous && x < w && y < h, 'out of view or order: ' + name)
      previous = x
    }
    for (const [id, height, , , coords] of map.buildings) {
      const [x, y] = project(center(coords), height + (id === tower.truist ? 10 : 0))
      if (x > 0 && x < w)
        assert.ok(y >= h * (1 - atlantaMidtown.skylineRatio), 'way ' + id + ' crosses the launch boundary')
    }
  })
}
