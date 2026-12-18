import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './local.js'
import './style.css'
import './editorial.css'
import { Brand, Landing } from './Landing'
import figure from './assets/studio-figure.svg'
import garment from './assets/studio-garment.svg'

type Lang = 'az' | 'tr' | 'en'
const copy = {
  az: {
    studio: 'Studiya', insights: 'Təhlil', title: 'Stil studiyası', subtitle: 'Geyimi seçin, görünüşünüzü öncədən görün və stil uyğunluğunu yoxlayın.',
    body: 'Bədən fotosu', cloth: 'Geyim şəkli', upload: 'Şəkil seç', sample: 'Nümunə', context: 'Stil parametrləri',
    occasion: 'Məkan', weather: 'Hava', country: 'Ölkə', age: 'Yaş', type: 'Geyim növü', color: 'İstinad rəngi',
    run: 'Görünüşü yarat', score: 'Stili qiymətləndir', preview: 'Görünüş önizləməsi', placeholder: 'Şəkilləri seçib görünüşü yaradın.',
    note: 'Yerli önizləmə və ballar təxminidir. Ölçü cədvəlini yoxlayın.', local: 'Yerli rejim', api: 'API rejimi',
    rec: 'Tövsiyələr', busy: 'Hazırlanır…', error: 'Şəkli yoxlayın və yenidən cəhd edin.', privacy: 'Şəkillər saxlanılmır. API provayderi aktivdirsə, şəkillər ona ötürülə bilər.',
    options: { casual: 'Gündəlik', office: 'Ofis', party: 'Məclis', sport: 'İdman', cold: 'Soyuq', mild: 'Mülayim', hot: 'İsti', rainy: 'Yağışlı', top: 'Üst geyim', outerwear: 'Üst palto', dress: 'Don', activewear: 'İdman geyimi' },
    tips: ['Yüngül qatlar temperatur dəyişməsinə uyğundur.', 'Rahat biçimləri neytral rənglərlə birləşdirin.'],
  },
  tr: {
    studio: 'Stüdyo', insights: 'Analiz', title: 'Stil stüdyosu', subtitle: 'Giysiyi seçin, görünümünüzü önceden görün ve stil uyumunu inceleyin.',
    body: 'Vücut fotoğrafı', cloth: 'Giysi görseli', upload: 'Görsel seç', sample: 'Örnek', context: 'Stil ayarları',
    occasion: 'Etkinlik', weather: 'Hava', country: 'Ülke', age: 'Yaş', type: 'Giysi türü', color: 'Referans rengi',
    run: 'Görünümü oluştur', score: 'Stili değerlendir', preview: 'Görünüm önizlemesi', placeholder: 'Görselleri seçip görünümü oluşturun.',
    note: 'Yerel önizleme ve puanlar tahminidir. Beden tablosunu kontrol edin.', local: 'Yerel mod', api: 'API modu',
    rec: 'Öneriler', busy: 'Hazırlanıyor…', error: 'Görseli kontrol edip tekrar deneyin.', privacy: 'Görseller saklanmaz. API sağlayıcısı etkinse görseller ona iletilebilir.',
    options: { casual: 'Günlük', office: 'Ofis', party: 'Davet', sport: 'Spor', cold: 'Soğuk', mild: 'Ilıman', hot: 'Sıcak', rainy: 'Yağmurlu', top: 'Üst', outerwear: 'Dış giyim', dress: 'Elbise', activewear: 'Spor giyim' },
    tips: ['Değişen sıcaklıklara karşı hafif katmanlar seçin.', 'Rahat kesimleri nötr renklerle birleştirin.'],
  },
  en: {
    studio: 'Studio', insights: 'Insights', title: 'Style studio', subtitle: 'Choose a garment, preview your look and explore its style harmony.',
    body: 'Body photo', cloth: 'Garment image', upload: 'Choose image', sample: 'Sample', context: 'Style settings',
    occasion: 'Occasion', weather: 'Weather', country: 'Country', age: 'Age', type: 'Garment type', color: 'Reference color',
    run: 'Create preview', score: 'Score style', preview: 'Look preview', placeholder: 'Choose images and create a preview.',
    note: 'Local previews and scores are estimates. Check the size chart for fit.', local: 'Local mode', api: 'API mode',
    rec: 'Recommendations', busy: 'Working…', error: 'Check the image and try again.', privacy: 'Images are not stored. An enabled API provider may receive images.',
    options: { casual: 'Casual', office: 'Office', party: 'Party', sport: 'Sport', cold: 'Cold', mild: 'Mild', hot: 'Hot', rainy: 'Rainy', top: 'Top', outerwear: 'Outerwear', dress: 'Dress', activewear: 'Activewear' },
    tips: ['Light layers work well for changing temperatures.', 'Pair relaxed cuts with neutral colors.'],
  },
}

