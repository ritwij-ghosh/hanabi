import { rand } from './math'
import type { FireworkType } from './types'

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
  let bass = 0, mid = 0, low = 0
  let rumble = power, crack = power, front = power
  for (let i = start; i < end; i++) {
    const noise = Math.random() * 2 - 1
    mid += 0.22 * (noise - mid)
    bass += 0.032 * (mid - bass)
    low += 0.009 * (bass - low)
    const pulse = front * (1 - (i - start) / (RATE * 0.0032 * length))
    data[i] += pulse + (noise * 0.32 + mid * 0.61) * crack +
      (2.45 * (bass - low) + 0.28 * (mid - bass)) * rumble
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
    let low = 0, high = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / RATE
      high += (0.46 - t * 0.28) * (Math.random() * 2 - 1 - high)
      low += 0.065 * (high - low)
      data[i] = (high - low) * Math.min(1, t * 22) * (1 - t) ** 1.4
    }
  } else if (kind === 'lift') {
    report(data, 0, 0.8, 0.26)
    report(data, 0.069, 0.21, 0.24)
  } else {
    report(data, 0, 0.83, kind === 'willow' ? 1.15 : 0.86)
    // Diffuse reflections from progressively more distant surfaces.
    for (const delay of [0.083, 0.154, 0.268, 0.41, 0.62, 0.84]) {
      report(data, delay + rand(-0.012, 0.012), 0.24 * Math.exp(-delay * 2.9), 0.8)
    }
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
  muted = false

  setMuted(muted: boolean): void {
    this.muted = muted
    if (!this.context || !this.master) return
    const now = this.context.currentTime
    this.master.gain.setTargetAtTime(muted ? 0 : 1, now, 0.003)
    if (muted) {
      for (const source of this.active) source.stop(now + 0.018)
    }
  }

  async unlock(): Promise<void> {
    if (this.muted || typeof AudioContext === 'undefined') return
    if (!this.context) {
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
    }
    if (this.context.state === 'suspended') await this.context.resume()
  }

  launch(pan: number, flight: number, kind: Report): void {
    if (this.muted) return
    void this.unlock().then(() => {
      this.play('lift', pan, 0.49, rand(0.88, 1.14))
      this.play('fuse', pan, 0.16, 1 / flight)
      // Render the longer report once during flight, outside the input and break frames.
      const ctx = this.context
      if (ctx && !this.samples.has(kind)) {
        window.setTimeout(() => {
          if (ctx === this.context) this.sample(ctx, kind)
        }, 80)
      }
    }).catch(() => { /* A blocked audio device must not prevent a launch. */ })
  }

  burst(kind: Report, pan: number): void {
    this.play(kind, pan, kind === 'willow' ? 0.62 : 0.82, rand(0.92, 1.07))
  }

  close(): void {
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

  private play(kind: Sound, pan: number, volume: number, rate: number): void {
    const ctx = this.context
    if (this.muted || !ctx || ctx.state !== 'running' || !this.limiter) return
    const source = ctx.createBufferSource()
    source.buffer = this.sample(ctx, kind)
    source.playbackRate.value = rate
    const panner = ctx.createStereoPanner()
    panner.pan.value = pan
    const gain = ctx.createGain()
    gain.gain.value = volume
    source.connect(gain).connect(panner).connect(this.limiter)
    this.active.add(source)
    source.onended = () => {
      this.active.delete(source)
      source.disconnect()
      gain.disconnect()
      panner.disconnect()
    }
    source.start()
  }
}
