import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

async function load(path) {
  return (await runnerImport(path, { configFile: false })).module
}

const { defaultAutoplay, loadAutoplay, planVolley, saveAutoplay } = await load('./autoplay.ts')
const { fireworkTypes } = await load('./fireworkRegistry.ts')
const { launch, advance, Embers } = await load('./shell.ts')

test('autoplay starts with a single normal-size shell and all registered types', () => {
  assert.deepEqual(defaultAutoplay.typeIds, fireworkTypes.map(type => type.id))
  assert.equal(defaultAutoplay.frequency, 1)
  assert.equal(defaultAutoplay.size, 1)
  assert.equal(planVolley(defaultAutoplay, 1200, 800, 540).length, 1)
})

test('intensity, spread and type selection apply together in portrait and landscape', () => {
  const settings = { ...defaultAutoplay, intensity: 5, typeIds: ['willow'] }
  for (const [width, height] of [[1440, 900], [375, 812]]) {
    const skyline = height * 0.65
    for (const spread of [0, 50, 100]) {
      const shells = planVolley({ ...settings, spread }, width, height, skyline)
      assert.equal(shells.length, 5)
      const span = (width - 0.56 * Math.min(width, height)) * spread / 100
      shells.forEach(({ target, type }, index) => {
        assert.equal(type.id, 'willow')
        assert.ok(target.y > 0 && target.y < skyline)
        const start = (width - span) / 2 + index * span / 5
        assert.ok(target.x >= start && target.x <= start + span / 5)
      })
    }
  }
})

test('burst size changes expansion without changing flight or star count', t => {  t.mock.method(Math, 'random', () => 0.5)
  const target = { x: 400, y: 250 }
  const radii = []
  const shells = [0.5, 1, 1.5].map(size => launch(fireworkTypes[0], target, 1, 800, 280, size))
  for (const shell of shells) {
    const embers = new Embers()
    while (shell.age < 0.25) advance(shell, embers)
    assert.equal(shell.flight, shells[0].flight)
    assert.equal(shell.stars.length, shells[0].stars.length)
    radii.push(Math.max(...shell.stars.map(s => Math.hypot(s.x, s.y))))
  }
  assert.ok(radii[0] < radii[1] && radii[1] < radii[2])
})

test('saved settings round-trip and stale or unavailable storage falls back safely', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
  const storage = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  })
  const settings = { frequency: 2.3, intensity: 4, size: 0.7, spread: 35, typeIds: ['willow'] }
  saveAutoplay(settings)
  assert.deepEqual(loadAutoplay(), settings)
  saveAutoplay({ frequency: 0, intensity: 2.5, size: -2, spread: 101, typeIds: ['removed'] })
  assert.deepEqual(loadAutoplay(), defaultAutoplay)
  delete globalThis.localStorage
  saveAutoplay(settings)
  assert.deepEqual(loadAutoplay(), defaultAutoplay)
})
