import { useEffect, useRef, useState } from 'react'
import { palette, sizes, type Controls, type Look } from './model'
import { textile } from './mapping'

type Metadata = {gallery?:string[],chart?:Look["chart"],name?:string, material?:string, color?:string, size?:string, brand?:string, image?:string}

function infer(link: string, data: Metadata = {}) {
  let path
  try { path=new URL(link).pathname } catch { return {} }
  const words = [data.color,data.material,data.size,data.name,path]
    .join(' ').toLowerCase().split(/[^a-z]+/)
  const patch: Partial<Look> = {}
  const choose = (tags:string[]) => tags.findIndex(tag=>words.includes(tag))
  const material = choose(['cotton','silk','wool','linen','polyester'])
  const size = choose(sizes.map(s=>s.toLowerCase()))
  const color = choose(['white','burgundy','black','beige','navy','olive'])
  if (material>=0) patch.material=material
  if (size>=0) patch.size=size
  if (color>=0) patch.color=palette[color]
  if (data.brand) patch.brand=data.brand.slice(0,60)
  if (choose(['tee','shirt','tshirt'])>=0) patch.cut=1
  if (choose(['sweater','coat','hoodie','jacket','long'])>=0) patch.cut=2
  return patch
}

export function Product({look,set,t,open}: Controls & {open:(show:boolean)=>void}) {
  const [status, report] = useState<'busy'|'partial'|'error'|'ok'>()
  const current = useRef<AbortController | null>(null)
  useEffect(()=>()=>current.current?.abort(),[])
  async function apply() {
    current.current?.abort()
    const controller = current.current = new AbortController()
    report('busy')
    try {
      const r=await fetch('/api/product',{method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({url:look.url}),signal:controller.signal})
      if (!r.ok) throw Error()
      const data: Metadata=await r.json()
      const patch = infer(look.url,data)
      if (data.image) {
        const bytes = Uint8Array.from(atob(data.image.split(',')[1]),c=>c.charCodeAt(0))
        const image = await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}))
        Object.assign(patch,textile(image))
        image.close()
      }
      if (controller.signal.aborted) return
      set({...patch,product:data.image,title:data.name,gallery:data.gallery,chart:data.chart,fabric:data.material})
      open(!data.image)
      report(data.image?'ok':'partial')
    } catch {
      if (!controller.signal.aborted) {set(infer(look.url));report('error');open(true)}
    }
  }
  return <><form className="product" aria-busy={status==='busy'} onSubmit={e=>{e.preventDefault();apply()}}>
    <label className="entry">{t('Məhsul linki','Product URL')}
      <input type="url" name="product" autoComplete="off" placeholder="https://…" value={look.url} maxLength={2048}
        pattern="https://.+" required onChange={e=>{
          current.current?.abort()
          report(undefined)
          set({url:e.target.value,views:undefined,chart:undefined,gallery:undefined,fabric:undefined,product:undefined,title:undefined,texture:undefined,color:palette[0]})
        }} onBlur={e=>{ if(e.target.validity.valid && !look.product) set(infer(look.url)) }} />
      <small>{t('HTTPS linki daxil edin','Enter an HTTPS link')}</small>
    </label>
    <button disabled={status==='busy'}>{status==='busy' ? t('Oxunur…','Loading…') : t('Sına','Try on')}</button>
    <div className="product-status" role="status">
      {look.title && <strong>{look.title}</strong>}
      {look.product && <img src={look.product} alt={t('Məhsul','Product')} />}
      <small>{status==='error' ? t('Link açılmadı. Şəkil yüklə və ya aşağıda əl ilə seç.',
        'Could not open this link. Upload an image or set details below.') :
        status==='partial' ? t('Yalnız məlumat tapıldı. Naxış üçün şəkil yüklə.','Details only. Upload an image for the print.') :
        look.product ? t('Naxış tətbiq edildi.','Print applied.') :
        t('Açıq məhsul və ya şəkil linkini daxil et.','Use a public product or image link.')}</small>
      {look.gallery?.map((src,i)=><button type="button" key={i} onClick={e=>{
        const img=e.currentTarget.querySelector('img')!
        createImageBitmap(img).then(bitmap=>{if(!current.current?.signal.aborted)set({product:src,...textile(bitmap)});bitmap.close()})
      }}><img src={src} alt={t('Görünüş','View')+' '+(i+1)}/></button>)}
    </div>
  </form></>
}
