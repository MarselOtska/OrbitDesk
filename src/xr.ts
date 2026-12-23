import * as T from 'three'
import { arScene, renderer, xrHandler } from './world'
import { get, toast } from './ui'

/** Places a live card with the time, focus timer and current note on a real surface. */
export async function enterXR() {
  let session: XRSession | undefined
  try {
    if (!navigator.xr || !renderer) throw new Error('unsupported')
    const { xr } = renderer
    session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['anchors'],
    })
    xr.setReferenceSpaceType('local')
    await xr.setSession(session)
    const viewer = await session.requestReferenceSpace('viewer')
    const source = await session.requestHitTestSource!({ space: viewer })
    if (!source) throw new Error('no hit testing')

    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 384
    const c = canvas.getContext('2d')!
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const panel = new T.Mesh(
      new T.PlaneGeometry(0.52, 0.26),
      new T.MeshBasicMaterial({ map, transparent: true, side: T.DoubleSide }),
    )
    const cursor = new T.Mesh(
      new T.RingGeometry(0.035, 0.044, 40).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0xffddb7, side: T.DoubleSide }),
    )
    panel.visible = cursor.visible = false
    arScene.add(panel, cursor)

    let anchor: XRAnchor | undefined
    let place = false
    let last = ''
    let revision = 0

    const paint = () => {
      const clock = get('time').textContent!
      const timer = get('#remaining').textContent!
      const note = get<HTMLTextAreaElement>('textarea').value.trim().split('\n')[0]
      const text = [clock, timer, note].join('\n')
      if (text === last) return
      last = text
      const font = (size: number, weight: number) =>
        (c.font = `${weight} ${size}px "Hanken Grotesk Variable", sans-serif`)
      c.clearRect(0, 0, 768, 384)
      c.fillStyle = '#192334'
      c.beginPath()
      c.roundRect(0, 0, 768, 384, 44)
      c.fill()
      c.fillStyle = '#fff'
      font(150, 300)
      c.fillText(clock, 44, 178)
      c.fillStyle = '#ffddb7'
      font(40, 500)
      c.textAlign = 'right'
      c.fillText(timer, 720, 178)
      c.textAlign = 'left'
      c.fillStyle = '#e4e7f0'
      font(34, 400)
      c.fillText(note.slice(0, 42) || 'No note yet', 46, 300, 676)
      map.needsUpdate = true
    }

    session.addEventListener('select', () => (place = true))
    session.addEventListener(
      'end',
      () => {
        revision++
        anchor?.delete()
        source.cancel()
        xrHandler()
        arScene.clear()
        map.dispose()
        for (const mesh of [panel, cursor]) {
          mesh.geometry.dispose()
          mesh.material.dispose()
        }
      },
      { once: true },
    )
    xrHandler((frame) => {
      const space = xr.getReferenceSpace()!
      const hit = frame.getHitTestResults(source)[0]
      const pose = hit?.getPose(space)
      cursor.visible = !!pose
      if (pose) {
        cursor.matrix
          .fromArray(pose.transform.matrix)
          .decompose(cursor.position, cursor.quaternion, cursor.scale)
        if (place) {
          panel.visible = true
          panel.position.copy(cursor.position)
          const request = ++revision
          anchor?.delete()
          anchor = undefined
          hit
            .createAnchor?.()
            ?.then((made) => {
              if (request === revision) anchor = made
              else made.delete()
            })
            .catch(() => {})
        }
      }
      place = false
      const held = anchor && frame.getPose(anchor.anchorSpace, space)?.transform.position
      if (held) panel.position.set(held.x, held.y, held.z)
      const eye = frame.getViewerPose(space)?.transform.position
      if (panel.visible && eye) panel.lookAt(eye.x, eye.y, eye.z)
      paint()
    })
  } catch {
    await session?.end().catch(() => {})
    toast('AR needs an ARCore phone, Chrome and a secure connection.')
  }
}
