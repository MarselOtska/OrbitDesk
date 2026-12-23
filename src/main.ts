import '@fontsource-variable/hanken-grotesk/wght.css'
import './desk.css'
import { btn, compact, dialog, get, icon, modal, reduced, storage, stored, toast } from './ui'
import { fps, landscape, orientation, preview, renderer, worlds } from './world'
import { apps, initApps, refreshWeather, stopVideo } from './apps'
import { ambience, setAmbience } from './music'
import { attach, camera, getDepth, position, raise, setDepth, stop } from './input'
import { commands, togglePalette } from './palette'
import { enterXR } from './xr'

type Placed = { open: boolean; large: boolean; x?: number; y?: number; z: number }

const main = get('main')
const dock = get('nav')
const view = (i: number) => get('#' + apps[i].name)
const layout = stored<Record<string, Placed>>('layout', {})
let studio = false

function save(i: number) {
  const el = view(i)
  const placed: Placed = {
    ...layout[apps[i].name],
    open: !el.hidden,
    large: el.classList.contains('large'),
    z: getDepth(el),
  }
  // Fractions of the viewport, so a layout survives a different window size.
  if (!compact.matches && !placed.large && el.style.left) {
    placed.x = parseFloat(el.style.left) / innerWidth
    placed.y = parseFloat(el.style.top) / innerHeight
  }
  layout[apps[i].name] = placed
  storage('layout', JSON.stringify(layout))
}

function place(i: number) {
  const { x, y } = layout[apps[i].name] ?? {}
  if (x !== undefined && y !== undefined) position(view(i), x * innerWidth, y * innerHeight)
}

function show(i: number, open: boolean) {
  const { name } = apps[i]
  const el = view(i)
  el.hidden = !open
  dock.children[i].setAttribute('aria-pressed', String(open))
  if (!open) {
    if (name === 'Cinema') stopVideo()
    return
  }
  place(i)
  raise(el)
  if (name === 'Weather') refreshWeather()
  if (name === 'Studio' && !studio) {
    studio = true
    import('./studio')
      .then((m) => m.studio())
      .catch(() => {
        studio = false
        toast('The 3D viewer needs WebGL.')
      })
  }
}

function toggle(i: number, open = view(i).hidden) {
  show(i, open)
  save(i)
  if (open && compact.matches)
    view(i).scrollIntoView({ block: 'center', behavior: reduced.matches ? 'auto' : 'smooth' })
}

function resize(i: number) {
  view(i).classList.toggle('large')
  save(i)
}

apps.forEach(({ name, icon: image, html }, i) => {
  const el = document.createElement('section')
  el.id = name
  el.hidden = true
  el.setAttribute('aria-label', name)
  el.innerHTML = `<h2 tabindex="0" aria-describedby="hint">${icon(image)}${name}${btn('maximize-2', 'Resize ' + name)}${btn('x', 'Close ' + name)}</h2><div class="inner">${html}</div>`
  main.append(el)
  attach(el, () => save(i))
  const [grow, close] = el.querySelectorAll<HTMLButtonElement>('h2 button')
  grow.onclick = () => resize(i)
  close.onclick = () => {
    toggle(i, false)
    ;(dock.children[i] as HTMLElement).focus()
  }
  dock.insertAdjacentHTML('beforeend', btn(image, name))
  ;(dock.children[i] as HTMLElement).onclick = () => toggle(i)
})

let world = 0
async function select(i: number) {
  world = worlds[i] ? i : 0
  stop()
  dialog.close()
  get('#scene').innerHTML = `${icon('mountain')}<span>${worlds[world]}</span>`
  document.body.style.setProperty(
    '--world',
    world === 5 ? 'none' : `url("${new URL(preview(world), location.href)}")`,
  )
  setAmbience(world)
  storage('world', String(world))
  try {
    await landscape(world)
  } catch {
    toast('This landscape could not load. Check your connection or try another.')
  }
}

initApps((i) => void select(i))
apps.forEach(({ name }, i) => {
  const placed = layout[name]
  if (placed?.large) view(i).classList.add('large')
  if (placed?.z) setDepth(view(i), placed.z)
  show(i, placed?.open ?? i < 2)
})
void select(Number(storage('world')) || 0)
addEventListener('resize', () => apps.forEach((_, i) => !view(i).hidden && place(i)))

