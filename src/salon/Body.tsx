import { useEffect, useRef } from 'react'
import { drawFigure } from './figure'
import { initial, type Controls } from './model'

export function Body({look,set,t,compact=false}: Controls & {compact?:boolean}) {
  const preview = useRef<HTMLCanvasElement>(null)
  const {gender,metrics,avatar} = look
  const count=avatar.filter(Boolean).length
  useEffect(()=>{
    if (preview.current) drawFigure(preview.current,{...initial,gender,metrics,avatar},.28,1,0,0,0)
  },[gender,metrics,avatar])
  return <div className="base-body">
    {!compact && <canvas ref={preview} width="150" height="224" aria-label={t('Avatar önizləməsi','Avatar preview')} />}
    <div>
      <div className="body-switch" role="group" aria-label={t('Bədən modeli','Base body')}>
        {(['male','female'] as const).map((value,i)=><button key={value} aria-pressed={gender===value}
          onClick={()=>set({gender:value})}>{i ? t('Qadın','Female') : t('Kişi','Male')}</button>)}
      </div>
      <small aria-live="polite">{count ? t('Fotodan təxmini model','Estimated from photos')+' · '+count : t('Ölçülərə əsaslanan model','Measurement-based model')}</small>
    </div>
  </div>
}
