import { useEffect, useRef } from 'react'
import { drawFigure } from './figure'
import { colors, colorOf, styleOf } from './portrait'
import { Choice } from './Fields'
import { initial, type Controls } from './model'

export function Body({look,set,t,compact=false}: Controls & {compact?:boolean}) {
  const preview = useRef<HTMLCanvasElement>(null)
  const {gender,metrics,avatar,hair,hairColor} = look
  const count=avatar.filter(Boolean).length
  useEffect(()=>{
    if (preview.current) drawFigure(preview.current,{...initial,gender,metrics,avatar,hair,hairColor},.28,1,0,0,0)
  },[gender,metrics,avatar,hair,hairColor])
  const names=[t('Qara','Black'),t('Şabalıdı','Chestnut'),t('Mis','Copper'),t('Fındıq','Hazel'),t('Sarı','Blonde'),t('Gümüşü','Silver')]
  return <><div className="base-body">
    {!compact && <canvas ref={preview} width="150" height="224" aria-label={t('Avatar önizləməsi','Avatar preview')} />}
    <div>
      <div className="body-switch" role="group" aria-label={t('Bədən modeli','Base body')}>
        {(['male','female'] as const).map((value,i)=><button key={value} aria-pressed={gender===value}
          onClick={()=>set({gender:value,answers:[]})}>{i ? t('Qadın','Female') : t('Kişi','Male')}</button>)}
      </div>
      <small aria-live="polite">{count ? t('Fotodan təxmini model','Estimated from photos')+' · '+count : t('Ölçülərə əsaslanan model','Measurement-based model')}</small>
    </div>
  </div>
  <div className="hair-settings">
    <Choice label={t('Saç kəsimi','Hair style')} choices={[t('Qısa','Crop'),t('Kare','Bob'),t('Çiyinə qədər','Shoulder length'),t('Uzun','Long'),t('Dalğalı','Waves'),t('Həcmli','Quiff'),t('Buruq','Curls')]} value={styleOf(look)} select={hair=>set({hair})}/>
    <div role="group" aria-label={t('Saç rəngi','Hair color')}>
      {colors.map((c,i)=><button key={c} title={names[i]} aria-label={names[i]} aria-pressed={colorOf(look)===i}
        onClick={()=>set({hairColor:hairColor===i?undefined:i})}><i style={{background:c}}/></button>)}
    </div>
  </div></>
}
