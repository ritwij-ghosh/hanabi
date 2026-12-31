import { useEffect, useRef, useState } from 'react'
import { ControlIcon, ShellIcon } from './Artwork'
import { defaultAutoplay, type AutoplaySettings } from './autoplay'
import { fireworkTypes } from './fireworkRegistry'
import './AutoplayControls.css'

const sliders = [
  { key: 'frequency', label: 'Frequency', min: 0.5, max: 3, step: 0.1, unit: '×' },
  { key: 'intensity', label: 'Intensity', min: 1, max: 5, step: 1, unit: '' },
  { key: 'size', label: 'Size', min: 0.5, max: 1.5, step: 0.1, unit: '×' },
  { key: 'spread', label: 'Spread', min: 0, max: 100, step: 5, unit: '%' },
] as const

interface Props {
  settings: AutoplaySettings
  onChange: (settings: AutoplaySettings) => void
}

export function AutoplayControls({ settings, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && !toggle.current?.closest('.controls')?.contains(event.target)) {
        setOpen(false)
      }
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      toggle.current?.focus()
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  const { typeIds } = settings
  return (
    <>
      <button type="button" aria-label="Autoplay settings" aria-expanded={open}
        aria-controls="autoplay" ref={toggle} onClick={() => setOpen(!open)}>
        <ControlIcon icon="sliders" />
      </button>
      <section id="autoplay" className="autoplay" aria-label="Autoplay settings" hidden={!open}>
        <header>
          <h2>Autoplay</h2>
          <button type="button" onClick={() => onChange(defaultAutoplay)}>Reset</button>
        </header>
        {sliders.map(({ key, label, min, max, step, unit }) => {
          const value = settings[key]
          const display = value + unit
          const percent = 100 * (value - min) / (max - min)
          return (
            <label key={key} className="setting">
              {label}
              <input type="range" min={min} max={max} step={step} value={value}
                aria-label={label} aria-valuetext={key === 'intensity' ? value + (value === 1 ? ' shell' : ' shells') : display}
                style={{ backgroundSize: percent + '% 4px, 100% 4px' }}
                onChange={e => onChange({ ...settings, [key]: e.target.valueAsNumber })} />
              <span>{display}</span>
            </label>
          )
        })}
        <fieldset>
          <legend>Firework types</legend>
          <div className="autoplay-types">
            {fireworkTypes.map(({ id, name }) => {
              const checked = typeIds.includes(id)
              const last = checked && typeIds.length === 1
              return (
                <label key={id}>
                  <input type="checkbox" checked={checked} aria-disabled={last} onChange={() => {
                    if (last) return
                    onChange({ ...settings, typeIds: checked ? typeIds.filter(t => t !== id) : [...typeIds, id] })
                  }} />
                  <ShellIcon type={id} />
                  {name}
                </label>
              )
            })}
          </div>
        </fieldset>
      </section>
    </>
  )
}
