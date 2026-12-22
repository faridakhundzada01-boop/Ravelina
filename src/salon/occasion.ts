import { limit, terms, type Look, type Translate } from './model'

export const other=8
const rules:[number,RegExp][]=[
  [4,/\b(toy(?:[uad]\w*)?\b|wedding|nikah|nisan|gelin|bridal|engagement)/],
  [6,/universitet|university|campus|kollec|college|muhazire|lecture/],
  [5,/mekteb|school|sinif|ders|classroom/],
  [3,/idman|sport|gym|fitness|hik(e|ing)|trek|qacis|running|yoga|futbol|football|basketbol|tennis|mesq/],
  [1,/ofis|office|is gorus|interview|musahibe|iclas|conference|konfrans|meeting|business|seminar|presentation|teqdimat|networking|corporate/],
  [7,/seyahet|travel|airport|ucus|flight|train\b|beach|cimerlik|tour|trip|gezinti/],
  [2,/axsam|ziyafet|evening|party|gala|black tie|formal|dinner|restaurant|restoran|date|ad gun|birthday|konsert|concert|opera|teatr|graduation|mezun|romantik|gece/],
]
function normalize(text:string) {
  return text.toLocaleLowerCase('az').replaceAll('ı','i').replaceAll('ə','e')
    .normalize('NFD').replace(/\p{M}/gu,'').replace(/[-–]/g,' ')
}

// Custom text never enters the score payload. Only the broad dress code is shared.
export function occasionFor({occasion,context}:Look) {
  const text=occasion===other ? normalize(context?.trim()??'') : ''
  const event=occasion===other ? rules.find(([,pattern])=>pattern.test(text))?.[0]??0 : occasion
  return {event,text,code:['casual','office','party','sport','party','office','casual','casual'][event]}
}

export function occasionReview(look:Look,t:Translate) {
  const {event,text}=occasionFor(look)
  const {weight,material,cut}=look
  const formal=[1,2,4,5].includes(event)
  const active=event===3||event===7
  const preferred=[[0,3,4],[0,1,2],[1,2],[0,4],[1,2,3],[0,2],[0,2,3],[0,3,4]]
  let score=preferred[event].includes(material)?96:71
  if (formal && cut===0) score-=event===4?28:16
  if (active) score-=weight*8+(cut===2?6:0)
  if (event===4 && /^#(?:ff|fb)f/i.test(look.color)) score-=11
  const critique=[
    t('Rahat biçim gündəlik hərəkət üçün əlverişlidir.','A relaxed cut allows everyday movement.'),
    t('Səliqəli çiyin xətti daha rəsmi görünür.','A defined shoulder line looks polished at work.'),
    t('Axıcı parça işığı yumşaq əks etdirir.','A fluid fabric catches the evening light.'),
    t('İdman üçün elastiklik və havalandırma vacibdir.','Stretch and ventilation matter during exercise.'),
    t('Toy üçün dəvətnamədəki geyim qaydasını yoxla.','Check the invitation for the wedding dress code.'),
    t('Məktəbin geyim qaydasına uyğun sadə qat seç.','Choose simple layers within the school dress code.'),
    t('Auditoriya və kampus arasında rahat qatlar seç.','Choose flexible layers for lectures and campus walks.'),
    t('Uzun səfər üçün sıxmayan, az qırışan parça seç.','Choose a flexible, crease-resistant fabric for long trips.')
  ][event]
  let pairing=[
    t('Düz kəsimli cins və zamşa loferlərlə birləşdir.','Pair with straight jeans and suede loafers.'),
    t('Yüksək belli şalvar və dəri loferlər seç.','Add high-waisted trousers and leather loafers.'),
    t('Satin midi ətək və nazik qayışlı ayaqqabı ilə tamamla.','Try a satin midi skirt and strappy heels.'),
    t('Elastik şalvar və yüngül idman ayaqqabısı seç.','Add stretch trousers and lightweight trainers.'),
    t('Bordo ipək, tünd şalvar və kiçik qızılı aksesuar seç.','Pair burgundy silk with dark trousers and a small gold accent.'),
    t('Ağ köynək, lacivərd şalvar və qara ayaqqabı seç.','Combine a white shirt, navy trousers and black flats.'),
    t('Kardiqan, düz cins və rahat idman ayaqqabısı seç.','Layer a cardigan over straight jeans and low-top sneakers.'),
    t('Nazik jaket, elastik şalvar və çiyin çantası götür.','Pack a light jacket, stretch trousers and a crossbody bag.')
  ][event]
  let note=critique
  if(formal && cut===0) note+=' '+t('Maykanın üstündən pencək geyin.','Layer a blazer over the tank.')
  if(/rain|yagis|wind|kulek|outdoor|aciq hava|garden|bagda|piknik|festival|hiking/.test(text)) {
    score-=weight===0?19:9
    pairing+=' '+t('Açıq hava üçün suya davamlı üst qat və düz daban seç.','For outdoors, add a waterproof layer and flat shoes.')
  }
  if(/summer|hot|isti|yay\b|beach|cimerlik/.test(text)) {
    score-=weight*9+(material===2?12:0)
    note+=' '+t('İstidə nazik, nəfəs alan parça daha rahatdır.','A light, breathable weave is cooler in the heat.')
    pairing+=' '+t('Kətan köynək sınayın.','Try a linen shirt.')
  } else if(/winter|cold|qis|soyuq|qarli|snow/.test(text)) {
    score-=(2-weight)*10
    pairing+=' '+t('İsti yun palto və çəkmə əlavə et.','Add a warm wool coat and boots.')
  }
  if (/konsert|concert|festival/.test(text)) {
    score-=weight*4
    pairing+=' '+t('Konsertdə əllərini sərbəst saxlamaq üçün kiçik çiyin çantası tax.','For the concert, carry a small hands-free bag.')
  }
  if (/interview|musahibe|presentation|teqdimat/.test(text)) {
    if (cut===1) score-=12
    pairing+=' '+t('Diqqəti üzünə çəkmək üçün sadə köynək və tünd pencək seç.','Wear a plain shirt and a dark blazer to keep the focus on your face.')
  }
  if (/funeral|memorial|yas merasim|defn/.test(text)) {
    score=look.color==='#2d2826'||look.color==='#384559'?93:58
    note=t('Təmkinli, tünd tonlar seç.','Keep the palette dark and understated.')
    pairing=t('Kömür rəngli pencək və qara, sadə ayaqqabı geyin.','Wear a charcoal jacket and plain black shoes.')
  }
  const label=terms(t).occasions[event]
  return {score:limit(score,0,100),text:label+' · '+note,pairing,active}
}
