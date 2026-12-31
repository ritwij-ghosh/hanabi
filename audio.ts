import { rand } from './math'
import { burstPaths, soundPath } from './midtown/acoustics'
import type { FireworkType, Vec2 } from './types'

type Report = FireworkType['burstSound']
type Sound = Report | 'lift' | 'fuse'
const RATE = 32000

// A short pressure front, a negative phase, then turbulent low-frequency
// energy. High frequencies die away much faster than the rolling bass.
function report(data: Float32Array, offset: number, power: number, length: number): void {
  const start = Math.floor(offset * RATE)
  const end = Math.min(data.length, start + Math.ceil(length * RATE * 1.8))
  const decay = Math.exp(-4 / (length * RATE))
  const trebleDecay = Math.exp(-48 / (length * RATE))
  const frontDecay = Math.exp(-1 / (RATE * 0.0032 * length))
  let bass = 0, mid = 0, low = 0, sub = 0
  let rumble = power, crack = power, front = power
  for (let i = start; i < end; i++) {
    const noise = Math.random() * 2 - 1
    mid += 0.22 * (noise - mid)
    bass += 0.024 * (mid - bass)
    low += 0.016 * (bass - low)
    sub += 0.007 * (low - sub)
    const pulse = front * (1 - (i - start) / (RATE * 0.0032 * length))
    data[i] += pulse + (noise * 0.23 + mid * 0.64) * crack +
      (5.1 * (low - sub) + 1.35 * (bass - low) + 0.21 * (mid - bass)) * rumble
    rumble *= decay
    crack *= trebleDecay
    front *= frontDecay
  }
}

function sparks(data: Float32Array, willow: boolean): void {
  const count = willow ? 440 : 115
  for (let i = 0; i < count; i++) {
    const position = Math.random()
    const start = Math.floor(RATE * (0.14 + position * (willow ? 3.28 : 1.65)))
    let volume = (1 - position ** 2) * (willow ? rand(0.009, 0.045) : rand(0.052, 0.36))
    const decay = Math.exp(-1 / (RATE * rand(0.002, willow ? 0.011 : 0.006)))
    let last = 0
    for (let j = start; j < start + RATE * 0.05; j++) {
      const sample = Math.random() * 2 - 1
      data[j] += volume * (sample - last * 0.62)
      last = sample
      volume *= decay
    }
  }
}

function synthesize(ctx: AudioContext, kind: Sound): AudioBuffer {
  const duration = { lift: 0.52, fuse: 1, boom: 2.3, crackle: 2.4, willow: 3.6 }[kind]
  const buffer = ctx.createBuffer(1, Math.ceil(RATE * duration), RATE)
  const data = buffer.getChannelData(0)
  if (kind === 'fuse') {
    let low = 0, high = 0, resonant = 0, velocity = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / RATE
      high += (0.46 - t * 0.28) * (Math.random() * 2 - 1 - high)
      low += 0.065 * (high - low)
      // Excite a narrow, drifting resonance within the airborne hiss.
      const frequency = 0.28 - 0.16 * t + 0.005 * Math.sin(t * 23)
      velocity = 0.986 * velocity + frequency * (high - low - resonant)
      resonant += frequency * velocity
      data[i] = (high - low + 0.35 * resonant) * Math.min(1, t * 22) * (1 - t) ** 1.4
    }
  } else if (kind === 'lift') {
    report(data, 0, 0.8, 0.26)
    report(data, 0.069, 0.21, 0.24)
  } else {
    report(data, 0, 0.83, kind === 'willow' ? 1.15 : 0.86)
    if (kind !== 'boom') sparks(data, kind === 'willow')
  }
  return buffer
}

export class ShowAudio {
  private context: AudioContext | null = null
  private limiter: DynamicsCompressorNode | null = null
  private master: GainNode | null = null
  private samples = new Map<Sound, AudioBuffer>()
  private active = new Set<AudioBufferSourceNode>()
  private warmup = 0
  muted = false

