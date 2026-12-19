import { useEffect, useRef, useState } from 'react'
import { ExternalFit } from './ExternalFit'
import { drawFigure } from './figure'
import type { Controls } from './model'

// Compare two renders of the same rig to isolate only the visible top,
// including sleeves, with the pose, lighting and occlusion of the fitted view.
export function PhotoFit({look,t,set}:Controls) {
  const canvas=useRef<HTMLCanvasElement>(null)
  const {placement:offset=0,fitWidth:width=1,fitX:x=0}=look
  const [error,failed]=useState(false)
  const front=look.photos[0]
  useEffect(()=>{
    let active=true
    async function render() {
      const out=canvas.current!
      const layer=document.createElement('canvas')
      layer.width=360; layer.height=600
      const ctx=layer.getContext('2d',{willReadFrequently:true})!
      const draw=(color:string,texture=look.texture)=>drawFigure(layer,{...look,color,texture},0,1,0,0,0)
      draw(look.color)
      const fabric=ctx.getImageData(0,0,360,600)
      const base=out.getContext('2d')!
      out.width=360;out.height=600
      base.drawImage(layer,0,0)
      if (!front) return
      draw('#ffffff')
      const white=ctx.getImageData(0,0,360,600).data
      draw('#101010')
      const dark=ctx.getImageData(0,0,360,600).data
      const image=await createImageBitmap(front)
      if (!active) {image.close();return}
      out.width=Math.round(640*image.width/Math.max(image.width,image.height))
      out.height=Math.round(640*image.height/Math.max(image.width,image.height))
      base.drawImage(image,0,0,out.width,out.height)
      const h=out.height*1.06,w=h*.6*width
      const left=(out.width-w)/2+x*out.width/100, top=h*(offset/100-.035)
      const lighting=document.createElement('canvas')
      lighting.width=360;lighting.height=600
      const lc=lighting.getContext('2d')!
      lc.filter='blur(9px)'
      lc.drawImage(image,-left*360/w,-top*600/h,out.width*360/w,out.height*600/h)
      const light=lc.getImageData(0,0,360,600).data
      image.close()
      for(let i=0;i<light.length;i+=4){
        const shade=.82+.32*(.2126*light[i]+.7152*light[i+1]+.0722*light[i+2])/255
        for(let k=0;k<3;k++) fabric.data[i+k]*=shade
      }
      for(let i=0;i<white.length;i+=4) fabric.data[i+3]=white[i]-dark[i]>25?255:0
      ctx.putImageData(fabric,0,0)
      base.drawImage(layer,left,top,w,h)
    }
    failed(false)
    render().catch(()=>{if(active)failed(true)})
    return ()=>{active=false}
  },[look,offset,width,front,x])
  return <figure className="photo-fit">
    <canvas tabIndex={-1} ref={canvas} aria-label={t('Foto sınaq','Photo fitting')}/>
    <figcaption>{error?t('Foto oxunmadı. Avatar görünüşü göstərilir.','Photo unavailable. Showing avatar view.'):
      t('İşıqlandırılmış, təxmini sınaq','Illustrative fitting with fabric shading')}</figcaption>
    {front && <div>{([
      ['fitX',t('Üfüqi','Horizontal placement'),x,-45,45,1],
      ['placement',t('Hündürlük','Vertical placement'),offset,-32,32,1],
      ['fitWidth',t('En','Width'),width,.5,1.6,.02]
    ] as const).map(([key,label,value,min,max,step])=><label key={key}>{label}<input type="range"
      value={value} min={min} max={max} step={step} onChange={e=>set({[key]:+e.target.value})}/></label>)}</div>}
    {front && (look.garment || look.product) && <ExternalFit look={look} t={t}/>} 
  </figure>
}
