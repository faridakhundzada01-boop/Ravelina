import { useEffect, useRef, useState } from 'react'
import type { Controls } from './model'

type Mode = 'gps' | 'ip' | 'city'
type Coordinates = Pick<GeolocationCoordinates,'latitude'|'longitude'>

function locate(): Promise<Coordinates> {
  return new Promise((resolve,reject)=>{
    if (!window.isSecureContext) return reject('insecure')
    if (!navigator.geolocation) return reject('unavailable')
    navigator.geolocation.getCurrentPosition(pos=>resolve(pos.coords),
      error=>reject(error.code===1?'denied':error.code===3?'timeout':'unavailable'),
      {timeout:10000, maximumAge:300000, enableHighAccuracy:false})
  })
}

export function Weather({look, set, t}: Controls) {
  const messages = {
    busy:t('Yoxlanılır…','Checking…'),
    insecure:t('GPS üçün HTTPS və ya localhost açın. Burada şəhər və ya IP ilə davam edin.',
      'GPS needs HTTPS or localhost. Use city or IP on this connection.'),
    denied:t('Mövqe icazəsi bağlıdır. Sayt ayarlarında icazə verin və ya şəhəri yazın.',
      'Location denied. Allow location in site settings or enter a city.'),
    timeout:t('Cavab gecikdi. Yenidən sınayın və ya şəhəri yazın.','Request timed out. Retry or enter a city.'),
    unavailable:t('Mövqe alınmadı. GPS-i yoxlayın və ya şəhəri yazın.','Location unavailable. Check GPS or enter a city.'),
    ip:t('IP ilə mövqe alınmadı. Şəhəri yazın.','IP lookup unavailable. Enter a city.'),
    missing:t('Şəhər tapılmadı. Yazılışı yoxlayın.','City not found. Check the spelling.'),
    error:t('Proqnoz alınmadı. Yenidən sınayın.','Forecast unavailable. Try again.')
  }
  const [status, change] = useState<keyof typeof messages>()
  const cityInput = useRef<HTMLInputElement>(null)
  const current = useRef<AbortController | null>(null)
  useEffect(() => () => current.current?.abort(), [])
  const {city, forecast} = look
  async function request(mode:Mode) {
    current.current?.abort()
    const controller = current.current = new AbortController()
    const {signal} = controller
    const timer = setTimeout(()=>{controller.abort(); change('timeout')},25000)
    signal.addEventListener('abort',()=>clearTimeout(timer),{once:true})
    change('busy')
    try {
      let coords: Coordinates | undefined, place=''
      if (mode==='gps') coords=await locate()
      if (mode==='ip') {
        const result = await fetch('https://ipapi.co/json/',{signal,credentials:'omit',referrerPolicy:'no-referrer'})
          .then(r=>r.ok?r.json():null).catch(()=>null)
        if (!Number.isFinite(result?.latitude) || !Number.isFinite(result?.longitude)) throw 'ip'
        coords=result
        if (typeof result.city==='string') place=result.city.slice(0,80)
      }
      signal.throwIfAborted()
      const location=coords ? {latitude:+coords.latitude.toFixed(1),longitude:+coords.longitude.toFixed(1)} : {city:city.trim()}
      if (!coords && city.trim().length<2) throw 'missing'
      const response = await fetch('/api/weather',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(location),signal})
      if (!response.ok) throw response.status===404?'missing':'error'
      const data = await response.json()
      signal.throwIfAborted()
      set({forecast:{...data,place:place||data.place,source:mode,checked:Date.now()},city:coords?place:city.trim()})
      change(undefined)
    } catch (error) {
      if (!signal.aborted) { change(typeof error==='string' && error in messages ? error as keyof typeof messages : 'error'); if(mode==='gps') cityInput.current?.focus() }
    } finally { clearTimeout(timer) }
  }
  const busy=status==='busy'
  return <form className="weather-form" onSubmit={e=>{e.preventDefault(); request('city')}}>
    <div className="city-line">
      <label className="entry">{t('Şəhər','City')}
        <input ref={cityInput} list="weather-cities" placeholder={t('Bakı','Baku')} required minLength={2} maxLength={80}
          value={city} onChange={e=>{current.current?.abort(); set({city:e.target.value,forecast:undefined}); change(undefined)}} />
      </label>
      <datalist id="weather-cities">{["Baku","Ganja","Istanbul","Ankara","Izmir"].map(city=><option key={city} value={city}/>)}</datalist>
      <button type="submit" disabled={busy}>{t('Proqnoz','Forecast')} ↗</button>
      <button type="button" disabled={busy} onClick={()=>request('gps')}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/><path d="M12 0v5m0 14v5M0 12h5m14 0h5"/>
        </svg>{t('Mövqeyim','Locate me')}</button>
    </div>
    <div role="status">{status && <p>{messages[status]}</p>}
    {forecast && <p>{forecast.source==='ip' && 'IP ≈ '}{forecast.place || t('Burada','Here')} · {forecast.day} · {forecast.low}–{forecast.high}°C · {t('yağış','rain')} {forecast.rain}% · {forecast.wind} {t('km/saat','km/h')}</p>}</div>
    <small>{t('Şəhər və ya təxmini mövqe bu xidmətə göndərilir','City or approximate location shared with')} · <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo ↗</a></small>
    <button type="button" className="ip-lookup" disabled={busy} onClick={()=>request('ip')}>
      {t('IP ilə təxmini mövqe','Estimate location by IP')} · ipapi.co ↗</button>
  </form>
}
