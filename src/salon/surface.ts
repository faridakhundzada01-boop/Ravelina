// Orthographic, depth-tested lofts. Rows follow the limb, columns wrap its circumference.
// Project only the model, leaving the paper, orbit and lighting on separate CSS layers.
export type Point = [number, number, number]
export type Paint = [number, number, number]
export type Texture = { data: Uint8ClampedArray, mean: Paint, size: number, face?: boolean }
export type Surface = (rows: Point[][], color: Paint, gloss?: number, texture?: Texture) => void
export const {sin, cos, PI} = Math
export const sides = 48

export function projector(canvas: HTMLCanvasElement, yaw: number, zoom: number, center: number) {
  const ctx = canvas.getContext('2d')!
  const {width, height} = canvas
  const frame = ctx.createImageData(width, height)
  const pixels = frame.data
  const depths = new Float32Array(width * height).fill(-Infinity)
  const scale = height * zoom / 196
  const c = cos(yaw), s = sin(yaw)
  const project = ([x,y,z]: Point): Point => {
    const depth = z*c - x*s
    return [width/2 + (x*c + z*s)*scale, height/2 + (y-center + depth*.035)*scale, depth]
  }

  type Vertex = [number,number,number,number,number,number,number,number]
  function triangle(a: Vertex, b: Vertex, d: Vertex, color: Paint, texture?: Texture) {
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
        const light = w*a[3]+u*b[3]+v*d[3], shine = w*a[4]+u*b[4]+v*d[4]
        let red=color[0], green=color[1], blue=color[2]
        if (texture) {
          // Interpolate object-space coordinates so the print follows folds and rotation.
          const col = Math.round(w*a[5]+b[5]*u+d[5]*v)
          const row = Math.round(w*a[6]+b[6]*u+d[6]*v)
          const at = (row*texture.size+col)*4
          const alpha = texture.data[at+3]/255*(w*a[7]+b[7]*u+d[7]*v)
          red += alpha*(texture.data[at]-texture.mean[0])
          green += alpha*(texture.data[at+1]-texture.mean[1])
          blue += alpha*(texture.data[at+2]-texture.mean[2])
        }
        pixels[pos*4] = red*light+shine
        pixels[pos*4+1] = green*light+shine*.95
        pixels[pos*4+2] = blue*light+shine*.84
        pixels[pos*4+3] = 255
      }
    }
  }

  const surface: Surface = (rows,color,gloss=1,texture) => {
    const mesh = rows.map(row => row.map(project))
    let prev: Vertex[] = []
    mesh.forEach((ring,i) => {
      const vertices = ring.map((p,j): Vertex => {
        const a = ring[(j+sides-1)%sides], b = ring[(j+1)%sides]
        const l = mesh[Math.max(0,i-1)][j], r = mesh[Math.min(i+1,mesh.length-1)][j]
        const ax = b[0]-a[0], ay = b[1]-a[1], az = (b[2]-a[2])*scale
        const bx = r[0]-l[0], by = r[1]-l[1], bz = (r[2]-l[2])*scale
        const x = ay*bz-az*by, y = az*bx-ax*bz, z = ax*by-ay*bx
        const len = Math.hypot(x,y,z) || 1
        const key = (-.65*x-.59*y+.48*z)/len
        const rim = Math.max(0,(.94*x-.3*y-.18*z)/len)
        const highlight = Math.max(0,(-.38*x-.35*y+.85*z)/len)
        const light = .50 + .47*key + .27*rim + .1*z/len
        const angle = j*2*PI/sides
        const end = (texture?.size ?? 1)-1
        const col = end*(.5+.49*sin(angle))
        const start = rows[0][0][1]
        const span = rows[rows.length-1][0][1]-start
        const row = texture ? end*Math.min(1,Math.max(0,(rows[i][j][1]-start)/span)) : 0
        const opacity = Math.min(1,Math.max(0,cos(angle)*(texture?.face?2:4)))
        return [...p, Math.max(.22,light), (highlight**22*58 + rim**4*135)*gloss + 6, col,row,opacity]
      })
      if (i) for (let j=0; j<sides; j++) {
        const k = (j+1)%sides
        triangle(prev[j],prev[k],vertices[k],color,texture)
        triangle(prev[j],vertices[k],vertices[j],color,texture)
      }
      prev = vertices
    })
  }
  return {surface, paint: () => ctx.putImageData(frame,0,0)}
}
