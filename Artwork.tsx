import spark from './favicon.svg?inline'

export function Wordmark({ onReady }: { onReady: () => void }) {
  return (
    <svg className="wordmark" viewBox="0 0 364 110" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="10.5" fill="none">
        <path d="M10 21V101M10 70C10 41 52 39 52 68V101M118 44V101M140 44V101M140 70C140 41 182 39 182 68V101M248 44V101M270 21V72M337 48V101" />
        <ellipse cx="95" cy="72.5" rx="23" ry="24.5" />
        <ellipse cx="225" cy="72.5" rx="23" ry="24.5" />
        <ellipse cx="293" cy="72.5" rx="23" ry="24.5" />
      </g>
      <image className="spark" href={spark} x="313" y="-1" width="48" height="48"
        onLoad={onReady} onError={onReady} />
    </svg>
  )
}

export function ShellIcon({ type }: { type: string }) {
  return (
    <svg className="shell-icon" viewBox="-16 -16 32 32" fill="currentColor" aria-hidden="true">
      {type === 'willow' ? (
        <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
          {[-1, 1].map(side => (
            <g key={side} transform={`scale(${side} 1)`}>
              <path d="M0 -7C4 -14 11 -10 11 -3M0 -7C6 -10 14 -4 14 6M0 -7C5 -6 9 2 9 11M0 -7Q4 -3 3 13" />
              <path d="M0 -7Q2 -14 6 -13" />
            </g>
          ))}
        </g>
      ) : type === 'chrysanthemum' ? (
        Array.from({ length: 20 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 18})`}>
            <path d={i % 2 ? 'M0 -3Q-1.7 -13 0 -11Q1.7 -13 0 -3' : 'M0 -5Q-1.6 -15 0 -14Q1.6 -15 0 -5'} />
            {i % 2 === 1 && <circle cy="-13.8" r=".7" />}
          </g>
        ))
      ) : (
        <>
          <circle r="1.5" />
          {[6, 10, 16].map((count, ring) =>
            Array.from({ length: count }, (_, i) => (
              <circle key={`${ring}-${i}`} transform={`rotate(${i * 360 / count + ring * 7})`}
                cy={-5 - ring * 4.2} r={1 + ring * 0.16} />
            )),
          )}
        </>
      )}
    </svg>
  )
}

export function ControlIcon({ icon }: { icon: 'play' | 'pause' | 'sliders' | 'sound' | 'muted' | 'expand' | 'shrink' }) {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icon === 'play' && <path d="M7 5.5Q7 4 8.4 4.8L19 11.2Q20.3 12 19 12.8L8.4 19.2Q7 20 7 18.5Z" fill="currentColor" />}
      {icon === 'pause' && <path d="M8.5 5.5V18.5M15.5 5.5V18.5" strokeWidth="3.5" />}
      {icon === 'sliders' && (
        <g>
          <path d="M3 7h8m5 0h5M3 17h4m5 0h9" />
          <circle cx="13.5" cy="7" r="2.5" />
          <circle cx="9.5" cy="17" r="2.5" />
        </g>
      )}
      {(icon === 'sound' || icon === 'muted') && <path d="M3 9H7L12 5V19L7 15H3Z" />}
      {icon === 'sound' && <path d="M15.5 8.5Q19 12 15.5 15.5M18.5 5.5Q25 12 18.5 18.5" />}
      {icon === 'muted' && <path d="M16 10L21 15M16 15L21 10" />}
      {icon === 'expand' && <path d="M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15" />}
      {icon === 'shrink' && <path d="M4 9H9V4M15 4V9H20M20 15H15V20M9 20V15H4" />}
    </svg>
  )
}
