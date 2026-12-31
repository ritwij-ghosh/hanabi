import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

const { ShowAudio } = (await runnerImport('./audio.ts', { configFile: false })).module
const { soundDelay } = (await runnerImport('./midtown/soundPath.ts', { configFile: false })).module

// Simulate a browser that leaves resume() pending until touch release.
function device(t) {
  const idle = new Map()
  const starts = []
  const buffers = []
  let id = 0
  const ctx = {
    state: 'suspended',
    currentTime: 10,
    sampleRate: 48000,
    allowed: false,
    resume() {
      if (!this.allowed) return new Promise(() => {})
      this.state = 'running'
      this.onstatechange?.()
      return Promise.resolve()
    },
    async close() { this.state = 'closed' },
    createDynamicsCompressor: () => node({ threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} }),
    createStereoPanner: () => node({ pan: {} }),
    createBiquadFilter: () => node({ frequency: {}, Q: {} }),
    createGain: () => node({ gain: { setTargetAtTime() {} } }),
    createBufferSource: () => node({
      playbackRate: {},
      start(when) { starts.push({ buffer: this.buffer, when }) },
      stop() {},
    }),
  }
  function node(properties) {
    return { connect: target => target, disconnect() {}, ...properties }
  }
  globalThis.window = {
    requestIdleCallback(fn) { idle.set(++id, fn); return id },
    cancelIdleCallback(key) { idle.delete(key) },
    clearTimeout() {},
  }
  globalThis.AudioContext = class { constructor() { return ctx } }
  globalThis.AudioBuffer = class {
    constructor({ length, sampleRate }) {
      this.data = new Float32Array(length)
      this.duration = length / sampleRate
      buffers.push(this)
    }
    getChannelData() { return this.data }
  }
  const audio = new ShowAudio()
  t.after(() => {
    audio.close()
    delete globalThis.window
    delete globalThis.AudioContext
    delete globalThis.AudioBuffer
  })
  return { audio, ctx, starts, buffers, idle }
}

test('a blocked pointerdown can unlock on release without duplicating launch sounds', async t => {
  const { audio, ctx, starts } = device(t)
  audio.launch(0, 1, 'boom', 250)
  assert.equal(starts.length, 0)
  ctx.allowed = true
  audio.unlock()
  audio.unlock()
  await Promise.resolve()
  assert.deepEqual(starts.map(s => s.buffer.duration), [0.52, 1])
  assert.ok(starts.every(s => s.buffer.data.some(value => Math.abs(value) > 0.01)))
})

test('an interrupted context recovers the first report even without map geometry', t => {
  const { audio, ctx, starts } = device(t)
  audio.launch(0, 1, 'willow', 343)
  ctx.state = 'interrupted'
  audio.burst('willow', { x: 195, y: 200 }, 343, 390, 844)
  ctx.allowed = true
  audio.visibilityChanged(false)
  assert.equal(starts.length, 1)
  assert.equal(starts[0].buffer.duration, 3.6)
  if (soundDelay) assert.ok(starts[0].when > ctx.currentTime && starts[0].when <= ctx.currentTime + 1)
  else assert.ok(starts[0].when <= ctx.currentTime)
})

for (const action of ['mute', 'hide', 'close']) {
  test(action + ' cancels cues waiting for audio permission', t => {
    const { audio, ctx, starts } = device(t)
    audio.launch(0, 1, 'crackle', 300)
    if (action === 'mute') audio.setMuted(true)
    if (action === 'hide') audio.visibilityChanged(true)
    if (action === 'close') audio.close()
    ctx.allowed = true
    ctx.resume()
    audio.setMuted(false)
    assert.equal(starts.length, 0)
  })
}

test('idle synthesis caches all five sounds, prioritizes early taps and cancels on teardown', t => {
  const { audio, ctx, starts, buffers, idle } = device(t)
  audio.prepare()
  assert.equal(buffers.length, 0)
  ctx.allowed = true
  audio.launch(0, 1, 'willow', 250)
  assert.equal(idle.size, 1)
  for (const [key, fn] of idle) {
    idle.delete(key)
    fn()
  }
  assert.deepEqual(buffers.map(b => b.duration), [0.52, 1, 3.6, 2.3, 2.4])
  audio.burst('willow', { x: 100, y: 200 }, 250, 390, 844)
  assert.equal(starts[2].buffer, buffers[2])
  audio.close()
  audio.prepare()
  audio.close()
  assert.equal(idle.size, 0)
})

test('a constructor blocked until touch release still plays the first shell', t => {
  const { audio, ctx, starts } = device(t)
  const available = globalThis.AudioContext
  globalThis.AudioContext = class { constructor() { throw new Error('gesture required') } }
  audio.launch(0, 1, 'boom', 250)
  assert.equal(starts.length, 0)
  globalThis.AudioContext = available
  ctx.allowed = true
  audio.unlock()
  assert.equal(starts.length, 2)
})

test('unblocking audio after a flight has ended does not replay a stale lift', t => {
  const { audio, ctx, starts } = device(t)
  let now = 0
  t.mock.method(performance, 'now', () => now)
  audio.launch(0, 1, 'boom', 250)
  now = 2000
  ctx.allowed = true
  audio.unlock()
  assert.equal(starts.length, 0)
})

test('unlock claims a playback session so iPhone silent mode still plays', t => {
  const { audio, ctx } = device(t)
  const session = { type: 'auto' }
  const previous = Object.getOwnPropertyDescriptor(navigator, 'audioSession')
  Object.defineProperty(navigator, 'audioSession', { configurable: true, value: session })
  t.after(() => {
    if (previous) Object.defineProperty(navigator, 'audioSession', previous)
    else delete navigator.audioSession
  })
  ctx.allowed = true
  audio.unlock()
  assert.equal(session.type, 'playback')
  audio.setMuted(true)
  assert.equal(session.type, 'auto')
})
