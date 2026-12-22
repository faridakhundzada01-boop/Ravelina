import { useEffect, useState } from 'react'
import type { Translate } from './model'
type Store={store_name:string,region:string,affiliate_url_template:string,category:string}
export function Shop({t}:{t:Translate}) {
  const [stores,setStores]=useState<Store[]>([]), [selected,select]=useState('')
  useEffect(()=>{fetch('/stores.json').then(r=>r.ok?r.json():[]).then(setStores).catch(()=>{})},[])
  const store=stores.find(s=>s.store_name===selected)
  function open(){
    if(!store)return
    try {
      const url=new URL(store.affiliate_url_template)
      if(url.protocol!=='https:')return
      url.searchParams.set('utm_source','ravelina');url.searchParams.set('utm_medium','referral')
      const target=window.open(url.toString(),'_blank','noopener,noreferrer')
      if(target)target.opener=null
      fetch('/api/partner-click',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({store:store.store_name}),keepalive:true}).catch(()=>{})
      select('')
    } catch {select('')}
  }
  return <div className="partner-shop"><strong>{t('Alış-veriş / Mağaza linki','Shop / Partner Link')}</strong><label className="entry">{t('Mağaza','Store')}
    <select value={selected} onChange={e=>select(e.target.value)}><option value="">{t('Mağaza seç','Choose a store')}</option>{stores.map(s=><option key={s.store_name}>{s.store_name}</option>)}</select></label>
    <small>{t('Mağaza linkləri. Tərəfdaşlıq təsdiqlənməyib.','Store links. Affiliate partnerships are not configured.')}</small>
    {store && <div role="group" aria-label={t('Xarici linkə razılıq','External link consent')}><p>{t('Xarici mağazanı açmağa razısınız?','Open the external store?')} {store.store_name}</p>
      <button onClick={open}>{t('Razıyam və aç','Agree and open')}</button> <button onClick={()=>select('')}>{t('Ləğv et','Cancel')}</button></div>}
  </div>
}
