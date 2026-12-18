import { useMemo, useState } from 'react'
import type { Labels } from './copy'

// Cross sections from neck to hem: height, half-width, depth, forward offset.
const sections = [
  [0, 23, 23, 0], [24, 24, 23, 0], [32, 32, 26, 0], [47, 74, 32, 0],
  [56, 85, 35, 0], [73, 84, 39, 0], [94, 73, 46, 3], [115, 71, 53, 8],
  [133, 68, 51, 6], [160, 59, 42, 2], [191, 54, 39, 0], [211, 57, 43, -1],
  [244, 75, 53, -3], [267, 81, 57, -6], [283, 82, 57, -6], [312, 80, 53, -5],
]
const rings = sections.flatMap((s, i) => {
  const next = sections[i + 1]
  if (!next) return [s]
  const steps = Math.ceil((next[0] - s[0]) / 6)
  return Array.from({ length: steps }, (_, n) => s.map((v, j) => v + (next[j] - v) * n / steps))
})

function project(degrees: number) {
  const yaw = degrees * Math.PI / 180
  const mesh = rings.map(([y, width, depth, forward]) =>
    Array.from({ length: 65 }, (_, i) => {
      const a = i * Math.PI / 32
      const x = width * Math.sin(a)
      const z = depth * Math.cos(a) + forward
      const dx = x * Math.cos(yaw) + z * Math.sin(yaw)
      const dz = z * Math.cos(yaw) - x * Math.sin(yaw)
      return { p: `${dx.toFixed(1)},${(y + dz * .14).toFixed(1)}`, front: Math.cos(a + yaw) >= 0 }
    }))
  const rows = mesh.map(row => 'M' + row.map(v => v.p).join('L')).join('')
  const meridians = mesh[0].map(({front}, i) =>
    front && i % 2 === 0 ? 'M' + mesh.map(row => row[i].p).join('L') : '').join('')
  const waist = mesh[rings.findIndex(r => r[0] === 191)]
  return { rows, meridians, waist: 'M' + waist.map(v => v.p).join('L') }
}

export function DressForm({ t }: { t: Labels }) {
  const [angle, setAngle] = useState(25)
  const { rows, meridians, waist } = useMemo(() => project(angle), [angle])
  return <div className="form-study dark">
    <svg viewBox="-180 -44 360 410" fill="none" stroke="currentColor" aria-hidden="true"
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerMove={e => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        setAngle(a => (360 + a + Math.round(e.movementX)) % 360)
      }}>
      <defs>
        <linearGradient id="brass">
          <stop stopColor="#866443" /><stop offset=".43" stopColor="#ffe9c7" />
          <stop offset="1" stopColor="#8e6f52" />
        </linearGradient>
      </defs>
      <g opacity=".45" strokeWidth=".8">
        <path strokeDasharray="2 6" d="M-133 0H133M-133 115H133M-133 191H133M-133 267H133M-133 312H133" />
        <path d="M-126 0v312M126 0v312M-132 0h12m-12 115h12m-12 76h12m-12 76h12m-12 45h12" />
      </g>
      <path stroke="url(#brass)" strokeWidth="5" d="M0 320v35M0 -4v-13" />
      <circle cy="-20" r="6" stroke="none" fill="url(#brass)" />
      <path d={rows} opacity=".68" strokeWidth=".78" />
      <path d={meridians} strokeWidth=".9" />
      <path d={waist} stroke="#df776d" strokeWidth="2.5" />
      <ellipse cy="345" rx="69" ry="9" strokeDasharray="56 4" opacity=".55" />
    </svg>
    <label className="rotate"><span>{t.turn}</span>
      <input type="range" min="0" max="360" value={angle} aria-valuetext={angle + '°'}
        onChange={e => setAngle(e.currentTarget.valueAsNumber)} />
      <span>{angle}°</span>
    </label>
  </div>
}
