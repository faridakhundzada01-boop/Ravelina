import { shape } from './mapping'
import { limit, palette, sizes, terms, valid, type Look, type Translate } from './model'

export const reference = (style=0, undertone?: Look['undertone']) => palette[undertone ? (undertone==='warm'?3:4) : [4,2,3,1,5][style]]

export function review(look: Look, t: Translate, harmony: number, serverFit?: number, serverStyle?: number) {
  const {material,weight,style=0,occasion,origin,forecast,size} = look
  const {styles,colors} = terms(t)
  const m = valid(look.metrics)
  // A sample size curve for a fitted top. No claim about the seller's sizing.
  const offset = [-12,-6,0,6,14,22][size]
  const [chest,waist,shoulders] = look.gender==='male' ? [100,84,45] : [92,74,40]
  const {width,depth}=shape(look.avatar)
  const gaps = [m.chest && m.chest-chest-offset, m.waist && m.waist-waist-offset,
    m.shoulders && (m.shoulders-shoulders)*3-offset].filter((x): x is number => x !== undefined)
  if (!gaps.length && look.avatar.slice(0,4).some(Boolean)) gaps.push(chest*((width+depth)/2-1)-offset)
  const gap = gaps.length ? Math.max(...gaps) : -offset
  const fit = gaps.length ? Math.max(...gaps.map(Math.abs)) : Math.abs(gap)
  const target = (forecast?.high ?? 19) < 14 ? 2 : (forecast?.high ?? 19) > 24 ? 0 : 1
  const wet = (forecast?.rain ?? 0) >= 50, windy = (forecast?.wind ?? 0) >= 30
  const warmth = weight + [0,-.35,.6,-.5,0][material]
  const mismatch = Math.abs(warmth-target)
  const preferred = [[0,2,3],[0,3],[1,3],[1,4],[0,4]][style].includes(material)
  const suited = [[0,3,4],[0,1,2],[1,2],[4]][occasion].includes(material)
  const notes = [
    {
      title: t('Bədən və proporsiyalar','Body fit & proportions'),
      score: serverFit ?? 96-fit*3,
      text: !gaps.length ? t('Nümunə ölçü M-dir. Öz nəticən üçün sinə, bel və ya çiyin enini daxil et.',
        'Based on a sample M. Add chest, waist or shoulder width for a personal estimate.') :
        gap>4 ? t('Biçim dar ola bilər. Daha geniş kəsimi brendin cədvəli ilə yoxla.',
          'This cut may feel snug. Check a roomier fit against the brand chart.') :
        gap< -5 ? t('Daha yığcam biçim üçün bir ölçü kiçiyini sına.','Try one size down for a closer fit.') :
        t('Ölçülərin nümunə biçimə yaxındır. Çiyin tikişinin yerini yoxla.','Close to the sample cut. Check the shoulder seam.')
    },
    {
      title: t('Şəxsi stil','Personal style'),
      score: serverStyle ?? harmony*.55+(preferred?45:27),
      text: (look.style === undefined ? t('Nümunə stil','Sample style') : t('Seçimin','Your preference'))+' · '+styles[style]+'. '+
        [t('Düz kəsimli pencək seç.','Add a tailored blazer.'),t('Eyni tonun iki çalarını birləşdir.','Layer two shades of the same tone.'),
          t('Yumşaq, axıcı ətəklə tamamla.','Add a softly draped skirt.'),t('Bordo kəmərlə kontrast yarat.','Try a burgundy belt for contrast.'),
          t('Geniş cins və idman ayaqqabısı seç.','Try loose denim and high-top trainers.')][style]
    },
    {
      title: t('Hava və iqlim','Weather & climate'),
      score: 96-mismatch*29-(wet ? 17:0)-(windy ? 11:0),
      text: (forecast ? `${forecast.place} ${forecast.low}–${forecast.high}°C · ` :
        t('Nümunə hava · 19°C. Şəhərini əlavə et. ','Sample weather · 19°C. Add your city. '))+
        (wet ? t('Yağış üçün suya davamlı qat götür.','Add a waterproof layer for rain.') :
          windy ? t('Külək üçün yüngül gödəkçə götür.','Pack a windbreaker.') :
          warmth<target-.4 ? t('Sərin saatlar üçün yun jaket götür.','Pack a wool jacket for cooler hours.') :
          warmth>target+.4 ? t('Daha nazik kətan seç.','Switch to lighter linen.') :
          t('Qalınlıq gündüz temperaturuna uyğundur.','The weight suits daytime temperatures.'))
    },
    {
      title: t('Məkana uyğunluq','Occasion fit'),
      score: (suited ? 94:70)-(occasion===3 ? weight*8:0),
      text: [t('Gündəlik görünüşü dəri çanta ilə tamamla.','Finish with a leather tote.'),
        t('Ofis üçün çiyin xətti aydın pencək əlavə et.','Layer a structured blazer for work.'),
        t('Axşam üçün metal aksentlər seç.','Add a metallic accent for evening.'),
        t('Hərəkət üçün elastik, yüngül parça seç.','Choose a light stretch fabric for movement.')][occasion]
    },
    {
      title: t('Material və orijinallıq','Material & authenticity'),
      score: 92-mismatch*9-(occasion===3 && material===1 ? 24:0),
      text: [t('Pambıq nəfəs alır.','Cotton breathes well.'),t('İpək yumşaq düşür.','Silk drapes softly.'),t('Yun istiliyi saxlayır.','Wool retains warmth.'),
        t('Kətan tez qırışır.','Linen creases readily.'),t('Lif tərkibini yoxla.','Check the fiber blend.')][material]+' '+
        [t('Orijinallıq təsdiqlənməyib.','Authenticity unverified.'),t('Sənədi satıcı ilə yoxla.','Verify the document with the seller.'),t('Replika kimi qeyd edilib.','Marked as a replica.')][origin]
    },
  ].map(row => ({...row, score:limit(Math.round(row.score),0,100)}))
  const pairing = [
    t('Düz kəsimli cins və zamşa loferlərlə birləşdir.','Pair with straight jeans and suede loafers.'),
    t('Yüksək belli şalvar və dəri loferlər seç.','Add high-waisted trousers and leather loafers.'),
    t('Satin midi ətək və nazik qayışlı ayaqqabı ilə tamamla.','Try a satin midi skirt and strappy heels.'),
    t('Elastik şalvar və yüngül idman ayaqqabısı seç.','Add stretch trousers and lightweight trainers.'),
  ][occasion]
  const accents = (look.undertone==='warm' ? [3,1,0] : look.undertone==='cool' ? [4,2,0] : look.color===palette[1] ? [0,2,3] : look.color===palette[2] ? [3,1,0] : [1,4,2])
    .map(i=>({tone:palette[i],name:colors[i]}))
  return {notes,pairing,accents,score:Math.round(notes.reduce((sum,n)=>sum+n.score,0)/notes.length),
    sample: !gaps.length || !forecast || look.style===undefined, size:sizes[size]}
}
