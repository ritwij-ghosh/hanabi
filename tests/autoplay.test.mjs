import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

async function load(path) {
  return (await runnerImport(path, { configFile: false })).module
}

const { AutoplaySequence, defaultAutoplay, loadAutoplay, saveAutoplay } = await load('./autoplay.ts')
const { fireworkTypes } = await load('./fireworkRegistry.ts')
const { STEP } = await load('./shared.ts')
const { launch, advance, Embers } = await load('./shell.ts')

test('autoplay defaults to double frequency, intensity two and all registered types', () => {
  assert.deepEqual(defaultAutoplay.typeIds, fireworkTypes.map(type => type.id))
  assert.equal(defaultAutoplay.frequency, 2)
  assert.equal(defaultAutoplay.size, 1)
  assert.equal(defaultAutoplay.intensity, 2)
  assert.equal(defaultAutoplay.spread, 100)
  const sequence = new AutoplaySequence()
  assert.ok(sequence.advance(0, defaultAutoplay, 1200, 800, 540))
  assert.equal(sequence.advance(STEP, defaultAutoplay, 1200, 800, 540), null)
})

test('each shell gets a fresh random gap, even at maximum intensity and frequency', t => {
  let random = 0
  t.mock.method(Math, 'random', () => random)
  const sequence = new AutoplaySequence()
  const settings = { ...defaultAutoplay, frequency: 3, intensity: 5 }
  const tick = dt => sequence.advance(dt, settings, 1200, 800, 540)
  assert.ok(tick(0))
  random = 0.95
  assert.equal(tick(0.14), null)
  assert.ok(tick(0.01))
  assert.equal(tick(0.25), null)
  assert.ok(tick(0.04))
})

test('changes mid-gap affect the next shell without restarting the countdown', t => {
  t.mock.method(Math, 'random', () => 0.5)
  const sequence = new AutoplaySequence()
  const initial = { ...defaultAutoplay, frequency: 1, intensity: 1 }
  sequence.advance(0, initial, 1200, 800, 540)
  assert.equal(sequence.advance(1.5, initial, 1200, 800, 540), null)
  const settings = { ...defaultAutoplay, frequency: 2, intensity: 5, typeIds: ['willow'], spread: 0 }
  assert.equal(sequence.advance(0.17, settings, 800, 600, 420), null)
  const shot = sequence.advance(0.02, settings, 800, 600, 420)
  assert.equal(shot.type.id, 'willow')
  assert.equal(shot.target.x, 400)
})

test('autoplay varies position and height across the available sky without repeating a spot', t => {
  // Exercise both ends of the range with a reproducible stream of positions.
  let seed = 32
  t.mock.method(Math, 'random', () => (seed = seed * 16807 % 2147483647) / 2147483647)
  for (const [width, height] of [[1440, 900], [375, 812]]) {
    const skyline = height * 0.65
    for (const spread of [0, 50, 100]) {
      const settings = { ...defaultAutoplay, intensity: 5, typeIds: ['willow'], spread }
      const sequence = new AutoplaySequence()
      const xs = [], ys = []
      for (let tick = 0; tick < 60 / STEP; tick++) {
        const shot = sequence.advance(STEP, settings, width, height, skyline)
        if (!shot) continue
        assert.equal(shot.type.id, 'willow')
        const x = shot.target.x / width
        const y = shot.target.y / skyline
        assert.ok(Math.abs(x - 0.5) <= 0.5 * spread / 100)
        assert.ok(y > 0 && y < 1)
        if (xs.length) {
          assert.ok(Math.abs(x - xs.at(-1)) >= 0.1 * spread / 100)
          assert.ok(Math.abs(y - ys.at(-1)) >= 0.07)
        }
        xs.push(x)
        ys.push(y)
      }
      assert.ok(Math.max(...xs) - Math.min(...xs) >= 0.7 * spread / 100)
      assert.ok(Math.min(...ys) < 0.25 && Math.max(...ys) > 0.77)
    }
  }
})

test('burst size changes expansion without changing flight or star count', t => {
  t.mock.method(Math, 'random', () => 0.5)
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
  assert.deepEqual(loadAutoplay(), defaultAutoplay)
  const settings = { frequency: 2.3, intensity: 4, size: 0.7, spread: 35, typeIds: ['willow'] }
  saveAutoplay(settings)
  assert.deepEqual(loadAutoplay(), settings)
  saveAutoplay({ frequency: 0, intensity: 2.5, size: -2, spread: 101, typeIds: ['removed'] })
  assert.deepEqual(loadAutoplay(), defaultAutoplay)
  delete globalThis.localStorage
  saveAutoplay(settings)
  assert.deepEqual(loadAutoplay(), defaultAutoplay)
})
