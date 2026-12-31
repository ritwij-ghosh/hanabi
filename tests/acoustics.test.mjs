import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

const { burstPaths } = (await runnerImport('./midtown/acoustics.ts', { configFile: false })).module
const { soundDelay } = (await runnerImport('./midtown/soundPath.ts', { configFile: false })).module
const center = { x: 720, y: 320 }
const travel = distance => soundDelay ? distance / 343 : 0

test('direct sound travels at 343 m/s, losing pressure and treble with range', () => {
  const [near, far] = [210, 400].map(depth => burstPaths(center, depth, 1440, 900)[0])
  assert.equal(near.delay, travel(210))
  assert.equal(far.delay, travel(400))
  assert.equal(far.gain / near.gain, 210 / 400)
  assert.ok(far.cutoff < near.cutoff)
  assert.equal(near.pan, 0)
})

test('Midtown reflections arrive later, softer and darker across the viewport', () => {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    for (const depth of [210, 280, 400]) {
      for (const x of [0, w / 2, w]) {
        const [direct, ...echoes] = burstPaths({ x, y: h / 3 }, depth, w, h)
        assert.ok(echoes.length > 0 && echoes.length <= 3)
        let previous = direct.delay
        for (const echo of echoes) {
          assert.ok(soundDelay ? echo.delay > previous : echo.delay === 0)
          assert.ok(echo.gain > 0 && echo.gain < direct.gain)
          assert.ok(echo.cutoff > 0 && echo.cutoff < direct.cutoff)
          assert.ok(Math.abs(echo.pan) <= 1)
          previous = echo.delay
        }
      }
    }
  }
})

test('moving a burst at fixed range changes its echoes and stereo placement', () => {
  const [left, right] = [80, 1360].map(x => burstPaths({ x, y: 320 }, 300, 1440, 900))
  assert.equal(left[0].delay, right[0].delay)
  assert.ok(left[0].pan < 0 && right[0].pan > 0)
  if (soundDelay) assert.notDeepEqual(left.slice(1).map(p => p.delay), right.slice(1).map(p => p.delay))
  else assert.deepEqual(left.slice(1).map(p => p.delay), right.slice(1).map(() => 0))
  assert.notDeepEqual(left.slice(1).map(p => p.pan), right.slice(1).map(p => p.pan))
})
