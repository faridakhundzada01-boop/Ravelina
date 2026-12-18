import { useState } from 'react'
import { Arrow } from '../atelier/Details'
import { metrics, terms, type Controls, type View } from './model'
import { Weather } from './Weather'
import { Body } from './Body'
import { mapPhoto } from './mapping'
import { Upload } from './Fields'
import './design.css'

function Quiz({look, set, t}: Controls) {
  const [answers, answer] = useState<number[]>([])
  const {styles} = terms(t)
  const options = [[0,2],[1,3],answers][answers.length]
  const images = ['jacket','ivoire-sm','gown','rouge-sm']
  function select(i: number) {
    set({style: i})
    answer([])
  }
  const titles = [t('Hansı biçimi seçərdin?','Which cut do you prefer?'),
    t('Hansı rəngə üstünlük verirsən?','Which palette feels right?'),
    t('İki favoritindən hansını geyinərdin?','Which finalist would you wear?')]
  return <section className="dark style-sheet">
    <div className="kicker">{t('Stil testi','Style quiz')} · {look.style === undefined ? '0' + (answers.length+1) + ' / 03' : t('Nəticə','Result')}</div>
    <h1>{location.pathname==='/onboarding' ? <>{t('İlk','First')} <em>{t('addım','fitting')}</em></> :
      <>{t('Mənim','My')} <em>{t('dizaynım','design')}</em></>}</h1>
    <p aria-live="polite">{look.style === undefined ? titles[answers.length] :
      t('Stiliniz','Your style') + ' · ' + styles[look.style]}</p>
    <div className="portraits">
      {look.style === undefined ? options.map((i, j) =>
        <button key={j} onClick={() => answers.length === 2 ? select(i) : answer([...answers, i])}>
          <img key={i} src={`/atelier/${images[i]}.webp`} alt="" />
          <span><i>{j ? 'B' : 'A'}</i>{styles[i]}<Arrow /></span>
        </button>) : <button className="winner" onClick={() => set({style: undefined})}>
          <img src={`/atelier/${images[look.style]}.webp`} alt="" />
          <span>{t('Testi yenidən başla','Retake quiz')}<Arrow /></span>
        </button>}
    </div>
    <div className="sample">{t('Və ya stili birbaşa seç','Or choose a style directly')}</div>
    <div className="tags">{styles.map((style,i) => <button key={i} aria-pressed={i===look.style}
      onClick={() => select(i)}>{style}</button>)}</div>
  </section>
}

function Guide({angle}: {angle: number}) {
  const side = angle === 2 || angle === 3
  return <svg viewBox="0 0 64 92" fill="none" stroke="currentColor" strokeWidth=".95" aria-hidden="true">
    <path opacity=".5" d="M5 14V5h9m36 0h9v9M5 78v9h9m36 0h9v9M32 4v84" strokeDasharray="9 2" />
    <g transform={angle === 3 ? 'translate(64) scale(-1 1)' : ''}>
      {angle === 4 ? <path d="M8 76Q22 73 24 62C6 43 17 20 32 20S58 43 40 62Q42 73 56 76M19 41h26M23 51h18M25 58Q32 67 39 58" /> :
      side ? <path d="M32 10q-6 0-5 6l-2 2 3 3-2 9-3 4 3 7-2 12 4 27-4 3h10l4-31-2-12 1-17-2-3q8-9-3-10ZM32 27l-2 15 1 11 3-10 1-16" /> :
      <><ellipse cx="32" cy="15" rx="4.8" ry="6.5" /><path d="M29 21l-10 4-6 29 3 1 7-22 2 9-3 11 4 27-2 3h6l2-27 2 27h6l-2-3 4-27-3-11 2-9 7 22 3-1-6-29-10-4" />
        <path d={angle === 0 ? 'M24 24q8 9 16 0M24 44h16' : 'M23 27l9 8 9-8M32 23v22'} /></>}
    </g>
  </svg>
}

export function Design(props: View) {
  const {look, set, t, next} = props
  const angles = [t('Ön','Front'),t('Arxa','Back'),t('Sol','Left'),t('Sağ','Right'),t('Üz','Face')]
  return <div className="spread design-book">
    <Quiz {...props} />
    <section className="paper measurements">
      <div className="kicker">{t('Şəxsi profil','Personal profile')}</div>
      <h2>{t('Bədən','Body')} <em>{t('ölçüləri','measurements')}</em></h2>
      <Body {...props} />
      <div className="measure-grid">{metrics.map(([key, az, en, unit, min, max]) =>
        <label className="entry" key={key}>{t(az,en)}
          <input type="number" name={key} autoComplete="off" inputMode={key==='age'?'numeric':'decimal'} step={key==='age' ? 1 : .1} min={min} max={max} placeholder="—"
            aria-label={t(az,en)} value={look.metrics[key] ?? ''}
            onChange={e => set({metrics: {...look.metrics, [key]: e.target.value}})} />
          <span>{unit}</span><small>{min}–{max}</small>
        </label>)}</div>
      <Weather {...props} />
      <h3>{t('Avatar fotoları','Avatar photos')} <i>· {look.avatar.filter(Boolean).length} / 5</i></h3>
      <div className="views">{angles.map((label,i) => <div key={i}>
        <Upload label={label} file={look.photos[i]} applied={!!look.avatar[i]} t={t} choose={(file,bitmap) => {
          const sample = bitmap ? mapPhoto(bitmap,i) : null
          set(old => {
            const photos = old.photos.slice(), avatar = old.avatar.slice()
            avatar[i] = sample
            photos[i] = file
            return {photos,avatar}
          })
        }}><Guide angle={i} /><b>{look.avatar[i] ? '✓' : '+'}</b></Upload>
        {label}{i === 4 && '*'}
      </div>)}</div>
      <small>{t('Tam boy, dik durun. *Üz fotosu istəyə bağlıdır. Fotolar yalnız bu səhifənin yaddaşında qalır.','Stand straight, head to toe. *Face optional. Photos stay in memory on this page.')}</small>
      <small>{t('Xarici 3D xidmət qoşulmayıb. Rəng və proporsiyalar cihazda təxmin edilir. Üz fotosu səthə çəkilir.',
        'External 3D reconstruction is off. Tone and proportions are estimated locally. A face photo is projected onto the surface.')}</small>
      {next('/studio')}
    </section>
  </div>
}
