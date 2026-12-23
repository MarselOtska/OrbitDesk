import * as T from 'three'
import { reduced } from './ui'

export const worlds = ['Sunrise', 'Aurora', 'Garden', 'Lunar', 'Harbour', 'Void']
export const maps = [
  'lakeside_sunrise',
  'horn-koppe_snow',
  'chinese_garden',
  'horn-koppe_snow',
  'golden_bay',
  '',
]
export const preview = (i: number) => (maps[i] ? `./world/${maps[i]}-preview.webp` : '')

const canvas = document.querySelector<HTMLCanvasElement>('#sky')!

function createRenderer() {
  try {
    return new T.WebGLRenderer({ canvas, alpha: true, antialias: false })
  } catch {
    return undefined
  }
}
/** Undefined when WebGL is unavailable: the workspace then runs over a still photograph. */
export const renderer = createRenderer()

const scene = new T.Scene()
const camera = new T.PerspectiveCamera(68, 1, 0.05, 110)
const uniforms = {
  tex: { value: null as T.Texture | null },
  mode: { value: 0 },
  t: { value: 0 },
  fade: { value: 0 },
}

const vertexShader = `
varying vec3 dir;
void main() {
  dir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

const fragmentShader = `
varying vec3 dir;
uniform sampler2D tex;
uniform int mode;
uniform float t, fade;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.545); }
float value(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0., amp = .5;
  for (int i = 0; i < 5; i++) { sum += amp * value(p); p = p * 2.03 + 7.1; amp *= .5; }
  return sum;
}
float stars(vec2 p) {
  vec2 grid = p * vec2(420., 210.), cell = floor(grid);
  float seed = hash(cell);
  vec2 spot = vec2(hash(cell + 3.1), hash(cell + 8.7)) * .6 + .2;
  float twinkle = .75 + .25 * sin(t * 1.4 + seed * 900.);
  return step(.965, seed) * smoothstep(.16, .0, length(fract(grid) - spot)) * twinkle * (.35 + .65 * hash(cell + 1.7));
}
/* A shaded planet with continents, drifting cloud and a day side. */
vec4 planet(vec2 v, float radius) {
  float r = length(v) / radius;
  if (r > 1.12) return vec4(0);
  vec3 halo = vec3(.25, .5, 1.) * smoothstep(1.12, .98, r) * .35;
  if (r > 1.) return vec4(halo, 0.);
  vec3 n = vec3(v / radius, sqrt(1. - r * r));
  vec2 s = n.xy / (.55 + n.z) + vec2(t * .004, 0.);
  vec3 ground = mix(vec3(.02, .1, .27), mix(vec3(.13, .27, .12), vec3(.45, .36, .22), fbm(s * 5.)), smoothstep(.5, .56, fbm(s * 2.3 + 4.)));
  float cloud = smoothstep(.47, .72, fbm(s * 3.6 + vec2(fbm(s * 4.) * 1.4, t * .003)));
  float day = smoothstep(-.12, .55, dot(n, normalize(vec3(-.62, .45, .5))));
  vec3 c = mix(ground, vec3(.95), cloud) * day;
  c += vec3(.2, .45, 1.) * pow(1. - n.z, 2.5) * (.15 + day);
  return vec4(c, 1.);
}

