import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

const load = async (path) => (await runnerImport(path, { configFile: false })).module
const { irradiance, collectLights } = await load('./lighting.ts')
const { launch, advance, Embers } = await load('./shell.ts')
const { fireworkTypes } = await load('./fireworkRegistry.ts')

test('illumination weakens with lateral and depth separation, and scales with power', () => {
  const light = { x: 400, y: 200, depth: 280, color: '#ff3800', intensity: 1 }
  const sample = (x, depth) => irradiance(light, x, 200, depth, 1, 50)
  assert.equal(sample(400, 280), 1)
  assert.equal(sample(400, 330), 0.5)
  assert.ok(Math.abs(sample(660, 280) - 0.5) < 1e-6)
  assert.ok(sample(660, 330) < 0.5)
  light.intensity = 0.4
  assert.equal(sample(400, 330), 0.2)
})

test('the shared light follows the flash, then the burning stars, then goes dark', () => {
  const shells = fireworkTypes.map((type, i) => launch(type, { x: 240 + 360 * i, y: 220 }, 1, 800))
  const embers = new Embers()
  const lights = []
  collectLights(shells, lights)
  assert.equal(lights.length, 0)
  for (const shell of shells) {
    shell.age = -1 / 120
    advance(shell, embers)
    assert.equal(shell.light.color, shell.color)
    assert.equal(shell.light.depth, shell.depth)
    assert.ok(shell.light.intensity > 1)
  }
  collectLights(shells, lights)
  assert.equal(lights.length, 3)
  for (let step = 1; step <= 5 * 120; step++) {
    embers.update()
    for (const shell of shells) advance(shell, embers)
    if (step === 60) {
      assert.ok(lights.every(light => light.intensity > 0 && light.intensity < 0.6))
    }
  }
  collectLights(shells, lights)
  assert.equal(lights.length, 0)
})

test('rapid launches retain the eight strongest active lights', () => {
  const shells = Array.from({ length: 20 }, (_, i) => ({ light: { intensity: (i + 1) / 20 } }))
  const lights = []
  collectLights(shells, lights)
  assert.equal(lights.length, 8)
  assert.equal(lights[0].intensity, 1)
  assert.equal(lights[7].intensity, 0.65)
})
