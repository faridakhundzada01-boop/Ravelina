import { useEffect, useState } from 'react'
import type { View } from './model'

export function Provider({reconstruction: job, t, compact=false}: View & {compact?:boolean}) {
  const {status, asset, complete, clear, progress, mode, select, unavailable} = job
  const [consent, agree] = useState(false)
  const [url, link] = useState('')
  useEffect(()=>{
    if (!asset) return
    const src = URL.createObjectURL(asset)
    link(src)
    return ()=>URL.revokeObjectURL(src)
  },[asset])
  useEffect(()=>agree(false),[complete,status])
  const safe=window.isSecureContext
  const label = {
    checking:t('3D xidməti yoxlanılır…','Checking 3D service…'),
    disabled:t('3D xidməti qoşulmayıb','3D provider not configured'),
    offline:t('3D xidmətini yoxlamaq alınmadı','Provider status unavailable'),
    available:t('Meshy · Xarici 3D xidməti','Meshy · External 3D service'),
    busy:t('Meshy · Model hazırlanır','Meshy · Building model')+' · '+progress+'%',
    failed:t('Model alınmadı. Fotoları və xidməti yoxlayın.','Reconstruction failed. Check photos and service.'),
    ready:t('Meshy · 3D model hazırdır','Meshy · 3D model ready')
  }
  return <div className="provider">
    <strong aria-live="polite">{label[status]}</strong>
    {(!asset || (compact && mode==='local')) && <small>{t(
      'Yerli maneken ölçüləri təxmini göstərir. Üz bərpa edilmir.',
      'Local fitting estimates proportions. It does not reconstruct your face.')}</small>}
    {status==='disabled' && !compact && <details>
      <summary>{t('Quraşdırma','Setup')}</summary>
      <small>{t('Serverdə bu parametrləri təyin edin','Set these on the server')} · AVATAR_3D_PROVIDER=meshy · AVATAR_3D_API_KEY</small>
    </details>}
    {status==='offline' && <button onClick={job.check}>{t('Yenidən yoxla','Check again')}</button>}
    {['available','failed'].includes(status) && (compact ?
      <small>{t('Model yaratmaq üçün “Mənim dizaynım” bölməsinə keçin.','Create a model in My design.')}</small> :
      !safe ? <small>{t('Foto göndərmək üçün HTTPS və ya localhost açın.','Use HTTPS or localhost before sending photos.')}</small> :
      !complete ? <small>{t('Ön, arxa, sol və sağ fotoları əlavə edin.','Add front, back, left and right photos.')}</small> :
      <>
        <label><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)} /> {t(
          'Dörd bədən fotosunun Meshy-yə göndərilməsinə razıyam. Üz portreti cihazda qalır.',
          'I agree to send four body photos to Meshy. The face close-up stays local.')}</label>
        <small>{t('ABŞ-da emal edilir. Plandan asılı olaraq təlim üçün istifadə oluna bilər. Nəticə təxminidir.',
          'Processed in the US. Training use depends on the plan. Likeness is approximate.')} <a href="https://help.meshy.ai/en/articles/15724182-is-meshy-safe-and-private-data-and-training-faq" target="_blank" rel="noreferrer">{t('Məlumat siyasəti','Data policy')} ↗</a></small>
        <button disabled={!consent} onClick={job.start}>{t('3D model yarat','Build 3D model')} →</button>
      </>)}
    {status==='busy' && <button onClick={clear}>{t('Ləğv et','Cancel')}</button>}
    {asset && <>
      {compact && !unavailable && <>
        <div className="model-modes">{(['original','print','local'] as const).map((m,i)=>
          <button key={m} aria-pressed={mode===m} onClick={()=>select(m)}>
            {[t('Orijinal','Original'), t('Geyim','Projection'),t('Yerli pozalar','Local poses')][i]}
          </button>)}</div>
        {mode==='print' && <small>{t('Geyim dik modelin səthinə təxmini çəkilir.','Approximate top projection for an upright model.')}</small>}
      </>}
      {unavailable && <small role="alert">{t('3D görünüş açılmadı. Modeli yükləyin.','3D display failed. Download the model instead.')}</small>}
      {url && <a href={url} download="Ravelina.glb">{t('Modeli yüklə','Download model')} · GLB ↓</a>}
      <button onClick={clear}>{t('Modeli sil','Remove model')}</button>
    </>}
  </div>
}
