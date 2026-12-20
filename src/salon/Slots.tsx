import { Choice } from './Fields'
import { styleOf } from './portrait'
import type { Controls } from './model'

export type Slot={id:number,x:number,y:number}
export function Slots({look,set,t,slot,open}:Controls & {slot:Slot,open:(s?:Slot)=>void}){
  const zones=[t('Baş və saç','Head / Hair'),t('Üst','Upper body'),t('Alt','Lower body'),t('Ayaqlar','Feet'),t('Əl və boyun','Hands / Neck')]
  const none=t('Yox','None')
  const choices=[
    [none,t('Şlyapa','Hat'),t('Eynək','Glasses')],
    [t('Mayka','Top'),t('Köynək','Shirt'),t('Üst geyimi','Outerwear')],
    [none,t('Şalvar','Trousers'),t('Ətək','Skirt'),t('Şort','Shorts')],
    [none,t('Ayaqqabı','Shoes'),t('Çəkmə','Boots'),t('Krossovka','Sneakers')],
    [none,t('Saat','Watch'),t('Çanta','Bag'),t('Boyunbağı','Necklace')]
  ]
  const i=slot.id-1, key=(['headwear','upper','lower','footwear','accessory'] as const)[i]
  return <div className="slot-picker" role="group" aria-label={zones[i]} style={{left:slot.x,top:slot.y}}>
    <button className="slot-close" aria-label={t('Bağla','Close')} onClick={()=>open()}>×</button>
    <Choice label={t('Bölgə','Zone')} choices={zones} value={i} select={n=>open({...slot,id:n+1})}/>
    {!i && <Choice label={t('Saç','Hairstyle')} choices={[t('Qısa','Crop'),t('Kare','Bob'),t('Çiyinə qədər','Shoulder length'),t('Uzun','Long'),t('Dalğalı','Waves'),t('Həcmli','Quiff'),t('Buruq','Curls')]} value={styleOf(look)} select={hair=>set({hair})}/>}
    <Choice label={zones[i]} choices={choices[i]} value={key==='upper'?look.cut:look[key]??0}
      select={n=>set(key==='upper'?{upper:n,cut:n}:{[key]:n})}/>
  </div>
}
