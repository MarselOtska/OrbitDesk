import { compact, get, reduced, toast } from './ui'
import { audioPosition } from './music'

let top = 10
export const raise = (el: HTMLElement) => (el.style.zIndex = String(++top))

export function position(el: HTMLElement, x: number, y: number) {
  if (compact.matches) return
  el.style.left = Math.max(0, Math.min(innerWidth - el.offsetWidth, x)) + 'px'
  el.style.top = Math.max(66, Math.min(innerHeight - el.offsetHeight - 90, y)) + 'px'
  if (el.id === 'Music') audioPosition(((el.offsetLeft + el.offsetWidth / 2) / innerWidth) * 2 - 1)
}

export const getDepth = (el: HTMLElement) => parseFloat(el.style.getPropertyValue('--z')) || 0
export function setDepth(el: HTMLElement, n: number) {
  el.style.setProperty('--z', Math.min(150, Math.max(-450, n)) + 'px')
}

const arrows: Record<string, [number, number]> = {
  ArrowLeft: [-20, 0],
  ArrowRight: [20, 0],
  ArrowUp: [0, -20],
  ArrowDown: [0, 20],
}

/** Makes a window movable by pointer, wheel and keyboard. `changed` runs once it settles. */
export function attach(el: HTMLElement, changed: () => void) {
  const bar = el.querySelector('h2')!
  let drag: number[] | undefined
  let velocity = [0, 0]
  let motion = 0

  el.onpointerdown = () => raise(el)
  el.addEventListener('focusin', () => raise(el))
  bar.onpointerdown = (e) => {
    if (compact.matches || (e.target as Element).closest('button')) return
    cancelAnimationFrame(motion)
    velocity = [0, 0]
    drag = [e.clientX - el.offsetLeft, e.clientY - el.offsetTop]
    bar.setPointerCapture(e.pointerId)
  }
  bar.onpointermove = (e) => {
    if (!drag) return
    velocity = [e.movementX, e.movementY]
    position(el, e.clientX - drag[0], e.clientY - drag[1])
  }
  bar.onlostpointercapture = () => {
    drag = undefined
    const coast = () => {
      velocity = velocity.map((v) => v * 0.8)
      position(el, el.offsetLeft + velocity[0], el.offsetTop + velocity[1])
      if (Math.hypot(...velocity) > 1) motion = requestAnimationFrame(coast)
      else changed()
    }
    if (reduced.matches) changed()
    else coast()
  }
  bar.onwheel = (e) => {
    if (compact.matches) return
    e.preventDefault()
    setDepth(el, getDepth(el) - e.deltaY)
    changed()
  }
  bar.onkeydown = (e) => {
    const step = arrows[e.key]
    if (!step || e.target !== bar || compact.matches) return
    e.preventDefault()
    if (e.shiftKey) setDepth(el, getDepth(el) - step[1] * 2)
    else position(el, el.offsetLeft + step[0], el.offsetTop + step[1])
    changed()
  }
}

const feed = get<HTMLVideoElement>('#feed')
const finger = get('#finger')
let stream: MediaStream | undefined
let run = 0

export function stop() {
  run++
  stream?.getTracks().forEach((track) => track.stop())
  stream = undefined
  feed.srcObject = null
  finger.hidden = true
  document.body.classList.remove('passthrough', 'mirror')
}

/** Camera passthrough, optionally with MediaPipe hand tracking. Frames never leave the device. */
export async function camera(hands: boolean) {
  stop()
  const id = run
  try {
    const media = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: hands ? 'user' : 'environment', width: 640 },
      audio: false,
    })
    if (id !== run) {
      media.getTracks().forEach((track) => track.stop())
      return
    }
    stream = media
    feed.srcObject = media
    await feed.play()
    document.body.classList.add('passthrough')
    if (!hands) return
    document.body.classList.add('mirror')
    toast('Loading on-device hand tracking…')
    const { HandLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision')
    const model = await HandLandmarker.createFromOptions(
      await FilesetResolver.forVisionTasks('./wasm'),
      { baseOptions: { modelAssetPath: './hands.task' }, runningMode: 'VIDEO', numHands: 2 },
    )
    let selected: HTMLElement | null = null
    let held = false
    let last = 0
    let base = 0
    let offset = [0, 0]

    const track = (t: number) => {
      if (id !== run) return model.close()
      requestAnimationFrame(track)
      if (t - last < 60 || feed.readyState < 2) return
      last = t
      const [one, two] = model.detectForVideo(feed, t).landmarks.map((hand) => {
        const index = hand[8]
        const thumb = hand[4]
        const scale = Math.max(innerWidth / feed.videoWidth, innerHeight / feed.videoHeight)
        return {
          x: innerWidth / 2 + (0.5 - index.x) * feed.videoWidth * scale,
          y: innerHeight / 2 + (index.y - 0.5) * feed.videoHeight * scale,
          pinch: Math.hypot(index.x - thumb.x, index.y - thumb.y) < 0.055,
        }
      })
      finger.hidden = !one
      if (one) {
        finger.style.left = one.x + 'px'
        finger.style.top = one.y + 'px'
        finger.classList.toggle('pinch', one.pinch)
        if (one.pinch && !held) {
          const target = document.elementFromPoint(one.x, one.y)
          selected = target?.closest('section') ?? null
          if (selected) offset = [one.x - selected.offsetLeft, one.y - selected.offsetTop]
          target?.closest('button')?.click()
        }
        if (one.pinch && selected) {
          position(selected, one.x - offset[0], one.y - offset[1])
          if (two?.pinch) {
            const span = Math.hypot(one.x - two.x, one.y - two.y)
            base ||= span
            setDepth(selected, span - base)
          } else base = 0
        }
      }
      held = !!one?.pinch
      if (!held) {
        selected = null
        base = 0
      }
    }
    requestAnimationFrame(track)
  } catch {
    if (id === run) {
      stop()
      toast('Camera or tracking unavailable. Check camera access and HTTPS.')
    }
  }
}
addEventListener('pagehide', stop)
