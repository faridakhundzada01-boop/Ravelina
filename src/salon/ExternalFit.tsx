import { useEffect,useRef,useState } from 'react'
import { sizes, type Controls } from './model'

export function ExternalFit({look,t}:Pick<Controls,'look'|'t'>) {
  const [available,enable]=useState(false), [result,show]=useState('')
  const [busy,wait]=useState(false),[error,fail]=useState(false)
  const [provider,label]=useState('')
  const pending=useRef<AbortController|null>(null)
  useEffect(()=>{
    const controller=new AbortController()
    fetch('/api/tryon/provider',{signal:controller.signal}).then(r=>r.json()).then(r=>enable(r.available)).catch(()=>{})
    return ()=>controller.abort()
  },[])
  useEffect(()=>{
    show('');fail(false);wait(false)
    return ()=>pending.current?.abort()
  },[look.photos,look.product,look.garment,look.size,look.upper])
  async function render(){
    const body=look.photos[0]
    const garment=look.garment ?? (look.product && new Blob([Uint8Array.from(atob(look.product.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/jpeg'}))
    if(!body || !garment)return
    const controller=pending.current=new AbortController()
    wait(true);fail(false)
    try {
      const data=new FormData()
      data.append('body',body);data.append('clothing',garment,'garment');data.append('external_consent','true')
      data.append('size',sizes[look.size]);data.append('garment_type',look.upper===2?'outerwear':'top')
      const res=await fetch('/api/tryon',{method:'POST',body:data,signal:controller.signal})
      if(!res.ok)throw Error()
      const {preview,provider,provider_reason}=await res.json()
      window.dispatchEvent(new CustomEvent("ravelina-provider",{detail:{provider,reason:provider_reason}}))
      if(!controller.signal.aborted){show(preview);label(provider)}
    } catch {if(!controller.signal.aborted){fail(true);window.dispatchEvent(new CustomEvent('ravelina-provider',{detail:{provider:'local-illustration',reason:'API unavailable'}}))}}
    finally {if(!controller.signal.aborted)wait(false)}
  }
  return available?<div><small>{t('Xarici emal · fotolar Hugging Face (yisol, Nymbo), FASHN və ya xidmət operatoruna ötürülə bilər. Saxlama müddəti dəyişir.','External inference · photos may go to public Hugging Face Spaces (yisol, Nymbo), FASHN or the configured operator. Retention varies.')}</small>
    {result && <small>{provider==='local-illustration'?t('Yerli illüstrasiya','Local illustration'):provider}</small>}<button disabled={busy} onClick={render}>{t('Fotoları xarici provayderə göndər və sına','Send photos to external provider for fitting')}</button>
    {busy && <small role="status">{t('Hazırlanır…','Rendering…')}</small>}
    {error && <small role="alert">{t('Xarici sınaq alınmadı. Yenidən sınayın.','External fitting failed. Try again.')}</small>}
    {result && <img style={{maxWidth:'100%'}} src={result} alt={t('Xarici sınaq nəticəsi','External fitting result')}/>}</div>:null
}
