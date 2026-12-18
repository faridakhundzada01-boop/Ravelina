import { useState } from 'react'
import type { Labels } from './copy'
import { looks, LookControls, type LookProps } from './Details'
import { DressForm } from './DressForm'
import { Stitch } from './Stitch'
import './chapters.css'

type PreviewProps = { t: Labels }

function Fabric({ t, index, change }: LookProps) {
  const swatches = ['silk', 'pleats', 'satin']
  return <div className="fabric dark photo">
    <img key={index} className="pan" src={`/atelier/${swatches[index]}.webp`} loading="lazy" alt="" />
    <div className="swatches">
      <span aria-live="polite">{t.fabrics[index]}</span>
      {swatches.map((name, i) => <button key={name} type="button" aria-pressed={index === i}
        onClick={() => change(i)} aria-label={t.fabrics[i]}>
        <img src={`/atelier/${name}.webp`} loading="lazy" alt="" />
      </button>)}
    </div>
  </div>
}

function Quiz({ t }: PreviewProps) {
  const [choice, set] = useState(0)
  const score = choice === 0 ? 8.6 : 9.2
  return <div className="quiz-study">
    {['jacket', 'gown'].map((key, i) =>
      <button key={key} aria-pressed={choice === i} onClick={() => set(i)} type="button" className="photo">
        <img className="pan" src={`/atelier/${key}.webp`} loading="lazy" alt="" />
        <span>{t.styles[i]}</span>
      </button>)}
    <div className="score-note" aria-live="polite">
      <div className="dial">
        <svg viewBox="0 0 60 60" aria-hidden="true">
          <circle cx="30" cy="30" r="28" />
          <circle cx="30" cy="30" r="28" pathLength="10" strokeDasharray="10" strokeDashoffset={10 - score} />
        </svg>
        {score}
      </div>
      <span>{t.score} / 10</span>
    </div>
  </div>
}

const skies = [
  'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  'M2 8h10a3 3 0 1 0-3-3M4 12h15a3 3 0 1 0-3-3M1 16h11a3 3 0 1 1-3 3',
  'M6 15a4 4 0 1 1 0-8 6 6 0 0 1 12 1 3.5 3.5 0 1 1 0 7ZM8 18l-1 3m6-3-1 3m6-3-1 3',
]

function Weather({ t }: PreviewProps) {
  const [index, set] = useState(1)
  return <div className="weather-study dark photo">
    <img className="pan" src="/atelier/coat.webp" alt="" loading="lazy" />
    <div className="forecast" aria-live="polite">
      <div className="sample">{t.city} · {t.sample}</div>
      <strong>{[23, 14, 9][index]}°</strong><span>{t.forecasts[index]}</span>
      <p>{t.advice[index]}</p>
    </div>
    <div className="weather-switch">
      {skies.map((d, i) => <button key={i} type="button" aria-label={t.forecasts[i]} aria-pressed={index === i} onClick={() => set(i)}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4"><path d={d} /></svg>
      </button>)}
    </div>
  </div>
}

function Wardrobe({ t, index, change }: LookProps) {
  return <div className="wardrobe">
    <div className="rack">
      {looks.map((name, i) => <img src={`/atelier/${name}-sm.webp`} loading="lazy"
        key={name} className={'slot-' + (i - index + looks.length) % looks.length} alt="" />)}
    </div>
    <div className="outfit" aria-live="polite">{t.outfits[index]}</div>
    <LookControls t={t} index={index} change={change} />
  </div>
}

const spreads = [
  ['form', DressForm], ['fabric', Fabric], ['quiz', Quiz], ['weather', Weather], ['wardrobe', Wardrobe],
] as const

export function Chapters({ t, index, change, setup }: LookProps & {setup:string}) {
  return <section id="atelier" className="story" aria-label={t.atelier}>
    <Stitch />
    {spreads.map(([id, Preview], i) => {
      const [label, title, accent, text] = t.chapters[i]
      return <article className="chapter" key={id} id={id} aria-labelledby={id + '-title'}>
        <div className="chapter-copy">
          <div className="kicker"><span>0{i + 1}</span>{label}</div>
          <h2 id={id + '-title'}>{title} <em>{accent}</em></h2>
          <p>{text}</p>
          {id==='quiz' && <a className="setup-link" href={setup}>{t.account.setup} →</a>}
        </div>
        <div className="study"><Preview t={t} index={index} change={change} /></div>
      </article>
    })}
  </section>
}
