import { useEffect, useRef, useState } from 'react'
import { Slots, type Slot } from './Slots'
import { drawFigure } from './figure'
import { limit, terms, valid, type View } from './model'

const icons = [
  'M12 7v7l-3 8m3-8 3 8M6 15l2-7 4-1 4 1 2 7',
  'M8 7v8h9v7m-10-5h6m-8-6v6h4v5M9 8l3 4h5',
  'M13 7l-3 7 4 3 2 5m-6-8-5 8M5 12l3-4 5-1 3 5h4',
  'M12 7v8l-4 7m4-7 4 7M5 11q-4 5 7 5t7-5m0 0v4m0-4h-4',
]

export function Stage({look,set,t,reconstruction:job}: View) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const external = !!job.asset && job.mode!=='local'
  const [viewer, ready] = useState<Awaited<ReturnType<typeof import('./reconstruction').mount>>>()
  const [slot,open]=useState<Slot>()
  const hit=useRef<(x:number,y:number)=>number>(()=>0)
  useEffect(()=>{
    if(!slot)return
    const dismiss=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){open(undefined);canvas.current?.focus({preventScroll:true})}
    }
    document.addEventListener('keydown',dismiss)
    return ()=>document.removeEventListener('keydown',dismiss)
  },[slot])
  const tap=useRef<{x:number,y:number}|null>(null)
  function pick(e:React.PointerEvent<HTMLCanvasElement>){
    const el=e.currentTarget, box=el.getBoundingClientRect(), stage=el.parentElement!.getBoundingClientRect()
    const h=Math.min(box.height,box.width/.75)
    const x=.5+(e.clientX-box.left-box.width/2)/(h*.75), y=.5+(e.clientY-box.top-box.height/2)/h
    const id=x>=0&&x<1&&y>=0&&y<1&&(external?viewer?.hit(x,y):hit.current(x,y))
    if(!id || slot?.id===id)return
    if(external && e.type==='pointerup')job.select('local')
    const left=e.clientX-stage.left
    open({id,x:limit(left<stage.width/2?left+24:left-188,6,stage.width-170),
      y:limit(e.clientY-stage.top-42,8,stage.height-240)})
  }
  const [angle, rotate] = useState(12)
  const [zoom, scale] = useState(1)
  const pointers = useRef(new Map<number, {x:number, y:number}>()).current
  const distance = () => {
    const [a,b] = pointers.values()
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  const release = (e: React.PointerEvent) => { pointers.delete(e.pointerId) }
  const motion = useRef({angle, zoom, sit: +(look.pose===1), walk: +(look.pose===2), turn: +(look.pose===3), sway:0, velocity:0})
  const {pose,weight,material,color,metrics,size,gender,avatar,texture,cut} = look
  useEffect(()=>{
    if (!external || !job.asset) return
    const target=canvas.current!, asset=job.asset
    let closed=false, scene:typeof viewer
    import('./reconstruction').then(m=>m.mount(target,asset)).then(view=>{
      if (closed) return view.dispose()
      scene=view
      ready(view)
    }).catch(()=>{ if(!closed) {job.warn(true); job.select('local')} })
    return ()=>{closed=true; scene?.dispose(); ready(undefined)}
  },[external,job.asset])
  useEffect(() => {
    if (external) {
      viewer?.draw(angle,zoom,job.mode==='print',look)
      return
    }
    const m = motion.current
    const target = {angle, zoom, sit: +(pose===1), walk: +(pose===2), turn: +(pose===3)}
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, last = performance.now()
    function render(time: number) {
      const dt = limit((time-last)/16.67,.5,2)
      last = time
      let moving = false
      for (const key of ['angle','zoom','sit','walk','turn'] as const) {
        const delta = target[key]-m[key]
        if (reduced.matches || Math.abs(delta)<.002) { m[key]=target[key]; continue }
        moving = true
        const step = delta*(1-Math.pow(key==='angle' ? .62 : .8,dt))
        if (key !== 'zoom') m.velocity += limit(step * (key==='angle' ? .014 : .9),-.17,.17)
        m[key]+=step
      }
      const stiffness = [.1,.065,.13,.12,.08][material]
      m.velocity = (m.velocity-m.sway*stiffness*dt)*Math.pow(.83-weight*.065,dt)
      m.sway = limit(m.sway+m.velocity*dt,-1.25,1.25)
      if (reduced.matches || (!moving && Math.abs(m.sway)+Math.abs(m.velocity)<.01))
        m.sway = m.velocity = 0
      const animating = moving || !!(m.sway || m.velocity)
      // Use display resolution during motion and supersample the final frame.
      const stage = canvas.current!
      const height = animating ? 640 : 1600
      if (stage.height !== height) { stage.height = height; stage.width = height*.75 }
      hit.current=drawFigure(stage,look,m.angle*Math.PI/180,m.zoom,m.sit,m.walk,m.sway,m.turn)
      if (animating) frame=requestAnimationFrame(render)
    }
    frame=requestAnimationFrame(render)
    return () => cancelAnimationFrame(frame)
  }, [pose, angle, zoom, metrics, material, weight, color, size, gender, avatar, texture, cut, external, viewer, job.mode,look.hair,look.hairColor,look.views,look.chart,look.fit,look.lower,look.footwear,look.headwear,look.upper,look.accessory])
  const adjust = (n:number) => scale(v => limit(v+n,.82,2.2))
  const turn = (n:number) => rotate(v => v+n)
  const degrees = (Math.round(angle)%360+360)%360
  const tall = valid(metrics).height
  return <section className="stage dark">
    <div className="stage-heading"><div className="kicker">{external ? 'Meshy · 3D' : t('Yerli model','Local model')}</div>
      <h1>{t('Studiya','Studio')}</h1></div>
    <div className="stage-meter sample"><span>{tall ? tall+' cm' : '360°'}</span></div>
    <div className="floor" aria-hidden="true"><i /></div>
    {external && !viewer && <span className="asset-loading">{t('Model açılır…','Loading model…')}</span>}
    <canvas key={external?'glb':'local'} ref={canvas} width="900" height="1200" role="slider" tabIndex={0}
      aria-label={t('Manekeni döndər','Rotate mannequin')} aria-valuenow={degrees} aria-valuemin={0} aria-valuemax={360}
      onPointerDown={e => {
        if (e.button !== 0 || pointers.size >= 2) return
        open(undefined)
        tap.current=pointers.size?null:{x:e.clientX,y:e.clientY}
        e.currentTarget.setPointerCapture(e.pointerId)
        pointers.set(e.pointerId, {x:e.clientX,y:e.clientY})
      }}
      onPointerMove={e => {
        const last = pointers.get(e.pointerId)
        if (!last) {if(e.pointerType==='mouse'&&!e.buttons)pick(e);return}
        if(tap.current && Math.hypot(e.clientX-tap.current.x,e.clientY-tap.current.y)>6)tap.current=null
        const before = pointers.size === 2 ? distance() : 0
        pointers.set(e.pointerId, {x:e.clientX,y:e.clientY})
        if (pointers.size === 1) turn((e.clientX-last.x)*.75)
        else if (before > 5) {
          const factor = distance()/before
          scale(v => limit(v*factor,.82,2.2))
        }
      }}
      onPointerUp={e=>{if(tap.current)pick(e);tap.current=null;release(e)}} onPointerCancel={release} onLostPointerCapture={release}
      onKeyDown={e => {
        if(e.key==='Enter'||e.key===' '){e.preventDefault();job.select('local');open({id:1,x:16,y:120})}
        const step: Record<string,number> = {ArrowLeft:-10,ArrowRight:10,ArrowDown:-10,ArrowUp:10,Home:-degrees,End:360-degrees}
        if (e.key in step) { e.preventDefault(); turn(step[e.key]) }
      }} />
    {slot && <Slots look={look} set={patch=>{job.select('local');set(patch)}} t={t} slot={slot} open={open}/>}
    <div className="zoom-tools">
      <button aria-label={t('Bədən bölgələri','Body zones')} onClick={()=>{job.select('local');open(slot?undefined:{id:1,x:16,y:120})}}>◎</button>
      <span aria-label={t('Miqyas','Zoom')}>{Math.round(zoom*100)}%</span>
      <button aria-label={t('Yaxınlaşdır','Zoom in')} onClick={() => adjust(.15)}>+</button>
      <button aria-label={t('Uzaqlaşdır','Zoom out')} onClick={() => adjust(-.15)}>−</button>
      <button aria-label={t('Sıfırla','Reset view')} onClick={() => { rotate(12); scale(1); set({pose:0}) }}>
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <path d="M4 10a8 8 0 1 1 1 7M4 3v7h7" /></svg></button>
    </div>
    <div className="turn-tools">
      <button aria-label={t('Sola döndər','Rotate left')} onClick={() => turn(-30)}>←</button>
      <output>{degrees}°</output>
      <button aria-label={t('Sağa döndər','Rotate right')} onClick={() => turn(30)}>→</button>
    </div>
    <div className="poses" role="group" aria-label={t('Yerli manekenin pozaları','Local mannequin poses')}>
      {terms(t).poses.map((label,i) => <button key={i} onClick={() => {job.select('local'); set({pose:i})}} aria-pressed={!external && pose===i}>
        <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
          <circle cx={i===1 ? 8 : i===2 ? 14 : 12} cy="3.5" r="2"/><path d={icons[i]} /></svg>{label}
      </button>)}
    </div>
  </section>
}
