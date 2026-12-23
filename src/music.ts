/** Every sound is synthesised at runtime, so there are no audio files and no loops to notice. */
export const pieces = [
  { name: 'Slow orbit', mood: 'Warm pads in A minor', root: 110, step: 2.4, wave: 'sine' },
  { name: 'Glass tide', mood: 'Bells over open fifths', root: 146.83, step: 1.3, wave: 'triangle' },
  { name: 'Night freight', mood: 'Low drones, sparse notes', root: 82.41, step: 3.4, wave: 'sine' },
] as const
const scales = [
  [0, 3, 5, 7, 10],
  [0, 2, 4, 7, 9],
  [0, 2, 3, 7, 10],
]

let audio: AudioContext | undefined
let music: GainNode, pan: StereoPannerNode, analyser: AnalyserNode
let piece = 0
let volume = 0.34
let next = 0
let step = 0
let timer = 0
export let playing = false

function engine() {
  audio ??= new AudioContext()
  void audio.resume()
  return audio
}

function noise(ctx: AudioContext, seconds: number, decay: boolean) {
  const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * (decay ? (1 - i / data.length) ** 3 : 1)
  }
  return buffer
}

function note(
  freq: number,
  at: number,
  attack: number,
  length: number,
  level: number,
  wave: OscillatorType,
) {
  const ctx = audio!
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = wave
  osc.frequency.value = freq
  osc.detune.value = Math.random() * 8 - 4
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(level, at + attack)
  gain.gain.setTargetAtTime(0, at + attack, length / 4)
  osc.connect(gain).connect(music)
  osc.start(at)
  osc.stop(at + attack + length * 1.5)
}

function compose() {
  const ctx = audio!
  const { root, step: beat, wave } = pieces[piece]
  const scale = scales[piece]
  const pitch = (degree: number) =>
    root * 2 ** (Math.floor(degree / 5) + scale[((degree % 5) + 5) % 5] / 12)
  while (next < ctx.currentTime + 1.6) {
    if (step % 4 === 0) {
      const base = [0, 3, 1, 2][(step / 4) % 4]
      for (const d of [base, base + 2, base + 5]) note(pitch(d), next, 2.2, beat * 4, 0.11, 'sine')
    }
    if (Math.random() < 0.68)
      note(
        pitch(10 + Math.floor(Math.random() * 7)),
        next + Math.random() * 0.12,
        0.02,
        beat * 2,
        0.07,
        wave,
      )
    next += beat
    step++
  }
}

export function setVolume(value: number) {
  volume = value
  if (music) music.gain.setTargetAtTime(playing ? volume : 0, audio!.currentTime, 0.12)
}

export function play(on: boolean) {
  const ctx = engine()
  if (!music) {
    music = ctx.createGain()
    music.gain.value = 0
    pan = ctx.createStereoPanner()
    analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    const reverb = ctx.createConvolver()
    reverb.buffer = noise(ctx, 3.5, true)
    const wet = ctx.createGain()
    wet.gain.value = 0.6
    music.connect(pan)
    music.connect(reverb).connect(wet).connect(pan)
    pan.connect(analyser).connect(ctx.destination)
  }
  playing = on
  setVolume(volume)
  clearInterval(timer)
  if (on) {
    next = ctx.currentTime + 0.1
    compose()
    timer = window.setInterval(compose, 400)
  }
}

export function choose(index: number) {
  piece = (index + pieces.length) % pieces.length
  step = 0
  return piece
}

export const levels = (data: Uint8Array<ArrayBuffer>) => analyser.getByteTimeDomainData(data)

/** The music follows its window from left to right. */
export function audioPosition(x: number) {
  if (pan) pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, x)), audio!.currentTime, 0.08)
}

export function chime() {
  const ctx = engine()
  ;[523.25, 783.99, 1046.5].forEach((freq, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const at = ctx.currentTime + i * 0.28
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.14, at + 0.02)
    gain.gain.setTargetAtTime(0, at + 0.02, 0.5)
    osc.connect(gain).connect(ctx.destination)
    osc.start(at)
    osc.stop(at + 3)
  })
}

/** Filtered noise per world: [filter, frequency, resonance, level, swell speed]. */
const beds: [BiquadFilterType, number, number, number, number][] = [
  ['lowpass', 520, 0.4, 0.16, 0.14],
  ['bandpass', 420, 1.6, 0.2, 0.07],
  ['bandpass', 1500, 0.5, 0.07, 0.31],
  ['lowpass', 95, 1, 0.5, 0.05],
  ['lowpass', 340, 0.4, 0.22, 0.11],
  ['lowpass', 60, 1, 0, 0.05],
]
let world = 0
let bed:
  | {
      source: AudioBufferSourceNode
      filter: BiquadFilterNode
      gain: GainNode
      swell: OscillatorNode
      depth: GainNode
    }
  | undefined

export function setAmbience(index: number) {
  world = index
  if (!bed) return
  const [type, frequency, q, level, speed] = beds[index]
  const now = audio!.currentTime
  bed.filter.type = type
  bed.filter.frequency.setTargetAtTime(frequency, now, 0.4)
  bed.filter.Q.setTargetAtTime(q, now, 0.4)
  bed.gain.gain.setTargetAtTime(level, now, 0.6)
  bed.depth.gain.setTargetAtTime(level * 0.45, now, 0.6)
  bed.swell.frequency.setTargetAtTime(speed, now, 0.4)
}

export function ambience() {
  const ctx = engine()
  if (bed) {
    const old = bed
    bed = undefined
    old.depth.disconnect()
    old.gain.gain.cancelScheduledValues(ctx.currentTime)
    old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.2)
    old.source.stop(ctx.currentTime + 1.5)
    old.swell.stop(ctx.currentTime + 1.5)
    return false
  }
  bed = {
    source: ctx.createBufferSource(),
    filter: ctx.createBiquadFilter(),
    gain: ctx.createGain(),
    swell: ctx.createOscillator(),
    depth: ctx.createGain(),
  }
  bed.source.buffer = noise(ctx, 6, false)
  bed.source.loop = true
  bed.gain.gain.value = bed.depth.gain.value = 0
  bed.source.connect(bed.filter).connect(bed.gain).connect(ctx.destination)
  bed.swell.connect(bed.depth).connect(bed.gain.gain)
  bed.source.start()
  bed.swell.start()
  setAmbience(world)
  return true
}
