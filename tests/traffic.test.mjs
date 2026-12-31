import test from 'node:test'
import assert from 'node:assert/strict'
import { runnerImport } from 'vite'

const { paths, driver } = (await runnerImport('./midtown/traffic.ts', { configFile: false })).module

test('vehicles follow contiguous roads, including both directions of the Connector', () => {
  const directions = new Set()
  for (const { segments, length, kind } of paths) {
    const first = segments[0],
      last = segments.at(-1)
    if (kind === 3 && length > 2000) directions.add(Math.sign(last.v - first.y))
    for (let i = 1; i < segments.length; i++) {
      const a = segments[i - 1],
        b = segments[i]
      assert.equal(a.u, b.x)
      assert.equal(a.v, b.y)
      assert.equal(a.offset + a.metres, b.offset)
    }
  }
  assert.deepEqual(directions, new Set([-1, 1]))
  assert.ok(paths.some((path) => path.kind === 2))
})

test('Brownian speed variations stay bounded and reproducible across frame rates', () => {
  const slow = driver(148, 21),
    fast = driver(148, 21),
    other = driver(272, 21)
  let prior = 0
  for (let frame = 1; frame <= 60 * 120; frame++) {
    const t = frame / 120
    const d = fast(t)
    assert.ok(d > prior && d - prior < 0.27)
    assert.ok(Math.abs(d - 21 * t) <= 10)
    if (frame % 4 === 0) assert.equal(slow(t), d)
    prior = d
    other(t)
  }
  assert.notEqual(other(60), prior)
})
