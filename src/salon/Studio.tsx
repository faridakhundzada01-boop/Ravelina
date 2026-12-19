import { useState } from 'react'
import { PhotoFit } from './PhotoFit'
import { FabricCrop } from './FabricCrop'
import { Provider } from './Provider'
import { textile } from './mapping'
import { Body } from './Body'
import { Product } from './Product'
import { Choice, Upload } from './Fields'
import { Stage } from './Stage'
import { OccasionField } from './OccasionField'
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

export function Studio(props: View) {
  const {look,set,t,next} = props
  const {fabrics,weights,origin,colors,cuts} = terms(t)
  const [photo,view]=useState(false)
  const file = look.source === 'file'
  return <div className="spread studio-book">
    {photo ? <section className="stage dark photo-stage"><h1>{t('Foto sınaq','Photo fitting')}</h1><PhotoFit {...props}/></section> : <Stage {...props} />}
    <section className="paper garment-panel">
      <div className="kicker">{t('Virtual sınaq','Virtual fitting')}</div>
      <h2>{t('Geyim','Garment')} <em>{t('seçimi','selection')}</em></h2>
      {look.style!==undefined && <p className="profile-line">{terms(t).styles[look.style]}
        {look.undertone && ' · '+(look.undertone==='warm'?t('İsti neytrallar','Warm neutrals'):t('Soyuq neytrallar','Cool neutrals'))}</p>}
      <div className="body-switch">{[t('3D Studiya','3D Studio'),t('Foto sınaq','Photo fitting')].map((name,i)=><button key={i} aria-pressed={photo===!!i} onClick={()=>view(!!i)}>{name}</button>)}</div>
      <Body {...props} compact />
      <Provider {...props} compact />
      <OccasionField {...props} />
      <div className="source">
        {[t('Şəkil yüklə','Upload image'),t('Məhsul linki','Product URL')].map((label,i) =>
          <button key={i} aria-pressed={file === !i} onClick={() => {
            if (file === !i) return
            const {texture,garment,product,color,cut,size,material,weight,brand,origin,title}=look
            const inactive = garment || product ? {texture,garment,product,color,cut,size,material,weight,brand,origin,title} : undefined
            set({source:i ? 'url' : 'file', garment:undefined, product:undefined,title:undefined, texture:undefined, color:palette[0],
              ...look.inactive, inactive})
          }}>
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d={i ? 'M10 7l3-3a5 5 0 0 1 7 7l-3 3M14 17l-3 3a5 5 0 0 1-7-7l3-3m1 6 8-8' : 'M3 15v6h18v-6M12 16V3M6 9l6-6 6 6'} /></svg>
            {label}</button>)}
      </div>
      {file ? <Upload file={look.garment} t={t} label={t('Geyim faylı','Garment file')}
        choose={(garment,image) => set({garment,title:undefined,...(image ? textile(image) : {color:palette[0],texture:undefined})})}>
        <Pattern /><div><strong>{t('Şəkli seç və ya sürüşdür','Choose or drop an image')}</strong>
          <small>JPG, PNG, WebP · 5 MB</small></div>
      </Upload> : <Product {...props} />}
      {look.texture && <FabricCrop {...props}/>}
      <button type="button" className="see-fitting" onClick={()=>document.querySelector<HTMLCanvasElement>('.stage canvas')?.focus()}>
        {t('Manekenə bax','See fit on mannequin')} ↑
      </button>
      <Choice label={t('Biçim','Cut')} value={look.cut} choices={cuts} select={cut=>set({cut})}/>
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
          <input name="brand" autoComplete="off" maxLength={60} value={look.brand} placeholder={t('İstəyə bağlı','Optional')} onChange={e=>set({brand:e.target.value})}/>
        </label>
        <Choice label={t('Orijinallıq','Authenticity')} value={look.origin} choices={origin} select={origin=>set({origin})}/>
      </div>
      {next('/analysis')}
      <small>{t('Sınaq təxminidir. Şəkildəki rəng və naxış seçilmiş biçimə çəkilir.','Illustrative fitting. The image color and print wrap around the selected cut.')}</small>
    </section>
  </div>
}
