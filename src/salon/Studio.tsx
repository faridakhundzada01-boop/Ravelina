import { useEffect } from 'react'
import { Choice, Upload } from './Fields'
import { Stage } from './Stage'
import { palette, sizes, terms, type View } from './model'
import './studio.css'

function Pattern() {
  return <svg className="pattern" width="100" height="110" viewBox="0 0 100 110" fill="none" stroke="currentColor" strokeWidth="1.15" aria-hidden="true">
    <path fill="#e6d9c4" d="M35 10l6-4h18l6 4 20 9 11 72-12 2-11-47-2 16 5 37-20 3-7-10-6 10-20-3 6-37-2-16-11 47L4 91l11-72z" />
    <path d="M41 6l9 50 9-50M35 10l-4 16 9-1-7 6 17 25-1 36m16-82 4 16-9-1 7 6-17 25m-35-37 12 27m58-27L73 46M30 67l12-3v4l-13 3m41-4-12-3v4l13 3M57 40l12-3" />
    <path strokeDasharray="2 2" strokeWidth=".7" d="M8 87l7 1M85 88l7-1M28 96l12 2 5-7m27 5-12 2-7-7M42 9h16" />
    <circle cx="53" cy="58" r="1.3"/><circle cx="53" cy="72" r="1.3"/>
  </svg>
}

// A colour study of the centre of the garment, never an external inference.
async function sample(file: File) {
  const image = await createImageBitmap(file, {resizeWidth: 24,resizeHeight: 24})
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image,0,0)
  image.close()
  const {data} = ctx.getImageData(7,7,10,10)
  const rgb = [0,0,0]
  let n=0
  for (let i=0; i<data.length; i+=4) if (data[i+3]>127) {
    for (let j=0; j<3; j++) rgb[j]+=data[i+j]
    n++
  }
  return n ? '#' + rgb.map(c => Math.round(c/n).toString(16).padStart(2,'0')).join('') : palette[0]
}

export function Studio(props: View) {
  const {look,set,t,next} = props
  const {fabrics,weights,origin,colors} = terms(t)
  const file = look.source === 'file'
  useEffect(() => {
    let live = true
    if (look.garment && file && look.color === '')
      sample(look.garment).then(color => { if (live) set({color}) }).catch(() => { if (live) set({color:palette[0]}) })
    return () => { live=false }
  }, [look.garment, file, look.color])
  function parse() {
    try {
      const product = new URL(look.url)
      if (!['https:','http:'].includes(product.protocol)) return
      const parts = product.pathname.toLowerCase().split(/[^a-z]+/)
      const material = ['cotton','silk','wool','linen','polyester'].findIndex(k => parts.includes(k))
      const size = sizes.findIndex(k => parts.includes(k.toLowerCase()))
      const color = ['white','burgundy','black','beige','navy','olive'].findIndex(k => parts.includes(k))
      set({material:material<0 ? look.material : material, size:size<0 ? look.size : size,
        color:palette[color] || look.color})
    } catch { /* An incomplete link stays editable. */ }
  }
  return <div className="spread studio-book">
    <Stage {...props} />
    <section className="paper garment-panel">
      <div className="kicker">{t('Virtual sınaq','Virtual fitting')}</div>
      <h2>{t('Geyim','Garment')} <em>{t('seçimi','selection')}</em></h2>
      <div className="source">
        {[t('Şəkil yüklə','Upload image'),t('Məhsul linki','Product URL')].map((label,i) =>
          <button key={i} aria-pressed={file === !i} onClick={() => {
            if (file === !i) return
            set({source:i ? 'url' : 'file', color: !i && look.garment ? '' : palette[0]})
          }}>
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d={i ? 'M10 7l3-3a5 5 0 0 1 7 7l-3 3M14 17l-3 3a5 5 0 0 1-7-7l3-3m1 6 8-8' : 'M3 15v6h18v-6M12 16V3M6 9l6-6 6 6'} /></svg>
            {label}</button>)}
      </div>
      {file ? <Upload file={look.garment} t={t} label={t('Geyim faylı','Garment file')}
        choose={garment => set({garment,color:garment ? '' : palette[0]})}>
        <Pattern /><div><strong>{t('Şəkli seç və ya sürüşdür','Choose or drop an image')}</strong>
          <small>JPG, PNG, WebP · 5 MB</small></div>
      </Upload> : <div className="product">
        <label className="entry">{t('Məhsul linki','Product URL')}
          <input type="url" placeholder="https://…" value={look.url} maxLength={2048}
            pattern="https?://.+" onChange={e => set({url:e.target.value})} onBlur={parse} />
          <small>{t('Tam link daxil edin','Enter a full product URL')}</small>
        </label>
        <small>{t('Linkdəki ölçü, rəng və materialı axtarırıq. Məlumatları aşağıda dəqiqləşdirin.',
          'We look for size, color and fabric in the link text. Confirm the details below.')}</small>
      </div>}
      <div className="options">
        <div className="pick"><span>{t('Ölçü','Size')}</span><div className="sizes">{sizes.map((s,i) =>
          <button key={s} aria-pressed={i===look.size} onClick={() => set({size:i})}>{s}</button>)}</div></div>
        <div className="pick"><span>{t('Rəng','Color')}</span><div className="hues">{palette.map((c,i) =>
          <button key={c} style={{backgroundColor:c}} aria-label={colors[i]} aria-pressed={look.color===c}
            onClick={() => set({color:c})} />)}
          <label><input type="color" value={look.color || palette[0]} aria-label={t('Fərdi rəng','Custom color')}
            onChange={e=>set({color:e.target.value})}/><span>+</span></label>
        </div></div>
        <Choice label={t('Material','Material')} value={look.material} choices={fabrics} select={material=>set({material})}/>
        <Choice label={t('Qalınlıq','Thickness')} value={look.weight} choices={weights} select={weight=>set({weight})}/>
        <label className="entry">{t('Brend','Brand')}
          <input maxLength={60} value={look.brand} placeholder={t('İstəyə bağlı','Optional')} onChange={e=>set({brand:e.target.value})}/>
        </label>
        <Choice label={t('Orijinallıq','Authenticity')} value={look.origin} choices={origin} select={origin=>set({origin})}/>
      </div>
      {next('/analysis')}
      <small>{t('Sınaq təxminidir. Şəkildən yalnız rəng götürülür.','Illustrative fitting. Only color is sampled from an image.')}</small>
    </section>
  </div>
}
