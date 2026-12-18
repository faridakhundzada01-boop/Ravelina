import { shape } from './mapping'
import { limit, valid, type Look } from './model'
import { cos, sin, PI, projector, sides, type Point, type Paint } from './surface'

type Section = [y: number, width: number, depth: number, z?: number, x?: number]
const gold: Paint = [211,168,100], ivory: Paint = [255,253,246]
const ring = (fn: (x:number, z:number, a:number) => Point) => Array.from({length:sides}, (_,i) => {
  const a = PI*2*i/sides
  return fn(sin(a),cos(a),a)
})
const ellipse = ([y,w,d,z=0,x=0]: Section) => ring((u,v) => [x+w*u,y,z+d*v])

// Dimensions are in centimetres on a 180 cm form. Measurements are normalized to
// stature before fitting the torso, legs and shoes to the same articulated rig.
export function drawFigure(canvas: HTMLCanvasElement, look: Look, yaw: number, zoom: number,
  sit: number, walk: number, sway: number) {
  const m = valid(look.metrics)
  const height = m.height ?? 180
  const ratio = (value: number | undefined, base: number) =>
    value ? limit((value/base)*(180/height),.78,1.32) : 1
  const build = m.weight ? limit(Math.sqrt(m.weight/67)*180/height,.85,1.18) : 1
  const {width,depth,tone,face} = shape(look.avatar)
  const male = look.gender === 'male'
  const bronze: Paint = tone ?? [211,168,132]
  const chest = m.chest ? ratio(m.chest,90) : build*width*(male ? 1.1 : 1)
  const waist = m.waist ? ratio(m.waist,68) : build*width*(male ? 1.2 : 1)
  const hips = m.hips ? ratio(m.hips,95) : build*width*(male ? .94 : 1)
  const shoulders = m.shoulders ? ratio(m.shoulders,40) : width*(male ? 1.16 : 1)
  const foot = ratio(m.shoe,39), leg = limit(ratio(m.leg,84),.945,1.055)
  const seat = sit * 41 * leg, hip = 85 + (1-leg)*84
  const {surface, paint} = projector(canvas, yaw, zoom, 90 + seat*.09)
  const cloth = look.color ? ivory.map((_,i) => parseInt(look.color.slice(1+i*2,3+i*2),16)) as Paint : ivory
  const seam = cloth.map(c => c*.78) as Paint
  const ease = limit((look.size-2)*.55+(1-chest)*4,-.35,2.2)
  const body = (sections: Section[], color=bronze, head=false) =>
    surface(sections.map(([y,w,d,z,x]) => ellipse([y+seat,w,d*(head?1:depth),z,x])),color,1,head?face:undefined)

  if (sit) {
    body([[95,3,3],[96,16,16],[98,16,16],[99,2,2],[178-seat,2,2],[179-seat,15,15],[180-seat,15,15]],gold)
  }
  body([[0,.1,.1,-1],[.6,3.7,4,-1],[2,5.9,6.5,-1],[5,7.3,8.4,-.8],[9,7.5,9,-.5],
    [13,6.9,8.7,.3],[16,5.9,7.7,1.1],[19,4.5,5.6,2.4],[20.7,2.6,3.1,4.5],[21,.1,.1,5]],bronze,true)
  body([[14,5,5,-1],[21,4.7,5,-1.1],[25,5.3,5.6,-1],[27.5,8*shoulders,6,-.5],
    [30,15*shoulders,7.3],[33,16*shoulders,7.9],[39,14*chest,9],[48,12*chest,9.4]])
  body([[24.6,5.3,5.65,-1],[25.2,5.5,5.75,-1]],gold)

  // A scooped neckline with a separate binding and a draped lower hem.
  const profile: Section[] = [[27,9*shoulders,6.8],[30,16.8*shoulders,8.8],[34,17.2*shoulders,9.6],
    [39,15.7*chest,10.2],[44,16.2*chest,11.6,1],[47,16*chest,12.3,1],[50,15*chest,11.7,.5],
    [54,14*chest,10.2],[61,12.4*waist,9.5],[67,12*waist,9],[73,14*hips,10.7*hips],[80,16*hips,11]]
  const top = (offset: number, fixed = false) => ring((x,z,a) => {
    const scoop = Math.sqrt(Math.max(0,1-(x/.54)**2))
    const arm = Math.sqrt(Math.max(0,1-(z/.54)**2))
    const start = 28.5 + (look.cut ? 5 : z>0 ? 12 : 5)*scoop + (look.cut ? 5 : 15)*arm
    const y = fixed ? offset : start+(46-start)*offset
    const k = profile.findIndex(p => p[0] >= y)
    const l = profile[k-1], r = profile[k]
    const f = (y-l[0])/(r[0]-l[0])
    const at = (n: number) => (l[n]||0)*(1-f)+(r[n]||0)*f
    const drape = limit((y-51)/20,0,1)
    const fold = drape*(ease + (.22+ease*.09)*sin(a*9+y*.5) + .25*sin(y*1.9+x*3+sway) + Math.abs(sway)*.4*sin(a*7))
    const dart = male ? -1.15*Math.max(0,z) : Math.exp(-(((y-46)/6)**2)) * Math.max(0,z) * (1.4-4*(Math.abs(x)-.44)**2)
    return [x*(at(1)+fold)+sway*drape,y+seat+drape*(.42*sin(3*a)+sway*x),(z*(at(2)+fold)+at(3)+dart)*depth]
  })
  const binding = top(.045)
  surface([top(0),binding],seam,.3)
  const hem = top(71,true)
  surface([binding,top(.1),top(.18),top(.26),top(.36),top(.52),top(.78),top(1),...[48,50,53,57,61,64,66,67,68,69,70].map(y=>top(y,true)),hem],cloth,look.material===1 ? .8 : .34,look.texture)
  surface([hem,top(71.55,true)],seam,.3)
  const pelvis = ([y,w,d,z]: Section) => ellipse([y+seat,w*hips,d*hips*depth,z])
  surface([[70,12,8.8],[73,13.8,10.2],[76,15.5,11.4],[hip-2,17.3,12.4,-.5],[hip+2,17.6,12.3,-.5],
    [hip+5,17.6,12],[hip+6,17.6,11.8]].map(s=>pelvis(s as Section)),ivory,.35)

  for (const side of [-1,1]) {
    const angle = sit*1.48 + walk*side*.45 + .05*side*(1-sit)
    const shin = -.05 - walk*(side===1 ? -.36 : .54)
    const kneeY = hip+seat+43*leg*cos(angle), kneeZ = 43*leg*sin(angle)
    function lower([t,w,d,z=0,dx=0]: Section) {
      const thigh = t < 43
      const y = thigh ? hip+seat+t*leg*cos(angle) : kneeY+(t-43)*leg*cos(shin)
      const depth = thigh ? t*leg*sin(angle) : kneeZ+(t-43)*leg*sin(shin)
      const bend = angle+(shin-angle)*limit((t-36)/14,0,1)
      const scale = hips+(build-hips)*limit((t-24)/16,0,1)
      return ring((x,v) => [side*(8.55*hips+dx)+w*scale*x,
        y-d*v*sin(bend)*scale, depth+z+d*v*cos(bend)*scale])
    }
    const legPart = (rows: Section[], color: Paint) => surface(rows.map(lower),color,color===bronze ? 1 : .34)
    // Split the hip ellipse into two contoured cuffs without a hard joint at the groin.
    const split = (y:number,w:number,d:number) => ring((x,z) => {
      const u = .5*(x+side)
      return [u*hips*w,hip+seat+y,Math.sign(z)*d*hips*depth*Math.sqrt(1-u*u)]
    })
    if (sit > .05) legPart([[-7,.1,.1],[-4,8.2,9],[0,9,11.5],[6,9,11.5],[13,8.9,10.6],[18,8.5,10]],ivory)
    surface([split(5,17.6,12),split(6,17.6,11.8),split(8,17.5,11.4),
      lower([12,9,10.9]),lower([16,8.7,10.3]),lower([18,8.5,10])],ivory,.34)
    legPart([[18,8.5,10],[18.6,8.5,10],[18.9,8,9.4]],[211,204,192])
    legPart([[17,8.2,9.4],[23,7.5,9],[30,6.1,7.6],[37,5.2,6],[41,5,5.9,1],[44,4.6,5.5,1],
      [47,4.6,5],[53,5.1,5.8,-1,.45],[58,5.15,6,-1.4,.6],[66,4,4.8,-1,.6],
      [76,2.8,3.6,-.35,.5],[82,2.65,3.35,0,.35],[87,2.4,3]],bronze)
    const ankle = kneeY + 41*leg*cos(shin), toe = kneeZ+41*leg*sin(shin)
    const shoe = ([y,w,d,z=0]: Section) => ellipse([ankle+y,w*foot,d*foot,toe+z*foot,side*8.55*hips])
    surface([[-3,2.6,3],[0,2.9,3.6],[3,3.2,5,1],[5,3.6,7.4,3],[7,4.2,10.7,6.2],
      [9,4.3,11,6.5],[10,3.9,10.4,6],[10.2,.1,.1]].map(s=>shoe(s as Section)),bronze)

    const swing = -walk*side*.4 + sit*.48
    const arm = ([t,w,d,dx=0,z=0]: Section) => {
      const a = swing + limit((t-26)/8,0,1)*(.17+sit*.73)
      const y = 34+seat+Math.min(30,t)*cos(swing)+Math.max(0,t-30)*cos(a)
      const depth = Math.min(30,t)*sin(swing)+Math.max(0,t-30)*sin(a)
      const spread = 16*shoulders+dx + Math.max(0,hips-1)*14*limit(t/42,0,1)
      return ring((x,v) => [side*(spread - sit*Math.max(0,t-30)*.25)+x*w*build,
        y-d*v*sin(a),depth+d*v*cos(a)+z])
    }
    const armRings: Section[] = [[-4,.1,.1,-1],[-3,3,3],[-1,4.8,4.8],[2,5.2,5.5,.6],[6,5,5,1.6],[11,4.4,4.8,2.4],
      [17,3.85,4.4,3.7],[24,3,3.4,4.8],[29,2.95,3,5.6,-.4],[33,3.4,3.65,6.25],[38,3.1,3.5,7],
      [46,2.1,2.7,7.9],[52,1.7,2.35,8.5],[54,1.6,2.4,8.6],[57,1.8,3.2,8.6],[61,1.55,3.15,8.4],
      [65,1.2,2.4,7.9],[69,.6,1.4,7.1],[70,.15,.4,6.7]]
    surface(armRings.map(arm), bronze)
    if (look.cut) {
      const sleeve = armRings.slice(0,look.cut===1 ? 6 : 12)
      surface(sleeve.map(([t,w,d,x=0,z])=>arm([t-.2,w+.6,d+.6,x+sway*.4,z])),cloth,.32)
    }
    surface([arm([52,1.78,2.47,8.5]),arm([52.6,1.78,2.47,8.5])], gold)
  }
  paint()
}
