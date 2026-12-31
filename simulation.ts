import { sceneScale } from './air'
import { collectLights } from './lighting'
import { Smoke } from './smoke'
import { getBackdrop, skylineTopFor } from './backdropRegistry'
import { AutoplaySequence, defaultAutoplay, type AutoplaySettings } from './autoplay'
import { fireworkTypes, pickEnabledType } from './fireworkRegistry'
import { ShowAudio } from './audio'
import { clamp } from './math'
import { STEP } from './shared'
import { advance, Embers, launch, type Shell } from './shell'
import { FireworkRenderer } from './fireworkRenderer'
import type { BurstLight, ShowDebugState, Vec2 } from './types'

export interface ShowOptions {
  backdropId: string
  enabledTypeIds: string[]
  muted: boolean
}

export class FireworksShow {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private audio = new ShowAudio()
  private backdropId: string
  private enabledTypeIds: string[]
  private shells: Shell[] = []
  private embers = new Embers()
  private lights: BurstLight[] = []
  private smoke = new Smoke()
  private time = 0
  private autoplay = defaultAutoplay
  private sequence?: AutoplaySequence
  private renderer = new FireworkRenderer()
  private accumulator = 0
  private raf = 0
  private warmup = 0
  private lastTime = 0
  private lastDraw = -Infinity
  private backdropReady = false
  private readonly onVisibility = () => this.audio.visibilityChanged(document.hidden)
  private running = false
  private width = 0
  private height = 0
  private launches = 0
  private bursts = 0
  private lastBurst: ShowDebugState['lastBurst'] = null

