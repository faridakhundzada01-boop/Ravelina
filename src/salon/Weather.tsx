import { useEffect, useRef, useState } from 'react'
import type { Controls } from './model'

export function Weather({look, set, t}: Controls) {
  const [status, change] = useState<'busy' | 'blocked' | 'missing' | 'error'>()
  const current = useRef<AbortController | null>(null)
  useEffect(() => () => current.current?.abort(), [])
  const {city, forecast} = look
  async function request(gps: boolean) {
    current.current?.abort()
    const controller = current.current = new AbortController()
    change('busy')
    try {
      let location
      if (gps) {
        const coords = await new Promise<GeolocationCoordinates>((resolve, reject) => {
          if (!navigator.geolocation) return reject()
          navigator.geolocation.getCurrentPosition(pos => resolve(pos.coords), reject, {timeout: 10000})
        }).catch(() => null)
        if (controller.signal.aborted) return
        if (!coords) return change('blocked')
        location = {latitude: +coords.latitude.toFixed(1), longitude: +coords.longitude.toFixed(1)}
      }
      const response = await fetch('/api/weather', {method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify(location ?? {city: city.trim()}), signal: controller.signal})
      if (!response.ok) return change(response.status === 404 ? 'missing' : 'error')
      const data = await response.json()
      if (!controller.signal.aborted) { set({forecast: data, city: gps ? '' : city}); change(undefined) }
    } catch { if (!controller.signal.aborted) change('error') }
  }
  const busy = status === 'busy'
  return <form className="weather-form" onSubmit={e => { e.preventDefault(); request(false) }}>
    <div className="city-line">
      <label className="entry">{t('Şəhər','City')}
        <input placeholder={t('Bakı','Baku')} required minLength={2} maxLength={80} disabled={busy}
          value={city} onChange={e => { set({city: e.target.value, forecast: undefined}); change(undefined) }} />
      </label>
      <button type="submit" disabled={busy}>{t('Proqnoz','Forecast')} ↗</button>
      <button type="button" disabled={busy} onClick={() => request(true)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/><path d="M12 0v5m0 14v5M0 12h5m14 0h5"/>
        </svg>{t('Mövqeyim','Locate me')}</button>
    </div>
    <p role="status">{busy ? t('Yoxlanılır…','Checking…') :
      status === 'blocked' ? t('Mövqe alınmadı. Şəhəri yazın.','Location unavailable. Enter a city.') :
      status === 'missing' ? t('Şəhər tapılmadı.','City not found.') :
      status === 'error' ? t('Proqnoz alınmadı. Yenidən sınayın.','Forecast unavailable. Try again.') :
      forecast && <>{forecast.place || t('Burada','Here')} · {forecast.day} · {forecast.low}–{forecast.high}°C · {t('yağış','rain')} {forecast.rain}% · {forecast.wind} {t('km/saat','km/h')}</>}</p>
    <small>{t('Şəhər və ya təxmini mövqe bu xidmətə göndərilir','City or approximate location shared with')} · <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo ↗</a></small>
  </form>
}
