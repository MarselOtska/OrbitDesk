import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { get, toast } from './ui'
export function studio() {
  const gl = new T.WebGLRenderer({ alpha: true, antialias: true }),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1.5, 0.01, 100)
  gl.setSize(480, 320, false)
  get('#model').append(gl.domElement)
  camera.position.z = 3.4
  const controls = new OrbitControls(camera, gl.domElement)
  controls.enablePan = false
  const light = new T.DirectionalLight(0xffcc98, 4)
  light.position.set(1, 2, 2)
  let object: T.Object3D = new T.Mesh(
    new T.TorusKnotGeometry(0.65, 0.23, 150, 24),
    new T.MeshStandardMaterial({ color: 0xd9a374, roughness: 0.27 }),
  )
  scene.add(light, new T.HemisphereLight(0xffffff, 0x7096cc, 2), object)
  const draw = () => gl.render(scene, camera)
  controls.addEventListener('change', draw)
  draw()
  const input = get<HTMLInputElement>('#Studio input')
  input.onchange = async () => {
    const f = input.files?.[0]
    if (!f) return
    if (f.size > 50e6) return toast('Choose a model smaller than 50 MB.')
    try {
      const manager = new T.LoadingManager().setURLModifier((url) => {
        if (!/^(blob:|data:)/.test(url)) throw Error()
        return url
      })
      const model = (await new GLTFLoader(manager).parseAsync(await f.arrayBuffer(), '')).scene
      const box = new T.Box3().setFromObject(model),
        radius = box.getBoundingSphere(new T.Sphere()).radius
      if (!radius || !isFinite(radius)) throw Error()
      const group = new T.Group()
      group.add(model)
      model.position.sub(box.getCenter(new T.Vector3()))
      group.scale.setScalar(1 / radius)
      scene.remove(object)
      object.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.geometry.dispose()
          for (const mat of [m.material].flat()) {
            for (const v of Object.values(mat)) if (v instanceof T.Texture) v.dispose()
            mat.dispose()
          }
        }
      })
      object = group
      scene.add(group)
      controls.reset()
      draw()
    } catch {
      toast('Use a self-contained glTF or GLB with embedded textures.')
    }
  }
}
