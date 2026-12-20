// Smooth per-vertex lighting and a shared depth buffer for the figure, cloth and hair.
export type Point = [number, number, number]
export type Paint = [number, number, number]
export type Texture = { data: Uint8ClampedArray, mean: Paint, size: number, face?: boolean }
export type Surface = (rows: Point[][], color: Paint, gloss?: number) => void
export const {sin, cos, PI} = Math
export const sides = 48
type Vertex = [number,number,number,number,number,number,number,number,number,number]
type Material = (x:number,y:number,z:number,edge:number,arm:number) => Paint

export function projector(canvas: HTMLCanvasElement, yaw: number, zoom: number, center: number) {
  const ctx = canvas.getContext('2d')!
  const {width, height} = canvas
  const frame = ctx.createImageData(width, height)
  const pixels = frame.data
  const zones=new Uint8Array(width*height)
  let slot=0
  const depths = new Float32Array(width * height).fill(-Infinity)
  const scale = height * zoom / 196
  const c = cos(yaw), s = sin(yaw)
  function project([x,y,z]:Point):Vertex {
    const depth = z*c - x*s
    return [width/2 + (x*c + z*s)*scale, height/2 + (y-center + depth*.035)*scale, depth,0,0,x,y,z,0,0]
  }
  function light(p:Vertex,x:number,y:number,z:number,gloss:number) {
    const len = Math.sqrt(x*x+y*y+z*z) || 1
    const key = (-.62*x-.6*y+.5*z)/len
    const rim = Math.max(0,(.94*x-.3*y-.2*z)/len)
    const highlight = Math.max(0,(-.38*x-.35*y+.85*z)/len)
    p[3]=Math.max(.34,.60+.42*key+.24*rim+.10*z/len)
    p[4]=(highlight**22*48 + rim**4*116)*gloss + 4
  }
  function triangle(a: Vertex, b: Vertex, d: Vertex, color: Paint, shade?:Material) {
    const bx = b[0]-a[0], by = b[1]-a[1], dx = d[0]-a[0], dy = d[1]-a[1]
    const det = bx*dy-by*dx
    if (det < .001) return
    const left = Math.max(0,Math.ceil(Math.min(a[0],b[0],d[0])))
    const right = Math.min(width-1,Math.max(a[0],b[0],d[0]))
    const top = Math.max(0,Math.ceil(Math.min(a[1],b[1],d[1])))
    const bottom = Math.min(height-1,Math.max(a[1],b[1],d[1]))
    for (let y = top; y <= bottom; y++) {
      let u = ((left-a[0])*dy - (y-a[1])*dx)/det
      let v = ((y-a[1])*bx - (left-a[0])*by)/det
      for (let x = left; x <= right; x++, u+=dy/det, v-=by/det) {
        const w = 1-u-v
        if (u < -1e-5 || v < -1e-5 || w < -1e-5) continue
        const pos = y*width + x
        const z = a[2]*w + b[2]*u + d[2]*v
        if (depths[pos] > z) continue
        depths[pos] = z
        const lit = w*a[3]+u*b[3]+v*d[3], shine = w*a[4]+u*b[4]+v*d[4]
        const rgb=shade ? shade(w*a[5]+u*b[5]+v*d[5],w*a[6]+u*b[6]+v*d[6],w*a[7]+u*b[7]+v*d[7],
          w*a[8]+u*b[8]+v*d[8],w*a[9]+u*b[9]+v*d[9]) : color
        if(shade) {
          const h=w*a[6]+u*b[6]+v*d[6], arm=w*a[9]+u*b[9]+v*d[9]
          zones[pos]=h<23?1:h<29||arm>.45&&h>78?5:arm>.45||h<72?2:h<164?3:4
        } else zones[pos]=slot
        pixels[pos*4] = rgb[0]*lit+shine
        pixels[pos*4+1] = rgb[1]*lit+shine*.95
        pixels[pos*4+2] = rgb[2]*lit+shine*.84
        pixels[pos*4+3] = 255
      }
    }
  }

  function human(points:Vertex[], faces:Uint16Array, shade:Material) {
    const normals=new Float32Array(points.length*3)
    for(let i=0;i<faces.length;i+=3) {
      const a=points[faces[i]],b=points[faces[i+1]],d=points[faces[i+2]]
      const ux=b[0]-a[0],uy=b[1]-a[1],uz=(b[2]-a[2])*scale
      const vx=d[0]-a[0],vy=d[1]-a[1],vz=(d[2]-a[2])*scale
      const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
      for(let j=i;j<i+3;j++) {
        const k=faces[j]*3
        normals[k]+=x
        normals[k+1]+=y
        normals[k+2]+=z
      }
    }
    points.forEach((p,i)=>light(p,normals[i*3],normals[i*3+1],normals[i*3+2],p[8]>0?.2:.42))
    for(let i=0;i<faces.length;i+=3)
      triangle(points[faces[i]],points[faces[i+1]],points[faces[i+2]],[0,0,0],shade)
  }
  const surface: Surface = (rows,color,gloss=1) => {
    const mesh = rows.map(row => row.map(project))
    mesh.forEach((ring,i) => {
      const n=ring.length
      ring.forEach((p,j)=>{
        const a = ring[(j+n-1)%n], b = ring[(j+1)%n]
        const l = mesh[Math.max(0,i-1)][j], r = mesh[Math.min(i+1,mesh.length-1)][j]
        const ax = b[0]-a[0], ay = b[1]-a[1], az = (b[2]-a[2])*scale
        const bx = r[0]-l[0], by = r[1]-l[1], bz = (r[2]-l[2])*scale
        light(p,ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx,gloss)
      })
      if (i) for (let j=0; j<n; j++) {
        const k=(j+1)%n, prev=mesh[i-1]
        triangle(prev[j],prev[k],ring[k],color)
        triangle(prev[j],ring[k],ring[j],color)
      }
    })
  }
  return {surface, human, project, tag:(id:number)=>{slot=id},
    hit:(x:number,y:number)=>zones[Math.floor(y*height)*width+Math.floor(x*width)], paint: () => ctx.putImageData(frame,0,0)}
}
