import { get, btn, icon, reduced, storage, stored, toast } from './ui'
import { maps, preview, worlds } from './world'
import { chime, choose, levels, pieces, play, playing, setVolume } from './music'

const upload = (label: string, accept: string) =>
  `<label class="file">${icon('plus')}${label}<input type="file" accept="${accept}"></label>`

export const apps = [
  {
    name: 'Music',
    icon: 'audio-lines',
    html: `<div class="track"><div id="cover"></div><div><h3 id="piece"></h3><small id="mood"></small></div></div>
      <canvas id="wave" width="580" height="80" aria-hidden="true"></canvas>
      <div class="row">${btn('skip-back', 'Previous piece', 'back')}${btn('play', 'Play music', 'play')}${btn('skip-forward', 'Next piece', 'forward')}
      <input id="volume" type="range" min="0" max="100" aria-label="Volume"></div>`,
  },
  {
    name: 'Notes',
    icon: 'notebook-pen',
    html: `<div id="tabs"></div><textarea aria-label="Note" placeholder="Write a thought…"></textarea>
      <div class="row foot"><small id="save">Stored on this device</small>${btn('download', 'Export notes as Markdown', 'export')}${btn('trash-2', 'Delete this note', 'discard')}</div>`,
  },
  {
    name: 'Focus',
    icon: 'timer',
    html: `<div class="segments" role="group" aria-label="Session length">${[15, 25, 50]
      .map((m) => `<button type="button" data-minutes="${m}">${m} min</button>`)
      .join('')}<button type="button" data-minutes="5">Break</button></div>
      <div id="remaining">25:00</div><div id="progress"><i></i></div>
      <div class="row"><button type="button" id="start">Start focus</button>${btn('rotate-ccw', 'Reset timer', 'rewind')}</div>
      <small id="sessions"></small>`,
  },
  {
    name: 'Gallery',
    icon: 'images',
    html: `<img id="photo" alt=""><div class="row">${btn('chevron-left', 'Previous', 'older')}<span id="caption"></span>${btn('chevron-right', 'Next', 'newer')}</div>
      <button type="button" id="visit">Step inside</button>`,
  },
  {
    name: 'Cinema',
    icon: 'film',
    html: `<video playsinline controls></video><div class="row">${upload('Open video', 'video/*')}<button type="button" id="dim">Dim room</button></div>`,
  },
  {
    name: 'Studio',
    icon: 'box',
    html: `<div id="model"></div><div class="row">${upload('Import GLB', '.glb,.gltf')}<small>Drag to orbit, scroll to zoom</small></div>`,
  },
  {
    name: 'Weather',
    icon: 'cloud-sun',
    html: `<div id="forecast" aria-live="polite"><b></b><span>Choose a city for current conditions.</span></div>
      <form><input aria-label="City" placeholder="City" required maxlength="80" autocomplete="off"><button>Search</button></form><small>Live data from Open-Meteo</small>`,
  },
]

export function stopVideo() {
  get<HTMLVideoElement>('#Cinema video').pause()
  document.body.classList.remove('cinema')
  get('#dim').textContent = 'Dim room'
}

function initMusic() {
  const button = get('#play')
  const volume = get<HTMLInputElement>('#volume')
  const canvas = get<HTMLCanvasElement>('#wave')
  const context = canvas.getContext('2d')!
  const data = new Uint8Array(128)
  let piece = choose(Number(storage('piece')) || 0)

  const label = () => {
    get('#piece').textContent = pieces[piece].name
    get('#mood').textContent = pieces[piece].mood
  }
  const skip = (delta: number) => {
    piece = choose(piece + delta)
    storage('piece', String(piece))
    label()
  }
  const draw = () => {
    if (playing) levels(data)
    context.clearRect(0, 0, 580, 80)
    context.fillStyle = '#ffddb7'
    for (let i = 0; i < 83; i++) {
      const height =
        playing && !reduced.matches
          ? Math.min(78, 6 + Math.abs(128 - data[i]) * 3)
          : 6 + Math.abs(Math.sin(i * 0.22) * Math.cos(i * 0.11)) * 52
      context.fillRect(i * 7, 40 - height / 2, 4, height)
    }
  }
  volume.value = storage('volume') ?? '34'
  volume.oninput = () => {
    setVolume(+volume.value / 100)
    storage('volume', volume.value)
  }
  setVolume(+volume.value / 100)
  get('#back').onclick = () => skip(-1)
  get('#forward').onclick = () => skip(1)
  button.onclick = () => {
    play(!playing)
    button.innerHTML = icon(playing ? 'pause' : 'play')
    button.title = playing ? 'Pause music' : 'Play music'
    button.setAttribute('aria-label', button.title)
    draw()
  }
  label()
  draw()
  setInterval(() => {
    if (playing && !document.hidden && !get('#Music').hidden) draw()
  }, 65)
}

