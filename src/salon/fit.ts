import { dimensions, limit, sizes, valid, type Look } from './model'
import { shape } from './mapping'

// Finished garment dimensions in cm. Height is the seller's reference stature.
export function fitting(look:Look) {
  const m=valid(look.metrics), male=look.gender==='male'
  const {width,depth}=shape(look.avatar)
  const base=male?[100,84,100,45,180]:[92,74,98,40,168]
  const grade=[-12,-6,0,6,14,22][look.size]
  const row=look.chart?.[sizes[look.size]]??{}
  const target=[2,6,14][look.fit??1]
  const sample=!Object.keys(row).length
  const stature=(m.height??base[4])/base[4]
  const build=m.weight?Math.sqrt(m.weight/(male?75:65)):stature
  const estimate=[build*(width+depth)/2,build+limit(((m.age??30)-30)*.001,-.025,.055),build,width*stature,stature]
  const deltas=dimensions.flatMap((key,i)=>{
    if(sample?!m[key]&&i!==0:!row[key])return []
    const body=m[key]??base[i]*estimate[i]
    const factor=[1,1,1,3,.5][i]
    const allowance=i===4?0:target
    const garment=row[key]??base[i]+(allowance+(i===4?0:grade))/factor
    const cm=garment-body
    return [{key,cm,estimated:!m[key],error:cm*factor-allowance}]
  })
  const errors=deltas.length?deltas.map(d=>d.error):[0]
  const widths=deltas.filter(d=>d.key!=='height')
  const ease=widths.length?target+widths.reduce((sum,d)=>sum+d.error,0)/widths.length:target+grade
  const tension=Math.min(...errors)
  const score=Math.max(0,Math.round(96-Math.max(...errors.map(Math.abs))*3))
  const slack=limit((ease-2)/6,-.3,3)
  const at=(key:typeof dimensions[number])=>{
    const d=deltas.find(d=>d.key===key)
    return d?limit((target+d.error-2)/6,-.3,3):slack
  }
  return {sample,deltas,score,slack,chest:at('chest'),waist:at('waist'),hem:at('hips'),shoulder:at('shoulders'),band:tension< -4?0:Math.max(...errors)>5?2:1}
}
