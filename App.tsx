import { useEffect, useRef, useState } from 'react'
import { DEFAULT_BACKDROP_ID } from './backdropRegistry'
import { FireworksShow } from './simulation'
import type { ShowDebugState } from './types'
import {
  DEFAULT_FIREWORK_ID,
  fireworkTypes,
} from './fireworkRegistry'
import './App.css'

declare global {
  interface Window {
    __fireworksSim?: {
      getDebug: () => ShowDebugState | null
    }
  }
}

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const showRef = useRef<FireworksShow | null>(null)
  const [enabledTypeIds, setEnabledTypeIds] = useState<string[]>([DEFAULT_FIREWORK_ID])
  const [muted, setMuted] = useState(false)
  const selectedTypeId = enabledTypeIds[0] ?? DEFAULT_FIREWORK_ID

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

    const onResize = () => show.resize()
    window.addEventListener('resize', onResize)

    return () => {
      window.removeEventListener('resize', onResize)
      show.stop()
      showRef.current = null
      delete window.__fireworksSim
    }
  }, [])

  useEffect(() => {
    showRef.current?.setEnabledTypeIds(enabledTypeIds)
  }, [enabledTypeIds])

  useEffect(() => {
    showRef.current?.setMuted(muted)
  }, [muted])

  const selectSingleType = (typeId: string) => {
    // MVP picker enables one type. The model already stores a list so
    // multi-select can later toggle membership without changing launch logic.
    setEnabledTypeIds([typeId])
  }

  const launchFromPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current
    const show = showRef.current
    if (!canvas || !show) return
    const rect = canvas.getBoundingClientRect()
    show.launchToward({
      x: clientX - rect.left,
      y: clientY - rect.top,
    })
  }

  return (
    <div className="app">
      <canvas
        ref={canvasRef}
        className="stage"
        onPointerDown={(event) => {
          if (event.button !== 0) return
          launchFromPointer(event.clientX, event.clientY)
        }}
      />

      <header className="hud">
        <div className="brand">
          <p className="eyebrow">Happy New Year</p>
          <h1>Atlanta Midtown Fireworks</h1>
        </div>

        <div className="controls">
          <div className="type-picker" role="radiogroup" aria-label="Firework type">
            {fireworkTypes.map((type) => {
              const selected = type.id === selectedTypeId
              return (
                <button
                  key={type.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={selected ? 'type-chip selected' : 'type-chip'}
                  style={{ ['--chip-accent' as string]: type.accent }}
                  onClick={() => selectSingleType(type.id)}
                >
                  <span className="type-name">{type.name}</span>
                  <span className="type-blurb">{type.blurb}</span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            className={muted ? 'mute-toggle muted' : 'mute-toggle'}
            aria-pressed={muted}
            onClick={() => setMuted((value) => !value)}
          >
            {muted ? 'Unmute' : 'Mute'}
          </button>
        </div>
      </header>

      <a className="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        © OpenStreetMap contributors
      </a>
      <p className="hint">Click the sky to launch a firework</p>
    </div>
  )
}

export default App
