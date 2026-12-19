import { useEffect,useRef,useState } from 'react'
import type { Controls } from './model'

export function ExternalFit({look,t}:Pick<Controls,'look'|'t'>) {
  const [available,enable]=useState(false), [result,show]=useState('')
  const [busy,wait]=useState(false),[error,fail]=useState(false)
  const pending=useRef<AbortController|null>(null)
  useEffect(()=>{
    const controller=new AbortController()
    fetch('/api/tryon/provider',{signal:controller.signal}).then(r=>r.json()).then(r=>enable(r.available)).catch(()=>{})
    return ()=>controller.abort()
  },[])
  useEffect(()=>{
    show('');fail(false);wait(false)
    return ()=>pending.current?.abort()
  },[look.photos,look.product,look.garment])
  async function render(){
    const body=look.photos[0]
    const garment=look.garment ?? (look.product && new Blob([Uint8Array.from(atob(look.product.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/jpeg'}))
    if(!body || !garment)return
    const controller=pending.current=new AbortController()
    wait(true);fail(false)
    try {
      const data=new FormData()
      data.append('body',body);data.append('clothing',garment,'garment');data.append('external_consent','true')
      data.append('gender',look.gender)
      const res=await fetch('/api/tryon',{method:'POST',body:data,signal:controller.signal})
      if(!res.ok)throw Error()
      const {preview}=await res.json()
      if(!controller.signal.aborted)show(preview)
    } catch {if(!controller.signal.aborted)fail(true)}
    finally {if(!controller.signal.aborted)wait(false)}
  }
  return available?<div><button disabled={busy} onClick={render}>{t('Fotoları xarici provayderə göndər və sına','Send photos to external provider for fitting')}</button>
    {busy && <small role="status">{t('Hazırlanır…','Rendering…')}</small>}
    {error && <small role="alert">{t('Xarici sınaq alınmadı. Yenidən sınayın.','External fitting failed. Try again.')}</small>}
    {result && <img style={{maxWidth:'100%'}} src={result} alt={t('Xarici sınaq nəticəsi','External fitting result')}/>}</div>:null
}
