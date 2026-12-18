import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Translate } from './model'

export function Choice({label, choices, value, select}: {
  label: string, choices: string[], value: number, select: (n: number) => void
}) {
  return <label className="entry">{label}
    <select aria-label={label} value={value} onChange={e => select(+e.target.value)}>
      {choices.map((c,i) => <option value={i} key={i}>{c}</option>)}
    </select>
  </label>
}

export function Upload({label, file, choose, children, t}: {
  label: string, file?: File, choose: (file?: File) => void, children: ReactNode, t: Translate
}) {
  const [image, preview] = useState('')
  const [error, reject] = useState(false)
  const ticket = useRef(0)
  useEffect(() => {
    const url = file ? URL.createObjectURL(file) : ''
    preview(url)
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [file])
  async function read(f?: File) {
    if (!f) return
    const id = ++ticket.current
    if (!['image/jpeg','image/png','image/webp'].includes(f.type) || !f.size || f.size > 5 * 1024 * 1024)
      return reject(true)
    try {
      const decoded = await createImageBitmap(f)
      decoded.close()
      if (id === ticket.current) { reject(false); choose(f) }
    } catch { if (id === ticket.current) reject(true) }
  }
  return <div className="file-slot" onDragOver={e => e.preventDefault()}
    onDrop={e => { e.preventDefault(); read(e.dataTransfer.files[0]) }}>
    <label>
      {image ? <img src={image} alt={label} /> : children}
      <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={label}
        onChange={e => { read(e.target.files?.[0]); e.target.value = '' }} />
    </label>
    {file && <button className="discard" onClick={() => { ticket.current++; reject(false); choose() }}
      aria-label={t('Sil','Remove') + ' · ' + label}>×</button>}
    {error && <small role="alert">{t('Şəkli yoxlayın','Check image')} · JPG, PNG, WebP ≤ 5 MB</small>}
  </div>
}
