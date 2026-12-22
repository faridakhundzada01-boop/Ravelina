import { occasionReview } from './occasion'
import { fitting } from './fit'
import { limit, palette, sizes, terms, type Look, type Translate } from './model'

export const reference = (style=0, undertone?: Look['undertone']) => palette[undertone ? (undertone==='warm'?3:4) : [4,2,3,1,5,3,4,5,0,4,1][style]]

export function review(look: Look, t: Translate, harmony: number, serverFit?: number, serverStyle?: number) {
  const {material,weight,style=0,origin,forecast,size,conditions=0} = look
  const {styles,colors} = terms(t)
  const fit=fitting(look)
  const temperature=forecast?.high??[19,8,30,15,15][conditions]
  const target = temperature<14 ? 2 : temperature>24 ? 0 : 1
  const wet = forecast ? forecast.rain>=50 : conditions===3
  const windy = forecast ? forecast.wind>=30 : conditions===4
  const warmth = weight + [0,-.35,.6,-.5,0][material]
  const mismatch = Math.abs(warmth-target)
  const preferred = [[0,2,3],[0,3],[1,3],[1,4],[0,4],[1,2],[0,2],[1,3],[4],[0,2,4],[0,1,2]][style].includes(material)
  const destination = occasionReview(look,t)
  const notes = [
    {
      title: t('Bədən və proporsiyalar','Body fit & proportions'),
      score: serverFit ?? fit.score,
      text: (fit.sample?t('Nümunə ölçü','Sample chart'):t('Geyim cədvəli','Garment chart'))+' · '+sizes[size]+' · '+
        [t('Dar','Tight'),t('Normal','Regular'),t('Geniş','Oversized')][fit.band]
    },
    {
      title: t('Şəxsi stil','Personal style'),
      score: serverStyle ?? harmony*.55+(preferred?45:27),
      text: (look.style === undefined ? t('Nümunə stil','Sample style') : t('Seçimin','Your preference'))+' · '+styles[style]+'. '+
        [t('Düz kəsimli pencək seç.','Add a tailored blazer.'),t('Eyni tonun iki çalarını birləşdir.','Layer two shades of the same tone.'),
          t('Yumşaq, axıcı ətəklə tamamla.','Add a softly draped skirt.'),t('Bordo kəmərlə kontrast yarat.','Try a burgundy belt for contrast.'),
          t('Geniş cins və idman ayaqqabısı seç.','Try loose denim and high-top trainers.'),
          t('Yun və ipəyi birləşdir.','Pair fine wool with silk.'),t('Lofer və polo seç.','Try loafers and a knit polo.'),
          t('Kətan və toxunma çanta seç.','Pair linen with a woven bag.'),t('İdman gödəkçəsi seç.','Layer a track jacket over a tee.'),
          t('Cins və pencək seç.','Wear a blazer over denim.'),t('Retro eynək seç.','Finish with vintage frames.')][style]
    },
    {
      title: t('Hava və iqlim','Weather & climate'),
      score: 96-mismatch*29-(wet ? 17:0)-(windy ? 11:0),
      text: (forecast ? `${forecast.place} ${forecast.low}–${forecast.high}°C · ` :
        t('Nümunə hava · ','Sample weather · ')+temperature+'°C. ')+
        (wet ? t('Yağış üçün suya davamlı qat götür.','Add a waterproof layer for rain.') :
          windy ? t('Külək üçün yüngül gödəkçə götür.','Pack a windbreaker.') :
          warmth<target-.4 ? t('Sərin saatlar üçün yun jaket götür.','Pack a wool jacket for cooler hours.') :
          warmth>target+.4 ? t('Daha nazik kətan seç.','Switch to lighter linen.') :
          t('Qalınlıq gündüz temperaturuna uyğundur.','The weight suits daytime temperatures.'))
    },
    {
      title: t('Məkana uyğunluq','Occasion fit'),
      score: destination.score, text: destination.text
    },
    {
      title: t('Material və orijinallıq','Material & authenticity'),
      score: 92-mismatch*9-(destination.active && material===1 ? 24:0),
      text: [t('Pambıq nəfəs alır.','Cotton breathes well.'),t('İpək yumşaq düşür.','Silk drapes softly.'),t('Yun istiliyi saxlayır.','Wool retains warmth.'),
        t('Kətan tez qırışır.','Linen creases readily.'),t('Lif tərkibini yoxla.','Check the fiber blend.')][material]+' '+
        [t('Orijinallıq təsdiqlənməyib.','Authenticity unverified.'),t('Sənədi satıcı ilə yoxla.','Verify the document with the seller.'),t('Replika kimi qeyd edilib.','Marked as a replica.')][origin]
    },
  ].map(row => ({...row, score:limit(Math.round(row.score),0,100)}))
  const pairing = destination.pairing
  const accents = (look.undertone==='warm' ? [3,1,0] : look.undertone==='cool' ? [4,2,0] : look.color===palette[1] ? [0,2,3] : look.color===palette[2] ? [3,1,0] : [1,4,2])
    .map(i=>({tone:palette[i],name:colors[i]}))
  return {notes,pairing,accents,score:Math.round(notes.reduce((sum,n)=>sum+n.score,0)/notes.length),
    sample: fit.sample || fit.deltas.some(d=>d.estimated) || !forecast || look.style===undefined, size:sizes[size]}
}
