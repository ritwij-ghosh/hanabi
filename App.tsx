import { useEffect, useRef, useState, type RefObject } from 'react'
import { ControlIcon, ShellIcon, Wordmark } from './Artwork'
import { AutoplayControls } from './AutoplayControls'
import { loadAutoplay, saveAutoplay } from './autoplay'
import { DEFAULT_BACKDROP_ID } from './backdropRegistry'
import { DEFAULT_FIREWORK_ID, fireworkTypes } from './fireworkRegistry'
import { FireworksShow } from './simulation'
import type { ShowDebugState } from './types'
import './App.css'

declare global {
  interface Window {
    __fireworksSim?: {
      getDebug: () => ShowDebugState | null
    }
  }
}

function useOverlay(show: RefObject<FireworksShow | null>) {
  const brand = useRef<HTMLElement>(null)
  const [sparkReady, setSparkReady] = useState(false)
  const [phase, setPhase] = useState<'intro' | 'active' | 'idle'>('intro')

  useEffect(() => {
    if (!sparkReady || !brand.current) return
    const controller = new AbortController()
    const { signal } = controller
    let frame: number
    let timer: number
    const wake = () => {
      setPhase('active')
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setPhase('idle'), 3500)
    }
    const listen = () => {
      document.removeEventListener('visibilitychange', hold)
      for (const event of ['pointermove', 'pointerdown', 'keydown', 'focusin', 'fullscreenchange']) {
        window.addEventListener(event, wake, { signal })
      }
    }
    // Wait for a fully painted, visible intro. Discard input during the hold.
    const hold = () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      if (!document.hidden) {
        frame = requestAnimationFrame(() => {
          timer = window.setTimeout(listen, 500)
        })
      }
    }
    const animations = brand.current.getAnimations({ subtree: true })
    // Reduced motion has no animations. A cancelled animation must not lock the UI.
    Promise.allSettled([document.fonts.ready, ...animations.map(a => a.finished)]).then(() => {
      if (signal.aborted) return
      show.current?.prepareBursts()
      document.addEventListener('visibilitychange', hold, { signal })
      hold()
    })
    return () => {
      controller.abort()
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [sparkReady, show])

  return { phase, brand, onReady: () => setSparkReady(true) }
}

function FullscreenButton() {
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement)
  const [error, setError] = useState(false)

  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  if (!document.fullscreenEnabled) return null

  const toggle = async () => {
    setError(false)
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setError(true)
    }
  }

  return (
    <button type="button" aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
      onClick={toggle} onBlur={() => setError(false)}>
      <ControlIcon icon={fullscreen ? 'shrink' : 'expand'} />
      {error && <span role="status">Fullscreen unavailable</span>}
    </button>
  )
}

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const showRef = useRef<FireworksShow | null>(null)
  const [autoplay, setAutoplay] = useState(loadAutoplay)
  const [selected, setSelected] = useState(DEFAULT_FIREWORK_ID)
  const [muted, setMuted] = useState(false)
  const [playing, setPlaying] = useState(false)
  const { phase, brand, onReady } = useOverlay(showRef)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const show = new FireworksShow(canvas, {
      backdropId: DEFAULT_BACKDROP_ID,
      enabledTypeIds: [DEFAULT_FIREWORK_ID],
      muted: false,
    })
    showRef.current = show
    show.start()

    window.__fireworksSim = {
      getDebug: () => showRef.current?.getDebugState() ?? null,
    }

    // Touch pointerdown can launch before the browser grants audio. Retry
    // on release (including WebKit touchend) without launching a second shell.
    const unlock = () => show.unlockAudio()
    const gestures = ['pointerup', 'touchend', 'click', 'keydown']
    for (const event of gestures) window.addEventListener(event, unlock, { capture: true, passive: true })
    const onResize = () => show.resize()
    window.addEventListener('resize', onResize)

    return () => {
      for (const event of gestures) window.removeEventListener(event, unlock, true)
      window.removeEventListener('resize', onResize)
      show.stop()
      showRef.current = null
      delete window.__fireworksSim
    }
  }, [])

  useEffect(() => {
    showRef.current?.setAutoplaySettings(autoplay)
    saveAutoplay(autoplay)
  }, [autoplay])

  const launch = (x: number, y: number) => {
    showRef.current?.launchToward({ x, y })
  }

  const toggleAutoplay = () => {
    showRef.current?.setAutoplay(!playing)
    setPlaying(!playing)
  }

  return (
    <main className="app" data-idle={phase === 'idle'} data-started={phase !== 'intro'}>
      <canvas
        ref={canvasRef}
        className="stage"
        role="button"
        aria-label="Launch a firework over Atlanta Midtown"
        tabIndex={0}
        onPointerDown={event => {
          if (event.button !== 0) return
          const rect = event.currentTarget.getBoundingClientRect()
          launch(event.clientX - rect.left, event.clientY - rect.top)
        }}
        onKeyDown={event => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          if (!event.repeat) launch(event.currentTarget.clientWidth / 2, event.currentTarget.clientHeight / 3)
        }}
      />

      <header className="brand" ref={brand}>
        <h1 aria-label="Hanabi"><Wordmark onReady={onReady} /></h1>
        <p className="hint">Touch the sky. Watch it bloom.</p>
      </header>

      <div className="controls" role="group" aria-label="Show controls">
        <div className="picker" role="radiogroup" aria-label="Firework type">
          {fireworkTypes.map(type => (
            <label key={type.id} className="shell">
              <input type="radio" name="shell" value={type.id} checked={type.id === selected}
                onChange={() => {
                  showRef.current?.setEnabledTypeIds([type.id])
                  setSelected(type.id)
                }} />
              <ShellIcon type={type.id} />
              <span>{type.name}</span>
            </label>
          ))}
        </div>
        <div className="actions">
          <button type="button" className="play" aria-label={playing ? 'Pause autoplay' : 'Start autoplay'}
            onClick={toggleAutoplay}>
            <ControlIcon icon={playing ? 'pause' : 'play'} />
          </button>
          <AutoplayControls settings={autoplay} onChange={setAutoplay} />
          <button type="button" aria-label={muted ? 'Unmute' : 'Mute'} onClick={() => {
            showRef.current?.setMuted(!muted)
            setMuted(!muted)
          }}>
            <ControlIcon icon={muted ? 'muted' : 'sound'} />
          </button>
          <FullscreenButton />
        </div>
      </div>

      <a className="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        © OpenStreetMap contributors
      </a>
    </main>
  )
}

export default App
