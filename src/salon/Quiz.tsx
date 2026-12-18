import { Arrow } from '../atelier/Details'
import { terms, type Controls, type Translate } from './model'

// Columns are Tailored, Minimalist, Romantic, Avant-garde, Streetwear.
// Each duel contributes independent evidence, with silhouette as a tie-breaker.
const weights = [
  [[4,1,0,0,1],[0,1,4,1,0]],
  [[1,4,1,0,0],[0,0,1,4,1]],
  [[3,2,1,0,0],[0,1,0,1,4]],
  [[0,0,3,3,0],[1,2,0,0,3]],
  [[2,0,2,0,1],[0,2,0,2,1]]
]
function archetype(answers:number[]) {
  const votes=weights[0][0].map((_,i)=>answers.reduce((sum,pick,step)=>
    sum+weights[step][pick][i]*(1-step*.01),0))
  return votes.indexOf(Math.max(...votes))
}

const drawings = [
  'M12 70Q25 62 46 53L60 37L74 44Q89 49 103 36L108 66L104 74H87L86 68Q72 71 47 75H20Q11 74 12 70ZM14 68Q45 74 90 63H108M39 56L57 65L68 47L52 44M48 52L62 58M55 52L58 49',
  'M9 66Q12 59 31 57L58 31L68 40Q76 51 95 38L102 42L109 70L104 76H21Q8 75 9 66ZM10 65Q34 70 61 65Q80 61 108 64M30 57L43 65M43 50L54 53M48 45L59 48M53 40L64 43M66 65L82 45M87 64L95 53L104 55M20 72H72',
  'M32 29a7 7 0 1 0 .1 0M32 43C6 65 38 96 48 73S23 60 32 43ZM32 44C3 55 22 90 39 81M80 20a7 7 0 1 0 .1 0M80 34C54 56 86 87 96 64S71 51 80 34ZM80 35C51 46 70 81 87 72',
  'M18 42L91 35L103 45L99 78L26 85L17 75ZM18 42L30 50L103 45M30 50L26 85M31 63L100 56M53 59L65 58L64 66L52 67ZM27 40Q44 0 93 10L93 36M33 40Q47 8 86 15L86 35'
]
const palettes = [['#f6e8cf','#cfb18b','#ad775c','#70263a'],['#ebe9e4','#aaaeba','#536681','#212735']]
const portraits = ['jacket','gown','ivoire-sm','rouge-sm','noir-sm']
function duels(t:Translate) {
  return [
    [t('Üst geyimi','Tops'),t('Düz biçimli pencək','Boxy blazer'),t('Axıcı bluz','Draped blouse')],
    [t('Siluet','Silhouette'),t('Təmiz xətlər','Clean lines'),t('Heykəltəraş həcm','Sculpted volume')],
    [t('Ayaqqabı','Footwear'),t('Dəri lofer','Leather loafers'),t('İdman ayaqqabısı','Chunky sneakers')],
    [t('Aksesuar','Accessories'),t('Qızılı sırğa','Sculpted gold'),t('Çiyin çantası','Crossbody bag')],
    [t('Rəng palitrası','Color palette'),t('İsti neytrallar','Warm neutrals'),t('Soyuq neytrallar','Cool neutrals')]
  ]
}

export function Quiz({look,set,t}:Controls) {
  const {answers=[],style,undertone}=look
  const {styles}=terms(t)
  const steps=duels(t), step=answers.length
  function vote(side:number) {
    const picks=[...answers,side]
    if(picks.length<steps.length) set({answers:picks})
    else set({answers:[],style:archetype(picks),undertone:side?'cool':'warm'})
  }
  return <section className="dark style-sheet">
    <div className="kicker">{t('Stil testi','Style quiz')} · {style===undefined ? '0'+(step+1)+' / 05' : t('Nəticə','Result')}</div>
    <h1>{location.pathname==='/onboarding' ? <>{t('İlk','First')} <em>{t('addım','fitting')}</em></> :
      <>{t('Mənim','My')} <em>{t('dizaynım','design')}</em></>}</h1>
    <p aria-live="polite">{style===undefined ? steps[step][0]+' · '+t('Hansını seçərdin?','Which would you wear?') :
      t('Stiliniz','Your style')+' · '+styles[style]+(undertone?' · '+steps[4][undertone==='warm'?1:2]:'')}</p>
    <div className="portraits">
      {style===undefined ? [0,1].map(i=>{
        const photo=['jacket','ivoire-sm','gown','rouge-sm'][2*step+i] ?? ['satin','pleats'][i]
        return <button key={i} onClick={()=>vote(i)}>
          <img key={step} src={'/atelier/'+photo+'.webp'} alt="" />
          {step>=2 && step<4 && <svg className="sketch" viewBox="0 0 120 105" aria-hidden="true">
            <path d={drawings[(step-2)*2+i]} stroke={i?'var(--champagne)':'var(--ink)'} fill="none" strokeWidth="1.3" strokeLinejoin="round"/>
          </svg>}
          {step===4 && <div className="duel-palette">{palettes[i].map(c=><b key={c} style={{background:c}}/>)}</div>}
          <span><i>{i?'B':'A'}</i>{steps[step][i+1]}<Arrow /></span>
        </button>
      }) : <button className="winner" onClick={()=>set({style:undefined,undertone:undefined,answers:[]})}>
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