function initNotes() {
  const field = get<HTMLTextAreaElement>('textarea')
  const tabs = get('#tabs')
  let notes = stored<string[]>('notes', [storage('note') ?? ''])
  let current = 0

  const title = (text: string) => text.trim().split('\n')[0].slice(0, 18) || 'New note'
  const save = () =>
    (get('#save').textContent =
      storage('notes', JSON.stringify(notes)) === null
        ? 'This session only: storage is blocked'
        : 'Saved on this device')
  const render = () => {
    tabs.replaceChildren(
      ...notes.map((text, i) => {
        const tab = document.createElement('button')
        tab.type = 'button'
        tab.textContent = title(text)
        tab.setAttribute('aria-pressed', String(i === current))
        tab.onclick = () => open(i)
        return tab
      }),
    )
    tabs.insertAdjacentHTML('beforeend', btn('plus', 'New note', 'add'))
    get('#add').onclick = () => {
      notes.push('')
      open(notes.length - 1)
      field.focus()
    }
  }
  const open = (i: number) => {
    current = i
    field.value = notes[i]
    render()
  }
  field.oninput = () => {
    notes[current] = field.value
    tabs.children[current].textContent = title(field.value)
    save()
  }
  get('#discard').onclick = () => {
    if (notes[current].trim() && !confirm(`Delete "${title(notes[current])}"?`)) return
    notes.splice(current, 1)
    if (!notes.length) notes = ['']
    open(Math.min(current, notes.length - 1))
    save()
  }
  get('#export').onclick = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([notes.filter((n) => n.trim()).join('\n\n---\n\n')], { type: 'text/markdown' }),
    )
    link.download = 'orbitdesk-notes.md'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  open(0)
}

