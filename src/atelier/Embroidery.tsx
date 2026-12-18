import { useEffect, useRef, useState } from 'react'
import type { Labels } from './copy'

export function Embroidery({ labels, tack }: { labels: Labels['account'], tack: number }) {
  const [idle, setIdle] = useState(0)
  const [paused, setPaused] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const step = 13 + tack + idle

  useEffect(() => {
    const panel = stage.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let timer: number | undefined
    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse') return
      const box = panel.getBoundingClientRect()
      panel.style.setProperty('--lean', (event.clientX - box.left - box.width / 2) * .025 + 'px')
      panel.style.setProperty('--lift', (event.clientY - box.top - box.height / 2) * .02 + 'px')
    }
    function scroll() {
      panel.style.setProperty('--pull', Math.min(14, window.scrollY * .06) + 'px')
    }
    function stop() {
      clearInterval(timer)
      panel.removeEventListener('pointermove', move)
      window.removeEventListener('scroll', scroll)
      panel.style.removeProperty('--lean')
      panel.style.removeProperty('--lift')
      panel.style.removeProperty('--pull')
    }
    function sync() {
      stop()
      if (paused || reduced.matches || document.hidden) return
      timer = window.setInterval(() => setIdle(n => n + 1), 3100)
      panel.addEventListener('pointermove', move)
      window.addEventListener('scroll', scroll, { passive: true })
    }
    sync()
    reduced.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      stop()
      reduced.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [paused])

  return <div className="embroidery" ref={stage} data-paused={paused}>
    <div className="selvedge" aria-hidden="true" />
    <svg className="hoop" viewBox="0 0 600 600" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="steel" gradientUnits="userSpaceOnUse" x1="487" y1="194" x2="495" y2="194">
          <stop stopColor="#704517" /><stop offset=".28" stopColor="#ffecb9" /><stop offset=".54" stopColor="#fffced" />
          <stop offset=".76" stopColor="#c29b57" /><stop offset="1" stopColor="#69401d" />
        </linearGradient>
        <pattern id="floss" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
          <rect width="3" height="3" fill="#681326" />
          <path d="M1 0V3" stroke="#a0454f" /><path d="M2 0V3" stroke="#45111e" strokeWidth=".5" />
        </pattern>
        <path id="ribbon" d="M175 419C209 414 218 383 226 352L270 186L300 177L251 354C238 399 218 425 175 419Z
          M212 254C157 263 150 215 198 184C248 150 353 138 398 170C463 218 382 295 288 291
          C340 310 318 425 428 391C311 461 316 301 278 292L280 286C379 284 428 198 377 171
          C335 148 242 163 201 189C161 213 170 244 204 232Z" />
      </defs>
      <g stroke="#886435" strokeWidth=".8">
        <circle cx="300" cy="300" r="212" opacity=".44" />
        <circle cx="300" cy="300" r="204" opacity=".48" strokeDasharray="1 7" />
        <path d="M300 67v34m0 398v34M67 300h34m398 0h34" />
        <path d="M300 78l4 10-4 10-4-10zm0 424 4 10-4 10-4-10z" fill="#99703d" />
      </g>
      <use href="#ribbon" transform="translate(1 2)" fill="#42140d" opacity=".22" />
      <use href="#ribbon" fill="url(#floss)" stroke="#630f1c" strokeWidth="1.2" />
      <path d="M191 415Q227 400 242 338L283 184" stroke="#da8d75" opacity=".54" strokeDasharray="4 2" />
      <circle cx="300" cy="300" r="191" pathLength="120" stroke="#a5783d" strokeWidth="1.7" strokeDasharray=".64 .36" />
      <g className="shuttle" style={{ transform: `rotate(${step * 3}deg)` }}>
        <path d="M109 300a191 191 0 0 1 382 0" pathLength="60" stroke="var(--oxblood)" strokeWidth="3.3"
          strokeLinecap="round" strokeDasharray=".64 .36" />
        <g className="tack" key={step}>
          <g transform="rotate(-7 491 300)">
            <path d="M491 300L491 134" stroke="#644531" strokeWidth="4" opacity=".22" transform="translate(4 6)" />
            <path d="M491 300Q487 210 487 134C487 126 495 126 495 134Q495 210 491 300Z
              M491 132C488 132 489 147 491 147S494 132 491 132Z" fill="url(#steel)" fillRule="evenodd" stroke="#80582d" strokeWidth=".65" />
          </g>
          <circle cx="491" cy="300" r="2.5" fill="#50271a" />
          <g stroke="var(--oxblood)" strokeWidth="2.5" strokeLinecap="round">
            <path d="M491 300C555 271 469 185 471 139" />
            <path className="loose-end" d="M471 139C483 61 600 119 553 176S499 93 610 58S767 123 908 62"/>
          </g>
        </g>
      </g>
    </svg>
    <div className="seam-caption"><span className="sample">{labels.seam}</span>
      <button type="button" aria-label={paused ? labels.play : labels.pause} onClick={() => setPaused(p => !p)}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d={paused ? 'M4 2L14 8 4 14Z' : 'M4 2h2v12H4zM10 2h2v12h-2z'} />
        </svg>
      </button>
    </div>
  </div>
}
