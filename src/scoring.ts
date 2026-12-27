import { W, type Rail, type Result } from './physics/model'
import { railEffect } from './physics/forces'
import { contacts, validate, type Layout, type Side } from './scenarios'
export const directions: Record<Rail, string> = {
  left: 'kiri',
  right: 'kanan',
  far: 'depan',
  near: 'belakang',
}
export function format(value: number, digits = 1) {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value)
}
export const signed = (value: number, digits = 2) =>
  (value >= 0.5 * 10 ** -digits ? '+' : '') + format(value, digits)
export const flip = (side: Side) => (side === 'right' ? 'left' : 'right')
export function question(layout: Layout) {
  return (
    'Setelah kena rail ' +
    directions[layout.mirror ? 'left' : 'right'] +
    ', bola putih menyentuh rail depan di diamond berapa?'
  )
}
export function grade(r: Result, l: Layout, guess: number) {
  const error = validate(r, l)
  if (error || l.index === 5) return { error: error ?? 'Latihan tanpa skor.' } as const
  const [first, second] = contacts(r)
  const result = (4 * second.before.cue.p.x) / W
  const delta = result - guess
  const effect = railEffect(first.before.cue, first.normal)
  const reason =
    effect === 'netral'
      ? 'Efek sidespin di rail pertama kecil.'
      : 'Spin ' +
        directions[first.before.cue.w.z > 0 ? 'right' : 'left'] +
        ' ' +
        (effect === 'running' ? 'memperlebar pantulan ke depan' : 'menahan gerak bola ke depan') +
        ' saat kena rail ' +
        directions[first.rail!] +
        ' (' +
        effect +
        ').'
  const feedback =
    'Bola tiba di ' +
    format(result, 2) +
    ', ' +
    (Math.abs(delta) < 0.005
      ? 'tepat di tebakanmu.'
      : format(Math.abs(delta), 2) +
        ' diamond di ' +
        (delta > 0 ? 'kanan' : 'kiri') +
        ' tebakanmu.')
  return { result, delta, feedback, reason } as const
}
