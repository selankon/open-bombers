import { So } from './types'

/**
 * Alarm sounds, synthesized with the Web Audio API (no audio files to download or cache).
 * Browsers only let a page play sound after a tap, so `unlockAudio` runs on the timer buttons.
 */

let ctx: AudioContext | null = null

const audio = () => {
  if (ctx) return ctx
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  ctx = new Ctor()
  return ctx
}

export const unlockAudio = () => {
  const c = audio()
  if (c?.state === 'suspended') c.resume().catch(() => undefined)
}

type Note = { f: number; t: number; dur: number; type?: OscillatorType; gain?: number; glide?: number }

// One note with a quick attack and an exponential decay
const play = (c: AudioContext, out: AudioNode, { f, t, dur, type = 'sine', gain = 1, glide }: Note) => {
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(f, t)
  if (glide) osc.frequency.exponentialRampToValueAtTime(glide, t + dur * 0.6)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(out)
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

// Each sound: its notes from time 0, and how long it lasts (s)
const PATTERNS: Record<So, { notes: Note[]; length: number }> = {
  // Bell: a fundamental with inharmonic partials
  campana: {
    notes: [
      { f: 880, t: 0, dur: 2.2, gain: 0.6 },
      { f: 880 * 2.76, t: 0, dur: 1.2, gain: 0.18 },
      { f: 880 * 5.4, t: 0, dur: 0.6, gain: 0.08 },
    ],
    length: 1.6,
  },
  // Wooden chime going up
  xilofon: {
    notes: [1046.5, 1318.5, 1568, 2093].map((f, i) => ({ f, t: i * 0.14, dur: 0.5, type: 'triangle', gain: 0.5 })),
    length: 1,
  },
  // Watch beeps
  digital: {
    notes: [0, 0.16, 0.5, 0.66].map((t) => ({ f: 2000, t, dur: 0.1, type: 'square', gain: 0.12 })),
    length: 1,
  },
  // Deep and long
  gong: {
    notes: [
      { f: 130.8, t: 0, dur: 3.5, gain: 0.7 },
      { f: 130.8 * 2.4, t: 0, dur: 2.5, gain: 0.25 },
      { f: 130.8 * 4.1, t: 0, dur: 1.2, gain: 0.1 },
    ],
    length: 2.6,
  },
  // Two little chirps
  ocell: {
    notes: [0, 0.18, 0.6, 0.78].map((t, i) => ({
      f: i % 2 ? 3200 : 2600,
      glide: i % 2 ? 2400 : 3600,
      t,
      dur: 0.14,
      gain: 0.3,
    })),
    length: 1.1,
  },
}

/** Plays a sound `times` times. Volume 0–100. */
export const playSound = (so: So, volum: number, times = 1) => {
  const c = audio()
  if (!c || volum <= 0) return
  if (c.state === 'suspended') c.resume().catch(() => undefined)
  const master = c.createGain()
  master.gain.value = Math.pow(volum / 100, 2)
  master.connect(c.destination)
  const { notes, length } = PATTERNS[so]
  const t0 = c.currentTime + 0.05
  for (let i = 0; i < times; i++) for (const n of notes) play(c, master, { ...n, t: t0 + i * (length + 0.3) + n.t })
}
