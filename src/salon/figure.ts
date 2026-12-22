import { fitting } from './fit'
import form from './form.bin?inline&url'
import { shape } from './mapping'
import { limit, valid, type Look } from './model'
import { cos, sin, PI, projector, sides, type Point, type Paint } from './surface'
import { portrait, hair, eyes, rgb } from './portrait'

// CC0 MakeHuman, relaxed standing pose in 1/128 cm. See docs/ASSETS.md.
// Header, two rest meshes, four blend weights per vertex, shared triangles.
const data=Uint8Array.from(atob(form.split(',')[1]),c=>c.charCodeAt(0))
const count=new Uint16Array(data.buffer,0,2)[0]
const positions=new Int16Array(data.buffer,4,count*6)
const joints=new Uint8Array(data.buffer,4+count*12,count*4)
const faces=new Uint16Array(data.buffer,4+count*16)
const denim:Paint=[48,57,75], leather:Paint=[54,34,30], gold:Paint=[202,157,74]
const ivory:Paint=[250,249,243], stitch:Paint=[215,209,195]
const mix=(a:number,b:number,k:number)=>a+(b-a)*limit(k,0,1)

export function drawFigure(canvas:HTMLCanvasElement, look:Look, yaw:number, zoom:number,
  sit:number, walk:number, sway:number, turn=0) {
  const m=valid(look.metrics), male=look.gender==='male'
  const {width,depth,tone,face}=shape(look.avatar)
  const height=m.height??180
  const ratio=(value:number|undefined,base:number,fallback=1)=>
    value?limit((value/base)*(180/height),.8,1.24):fallback
  const ageScale=limit(((m.age??30)-30)*.001,-.025,.055)
  const build=m.weight?limit(Math.sqrt(m.weight/(male?75:65))*180/height,.88,1.14):1
  const chest=ratio(m.chest,male?100:92,build*width)
  const waist=ratio(m.waist,male?84:74,build*width+ageScale)
  const hips=ratio(m.hips,male?100:98,build*width)
  const shoulder=ratio(m.shoulders,male?45:40,width)
  const leg=limit(ratio(m.leg,84),.85,1.15),foot=ratio(m.shoe,39)
  const hip=male?84:88,knee=male?128:130
  const seat=sit*(knee-hip)*leg
  const center=90+seat*.32-Math.max(0,1-1/zoom)*(83-seat*.68)
  const {surface,human,project,paint,hit,tag}=projector(canvas,yaw+.48*turn,zoom,center)
  const cloth=rgb(look.color), seam=cloth.map(v=>v*.82) as Paint
  const skin=tone??(male?[196,146,114]:[222,172,138])
  const head=portrait(look,skin,face)
  const fit=fitting(look)
  const jacket=look.upper===2?.75:0
  const ease=fit.slack+jacket
  const points=[]
  let wrist:Point|undefined
  for(let i=0;i<count;i++) {
    const j=(i+(male?count:0))*3
    const x=positions[j]/128,y=positions[j+1]/128,z=positions[j+2]/128
    const arm=joints[4*i]/255,elbow=joints[4*i+1]/255
    const thigh=joints[4*i+2]/255,shin=joints[4*i+3]/255
    const side=x>0?1:-1, ax=Math.abs(x)
    const torso=y<38?mix(1,shoulder,(y-24)/9):y<50?mix(shoulder,chest,(y-38)/12):
      y<64?mix(chest,waist,(y-50)/14):mix(waist,hips,(y-64)/18)
    const scale=mix(torso,build+ageScale,(y-99)/24)
    const scoop=Math.sqrt(Math.max(0,1-(ax/(look.cut?6:8.2))**2))
    const neck=y-26-(look.cut?8:z>2?14:8)*scoop
    const opening=look.cut ? (arm>.38 ? (look.cut===1?50:87)-y : 20) :
      Math.max((male?16:14.6)-ax,(y-44)*.68)-arm*6
    const torsoEdge=Math.min(neck,opening,104-y)
    const sleeveEdge=look.cut ? Math.min(neck+8,opening) : -6
    const edge=mix(torsoEdge,sleeveEdge,(arm-.42)/.22)
    const drape=limit((y-50)/20,0,1)*limit((77-y)/6,0,1)*(1-arm)
    const room=y<50?mix(fit.shoulder,fit.chest,(y-36)/14):y<64?mix(fit.chest,fit.waist,(y-50)/14):mix(fit.waist,fit.hem,(y-64)/9)
    const fold=(room+jacket)*(.56+.44*drape)*limit((81-y)/10,0,1)+drape*(.27*sin(y*1.3+side*x*.16+sway)+.21*cos(x*.85+y*.6))
    const layer=limit(edge*1.6,0,1)*Math.max(.16,.32+fold+.08*look.weight)
    const shoe=limit((y-168)/6,0,1)
    let X=mix(x*scale,side*(ax+17*(shoulder-1)+Math.max(0,hips-1)*16*limit((y-45)/36,0,1)),arm)
    X+=side*layer*limit(ax/14,0,1)+drape*sway*.58+shoe*(x-side*12)*(foot-1)
    if(look.footwear)X+=shoe*(x-side*11)*.15
    let Y=y+seat+(y-hip)*(leg-1)*thigh
    let Z=z+shoe*(look.footwear?1.6:0)+(z-3)*(depth*scale-1)*limit((y-23)/10,0,1)*(1-arm)*(1-shoe)
    // Ease the jersey across the chest instead of tracing individual landmarks.
    if (!male && z>10 && y>39 && y<60) {
      const contour=16.3-.016*(y-50)**2-.018*(ax-5)**2
      Z+=.78*(contour-z)*limit((z-10)/4,0,1)*Math.sin((y-39)*PI/21)
    }
    Z+=Math.sign(z-3)*layer*limit(Math.abs(z-3)/7,0,1)+shoe*(z-3)*(foot-1)
    // Skin each limb around the hip/knee or shoulder/elbow with the original weights.
    if(thigh) {
      const a=sit*1.5+side*walk*.43+turn*(side===1?.22:-.15)
      const b=side===1?-.04*walk:-.8*walk
      const dz=Z-(male?0:2),dy=(y-hip)*leg
      const lower=(y-knee)*leg, bend=Z-(male?3:5)
      Y+=thigh*(dy*(cos(a)-1)-dz*sin(a))+shin*(lower*(cos(b)-cos(a))-bend*(sin(b)-sin(a)))
      Z+=thigh*(dy*sin(a)+dz*(cos(a)-1))+shin*(lower*(sin(b)-sin(a))+bend*(cos(b)-cos(a)))
    }
    if(arm) {
      const a=-side*walk*.39+sit*.14+turn*side*.2, b=a+sit*.91+turn*.26
      const dy=y-36,dz=Z-2
      Y+=arm*(dy*(cos(a)-1)-dz*sin(a))+elbow*((y-63)*(cos(b)-cos(a))-dz*(sin(b)-sin(a)))
      Z+=arm*(dy*sin(a)+dz*(cos(a)-1))+elbow*((y-63)*(sin(b)-sin(a))+dz*(cos(b)-cos(a)))
      X-=side*elbow*sit*(y-63)*.29
    }
    const twist=turn*.55*limit((y-18)/24,0,1)*limit((92-y)/27,0,1)
    const world:Point=[X*cos(twist)+Z*sin(twist),Y,Z*cos(twist)-X*sin(twist)]
    if(arm>.7 && x>0 && Math.abs(y-86)<1)wrist=world
    const stature=limit(height/180,.78,1.18)
    world[1]=center+(world[1]-center)*stature
    const p=project(world)
    p[5]=x
    p[6]=y+(arm>.48?0:drape*(.32*sin(x*.52)+sway*x*.06))
    p[7]=z
    p[8]=edge
    p[9]=arm
    points.push(p)
  }
  if(sit>.1) {
    const base=95+seat
    surface([[base,1],[base+1,16],[base+3,16],[base+4,2],[179,2],[180,15],[181,15]].map(([y,r])=>
      Array.from({length:sides},(_,i):Point=>[sin(i*2*PI/sides)*r,y,cos(i*2*PI/sides)*r])),[171,131,78])
  }
  const dye:Paint=[0,0,0]
  human(points,faces,(x,y,z,edge,arm)=>{
    if(y<24) return head(x,y,z)
    if(look.accessory===1 && arm>.5 && x<0 && y>82 && y<86)return gold
    if(look.accessory===3 && y>25 && y<26.4)return gold
    if(arm<=.5 && y>(look.footwear===2?150:165) && look.footwear)
      return look.footwear===3?(y>177?denim:ivory):leather
    if(arm<=.5 && y>71+ease && look.lower===1 && y<166)return denim
    if(arm<=.5 && y>71+ease && look.lower===3 && y<112)return leather
    if(edge<0) return skin
    if(look.upper===2 && Math.abs(x)<2 && z>3)return stitch
    if(arm<=.5 && y>71+ease) return y<71.55||edge<.55||Math.abs(y-74)<.14?stitch:ivory
    if(edge<.22 || Math.abs(y-70.5)<.12) return seam
    const panel=Math.abs(x)>Math.abs(z-3)*2?2:z<3?1:0
    const texture=look.views?.[panel]?.texture??look.texture
    if(!texture) return cloth
    // Mirror the back and sleeve panels at their seams, keeping the neckline
    // and hem in the same material as the front when the figure turns.
    const side=arm>.5 ? x-Math.sign(x)*22 : x
    const u=.5+.5*side/(Math.abs(side)+Math.abs(z)*1.4+.01)
    const v=limit((y-26)/(arm>.5 && look.cut===2?61:45),0,1)
    const k=texture.size-1
    const index=4*(Math.round(k*u)+texture.size*Math.round(k*v))
    const alpha=texture.data[index+3]/255
    for(let i=0;i<3;i++) dye[i]=limit(cloth[i]+(texture.data[index+i]-texture.mean[i])*alpha,0,255)
    return dye
  })
  if(look.lower===2) {
    tag(3)
    surface(Array.from({length:24},(_,i)=>Array.from({length:sides},(_,j):Point=>{
      const a=j*2*PI/sides, r=i/23, radius=17*hips+6*r+sin(12*a)*r
      const bend=sit*r*1.42
      return [sin(a)*radius,seat+73+45*r*cos(bend)-cos(a)*radius*.8*sin(bend),
        2+cos(a)*radius*.8*cos(bend)+45*r*sin(bend)]
    })),denim,.28)
  }
  tag(1)
  eyes(surface,male,seat)
  hair(surface,look,seat,sway)
  function oval(x:number,y:number,z:number,w:number,h:number,d:number,color:Paint){
    surface(Array.from({length:16},(_,i)=>Array.from({length:sides},(_,j):Point=>{
      const a=j*2*PI/sides,b=i*PI/15
      return [x+w*sin(a)*sin(b),y-h*cos(b),z+d*cos(a)*sin(b)]
    })),color,.4)
  }
  if(look.headwear===1){
    oval(0,seat+4,5,11,7,14,leather)
    oval(0,seat+6,5,16,.7,18,leather)
  }
  if(look.headwear===2){
    for(const side of [-1,1])oval(3.6*side,seat+12,15.4,3.5,2.2,1.5,denim)
    oval(0,seat+12,16,2,.32,.5,gold)
  }
  if(look.accessory===2 && wrist){
    tag(5)
    const [x,y,z]=wrist
    oval(x,y+9,z,1,10,1,gold)
    oval(x,y+18,z,5,8,10,leather)
  }
  paint()
  return hit
}
