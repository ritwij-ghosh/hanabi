import { rand } from './math'
import { soundDelay, soundPath } from './midtown/soundPath'
import { panorama } from './midtown/camera'
import { midtown } from './midtown/load'
import type { FireworkType, Vec2 } from './types'

type Report = FireworkType['burstSound']
type Sound = Report | 'lift' | 'fuse'
type AudioSessionType = 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record'
const RATE = 32000
// Tiny silent WAV used only when Safari has no Audio Session API.
const SILENT_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAABAAgAZGF0YQQAAAAAAA=='

// iOS treats Web Audio as ambient, so the silent switch mutes it. A playback
// session (or a looping media element on older Safari) ignores that switch.
function audioSession(): { type: AudioSessionType } | undefined {
  return 'audioSession' in navigator
    ? (navigator as Navigator & { audioSession: { type: AudioSessionType } }).audioSession
    : undefined
}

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

function synthesize(kind: Sound): AudioBuffer {
  const duration = { lift: 0.52, fuse: 1, boom: 2.3, crackle: 2.4, willow: 3.6 }[kind]
  const buffer = new AudioBuffer({ numberOfChannels: 1, length: Math.ceil(RATE * duration), sampleRate: RATE })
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
  private pending?: { time: number, play: (elapsed: number, ctx: AudioContext) => void }
  private warmup = 0
  private queue: (Sound | 'device')[] = []
  private activated = false
  private standby = 0
  private silent: HTMLAudioElement | null = null
  muted = false

  // Precompute one buffer per idle slice without needing an output device.
  prepare(): void {
    if (this.muted || typeof AudioContext === 'undefined') return
    const sounds: typeof this.queue = ['lift', 'fuse', 'device', 'boom', 'crackle', 'willow']
    this.queue = sounds.filter(kind => kind === 'device' ? !this.context : !this.samples.has(kind))
    this.warm()
  }

  private warm(): void {
    if (!this.queue.length || this.warmup) return
    const next = () => {
      this.warmup = 0
      if (this.muted) return
      const kind = this.queue.shift()
      if (kind === 'device') this.prepareDevice()
      else if (kind) this.sample(kind)
      this.warm()
    }
    this.warmup = window.requestIdleCallback
      ? window.requestIdleCallback(next, { timeout: 150 })
      : window.setTimeout(next, 24)
  }

  private prepareDevice(): void {
    if (this.context || this.activated) return
    try {
      const ctx = this.open()
      if (ctx.state === 'running') {
        // Don't immediately suspend a ready device just as the first tap
        // arrives. Park it if the visitor stays on the intro.
        this.standby = window.setTimeout(() => {
          if (this.activated || this.context !== ctx || ctx.state !== 'running') return
          void ctx.suspend().then(() => {
            if (this.context === ctx && this.activated) this.unlock()
          }).catch(() => {})
        }, 10000)
      }
    } catch {
      // Gesture-only devices can still use the prepared buffers.
    }
  }

  setMuted(muted: boolean): void {
    if (this.muted === muted) return
    this.muted = muted
    if (muted) {
      this.pending = undefined
      this.releasePlayback()
    } else {
      this.unlock()
      this.prepare()
    }
    if (!this.context || !this.master) return
    const now = this.context.currentTime
    this.master.gain.setTargetAtTime(muted ? 0 : 1, now, 0.003)
    if (muted) {
      for (const source of this.active) source.stop(now + 0.018)
    }
  }

  // Call resume synchronously in the gesture. A blocked resume can stay
  // pending indefinitely, so it must never gate a subsequent touchend.
  unlock(): void {
    if (this.muted || typeof AudioContext === 'undefined') return
    this.activated = true
    this.claimPlayback()
    try {
      if (this.context?.state === 'closed') this.active.clear()
      const ctx = !this.context || this.context.state === 'closed' ? this.open() : this.context
      if (ctx.state === 'running') this.flush()
      else void ctx.resume().then(() => this.flush()).catch(() => { /* Retry on the next gesture. */ })
    } catch {
      // Some devices refuse even the constructor before touch release.
    }
  }

  visibilityChanged(hidden: boolean): void {
    if (hidden) {
      this.pending = undefined
      for (const source of this.active) source.stop()
      this.silent?.pause()
    } else if (this.activated) {
      this.unlock()
    }
  }

  private claimPlayback(): void {
    const session = audioSession()
    if (session) {
      session.type = 'playback'
      return
    }
    if (typeof Audio === 'undefined') return
    if (!this.silent) {
      this.silent = new Audio(SILENT_WAV)
      this.silent.loop = true
      this.silent.preload = 'auto'
      this.silent.setAttribute('playsinline', 'true')
    }
    void this.silent.play().catch(() => { /* Retry on the next gesture. */ })
  }

  private releasePlayback(): void {
    const session = audioSession()
    if (session?.type === 'playback') session.type = 'auto'
    this.silent?.pause()
  }

  private flush(): void {
    if (this.muted || this.context?.state !== 'running' || !this.pending) return
    const { time, play } = this.pending
    this.pending = undefined
    play((performance.now() - time) / 1000, this.context)
  }

  private open(): AudioContext {
    const ctx = new AudioContext({ latencyHint: 'interactive' })
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -9
    limiter.knee.value = 5
    limiter.ratio.value = 12
    limiter.attack.value = 0.002
    limiter.release.value = 0.18
    this.master = ctx.createGain()
    limiter.connect(this.master).connect(ctx.destination)
    this.limiter = limiter
    this.context = ctx
    ctx.onstatechange = () => this.flush()

    return ctx
  }

  launch(pan: number, flight: number, kind: Report, depth: number): void {
    if (this.muted || typeof AudioContext === 'undefined') return
    // Prioritize the selected report even if the user taps before idle time.
    if (!this.samples.has(kind)) {
      this.queue = [kind, ...this.queue.filter(item => item !== kind)]
      this.warm()
    }
    // Only the most recent cue can survive a blocked device. Never replay
    // a backlog of launches when the browser eventually grants audio.
    const play = (elapsed: number) => {
      if (elapsed >= flight) return
      const { gain, cutoff } = soundPath(depth, pan)
      this.play('lift', pan, 0.49 * gain, rand(0.88, 1.14), cutoff)
      this.play('fuse', pan, 0.085 * gain, 1 / Math.max(flight - elapsed, 0.1), cutoff)
    }
    this.pending = { time: performance.now(), play }
    this.unlock()
  }

  burst(kind: Report, origin: Vec2, depth: number, width: number, height: number): void {
    if (this.muted || typeof AudioContext === 'undefined') return
    const play = (elapsed: number, ctx: AudioContext) => {
      const flash = ctx.currentTime - elapsed
      const rate = rand(0.92, 1.07)
      const volume = kind === 'willow' ? 0.62 : 0.82
      // On a slow connection the direct report is independent of the map.
      const paths = midtown?.burstPaths(origin, depth, width, height) ??
        [soundPath(depth, Math.sin((origin.x - width / 2) / panorama(width, height).focal))]
      // With delay off, a recovered cue still plays at once. With delay on,
      // skip the report if its travel time has already passed.
      if (soundDelay && elapsed > paths[0].delay) return
      for (const path of paths) {
        this.play(kind, path.pan, volume * path.gain, rate, path.cutoff, flash + path.delay)
      }
    }
    this.pending = { time: performance.now(), play }
    this.flush()
  }

  close(): void {
    if (window.cancelIdleCallback) window.cancelIdleCallback(this.warmup)
    else window.clearTimeout(this.warmup)
    window.clearTimeout(this.standby)
    this.warmup = 0
    this.queue = []
    this.activated = false
    this.pending = undefined
    this.releasePlayback()
    this.silent = null
    if (this.context) {
      this.context.onstatechange = null
      if (this.context.state !== 'closed') void this.context.close().catch(() => {})
    }
    this.context = this.master = this.limiter = null
    this.samples.clear()
    this.active.clear()
  }

  private sample(kind: Sound): AudioBuffer {
    let sample = this.samples.get(kind)
    if (!sample) {
      sample = synthesize(kind)
      this.samples.set(kind, sample)
    }
    return sample
  }

  private play(kind: Sound, pan: number, volume: number, rate: number, cutoff: number, when = 0): void {
    const ctx = this.context
    if (this.muted || !ctx || ctx.state !== 'running' || !this.limiter) return
    const source = ctx.createBufferSource()
    source.buffer = this.sample(kind)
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
