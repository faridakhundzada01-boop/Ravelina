import { limit, type Look } from './model'
import { cos, PI, sin, type Paint, type Point, type Surface, type Texture } from './surface'

export const colors=['#271d1b','#4c3025','#82432b','#ad7746','#d8b782','#948b83']
export const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)) as Paint
export const styleOf=(look:Look)=>look.hair??(look.gender==='male'?0:2)
export const colorOf=(look:Look)=>look.hairColor??look.avatar[4]?.hair??look.avatar.find(s=>s?.hair!==undefined)?.hair??1

export function portrait(look:Look,skin:Paint,face?:Texture) {
  const male=look.gender==='male'
  const brow=rgb(colors[colorOf(look)]).map(c=>c*.82) as Paint
  const lips=skin.map((v,i)=>v*[.84,.6,.66][i]) as Paint
  const tint:Paint=[0,0,0]
  return (x:number,y:number,z:number):Paint=>{
    if (z<11) return skin
    const u=Math.abs(x), dx=u-(male?3:3.25), dy=y-(male?11.2:12)
    if(Math.abs(dx)<2.14 && Math.abs(dy+1.82-.12*dx*dx+.1*dx)<(male?.29:.22)-dx*.032) return brow
    if(Math.abs(dx)<1.48 && Math.abs(dy+.12*dx+.46-.14*dx*dx)<.095) return brow
    const lip=y-(male?17:18)-.16*cos(u*2)
    if (u<2.47 && Math.abs(lip)<.57-.085*u*u) return lips
    if (!face || u>7 || y<4 || y>21) return skin
    const i=4*(Math.floor((.5+x/17)*face.size)+face.size*Math.floor((y-3)/19*face.size))
    const alpha=.55*limit((7-u)/2,0,1)*limit((z-11)/2,0,1)
    for(let j=0;j<3;j++) tint[j]=skin[j]+alpha*(face.data[i+j]-face.mean[j])
    return tint
  }
}

export function eyes(surface:Surface,male:boolean,seat:number) {
  for(const side of [-1,1]) {
    const x=side*(male?3.02:3.23), y=seat+(male?11.2:12), z=male?13.48:12.79
    function lens(r:number,d:number,offset:number,color:Paint) {
      surface(Array.from({length:13},(_,j)=>Array.from({length:18},(_,i):Point=>{
        const t=j*PI/12, a=i*PI/9
        return [x+r*sin(t)*sin(a),y-r*cos(t),z+offset+d*sin(t)*cos(a)]
      })),color,.6)
    }
    lens(1.35,1.77,0,[217,206,191])
    lens(.54,.23,1.68,[64,41,28])
    lens(.28,.12,1.84,[23,17,16])
  }
}

// An ellipsoidal crown with a swept hairline and overlapping tapered locks.
export function hair(surface:Surface,look:Look,seat:number,sway:number) {
  const style=styleOf(look), base=rgb(colors[colorOf(look)])
  const male=look.gender==='male', short=style===0||style===5
  const z=male?5.9:5.3
  const length=[0,9,23,37,17,0,7][style]
  const tilt=male?-.52:0
  function point(a:number,t:number,layer:number):Point {
    const forward=cos(a)
    const line=1.7-.63*forward-.045*Math.max(0,forward)+.08*sin(3*a)
    const phi=Math.min(1,t)*line
    const drop=Math.max(0,t-1)
    const curl=sin(8*a+drop*(style===6?17:5))*(style===4?1.6:.45)*drop
    const loose=drop*drop
    const sweep=sin(phi)*Math.max(0,forward)*sin(2*a+.35)
    const radius=(style===6?.14+.05*sin(a*18+t*15):0)+sin(phi)*(1+.12*drop)+layer+.007*cos(17*a+t*4)+sweep*(short?.045:.065)
    return [sin(a)*radius*(male?8.66:9.25)+curl+loose*sway*(.45+length*.04),
      seat+tilt+10.8-(style===5?3*Math.max(0,forward)*sin(phi):0)-12.5*cos(phi)-Math.abs(sweep)*(short?.65:1.05)+drop*(length+.7*sin(7*a)),
      z+cos(a)*radius*11.9-drop*6+curl+loose*sway*.6]
  }
  const cap=Array.from({length:23},(_,i)=>Array.from({length:80},(_,j)=>point(j*PI/40,(i+.01)/22.01,0)))
  surface(cap,base,.38)
  for(let k=0;k<48;k++) {
    const direction=k<24?1:-1
    const a=(k%24+.28)*PI/24*direction
    const tail=!short && Math.abs(a)>.93
    const color=base.map(c=>c*(.93+.16*cos(k*7.3))) as Paint
    const locks=Array.from({length:24},(_,i)=>{
      const r=i/23
      const end=tail?2+.08*sin(k*4.8):1+.012*cos(k)
      const t=.08+r*(end-.08)
      const theta=a+direction*.28*sin(PI*Math.min(t,1))-.12*(1-r)
      const w=(tail?.117:.087)*Math.min(1,(1-r)*8)
      return Array.from({length:10},(_,j)=>{
        const phase=j*PI/5
        const strand=point(theta+w*sin(phase),t,.028+.04*cos(phase)+.015*sin(k))
        if (tail && t>1) {
          const f=t-1
          const y=strand[1]-seat
          strand[0]+=sin(a)*f*(1.25+1.1*sin(y*.32+k*.4))
          // Follow the nape into the upper back, clear of the shoulders.
          const blend=limit((y-16)/17,0,1)
          const back=-10.6+.034*strand[0]**2+.35*sin(y*.4+k)+cos(phase)*.5
          strand[2]+=(back-strand[2])*blend*blend*(3-2*blend)
        }
        return strand
      })
    })
    surface(locks,color,.38)
  }
}