async function imageFile(url: string, name: string): Promise<File> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = url
  })
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  canvas.getContext('2d')!.drawImage(img, 0, 0)
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error()), 'image/png'))
  return new File([blob], name, { type: 'image/png' })
}

function App() {
  const [lang, setLang] = useState<Lang>(new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'az')
  const [tab, setTab] = useState<'studio' | 'insights'>('studio')
  const [bodyFile, setBodyFile] = useState<File | null>(null)
  const [clothFile, setClothFile] = useState<File | null>(null)
  const [bodyUrl, setBodyUrl] = useState(figure)
  const [clothUrl, setClothUrl] = useState(garment)
  const [occasion, setOccasion] = useState('casual')
  const [weather, setWeather] = useState('mild')
  const [country, setCountry] = useState('AZ')
  const [age, setAge] = useState(25)
  const [type, setType] = useState('top')
  const [color, setColor] = useState('#d6c3ad')
  const [preview, setPreview] = useState('')
  const [result, setResult] = useState<LocalScore | null>(null)
  const [mode, setMode] = useState<'api' | 'local'>('local')
  const [tips, setTips] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const t = copy[lang]
  const editorial = {
    az: { harmony: 'Rəng uyğunluğu', empty: 'Stil tövsiyələrini görmək üçün qiymətləndirməni başladın.' },
    tr: { harmony: 'Renk uyumu', empty: 'Stil önerilerini görmek için değerlendirmeyi başlatın.' },
    en: { harmony: 'Color harmony', empty: 'Score your look to see recommendations.' },
  }[lang]
  useEffect(() => { document.documentElement.lang = lang }, [lang])

  useEffect(() => {
    const url = bodyFile ? URL.createObjectURL(bodyFile) : figure
    setBodyUrl(url)
    return () => { if (bodyFile) URL.revokeObjectURL(url) }
  }, [bodyFile])
  useEffect(() => {
    const url = clothFile ? URL.createObjectURL(clothFile) : garment
    setClothUrl(url)
    return () => { if (clothFile) URL.revokeObjectURL(url) }
  }, [clothFile])
  useEffect(() => {
    setPreview(''); setResult(null); setTips(null); setError('')
  }, [bodyFile, clothFile, occasion, weather, country, age, type, color, lang])

  function selectFile(file: File | undefined, kind: 'body' | 'cloth') {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024 || !file.size) {
      setError('JPEG / PNG / WebP · ≤ 5 MiB'); return
    }
    setError('')
    if (kind === 'body') setBodyFile(file); else setClothFile(file)
  }

  async function run(kind: 'tryon' | 'score') {
    setBusy(true); setError('')
    try {
      const local = await window.FarelinaLocal.preview(bodyUrl, clothUrl)
      const input = { country, language: lang, occasion, weather, age, garment_type: type, reference_color: color, garment_color: local.color }
      let response: Response | null = null
      try {
        if (kind === 'tryon') {
          const form = new FormData()
          form.append('body', bodyFile || await imageFile(bodyUrl, 'body.png'))
          form.append('clothing', clothFile || await imageFile(clothUrl, 'garment.png'))
          Object.entries(input).filter(([key]) => key !== 'garment_color').forEach(([key, value]) => form.append(key, String(value)))
          response = await fetch('/api/tryon', { method: 'POST', body: form, signal: AbortSignal.timeout(70000) })
        } else {
          response = await fetch('/api/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal: AbortSignal.timeout(10000) })
        }
      } catch { /* Offline preview remains available. */ }
      if (response && response.status < 500 && !response.ok) throw new Error('Request rejected')
      if (response?.ok && response.headers.get('content-type')?.includes('application/json')) {
        const data = await response.json()
        setResult(data); setMode('api')
        if (kind === 'tryon') setPreview(data.preview)
      } else {
        setResult(window.FarelinaLocal.score(input)); setMode('local')
        if (kind === 'tryon') setPreview(local.preview)
      }
      if (kind === 'score') {
        try {
          const r = await fetch('/api/recommendations?' + new URLSearchParams({ language: lang, country, occasion, weather }), { signal: AbortSignal.timeout(5000) })
          if (!r.ok) throw new Error()
          setTips((await r.json()).suggestions)
        } catch { setTips(t.tips) }
      }
    } catch { setError(t.error) } finally { setBusy(false) }
  }

  const select = (label: string, value: string, values: string[], setter: (v: string) => void) =>
    <label className="field">{label}<select value={value} onChange={e => setter(e.target.value)}>
      {values.map(v => <option key={v} value={v}>{t.options[v as keyof typeof t.options] || v}</option>)}
    </select></label>
  const upload = (label: string, url: string, file: File | null, kind: 'body' | 'cloth') =>
    <div className="upload-card">
      <div className="upload-img"><img src={url} alt={label} /></div>
      <div className="upload-info"><strong>{label}</strong><small>{file ? file.name : t.sample}</small>
        <label className="upload-button">{t.upload}<input aria-label={label} disabled={busy} type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { selectFile(e.target.files?.[0], kind); e.target.value = '' }} /></label>
      </div>
    </div>

  return <div className="shell">
    <header><Brand href={lang === 'en' ? '/?lang=en' : '/'} />
      <nav>{(['studio', 'insights'] as const).map(k => <button key={k} className={tab === k ? 'active' : ''} aria-pressed={tab === k} disabled={busy} onClick={() => setTab(k)}>{t[k]}</button>)}</nav>
      <select aria-label="Language" disabled={busy} value={lang} onChange={e => setLang(e.target.value as Lang)}><option value="az">AZ</option><option value="tr">TR</option><option value="en">EN</option></select>
    </header>
    <main>
      <div className="intro">
        <h1>{tab === 'studio' ? t.title : t.insights}</h1><p>{t.subtitle}</p></div>
      <div className="workspace">
        <section className="panel">
          <div className="uploads">{upload(t.body, bodyUrl, bodyFile, 'body')}{upload(t.cloth, clothUrl, clothFile, 'cloth')}</div>
          <div className="section-heading settings"><h2>{t.context}</h2></div>
          <fieldset disabled={busy}><div className="fields">
            {select(t.occasion, occasion, ['casual', 'office', 'party', 'sport'], setOccasion)}
            {select(t.weather, weather, ['mild', 'cold', 'hot', 'rainy'], setWeather)}
            {select(t.type, type, ['top', 'outerwear', 'dress', 'activewear'], setType)}
            {select(t.country, country, ['AZ', 'TR'], setCountry)}
            <label className="field">{t.age}<input type="number" min="1" max="120" value={age} onChange={e => setAge(Math.max(1, Math.min(120, Number(e.target.value) || 1)))} /></label>
            <label className="field">{t.color}<input type="color" value={color} onChange={e => setColor(e.target.value)} /></label>
          </div>
          <button className="primary" onClick={() => run(tab === 'studio' ? 'tryon' : 'score')}>{busy ? t.busy : tab === 'studio' ? t.run : t.score} <span>↗</span></button></fieldset>
          {error && <p role="alert" className="error">{error}</p>}
          <p className="privacy">{t.privacy}</p>
        </section>
        <section className="panel output" aria-busy={busy} aria-live="polite">
          <div className="section-heading"><h2>{tab === 'studio' ? t.preview : t.rec}</h2></div>
          {busy && <div className="skeleton" role="status"><span>{t.busy}</span></div>}
          {!busy && tab === 'studio' && <div className="preview"><img src={preview || bodyUrl} alt={preview ? t.preview : t.body} />{!preview && <span className="badge">{t.placeholder}</span>}</div>}
          {!busy && result && <div className="results"><div className="mode">{mode === 'api' ? t.api : t.local}</div>
            <div className="meters"><div><small>{t.score}</small><strong>{result.style_score}<i>/100</i></strong></div>
              <div><small>{editorial.harmony}</small><strong>{result.color_harmony}<i>/100</i></strong></div></div>
            {result.fit_notes?.map(note => <p className="privacy" key={note}>{note}</p>)}
          </div>}
          {!busy && tab === 'insights' && (tips ? <ul className="tips">{tips.map(tip => <li key={tip}>{tip}</li>)}</ul> : <p className="empty">{editorial.empty}</p>)}
          <p className="privacy">{t.note}</p>
        </section>
      </div>
    </main>
  </div>
}

createRoot(document.getElementById('root')!).render(location.pathname === '/studio' ? <App /> : <Landing />)
