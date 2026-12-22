import { Arrow } from '../atelier/Details'
import { terms, type Controls, type Translate } from './model'

const palettes = [['#f6e8cf','#cfb18b','#ad775c','#70263a'],['#ebe9e4','#aaaeba','#536681','#212735']]
const portraits = ['jacket','shirt','ivoire-sm','rouge-sm','street','knit','loafers','silk','sneakers','coat','biker']
// A/B preferences in question order. Every style can win on either path.
const profiles=[
  '000010100010', // Tailored
  '000010101001', // Minimalist
  '001000000100', // Romantic
  '011001111111', // Avant-garde
  '110111111011', // Streetwear
  '000000001100', // Quiet Luxury
  '000100000010', // Old Money
  '101000000010', // Bohemian
  '110110111011', // Sport-Luxe
  '000110001010', // Smart Casual
  '111101000010', // Vintage
]
type Option = [photo:string,title:string]
function duels(t:Translate, men:boolean): [string,Option,Option][] {
  const steps:[string,Option,Option][] = [
    [t('Üslub','Archetype'),['jacket',t('Klassik kostyum','Sharp tailoring')],['street',t('Küçə stili','Streetwear')]],
    [t('Siluet','Silhouette'),['gown',t('Təmiz xətlər','Clean lines')],['rouge-sm',t('Heykəltəraş həcm','Sculpted volume')]],
    [t('Üst geyimi','Tops'),['shirt',t('Ağ köynək','White shirt')],['ivoire-sm',t('Axıcı bluz','Draped blouse')]],
    [t('Yaxa','Neckline'),['knit',t('Dik yaxa','High neck')],['collar',t('Polo yaxası','Polo collar')]],
    [t('Ətək və şalvar','Bottoms'),['skirt',t('Pliseli ətək','Pleated skirt')],['denim',t('Geniş cins','Wide-leg jeans')]],
    [t('Üst qat','Outerwear'),['coat',t('Trençkot','Trench coat')],['biker',t('Dəri gödəkçə','Biker jacket')]],
    [t('Parça','Fabrics'),['silk',t('Yumşaq ipək','Soft silk')],['pleats',t('Qrafik qatlar','Sharp pleats')]],
    [t('Ayaqqabı','Footwear'),['loafers',t('Dəri lofer','Leather loafers')],['sneakers',t('İdman ayaqqabısı','Chunky sneakers')]],
    [t('Aksesuar','Accessories'),['earrings',t('Qızılı sırğa','Gold earrings')],['shades',t('Tünd eynək','Dark frames')]],
    [t('Çanta','Bags'),['bag',t('Çiyin çantası','Crossbody')],['clutch',t('Klatç','Evening clutch')]],
    [t('Məkan','Occasion'),['jacket',t('İş görüşü','Client lunch')],['sneakers',t('Həftəsonu','Weekend away')]],
    [t('Rəng palitrası','Color palette'),['satin',t('İsti neytrallar','Warm neutrals')],['noir-sm',t('Soyuq neytrallar','Cool neutrals')]]
  ]
  if(men) {
    steps[1]=[steps[1][0],['coat',t('Düz palto','Straight overcoat')],['denim',t('Bol cins','Barrel denim')]]
    steps[2][2]=['silk',t('İpək köynək','Silk camp shirt')]
    steps[4][1]=['pleats',t('Qatlı şalvar','Pleat-front trousers')]
    steps[7][1]=['loafers',t('Kostyumla lofer','Suit with penny loafers')]
    steps[8][1]=['bag',t('Dəri çanta','Leather satchel')]
    steps[9][2]=['knit',t('Yumşaq trikotaj','Fine cashmere')]
    steps[9][0]=t('Detallar','Bags & details')
    steps[10][1]=['coat',t('Şəhər görüşü','City dinner')]
  } else {
    steps[10][1]=['gown',t('Axşam ziyafəti','Black-tie dinner')]
  }
  return steps
}

export function Quiz({look,set,t}:Controls) {
  const {answers=[],style,undertone}=look
  const {styles}=terms(t)
  const steps=duels(t,look.gender==='male'), step=answers.length, last=steps.length-1
  function vote(side:number) {
    const picks=[...answers,side]
    if(step<last) return set({answers:picks})
    const scores=profiles.map(profile=>picks.reduce((points,pick,i)=>
      points+(pick===Number(profile[i])?(i===0?1.5:1):0),0))
    set({answers:[],style:scores.indexOf(Math.max(...scores)),undertone:side?'cool':'warm'})
  }
  return <section className="dark style-sheet">
    <div className="kicker">{t('Stil testi','Style quiz')} · {style===undefined ? String(step+1).padStart(2,'0')+' / '+steps.length : t('Nəticə','Result')}</div>
    <div className="body-switch" aria-label={t('Stil yolu','Style path')}>
      {(['female','male'] as const).map((gender,i)=><button key={gender} aria-pressed={look.gender===gender}
        onClick={()=>{if(gender!==look.gender)set({gender,answers:[],style:undefined,undertone:undefined})}}>
        {i?t('Kişilər','Men'):t('Qadınlar','Women')}</button>)}
    </div>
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
