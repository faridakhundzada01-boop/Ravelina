import { useEffect,useRef } from 'react'
import { Choice,Upload } from './Fields'
import { sizes,terms,type Controls } from './model'
import { textile } from './mapping'

export function ImportFallback({look,set,t,close}:Controls & {close:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{ref.current?.showModal()},[])
  const {fabrics,weights,origin}=terms(t)
  return <dialog ref={ref} className="import-fallback" aria-labelledby="import-title" onCancel={close}>
    <h3 id="import-title">{t('Məhsul şəklini əlavə et','Add the product image')}</h3>
    <p>{t('Satıcıdan şəkil alınmadı. Məhsul şəklini seç və detalları yoxla.','The retailer image is unavailable. Choose a product photo and check its details.')}</p>
    <Upload t={t} label={t('Məhsul fotosu','Product photo')} choose={(garment,image)=>{
      if(garment && image){set({source:'file',garment,product:undefined,...textile(image)});close()}
    }}>{t('Şəkil seç','Choose image')}</Upload>
    <Choice label={t('Ölçü','Size')} choices={sizes} value={look.size} select={size=>set({size})}/>
    <Choice label={t('Parça','Fabric')} choices={fabrics} value={look.material} select={material=>set({material})}/>
    <Choice label={t('Qalınlıq','Thickness')} choices={weights} value={look.weight} select={weight=>set({weight})}/>
    <label className="entry">{t('Brend','Brand')}<input value={look.brand} maxLength={60} onChange={e=>set({brand:e.target.value})}/></label>
    <Choice label={t('Orijinallıq','Authenticity')} choices={origin} value={look.origin} select={origin=>set({origin})}/>
    <button onClick={close}>{t('Davam et','Continue')}</button>
  </dialog>
}