  // Device discovery can block the first launch. Prepare a silent graph
  // after first paint but leave playback suspended until a user gesture.
  prepare(): void {
    if (this.muted || this.context || typeof AudioContext === 'undefined') return
    const warm = () => {
      if (this.context || this.muted) return
      try {
        const ctx = this.open()
        if (ctx.state === 'running') void ctx.suspend()
        this.sample(ctx, 'lift')
        this.sample(ctx, 'fuse')
      } catch {
        // Some devices only allow opening the graph inside a gesture.
      }
    }
    this.warmup = window.requestIdleCallback
      ? window.requestIdleCallback(warm, { timeout: 500 })
      : window.setTimeout(warm, 100)
  }

  setMuted(muted: boolean): void {
    if (this.muted === muted) return
    this.muted = muted
    if (!muted) void this.unlock().catch(() => { /* Retry on the next launch. */ })
    if (!this.context || !this.master) return
    const now = this.context.currentTime
    this.master.gain.setTargetAtTime(muted ? 0 : 1, now, 0.003)
    if (muted) {
      for (const source of this.active) source.stop(now + 0.018)
    }
  }

  async unlock(): Promise<void> {
    if (this.muted || typeof AudioContext === 'undefined') return
    const ctx = this.context ?? this.open()
    if (ctx.state === 'suspended') await ctx.resume()
  }

  private open(): AudioContext {
    const ctx = new AudioContext({ latencyHint: 'interactive' })
    this.context = ctx
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -9
    limiter.knee.value = 5
    limiter.ratio.value = 12
    limiter.attack.value = 0.002
    limiter.release.value = 0.18
    this.master = ctx.createGain()
    limiter.connect(this.master).connect(ctx.destination)
    this.limiter = limiter

    return ctx
  }

  launch(pan: number, flight: number, kind: Report, depth: number): void {
    if (this.muted) return
    void this.unlock().then(() => {
      // Keep the input cue immediate, but give the ascent the same distance colouring.
      const { gain, cutoff } = soundPath(depth, pan)
      this.play('lift', pan, 0.49 * gain, rand(0.88, 1.14), cutoff)
      this.play('fuse', pan, 0.085 * gain, 1 / Math.max(flight, 0.1), cutoff)
      // Render the longer report once during flight, outside the input and break frames.
      const ctx = this.context
      if (ctx && !this.samples.has(kind)) {
        window.setTimeout(() => {
          if (ctx === this.context) this.sample(ctx, kind)
        }, 80)
      }
    }).catch(() => { /* A blocked audio device must not prevent a launch. */ })
  }

  burst(kind: Report, origin: Vec2, depth: number, width: number, height: number): void {
    const ctx = this.context
    if (this.muted || !ctx || ctx.state !== 'running') return
    // One audio-clock origin and one recording for the direct sound and
    // all its reflections. No timers or animation frames after the flash.
    const flash = ctx.currentTime
    const rate = rand(0.92, 1.07)
    const volume = kind === 'willow' ? 0.62 : 0.82
    for (const path of burstPaths(origin, depth, width, height)) {
      this.play(kind, path.pan, volume * path.gain, rate, path.cutoff, flash + path.delay)
    }
  }

  close(): void {
    if (window.cancelIdleCallback) window.cancelIdleCallback(this.warmup)
    else window.clearTimeout(this.warmup)
    void this.context?.close()
    this.context = this.master = this.limiter = null
    this.samples.clear()
    this.active.clear()
  }

  private sample(ctx: AudioContext, kind: Sound): AudioBuffer {
    let sample = this.samples.get(kind)
    if (!sample) {
      sample = synthesize(ctx, kind)
      this.samples.set(kind, sample)
    }
    return sample
  }

  private play(kind: Sound, pan: number, volume: number, rate: number, cutoff: number, when = 0): void {
    const ctx = this.context
    if (this.muted || !ctx || ctx.state !== 'running' || !this.limiter) return
    const source = ctx.createBufferSource()
    source.buffer = this.sample(ctx, kind)
    source.playbackRate.value = rate
    const panner = ctx.createStereoPanner()
    panner.pan.value = pan
    const gain = ctx.createGain()
    gain.gain.value = volume
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = Math.min(cutoff, ctx.sampleRate / 2)
    filter.Q.value = -3
    source.connect(filter).connect(gain).connect(panner).connect(this.limiter)
    this.active.add(source)
    source.onended = () => {
      this.active.delete(source)
      source.disconnect()
      filter.disconnect()
      gain.disconnect()
      panner.disconnect()
    }
    source.start(when)
  }
}
