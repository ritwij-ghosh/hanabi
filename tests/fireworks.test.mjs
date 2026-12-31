// Run from the repo root with node --test tests/fireworks.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

async function load(path) {
  return (await runnerImport(path, { configFile: false })).module
}

const { ascentTime, belowBurst, integrate, GRAVITY, STEP } = await load('./shared.ts')
const { advance, Embers, launch } = await load('./shell.ts')
const { fireworkTypes } = await load('./fireworkRegistry.ts')
const { advectAir, createAirParcel } = await load('./air.ts')
const { Smoke } = await load('./smoke.ts')

test('ascent starts at the ground and decelerates into the target', () => {
  for (const height of [30, 100, 250]) {
    const t = ascentTime(height)
    assert.ok(Math.abs(belowBurst(t) - height) < 1e-8)
    assert.ok(belowBurst(t / 2) < height / 2)
    assert.equal(belowBurst(0), 0)
  }
})

test('without drag, the integrator matches free flight after one second', () => {
  const body = { x: 0, y: 0, z: 0, vx: 15, vy: -12, vz: 3, drag: 0 }
  for (let i = 0; i < 120; i++) integrate(body, STEP)
  assert.ok(Math.abs(body.x - 15) < 1e-8)
  assert.ok(Math.abs(body.y - (-12 + GRAVITY / 2)) < 1e-8)
  assert.ok(Math.abs(body.z - 3) < 1e-8)
})

for (const type of fireworkTypes) {
  test(`${type.name} breaks once in 3D and leaves drifting smoke after burnout`, () => {
    const shell = launch(type, { x: 400, y: 200 }, 1, 816)
    const smoke = new Smoke()
    const embers = new Embers()
    let breaks = 0
    for (let tick = 1; tick <= 16 * 120; tick++) {
      smoke.update(tick * STEP, 1280, 820)
      embers.update()
      if (advance(shell, embers)) {
        breaks++
        assert.ok(shell.stars.some(s => s.vz > 0))
        assert.ok(shell.stars.some(s => s.vz < 0))
        smoke.emit(shell, false)
      }
      if (tick === 8 * 120) {
        assert.equal(shell.stars.length, 0)
        assert.equal(embers.items.length, 0)
        assert.ok(smoke.puffs.length > 0)
        assert.ok(smoke.puffs.every(p => Number.isFinite(p.air.x + p.air.y)))
      }
    }
    assert.equal(breaks, 1)
    assert.equal(smoke.puffs.length, 0)
  })
}

test('cloud and smoke time steps agree, with independent Brownian motion', () => {
  function drift(seed, hz, diffusion) {
    const p = createAirParcel(480, 240, seed)
    for (let i = 1; i <= hz * 6; i++) advectAir(p, i / hz, 1 / hz, 1440, 900, diffusion)
    return p
  }
  const reference = drift(91, 120, 0)
  for (const hz of [24, 30, 60]) {
    const cloud = drift(91, hz, 0.35)
    const smoke = drift(91, 120, 0.35)
    assert.ok(Math.hypot(cloud.x - smoke.x, cloud.y - smoke.y) < 1e-6)
    assert.ok(cloud.x > 480)
    assert.notEqual(cloud.x, reference.x)
    assert.notEqual(cloud.x, drift(92, hz, 0.35).x)
  }
})

test('camera depth changes angular size, brightness and ascent without moving the target', () => {
  const target = { x: 520, y: 230 }
  const [near, far] = [210, 400].map(depth => launch(fireworkTypes[0], target, 1, 816, depth))
  assert.ok(near.ppm > far.ppm && near.transmission > far.transmission)
  assert.ok(near.flight < far.flight)
  for (const shell of [near, far]) {
    assert.ok(Math.abs(shell.origin.y + shell.y * shell.ppm - 816) < 1e-6)
    const embers = new Embers()
    for (let tick = 0; tick < 240 && shell.age < 0; tick++) advance(shell, embers)
    assert.ok(shell.stars.length > 0)
    assert.deepEqual(shell.origin, target)
    const smoke = new Smoke()
    smoke.emit(shell, false)
    assert.ok(smoke.puffs.every(p => p.depth === shell.depth))
  }
  assert.equal(near.stars.length, far.stars.length)
})