let day = storage('hours') !== '12'
function tick() {
  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: day ? '2-digit' : 'numeric',
    minute: '2-digit',
    hourCycle: day ? 'h23' : 'h12',
  }).formatToParts(now)
  const part = (type: string) => parts.find((p) => p.type === type)?.value
  get('time').textContent = `${part('hour')}:${part('minute')}`
  get('#date').textContent = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}
tick()
setInterval(tick, 1000)

function environments() {
  modal(
    'Environments',
    `<div class="scenes">${worlds
      .map(
        (name, i) =>
          `<button type="button" data-world="${i}" aria-pressed="${i === world}" ${preview(i) && `style="--thumb:url('${new URL(preview(i), location.href)}')"`}>${name}</button>`,
      )
      .join('')}</div>`,
  )
  document
    .querySelectorAll<HTMLButtonElement>('.scenes button')
    .forEach((el, i) => (el.onclick = () => void select(i)))
}

function sound() {
  const on = ambience()
  const button = get('#sound')
  button.innerHTML = icon(on ? 'volume-2' : 'volume-x')
  button.setAttribute('aria-pressed', String(on))
}

function guide() {
  modal(
    'How it works',
    `<dl>
      <dt>Look around</dt><dd>Drag the landscape.</dd>
      <dt>Move a window</dt><dd>Drag its title, or focus the title and use the arrow keys.</dd>
      <dt>Push it back in space</dt><dd>Scroll over the title, or hold Shift with the up and down arrows.</dd>
      <dt>Do anything</dt><dd><kbd>${/Mac|iP/.test(navigator.platform) ? 'Cmd' : 'Ctrl'}</kbd> <kbd>K</kbd> opens the command menu. <kbd>1</kbd> to <kbd>7</kbd> toggle apps, <kbd>Z</kbd> hides everything but the view.</dd>
    </dl><p>Your layout, notes and timer are stored in this browser. Camera frames are processed on this device and never uploaded. <a href="./licenses.txt">Credits and licences</a></p>`,
  )
}

let motion = false
async function gyro() {
  try {
    if (!window.DeviceOrientationEvent) throw new Error()
    const ask = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
      .requestPermission
    if (!motion && ask && (await ask.call(DeviceOrientationEvent)) !== 'granted') throw new Error()
    motion = !motion
    if (motion) addEventListener('deviceorientation', orientation)
    else removeEventListener('deviceorientation', orientation)
  } catch {
    toast('Motion sensors are unavailable on this device.')
  }
}

function reset() {
  apps.forEach(({ name }, i) => {
    const el = view(i)
    delete layout[name]
    el.removeAttribute('style')
    el.classList.remove('large')
    show(i, i < 2)
  })
  storage('layout', '{}')
  dialog.close()
  scrollTo(0, 0)
}

function settings() {
  const row = (id: string, label: string, on: boolean) =>
    `<button type="button" class="switch" role="switch" id="${id}" aria-checked="${on}">${label}<i></i></button>`
  modal(
    'Settings',
    row('hours', '24-hour clock', day) +
      row('gyro', 'Look around by moving the device', motion) +
      row('metrics', 'Performance readout', !get('#stats').hidden) +
      '<button type="button" id="help">How it works</button><button type="button" id="reset">Reset layout</button>',
  )
  const flip = (id: string, on: boolean) => get('#' + id).setAttribute('aria-checked', String(on))
  get('#hours').onclick = () => {
    day = !day
    storage('hours', day ? '24' : '12')
    tick()
    flip('hours', day)
  }
  get('#gyro').onclick = async () => {
    await gyro()
    flip('gyro', motion)
  }
  get('#metrics').onclick = () => {
    get('#stats').hidden = !get('#stats').hidden
    flip('metrics', !get('#stats').hidden)
  }
  get('#help').onclick = guide
  get('#reset').onclick = reset
}

const modes = [
  {
    id: 'pass',
    icon: 'camera',
    label: 'Camera passthrough',
    hint: 'Your room behind the windows',
    run: () => void camera(false),
  },
  {
    id: 'hands',
    icon: 'hand',
    label: 'Hand tracking',
    hint: 'Pinch to press and drag',
    run: () => void camera(true),
  },
  {
    id: 'ar',
    icon: 'scan-line',
    label: 'Place in AR',
    hint: 'Android Chrome with ARCore',
    run: () => void enterXR(),
  },
  { id: 'off', icon: 'x', label: 'Stop camera', hint: 'Back to the landscape', run: () => {} },
]
function spatial() {
  const active = document.body.classList.contains('passthrough')
  modal(
    'Spatial mode',
    modes
      .filter(({ id }) => id !== 'off' || active)
      .map(
        (m) =>
          `<button type="button" class="mode" id="${m.id}">${icon(m.icon)}<span>${m.label}<small>${m.hint}</small></span></button>`,
      )
      .join('') +
      '<p>Pinch with both hands and spread them to pull a window closer. Camera frames stay on this device.</p>',
  )
  for (const { id, run } of modes) {
    const button = document.getElementById(id)
    if (button)
      button.onclick = () => {
        dialog.close()
        stop()
        run()
      }
  }
}

