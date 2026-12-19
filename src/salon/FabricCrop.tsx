import {useFilePreview} from './useFilePreview'
import { useState } from 'react'
import { textile } from './mapping'
import type { Controls } from './model'

export function FabricCrop({look,set,t}:Controls) {
  const [area,adjust]=useState([50,40,18])
  const [error,report]=useState(false)
  async function apply() {
    try {
      const file=look.source==='file'?look.garment:look.product && new Blob([Uint8Array.from(atob(look.product.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/jpeg'})
      if(!file) return
      const bitmap=await createImageBitmap(file)
      try {
        const [x,y,w]=area
        const patch=textile(bitmap,[Math.min(100-w,Math.max(0,x-w/2))*.96,Math.min(100-w,Math.max(0,y-w/2))*.96,w*.96,w*.96])
        set(old=>old.garment===look.garment && old.product===look.product?patch:{})
        report(false)
      } finally { bitmap.close() }
    } catch {report(true)}
  }
  return <details className="crop"><summary>{t('Parça sahəsini seç','Select fabric area')}</summary>
    <CropImage file={look.source==='file'?look.garment:undefined} src={look.product} area={area}/>
    {[t('Üfüqi','Horizontal'),t('Şaquli','Vertical'),t('Sahə','Area size')].map((name,i)=><label key={i}>{name}
      <input type="range" min={i===2?5:0} max={i===2?90:100} value={area[i]} onChange={e=>adjust(area.map((v,j)=>j===i?+e.target.value:v))}/></label>)}
    <button onClick={apply}>{t('Tətbiq et','Apply crop')}</button>{error && <small role="alert">{t('Şəkli yenidən seçin.','Select the image again.')}</small>}
  </details>
}
function CropImage({file,src,area:[x,y,w]}:{file?:File,src?:string,area:number[]}) {
  const url=useFilePreview(file)
  return <div className="crop-image"><img src={file?url||undefined:src} alt=""/><i style={{width:w+'%',height:w+'%',
    left:Math.min(100-w,Math.max(0,x-w/2))+'%',top:Math.min(100-w,Math.max(0,y-w/2))+'%'}}/></div>
}
