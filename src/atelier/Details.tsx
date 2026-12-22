import type { Labels } from './copy'

export function Monogram() {
  return <svg className="monogram" viewBox="0 0 80 84" fill="none" stroke="currentColor" aria-hidden="true">
    <path className="pin" pathLength="1" d="M11 78 26 11C28 3 34 4 31 12L11 78ZM27 14l1-4" />
    <path className="filament" pathLength="1" d="M2 36C1 18 31 7 48 12 74 19 53 47 29 43 15 41 28 31 39 46 48 58 50 83 76 67" />
  </svg>
}

export function Arrow({ direction = 'right' }: { direction?: 'right' | 'left' | 'down' | 'up' }) {
  return <svg className={'arrow ' + direction} width="28" height="16" viewBox="0 0 28 16" fill="none" stroke="currentColor" aria-hidden="true">
    <path d="M0 8h26M19 1l7 7-7 7" />
  </svg>
}

export const looks = ['rouge', 'noir', 'ivoire']
export type LookProps = { t: Labels, index: number, change: (i: number) => void }

export function LookControls({ t, index, change }: LookProps) {
  return <div className="look-controls">
    <span className="look-count" aria-live="polite" aria-atomic="true">
      <span>0{index + 1}</span><i className={'progress-' + index} />03
    </span>
    <button type="button" aria-label={t.previous} onClick={() => change((index + looks.length - 1) % looks.length)}><Arrow direction="left" /></button>
    <button type="button" aria-label={t.next} onClick={() => change((index + 1) % looks.length)}><Arrow /></button>
  </div>
}