/** Only the landscape and the clock. Any key or click on the landscape returns. */
function quiet(on = !document.body.classList.contains('quiet')) {
  document.body.classList.toggle('quiet', on)
  for (const el of [get('header'), main, get('footer')]) el.inert = on
  if (on) toast('Press any key or tap to return')
}

get('#actions').innerHTML =
  btn('search', 'Command menu', 'search') +
  btn('circle-help', 'How it works', 'guide') +
  btn('settings-2', 'Settings', 'settings') +
  `<button type="button" id="xr" aria-label="Spatial mode">${icon('scan-line')}<span>Spatial mode</span></button>`
get('#sound').innerHTML = icon('volume-x')
get('#search').onclick = togglePalette
get('#guide').onclick = guide
get('#settings').onclick = settings
get('#xr').onclick = spatial
get('#scene').onclick = environments
get('#sound').onclick = sound

// Phones have no room beside the dock, so the two corner controls join the header.
function arrange() {
  if (compact.matches) get('#actions').prepend(get('#scene'), get('#sound'))
  else {
    get('footer').prepend(get('#scene'))
    get('footer').append(get('#sound'))
  }
}
arrange()
compact.onchange = arrange

commands(() => [
  ...apps.map(({ name, icon }, i) => ({
    label: `${view(i).hidden ? 'Open' : 'Close'} ${name}`,
    hint: String(i + 1),
    icon,
    run: () => toggle(i),
  })),
  ...worlds.map((name, i) => ({
    label: `Go to ${name}`,
    hint: 'Environment',
    icon: 'mountain',
    run: () => void select(i),
  })),
  { label: 'Hide everything but the view', hint: 'Z', icon: 'eye', run: () => quiet(true) },
  { label: 'Toggle environment sound', hint: 'M', icon: 'volume-2', run: sound },
  { label: 'Spatial mode', hint: 'Camera, hands, AR', icon: 'scan-line', run: spatial },
  { label: 'Full screen', hint: 'Window', icon: 'expand', run: fullscreen },
  { label: 'Settings', hint: 'Clock, motion', icon: 'settings-2', run: settings },
  { label: 'How it works', hint: '?', icon: 'circle-help', run: guide },
  { label: 'Reset layout', hint: 'Windows', icon: 'rotate-ccw', run: reset },
])

function fullscreen() {
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen?.()
  change?.catch(() => toast('Full screen is unavailable here.'))
}

addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    quietOff()
    if (!dialog.open) togglePalette()
    return
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (document.body.classList.contains('quiet')) return quiet(false)
  if (
    document.querySelector('dialog[open]') ||
    (e.target as Element).closest('input,textarea,video')
  )
    return
  if (/^[1-7]$/.test(e.key)) toggle(Number(e.key) - 1)
  else if (e.key === 'z') quiet(true)
  else if (e.key === 'm') sound()
  else if (e.key === '?') guide()
})
function quietOff() {
  if (document.body.classList.contains('quiet')) quiet(false)
}
let down = [0, 0]
get('#sky').addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]))
get('#sky').addEventListener('click', (e) => {
  if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) quietOff()
})

if (!reduced.matches && matchMedia('(hover: hover)').matches) {
  dock.onpointermove = (e) => {
    for (const child of dock.children) {
      const rect = child.getBoundingClientRect()
      const near = 1 - Math.abs(e.clientX - rect.x - rect.width / 2) / 70
      ;(child as HTMLElement).style.scale = String(1 + 0.22 * Math.max(0, near))
    }
  }
  dock.onpointerleave = () => {
    for (const el of dock.children) (el as HTMLElement).style.scale = ''
  }
}

setInterval(() => {
  if (get('#stats').hidden) return
  get('#stats').textContent = renderer
    ? `${fps} fps · ${renderer.domElement.width} × ${renderer.domElement.height}`
    : 'WebGL unavailable'
}, 1000)

if (!storage('visit')) {
  storage('visit', '1')
  setTimeout(() => toast('Drag the landscape to look around'), 1600)
}
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => {})