function initFocus() {
  const today = new Date().toDateString()
  const log = stored('sessions', { day: today, count: 0 })
  const state = stored('focus', { minutes: 25, left: 1500, end: 0 })
  const lengths = document.querySelectorAll<HTMLButtonElement>('[data-minutes]')
  const name = document.title
  const save = () => storage('focus', JSON.stringify(state))

  const update = () => {
    if (state.end) state.left = Math.max(0, Math.ceil((state.end - Date.now()) / 1000))
    if (state.end && !state.left) {
      const late = Date.now() - state.end > 5000
      state.end = 0
      if (state.minutes !== 5) {
        const day = new Date().toDateString()
        log.count = log.day === day ? log.count + 1 : 1
        log.day = day
        storage('sessions', JSON.stringify(log))
      }
      save()
      toast(state.minutes === 5 ? 'Break over' : 'Focus session complete')
      // A page that was closed when the timer ended may not play audio before a click.
      if (!late) chime()
    }
    const clock = [Math.floor(state.left / 60), state.left % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
    const whole = state.minutes * 60
    get('#remaining').textContent = clock
    get('#progress i').style.scale = `${1 - state.left / whole} 1`
    get('#start').textContent = state.end
      ? 'Pause'
      : state.left === whole
        ? state.minutes === 5
          ? 'Start break'
          : 'Start focus'
        : state.left
          ? 'Resume'
          : 'Restart'
    const count = log.day === new Date().toDateString() ? log.count : 0
    get('#sessions').textContent = count
      ? `${count} ${count === 1 ? 'session' : 'sessions'} finished today`
      : 'No sessions finished today'
    document.title = state.end ? `${clock} · OrbitDesk` : name
    lengths.forEach((el) =>
      el.setAttribute('aria-pressed', String(+el.dataset.minutes! === state.minutes)),
    )
  }
  const reset = (minutes: number) => {
    Object.assign(state, { minutes, left: minutes * 60, end: 0 })
    save()
    update()
  }
  lengths.forEach((el) => (el.onclick = () => reset(+el.dataset.minutes!)))
  get('#rewind').onclick = () => reset(state.minutes)
  get('#start').onclick = () => {
    if (!state.left) state.left = state.minutes * 60
    state.end = state.end ? 0 : Date.now() + state.left * 1000
    save()
    update()
  }
  update()
  setInterval(update, 500)
}

function initGallery(enter: (world: number) => void) {
  const views = [0, 1, 2, 4].filter((i) => maps[i])
  let index = 0
  const show = (delta: number) => {
    index = (index + delta + views.length) % views.length
    const photo = get<HTMLImageElement>('#photo')
    const label = views[index] === 1 ? 'Snowfield by day' : worlds[views[index]]
    photo.src = preview(views[index])
    photo.alt = `${label} panorama`
    get('#caption').textContent = label
  }
  get('#older').onclick = () => show(-1)
  get('#newer').onclick = () => show(1)
  get('#visit').onclick = () => enter(views[index])
  show(0)
}

function initCinema() {
  const film = get<HTMLVideoElement>('#Cinema video')
  const file = get<HTMLInputElement>('#Cinema input')
  file.onchange = () => {
    if (!file.files?.length) return
    URL.revokeObjectURL(film.src)
    film.src = URL.createObjectURL(file.files[0])
  }
  film.onerror = () => toast('This video format cannot be played here.')
  get('#dim').onclick = () =>
    (get('#dim').textContent = document.body.classList.toggle('cinema')
      ? 'Restore room'
      : 'Dim room')
}

/** WMO weather interpretation codes, grouped to the detail a glance needs. */
function sky(code: number) {
  if (code === 0) return 'Clear'
  if (code < 3) return 'Partly cloudy'
  if (code === 3) return 'Overcast'
  if (code < 50) return 'Fog'
  if (code < 60) return 'Drizzle'
  if (code < 70) return 'Rain'
  if (code < 80) return 'Snow'
  if (code < 85) return 'Showers'
  if (code < 90) return 'Snow showers'
  return 'Thunderstorm'
}

async function json(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(String(response.status))
  return response.json()
}

let request = 0
async function forecast(city: string) {
  const id = ++request
  const [value, detail] = [get('#forecast b'), get('#forecast span')]
  value.textContent = ''
  detail.textContent = 'Checking weather…'
  try {
    const found = await json(
      `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(city)}`,
    )
    if (id !== request) return
    const place = found.results?.[0]
    if (!place) {
      detail.textContent = `No city called "${city}". Check the spelling.`
      return
    }
    const { current } = await json(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,apparent_temperature,wind_speed_10m,precipitation,weather_code`,
    )
    if (id !== request) return
    value.textContent = `${Math.round(current.temperature_2m)}°`
    detail.textContent = `${sky(current.weather_code)} in ${place.name}. Feels like ${Math.round(current.apparent_temperature)}°, wind ${Math.round(current.wind_speed_10m)} km/h.`
    get('#Weather').classList.toggle('rain', current.precipitation > 0)
    storage('city', city)
  } catch {
    if (id === request) detail.textContent = 'Weather is unavailable. Check your connection.'
  }
}

/** Refreshes the remembered city when the window opens, never in the background. */
export function refreshWeather() {
  const city = storage('city')
  if (city) void forecast(city)
}

export function initApps(enter: (world: number) => void) {
  initMusic()
  initNotes()
  initFocus()
  initGallery(enter)
  initCinema()
  const city = get<HTMLInputElement>('form input')
  city.value = storage('city') ?? ''
  get('form').onsubmit = (e) => {
    e.preventDefault()
    void forecast(city.value.trim())
  }
}
