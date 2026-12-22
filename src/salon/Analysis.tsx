import { Shop } from './Shop'
import { useEffect, useState } from 'react'
import '../local.js'
import {useFilePreview} from './useFilePreview'
import { PhotoFit } from './PhotoFit'
import { OccasionField } from './OccasionField'
import { Choice } from './Fields'
import { occasionFor } from './occasion'
import { shape } from './mapping'
import { palette, sizes, terms, valid, type View } from './model'
import { reference, review } from './review'
import './analysis.css'

function Dial({score, label}: {score: number, label: string}) {
  const [value, update] = useState(score)
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const start = performance.now()
    let frame = 0
    function tick(time: number) {
      const p = reduced.matches ? 1 : Math.min(1, Math.max(0,time-start)/930)
      update(Math.round(score*(1-(1-p)**3)))
      if (p<1) frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  },[score])
  return <div className="rating" role="meter" aria-label={label} aria-valuenow={score} aria-valuemin={0} aria-valuemax={100}>
    <svg viewBox="0 0 400 400" fill="none" aria-hidden="true">
      <defs><linearGradient id="foil"><stop stopColor="#ab7443"/><stop offset=".52" stopColor="#f8e2af"/><stop offset="1" stopColor="#d5a577"/></linearGradient></defs>
      <circle cx="200" cy="200" r="192" stroke="var(--hairline)"/>
      <circle cx="200" cy="200" r="139" stroke="var(--hairline)" strokeDasharray="1 4"/>
      {Array.from({length:101},(_,i)=><path key={i} d={i%5 ? 'M200 22v6' : 'M200 18v15'}
        transform={`rotate(${-145+i*2.9} 200 200)`} stroke={i<=value ? 'var(--gold)' : 'var(--hairline)'} />)}
      <g transform="rotate(125 200 200)" strokeWidth="5">
        <circle cx="200" cy="200" r="157" pathLength="360" strokeDasharray="290 360" stroke="var(--hairline)" />
        <circle cx="200" cy="200" r="157" pathLength="360" strokeDasharray={`${value*2.9} 360`} stroke="url(#foil)" />
      </g>
      <path d="M200 29l8 14-8 14-8-14z" fill="var(--gold)" stroke="var(--obsidian)" transform={`rotate(${-145+value*2.9} 200 200)`}/>
    </svg>
    <span className="sample">{label}</span><strong>{value}</strong><i>/ 100</i>
  </div>
}

export function Analysis({look,set,t,next}: View) {
  const [open, expand] = useState(0)
  const [remote, sync] = useState<{key:string, value:number, fit:number, style:number}>()
  const {fabrics,weights,origin,poses} = terms(t)
  const {age,...measurements}=valid(look.metrics)
  const {width,depth}=shape(look.avatar)
  const f=look.forecast
  const request = {garment_color:look.color||palette[0],reference_color:reference(look.style,look.undertone),
    language:t('az','en'),gender:look.gender,chart:look.chart?.[sizes[look.size]],fit:look.fit,measurements,age:Math.round(age??30),size:sizes[look.size],style:look.style, undertone:look.undertone,
    avatar_width:width,avatar_depth:depth, material:look.material,thickness:look.weight,
    occasion:occasionFor(look).code,garment_type:'top',
    weather:!f ? ['mild','cold','hot','rainy','mild'][look.conditions??0] :
      f.rain>=50 ? 'rainy' : f.high<14 ? 'cold' : f.high>24 ? 'hot' : 'mild'}
  const key = JSON.stringify(request)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/score',{method:'POST',body:key,headers:{'Content-Type':'application/json'},signal:controller.signal})
      .then(r=>r.ok ? r.json() : null).then(data=>{
        if (Number.isFinite(data?.color_harmony)) sync({key,value:data.color_harmony,fit:data.fit_score,style:data.style_score})
      }).catch(()=>{ /* The same hue calculation is available offline. */ })
    return () => controller.abort()
  },[key])
  const harmony = remote?.key === key ? remote.value : window.FarelinaLocal.score(request).color_harmony
  const {notes,score,sample,pairing,accents,size} = review(look,t,harmony,remote?.key===key ? remote.fit : undefined,
    remote?.key===key && look.style!==undefined ? remote.style : undefined)
  const [showFit,toggleFit]=useState(false)
  const upload=useFilePreview(look.garment)
  const photo=look.source==='url' ? look.product : upload
  return <div className="spread report">
    <section className="score-sheet dark">
      <div className="kicker">{t('Stil hesabatı','Style report')}</div>
      <h1><em>{t('Təhlil','Analysis')}</em></h1>
      {look.texture && <details className="fit-report" onToggle={e=>toggleFit(e.currentTarget.open)}><summary>{t('Sınaq görünüşü','View fitting')}</summary>{showFit && <PhotoFit look={look} set={set} t={t}/>}</details>}
      <Dial score={score} label={t('Uyğunluq','Match')} />
      <div className="look-index">
        {photo ? <img src={photo} alt={t('Seçilmiş geyim','Selected garment')} /> : <i style={{background:look.color}} />}
        <div><strong>{[look.title,look.brand.trim(),fabrics[look.material],size].filter(Boolean).join(' · ')}</strong>
          <p>{[look.gender==='male'?t('Kişi','Male'):t('Qadın','Female'),look.style!==undefined ? terms(t).styles[look.style] : '', poses[look.pose],weights[look.weight],origin[look.origin],look.source==='url' && look.url ? t('Məhsul linki','Product link') : ''].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <p>{sample ? t('Təxmini bal. Çatışmayan məlumatlar üçün nümunələr istifadə olunur.',
        'Illustrative score. Missing details use sample values.') : t('Bal təxminidir. Orijinallıq yoxlanılmır.','Illustrative score. Authenticity is not verified.')}</p>
    </section>
    <section className="paper breakdown">
      <div className="kicker">{t('Beş meyar','Five criteria')}</div>
      <h2>{t('Stil','Style')} <em>{t('uyğunluğu','match')}</em></h2>
      <OccasionField look={look} set={set} t={t}/>
      {!f && <Choice label={t('Nümunə hava','Sample weather')} value={look.conditions??0}
        choices={[t('Mülayim','Mild'),t('Soyuq','Cold'),t('İsti','Hot'),t('Yağışlı','Rainy'),t('Küləkli','Windy')]}
        select={conditions=>set({conditions})}/>}
      <div className="criteria">{notes.map(({title,score,text},i)=>
        <div key={i}><button aria-expanded={open===i} aria-controls={'note-'+i} onClick={()=>expand(i===open?-1:i)}>
          <span>0{i+1}</span>{title}<strong>{score}</strong><i>{open===i?'−':'+'}</i>
          <b style={{width:score+'%'}}/>
        </button><p hidden={open!==i} id={'note-'+i}>{text}</p></div>)}
      </div>
      <h3>{t('Stilistin qeydi','Styling notes')}</h3>
      <p>{pairing}</p>
      <div className="tones">{accents.map(c=><span key={c.tone}><i style={{background:c.tone}}/>{c.name}</span>)}</div>
      <Shop t={t}/>
      {next('/studio')}
    </section>
  </div>
}
