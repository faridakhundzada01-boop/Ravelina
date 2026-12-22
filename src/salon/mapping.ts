import { limit, type ViewSample } from './model'
import type { Paint, Texture } from './surface'
import { colors, rgb } from './portrait'

const size = 96
const hex = (rgb: Paint) => '#' + rgb.map(v=>v.toString(16).padStart(2,'0')).join('')
const avg = (values:number[]) => values.reduce((a,b)=>a+b,0)/values.length

// Sample a framed subject locally. Only the scalar estimates survive a refresh.
export function mapPhoto(image: ImageBitmap, index: number): ViewSample {
  const data = pixels(image)
  const face = index === 4
  const tone = region(data, 42, face ? 53 : 10, 12, face ? 10 : 5)
  const background = region(data,0,0,6,6)
  const widths = []
  for (let y=21; y<=47; y+=2) {
    let width = 0
    for (let x=15;x<81;x++) {
      const i = 4*(y*size+x)
      if (data[i+3]>80 && background.some((v,k)=>Math.abs(v-data[i+k])>35)) width++
    }
    if (width>=8 && width<64) widths.push(width)
  }
  const ratio = widths.length ? limit(avg(widths)/(index<2 ? 34:23),.85,1.15) : 1
  const crown=region(data,44,face?12:5,8,face?7:3)
  const distance=(a:Paint,b:Paint)=>a.reduce((sum,c,i)=>sum+(c-b[i])**2,0)
  const matches=colors.map(color=>distance(crown,rgb(color)))
  const hair=distance(background,crown)>900 ? matches.indexOf(Math.min(...matches)) : undefined
  return {tone,ratio,hair,face:face ? {data,mean:tone,face:true,size} : undefined}
}

function pixels(image:ImageBitmap) {
  const c = document.createElement('canvas')
  c.width=c.height=size
  const ctx = c.getContext('2d')!
  ctx.drawImage(image,0,0,size,size)
  return ctx.getImageData(0,0,size,size).data
}

function region(data:Uint8ClampedArray, x:number, y:number, w:number, h:number):Paint {
  const rgb: Paint = [0,0,0]
  let n=0
  for (let r=y; r<y+h; r++) for (let s=x; s<x+w; s++) {
    const i = (r*size+s)*4
    if (data[i+3]<96) continue
    for (let k=0;k<3;k++) rgb[k]+=data[i+k]
    n++
  }
  return n ? rgb.map(v=>Math.round(v/n)) as Paint : [208,168,136]
}

// On a plain catalogue background the lower hem is a better guide than the
// bounding box of the entire image, which often includes a logo or an inset.
function printArea(data:Uint8ClampedArray) {
  const bg = region(data,0,0,5,5)
  const rows = []
  for (let y=0;y<size;y++) {
    let left=size, right=0
    for (let x=0;x<size;x++) {
      const i=(y*size+x)*4
      if (data[i+3]>128 && (data[3]<100 || bg.some((v,k)=>Math.abs(v-data[i+k])>42))) {
        left=Math.min(x,left)
        right=x
      }
    }
    if (right-left>=12) rows.push({y,left,width:right-left})
  }
  if (rows.length>25 && rows[0].width>18 && (data[3]<100 || bg.every(v=>v>200))) {
    const hem=rows[Math.floor(rows.length*.95)]
    const height=hem.y-rows[0].y
    return [hem.left+hem.width*.07,rows[0].y+height*.1,hem.width*.86,height*.87]
  }
  return [41,30,14,14]
}

export function textile(image: ImageBitmap, crop?:number[]) {
  const grid = pixels(image)
  const [x,y,w,h] = crop ?? printArea(grid)
  const c = document.createElement('canvas')
  c.width=c.height=256
  const ctx = c.getContext('2d')!
  const sx=image.width/size, sy=image.height/size
  ctx.drawImage(image,x*sx,y*sy,w*sx,h*sy,0,0,c.width,c.height)
  const data = ctx.getImageData(0,0,c.width,c.height).data
  const mean = region(grid,Math.round(x+w*.2),Math.round(y+h*.42),Math.round(w*.6),Math.round(h*.38))
  const texture: Texture = {data, mean, size:c.width}
  return {texture, color:hex(mean)}
}

export function shape(samples: (ViewSample|null)[]) {
  const ratio = (offset:number) => {
    const values=samples.slice(offset,offset+2).flatMap(s=>s?[s.ratio]:[])
    return values.length ? avg(values) : 1
  }
  const colors = samples.flatMap(s=>s?[s.tone]:[])
  const tone = samples[4]?.tone ?? (colors.length ?
    [0,1,2].map(k=>Math.round(avg(colors.map(c=>c[k])))) as Paint : undefined)
  return {width:ratio(0),depth:ratio(2),tone,face:samples[4]?.face}
}
