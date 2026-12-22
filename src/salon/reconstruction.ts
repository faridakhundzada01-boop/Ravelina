import { fitting } from './fit'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Look } from './model'

// A static, upright scan has no guaranteed skeleton or garment UVs. Project the
// top in normalized body space so the print follows the mesh through a turn.
export async function mount(canvas: HTMLCanvasElement, asset: Blob) {
  const manager = new THREE.LoadingManager()
  manager.setURLModifier(url=>{
    if (!url.startsWith('blob:')) throw Error()
    return url
  })
  const {scene: body} = await new GLTFLoader(manager).parseAsync(await asset.arrayBuffer(),'')
  const box = new THREE.Box3().setFromObject(body)
  const height = box.max.y-box.min.y
  if (!(height>0 && isFinite(height))) throw Error()
  body.position.sub(box.getCenter(new THREE.Vector3()))
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-.43,.43,.57,-.57,.01,10)
  const light = new THREE.DirectionalLight(0xfff1db,2.1)
  light.position.set(2,3,4)
  const pivot = new THREE.Group()
  pivot.scale.setScalar(1/height)
  pivot.add(body)
  scene.add(pivot,light,new THREE.HemisphereLight(0xfffaf4,0xd0b59d,1.85))
  const renderer = new THREE.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setSize(900,1200,false)
  const uniforms = {
    fit: {value:false}, printed: {value:false}, cloth: {value:new THREE.Color()}, base: {value:new THREE.Color()},
    clothMap: {value:null as THREE.DataTexture|null}, cut: {value:0}, ease: {value:1}
  }
  const textures = new Set<THREE.Texture>()
  const materials = new Set<THREE.Material>()
  body.traverse(node=>{
    if (!(node instanceof THREE.Mesh)) return
    for (const mat of [node.material].flat() as THREE.Material[]) {
      materials.add(mat)
      for (const value of Object.values(mat)) if (value instanceof THREE.Texture) textures.add(value)
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,uniforms)
        shader.vertexShader = 'varying vec3 at;\n'+shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\nat=(modelMatrix*vec4(transformed,1.)).xyz;')
        shader.fragmentShader = `varying vec3 at;
          uniform bool fit, printed;
          uniform vec3 cloth, base;
          uniform sampler2D clothMap;
          uniform float ease;
          uniform int cut;\n`+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          if (fit) {
            vec2 uv=vec2(.5+at.x/(.24*ease),(.32-at.y)/(.32*ease));
            float x=abs(uv.x-.5);
            bool neck=uv.y<.16-3.5*x*x;
            bool sleeve=cut>0 && x<.82 && uv.y<(cut==1?.42:1.18);
            if (!neck && uv.y>0. && ((x<(cut==0?.42:.51) && uv.y<1.) || sleeve)) {
              diffuseColor=vec4(cloth,1.);
              if (printed && at.z>0. && x<.5 && uv.y<1.) {
                vec4 ink=texture2D(clothMap,uv);
                diffuseColor.rgb=clamp(cloth+(ink.rgb-base)*ink.a,0.,1.);
              }
            }
          }`)
      }
    }
  })
  let source: Look['texture']
  return {
    hit(x:number,y:number) {
      const ray=new THREE.Raycaster()
      ray.setFromCamera(new THREE.Vector2(2*x-1,1-2*y),camera)
      const p=ray.intersectObject(body,true)[0]?.point
      if(!p)return 0
      const h=.5-p.y
      return h<.135?1:h<.17||Math.abs(p.x)>.115&&h>.43&&h<.62?5:h<.41?2:h<.91?3:4
    },
    draw(angle:number, zoom:number, fit:boolean, look:Look) {
      const {texture,color,cut}=look
      if (texture!==source) {
        uniforms.clothMap.value?.dispose()
        const map = texture ? new THREE.DataTexture(new Uint8Array(texture.data.buffer),texture.size,texture.size) : null
        if (map && texture) {
          const [r,g,b]=texture.mean
          uniforms.base.value.setRGB(r/255,g/255,b/255,THREE.SRGBColorSpace)
          map.colorSpace=THREE.SRGBColorSpace
          map.magFilter=THREE.LinearFilter
          map.needsUpdate=true
        }
        uniforms.clothMap.value=map
        source=texture
      }
      uniforms.printed.value=!!texture
      uniforms.fit.value=fit
      uniforms.cloth.value.set(color)
      uniforms.cut.value=cut
      uniforms.ease.value=1+fitting(look).slack*.05
      const a=angle*Math.PI/180
      camera.position.set(-2*Math.sin(a),0,2*Math.cos(a))
      camera.lookAt(0,0,0)
      camera.zoom=zoom
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
    },
    dispose() {
      body.traverse(node=>{ if(node instanceof THREE.Mesh) node.geometry.dispose() })
      materials.forEach(m=>m.dispose())
      textures.forEach(t=>{ t.dispose(); t.image?.close?.() })
      uniforms.clothMap.value?.dispose()
      renderer.dispose()
    }
  }
}
