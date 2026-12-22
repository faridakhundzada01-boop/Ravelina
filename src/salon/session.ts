import { initial, type Look } from './model'

const key = 'ravelina.fitting.1'
export function restoreLook(): Look {
  try {
    const stored = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (stored?.forecast && !(Date.now()-stored.forecast.checked < 86400000)) delete stored.forecast
    if (stored && Array.isArray(stored.avatar) && /^#[0-9a-f]{6}$/i.test(stored.color))
      return {...initial,...stored,source:'file'}
  } catch { /* Private browsing can disable storage. */ }
  return initial
}

export function saveLook(look: Look) {
  const {inactive, views, gallery, photos, garment, texture, product, url, avatar, ...details} = look
  try {
    sessionStorage.setItem(key, JSON.stringify({...details,
      avatar:avatar.map(s=>s && {tone:s.tone,ratio:s.ratio,hair:s.hair})}))
  } catch { /* Keep the in-memory fitting usable. */ }
}