void main() {
  vec3 d = normalize(dir);
  float a = atan(d.x, -d.z);
  vec2 p = vec2(fract(a / 6.283185 + .5), asin(d.y) / 3.141593 + .5), sky = p;
  if (mode == 0) p.x = fract(p.x + .092);
  if (mode == 4) p.x = fract(p.x + .41);
  if (mode == 0 || mode == 4) {
    float water = smoothstep(.03, .12, -d.y);
    p.y += .0006 * water * sin(350. * p.y + sin(p.x * 196.) + t * 2.);
  }
  vec3 c = texture2D(tex, p).rgb;
  if (mode == 0) c = pow(c, vec3(1.15, 1.32, 1.47)) * vec3(1.04, .98, 1.);
  if (mode == 1) {
    c *= vec3(.11, .23, .43);
    float y = d.y - .23 - .12 * sin(a * 4. + t * .26) - .05 * sin(a * 9. - t * .3);
    c += vec3(.08, .81, .62) * exp(-abs(y) * 7.) * (.65 + .22 * sin(a * 83. + sin(a * 20.) * 6. + t)) * smoothstep(0., .08, d.y);
    c += stars(sky) * smoothstep(.04, .2, d.y);
  }
  if (mode == 3) {
    c = vec3(dot(c, vec3(.33))) * .53;
    if (d.y > .026 + .008 * sin(a * 18.)) {
      c = vec3(.012, .014, .024);
      vec3 at = normalize(vec3(-.45, .3, -.84)), side = normalize(cross(at, vec3(0, 1, 0)));
      vec4 earth = dot(d, at) > .9 ? planet(vec2(dot(d, side), dot(d, cross(side, at))), .1) : vec4(0);
      c = mix(c + stars(sky), vec3(0), earth.a) + earth.rgb;
    }
  }
  if (mode == 5) {
    float cloud = fbm(d.xy * 2.4 + d.z * 1.7 + t * .006);
    c = vec3(.03, .033, .055) + mix(vec3(.02, .05, .12), vec3(.2, .08, .16), fbm(d.yz * 2. + 5.)) * smoothstep(.42, .85, cloud);
    c += stars(sky);
  }
  gl_FragColor = vec4(c * fade, 1.);
}`

scene.add(
  new T.Mesh(
    new T.SphereGeometry(80, 64, 32),
    new T.ShaderMaterial({ side: T.BackSide, uniforms, vertexShader, fragmentShader }),
  ),
)

let world = -1
let yaw = 0
let pitch = 0
let px = 0
let py = 0
let quality = 1
let previous = 0
let total = 0
let frames = 0
let dim = false
export let fps = 0

const loader = new T.TextureLoader()
async function load(url: string) {
  const texture = await loader.loadAsync(url)
  // Mipmaps would draw a hairline where the panorama wraps around.
  texture.minFilter = T.LinearFilter
  texture.generateMipmaps = false
  texture.wrapS = T.RepeatWrapping
  return texture
}

function show(texture: T.Texture | null) {
  uniforms.tex.value?.dispose()
  uniforms.tex.value = texture
}

/** Shows a small preview first, then swaps in the full 4096 px panorama. */
export async function landscape(i: number) {
  world = i
  if (!renderer) {
    document.body.style.background = `#111729 center/cover url(${preview(i)})`
    return
  }
  dim = true
  const [first] = await Promise.all([
    maps[i] ? load(preview(i)) : null,
    new Promise((done) => setTimeout(done, uniforms.tex.value && !reduced.matches ? 260 : 0)),
  ]).catch((error) => {
    if (i === world) dim = false
    throw error
  })
  if (i !== world) return first?.dispose()
  show(first)
  uniforms.mode.value = i
  yaw = pitch = 0
  dim = false
  if (!maps[i]) return
  const full = await load(`./world/${maps[i]}.webp`)
  if (i === world) show(full)
  else full.dispose()
}

function size() {
  if (!renderer || renderer.xr.isPresenting) return
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6) * quality)
  renderer.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
size()
addEventListener('resize', size)

let drag: number[] | undefined
canvas.onpointerdown = (e) => {
  drag = [e.clientX, e.clientY, yaw, pitch]
  canvas.setPointerCapture(e.pointerId)
}
canvas.onlostpointercapture = () => (drag = undefined)
addEventListener('pointermove', (e) => {
  if (drag) {
    yaw = drag[2] + (e.clientX - drag[0]) * 0.004
    pitch = T.MathUtils.clamp(drag[3] + (e.clientY - drag[1]) * 0.004, -1.2, 1.2)
  }
  if (!reduced.matches) {
    px = (e.clientX / innerWidth - 0.5) * 0.045
    py = (e.clientY / innerHeight - 0.5) * 0.04
  }
})

export function orientation(e: DeviceOrientationEvent) {
  yaw = (-(e.alpha || 0) * Math.PI) / 180
  pitch = T.MathUtils.clamp(((e.beta || 90) - 90) * 0.017, -1, 1)
}

export const arScene = new T.Scene()
let onXR: ((frame: XRFrame) => void) | undefined
export function xrHandler(fn?: typeof onXR) {
  onXR = fn
}

if (renderer) {
  renderer.xr.enabled = true
  renderer.setAnimationLoop((now, frame) => {
    if (frame && renderer.xr.isPresenting) {
      onXR?.(frame)
      renderer.render(arScene, camera)
      return
    }
    if (document.hidden) return
    const dt = now - previous
    if (dt < (reduced.matches ? 90 : 15)) return
    previous = now
    total += Math.min(dt, 100)
    frames++
    if (total > 1500) {
      fps = Math.round((frames * 1000) / total)
      frames = total = 0
      // Lower the resolution before the frame rate becomes noticeable.
      if (!reduced.matches && fps < 28 && quality > 0.6) {
        quality -= 0.15
        size()
      }
    }
    uniforms.t.value = reduced.matches ? 0 : now / 1000
    const fade = uniforms.fade.value + (dim ? -dt / 240 : dt / 700)
    uniforms.fade.value = reduced.matches ? 1 : T.MathUtils.clamp(fade, 0, 1)
    camera.rotation.set(pitch + py, yaw + px, 0, 'YXZ')
    renderer.render(scene, camera)
  })
}
