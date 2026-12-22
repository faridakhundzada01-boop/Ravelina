import { useEffect, useRef, useState } from 'react'
import type { Look } from './model'

const angles = ['front','back','left','right']
const root = '/api/avatar/'
type Status = 'checking' | 'disabled' | 'offline' | 'available' | 'busy' | 'failed' | 'ready'
type Mode = 'original' | 'print' | 'local'

// Bound the four uploads together below the existing 11 MiB request cap.
async function compress(file: File) {
  const image = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const k = Math.min(1, 1440 / Math.max(image.width, image.height))
  canvas.width = Math.round(image.width*k)
  canvas.height = Math.round(image.height*k)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'white'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(image,0,0,canvas.width,canvas.height)
  image.close()
  return new Promise<Blob>((resolve,reject) => canvas.toBlob(blob=>
    blob && blob.size <= 2500000 ? resolve(blob) : reject(), 'image/jpeg', .89))
}

async function request(path: string, options: RequestInit = {}) {
  const response = await fetch(root+path, {...options, signal: AbortSignal.timeout(65000)})
  if (!response.ok) throw Error()
  return response
}

export function useAvatar({photos,texture,gender,color,size,cut}: Look) {
  const [status, change] = useState<Status>('checking')
  const [asset, store] = useState<Blob>()
  const [mode, select] = useState<Mode>('local')
  const [progress, update] = useState(0)
  const [unavailable, warn] = useState(false)
  const active = useRef<AbortController | null>(null)
  const complete = angles.every((_,i)=>photos[i])
  function check() {
    change('checking')
    request('provider').then(r=>r.json()).then(data=>change(data.configured?'available':'disabled'))
      .catch(()=>change('offline'))
  }
  useEffect(()=>{ if (complete && window.isSecureContext) check() },[complete])
  function clear() {
    active.current?.abort()
    active.current = null
    change(old=>['busy','ready','failed'].includes(old)?'available':old)
    store(undefined)
    warn(false)
    select('local')
  }
  useEffect(clear,[photos[0],photos[1],photos[2],photos[3]])
  useEffect(()=>()=>active.current?.abort(),[])
  useEffect(()=>{ if (asset && !unavailable && (texture || mode==='original')) select('print') },[texture,color,size,cut])
  useEffect(()=>select('local'),[gender])

  async function start() {
    if (!window.isSecureContext || !complete || active.current || !['available','failed'].includes(status)) return
    const controller = active.current = new AbortController()
    const signal = controller.signal
    change('busy')
    update(0)
    let job = ''
    try {
      const body = new FormData()
      for (const [i,name] of angles.entries()) {
        body.set(name, await compress(photos[i]!), name+'.jpg')
        signal.throwIfAborted()
      }
      body.set('consent','true')
      job = (await (await request('reconstruct',{method:'POST',body})).json()).job
      if (!job) throw Error()
      const headers = {'X-Avatar-Job': job}
      while (!signal.aborted) {
        const result = await (await request('status',{headers})).json()
        signal.throwIfAborted()
        if (result.state==='ready') {
          const model = await (await request('model',{headers})).blob()
          signal.throwIfAborted()
          store(model)
          change('ready')
          select('original')
          break
        }
        if (result.state!=='pending') throw Error()
        update(result.progress)
        await new Promise(resolve=>setTimeout(resolve,5000))
      }
    } catch {
      if (!signal.aborted) change('failed')
    } finally {
      if (active.current===controller) active.current=null
      if (job) void request('reconstruct',{method:'DELETE',headers:{'X-Avatar-Job':job}}).catch(()=>{})
    }
  }
  return {status,asset,progress,complete,clear,check,start,mode,select,unavailable,warn}
}
export type Reconstruction = ReturnType<typeof useAvatar>
