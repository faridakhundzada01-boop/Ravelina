import { useEffect,useRef } from 'react'
import { Choice,Upload } from './Fields'
import { dimensions,metrics,sizes,terms,type Controls } from './model'
import { textile } from './mapping'

export function ImportFallback({look,set,t,close}:Controls & {close:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{ref.current?.showModal()},[])
  const {fabrics,weights,origin}=terms(t)
  return <dialog ref={ref} className="import-fallback" aria-labelledby="import-title" onCancel={close}>
    <h3 id="import-title">{t('Geyim detalları','Garment details')}</h3>
    <p>{t('Şəkilləri və mağazanın ölçülərini əlavə et.','Add product views and retailer measurements.')}</p>
    <div className="garment-views">{[t('Ön','Front'),t('Arxa','Back'),t('Yan','Side')].map((label,i)=>
      <div key={label}>{label}<Upload label={label} t={t} file={i?look.views?.[i]?.file:look.garment} choose={(file,image)=>{
        if(!i) return set({source:'file',garment:file,product:undefined,gallery:undefined,...(image?textile(image):{texture:undefined})})
        const view=file&&image?{file,texture:textile(image).texture}:undefined
        set(old=>{
          const views=old.views?.slice()??[]
          if(view)views[i]=view
          else delete views[i]
          return {views}
        })
      }}>+</Upload></div>)}</div>
    <label className="entry">{t('Tərkib','Fabric composition')}<input value={look.fabric??''} maxLength={160} onChange={e=>set({fabric:e.target.value})}/></label>
    <Choice label={t('Biçim növü','Fit type')} choices={[t('Dar','Slim'),t('Normal','Regular'),t('Geniş','Oversized')]} value={look.fit??1} select={fit=>set({fit})}/>
    <p>{t('Geyimin çevrəsi, çiyin eni və uyğun boy (sm)','Finished circumferences, shoulder width and reference height (cm)')}</p>
    <div className="chart">{dimensions.map(key=>{
      const [,az,en]=metrics.find(m=>m[0]===key)!
      return <fieldset key={key}><legend>{t(az,en)}</legend>{sizes.map(size=>
        <label key={size}>{size}<input type="number" min="1" max="400" step=".1" inputMode="decimal"
          aria-label={size+' '+t(az,en)} value={look.chart?.[size]?.[key]??''} onChange={e=>{
            const row={...look.chart?.[size]}, n=e.target.valueAsNumber
            if(n>0&&n<=400)row[key]=n;else delete row[key]
            set({chart:{...look.chart,[size]:row}})
          }}/></label>)}</fieldset>
    })}</div>
    <Choice label={t('Ölçü','Size')} choices={sizes} value={look.size} select={size=>set({size})}/>
    <Choice label={t('Parça','Fabric')} choices={fabrics} value={look.material} select={material=>set({material})}/>
    <Choice label={t('Qalınlıq','Thickness')} choices={weights} value={look.weight} select={weight=>set({weight})}/>
    <label className="entry">{t('Brend','Brand')}<input value={look.brand} maxLength={60} onChange={e=>set({brand:e.target.value})}/></label>
    <Choice label={t('Orijinallıq','Authenticity')} choices={origin} value={look.origin} select={origin=>set({origin})}/>
    <button onClick={close}>{t('Davam et','Continue')}</button>
  </dialog>
}