  constructor(canvas: HTMLCanvasElement, options: ShowOptions) {
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable')
    }
    this.canvas = canvas
    this.ctx = ctx
    this.backdropId = options.backdropId
    this.enabledTypeIds = [...options.enabledTypeIds]
    this.audio.setMuted(options.muted)
    this.resize()
  }

  start(): void {
    if (this.running) return
    this.running = true
    document.addEventListener('visibilitychange', this.onVisibility)
    this.audio.prepare()
    this.backdropReady = false
    this.lastTime = performance.now()
    const tick = (now: number) => {
      if (!this.running) return
      // Limit catch-up after a background tab resumes.
      this.accumulator += clamp((now - this.lastTime) / 1000, 0, 0.1)
      this.lastTime = now
      while (this.accumulator >= STEP) {
        this.update()
        this.accumulator -= STEP
      }
      // Clouds and traffic only need 30 fps at rest. A new launch or
      // resize always draws on the very next frame.
      if (!this.backdropReady || this.shells.length || this.embers.items.length || now - this.lastDraw >= 32) {
        this.draw(this.time)
        this.lastDraw = now
      }
      this.raf = requestAnimationFrame(tick)
    }
    this.raf = requestAnimationFrame(tick)
  }

  stop(): void {
    this.running = false
    cancelAnimationFrame(this.raf)
    if (window.cancelIdleCallback) window.cancelIdleCallback(this.warmup)
    else window.clearTimeout(this.warmup)
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.audio.close()
  }

  // Build one set of glow and smoke textures per idle slot during the intro.
  // The renderer still creates uncached colors on demand for early launches.
  prepareBursts(): void {
    const colors = fireworkTypes.flatMap(type => type.burstColors ?? [])
    const schedule = () => {
      if (!colors.length) return
      this.warmup = window.requestIdleCallback
        ? window.requestIdleCallback(next, { timeout: 80 })
        : window.setTimeout(next, 32)
    }
    const next = () => {
      this.renderer.prepareColor(colors.shift()!)
      schedule()
    }
    schedule()
  }

  resize(): void {
    const parent = this.canvas.parentElement ?? this.canvas
    const rect = parent.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = Math.max(1, Math.floor(rect.width))
    const height = Math.max(1, Math.floor(rect.height))
    if (width === this.width && height === this.height &&
        this.canvas.width === Math.floor(width * dpr) && this.canvas.height === Math.floor(height * dpr)) return
    this.width = width
    this.height = height
    this.backdropReady = false
    this.canvas.width = Math.floor(this.width * dpr)
    this.canvas.height = Math.floor(this.height * dpr)
    this.canvas.style.width = `${this.width}px`
    this.canvas.style.height = `${this.height}px`
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  setBackdropId(backdropId: string): void {
    this.backdropId = backdropId
    this.backdropReady = false
  }

  setEnabledTypeIds(enabledTypeIds: string[]): void {
    this.enabledTypeIds = [...enabledTypeIds]
  }

  setMuted(muted: boolean): void {
    this.audio.setMuted(muted)
  }

  unlockAudio(): void {
    this.audio.unlock()
  }

  setAutoplaySettings(settings: AutoplaySettings): void {
    this.autoplay = settings
  }

  setAutoplay(playing: boolean): void {
    // Launch immediately in the play gesture so the browser can enable audio.
    this.sequence = playing ? new AutoplaySequence() : undefined
    if (playing) this.advanceAutoplay(0)
  }

  private advanceAutoplay(dt: number): void {
    const shot = this.sequence?.advance(dt, this.autoplay, this.width, this.height, this.skylineTop())
    if (shot) this.launchToward(shot.target, shot.type, this.autoplay.size)
  }

  launchToward(target: Vec2, type = pickEnabledType(this.enabledTypeIds), size = 1): boolean {
    const skylineTop = this.skylineTop()
    if (target.y >= skylineTop) {
      return false
    }

    const scale = sceneScale(this.width, this.height)
    const shell = launch(type, target, scale, this.height - 4, undefined, size)
    this.shells.push(shell)
    this.launches += 1
    this.audio.launch(this.pan(target.x), shell.flight, type.burstSound, shell.depth)
    return true
  }

  getDebugState(): ShowDebugState {
    return {
      width: this.width,
      height: this.height,
      skylineTop: this.skylineTop(),
      skylineRatio: getBackdrop(this.backdropId).skylineRatio,
      rockets: this.shells.filter(shell => shell.age < 0).length,
      particles: this.shells.reduce((count, shell) => count + shell.stars.length, this.embers.items.length),
      bursts: this.bursts,
      launches: this.launches,
      lastBurst: this.lastBurst,
      enabledTypeIds: [...this.enabledTypeIds],
      muted: this.audio.muted,
      backdropId: this.backdropId,
    }
  }

  private skylineTop(): number {
    return skylineTopFor(getBackdrop(this.backdropId), this.height)
  }

  private pan(x: number): number {
    return clamp(1.5 * (x / this.width - 0.5), -1, 1)
  }

  private update(): void {
    this.time += STEP
    this.advanceAutoplay(STEP)
    this.smoke.update(this.time, this.width, this.height)
    this.embers.update()
    let active = 0
    for (const shell of this.shells) {
      if (advance(shell, this.embers)) {
        const { origin, type } = shell
        this.smoke.emit(shell, false)
        this.bursts += 1
        this.lastBurst = { ...origin, typeId: type.id }
        this.audio.burst(type.burstSound, origin, shell.depth, this.width, this.height)
      } else if (shell.age < 0 && Math.floor((shell.flight + shell.age) / STEP + 0.5) % 9 === 0) {
        this.smoke.emit(shell, true)
      }
      if (shell.age < 3.5 || shell.stars.length) this.shells[active++] = shell
    }
    this.shells.length = active
  }

  private draw(time: number): void {
    const backdrop = getBackdrop(this.backdropId)
    collectLights(this.shells, this.lights)
    this.backdropReady = backdrop.draw(this.ctx, this.width, this.height, time, this.lights) !== false
    this.renderer.draw(this.ctx, this.shells, this.embers, this.smoke, this.lights)
  }
}
