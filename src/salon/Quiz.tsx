import { Arrow } from '../atelier/Details'
import { terms, type Controls, type Translate } from './model'

const palettes = [['#f6e8cf','#cfb18b','#ad775c','#70263a'],['#ebe9e4','#aaaeba','#536681','#212735']]
const portraits = ['jacket','shirt','ivoire-sm','rouge-sm','street']
const [tailored,minimal,romantic,avant,street] = [0,1,2,3,4]
type Option = [photo:string,title:string,primary:number,secondary:number]
function duels(t:Translate): [string,Option,Option][] {
  return [
    [t('Üslub','Archetype'),['jacket',t('Klassik kostyum','Sharp tailoring'),tailored,minimal],['street',t('Küçə stili','Streetwear'),street,avant]],
    [t('Siluet','Silhouette'),['gown',t('Təmiz xətlər','Clean lines'),minimal,romantic],['rouge-sm',t('Heykəltəraş həcm','Sculpted volume'),avant,street]],
    [t('Üst geyimi','Tops'),['shirt',t('Ağ köynək','White shirt'),tailored,minimal],['ivoire-sm',t('Axıcı bluz','Draped blouse'),romantic,avant]],
    [t('Yaxa','Neckline'),['knit',t('Dik yaxa','High neck'),minimal,avant],['collar',t('Polo yaxası','Polo collar'),street,tailored]],
    [t('Ətək və şalvar','Bottoms'),['skirt',t('Pliseli ətək','Pleated skirt'),romantic,tailored],['denim',t('Geniş cins','Wide-leg jeans'),street,minimal]],
    [t('Üst qat','Outerwear'),['coat',t('Trençkot','Trench coat'),tailored,minimal],['biker',t('Dəri gödəkçə','Biker jacket'),avant,street]],
    [t('Parça','Fabrics'),['silk',t('Yumşaq ipək','Soft silk'),romantic,avant],['pleats',t('Qrafik qatlar','Sharp pleats'),avant,minimal]],
    [t('Ayaqqabı','Footwear'),['loafers',t('Dəri lofer','Leather loafers'),tailored,minimal],['sneakers',t('İdman ayaqqabısı','Chunky sneakers'),street,avant]],
    [t('Aksesuar','Accessories'),['earrings',t('Qızılı sırğa','Gold earrings'),romantic,tailored],['shades',t('Tünd eynək','Dark frames'),avant,street]],
    [t('Çanta','Bags'),['bag',t('Çiyin çantası','Crossbody'),minimal,street],['clutch',t('Klatç','Evening clutch'),romantic,tailored]],
    [t('Rəng palitrası','Color palette'),['satin',t('İsti neytrallar','Warm neutrals'),tailored,romantic],['noir-sm',t('Soyuq neytrallar','Cool neutrals'),minimal,avant]]
  ]
}

export function Quiz({look,set,t}:Controls) {
  const {answers=[],style,undertone}=look
  const {styles}=terms(t)
  const steps=duels(t), step=answers.length, last=steps.length-1
  function vote(side:number) {
    const picks=[...answers,side]
    if(step<last) return set({answers:picks})
    const scores=styles.map(()=>0)
    picks.forEach((pick,i)=>{
      const [,,primary,secondary]=steps[i][pick===0?1:2]
      scores[primary]+=3+(i===0?.5:0)
      scores[secondary]++
    })
    set({answers:[],style:scores.indexOf(Math.max(...scores)),undertone:side?'cool':'warm'})
  }
  return <section className="dark style-sheet">
    <div className="kicker">{t('Stil testi','Style quiz')} · {style===undefined ? String(step+1).padStart(2,'0')+' / '+steps.length : t('Nəticə','Result')}</div>
    <h1>{location.pathname==='/onboarding' ? <>{t('İlk','First')} <em>{t('addım','fitting')}</em></> :
      <>{t('Mənim','My')} <em>{t('dizaynım','design')}</em></>}</h1>
    <p aria-live="polite">{style===undefined ? steps[step][0]+' · '+t('Hansını seçərdin?','Which would you wear?') :
      t('Stiliniz','Your style')+' · '+styles[style]+(undertone?' · '+steps[last][undertone==='warm'?1:2][1]:'')}</p>
    <div className="portraits">
      {style===undefined ? [steps[step][1],steps[step][2]].map(([photo,title],i)=>
        <button key={i} onClick={()=>vote(i)}>
          <img src={'/atelier/'+photo+'.webp'} alt="" />
          {step===last && <div className="duel-palette">{palettes[i].map(c=><b key={c} style={{background:c}}/>)}</div>}
          <span><i>{i?'B':'A'}</i>{title}<Arrow /></span>
        </button>
      ) : <button className="winner" onClick={()=>set({style:undefined,undertone:undefined,answers:[]})}>
        <img src={'/atelier/'+portraits[style]+'.webp'} alt="" />
        <span>{t('Testi yenidən başla','Retake quiz')}<Arrow /></span>
      </button>}
    </div>
    <div className="quiz-footer">
      <div className="sample">{t('Və ya stili birbaşa seç','Or choose a style directly')}</div>
      {step>0 && <button onClick={()=>set({answers:answers.slice(0,-1)})}>← {t('Geri','Back')}</button>}
    </div>
    <div className="tags">{styles.map((name,i)=><button key={i} aria-pressed={i===style}
      onClick={()=>set({style:i,answers:[],undertone:undefined})}>{name}</button>)}</div>
  </section>
}
