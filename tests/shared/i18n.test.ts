import { expect, it, vi } from 'vitest'
import { format, signed } from '@/shared/format'
import { grade, question, validationMessage } from '@/features/prediction/scoring'
import { guided, initial } from '@/domain/scenarios'
import { getLocale, resources, setLocale } from '@/shared/i18n'

function leafKeys(node: unknown, prefix = ''): string[] {
  if (Array.isArray(node)) return [`${prefix}[${node.length}]`]
  if (node && typeof node === 'object') {
    return Object.entries(node)
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([k, v]) => leafKeys(v, prefix ? `${prefix}.${k}` : k))
  }
  return [prefix]
}

it('localizes the same event state without changing coordinates or scores', () => {
  const shot = guided(initial)
  const id = grade(shot, initial, 2, 'id')
  const en = grade(shot, initial, 2, 'en')
  expect(en.result).toEqual(id.result)
  expect(en.delta).toEqual(id.delta)
  expect(id.reason).toContain('Spin kanan')
  expect(en.reason).toContain('Right spin')
  expect(en.feedback).toContain('right of your guess')
  expect(grade(shot, initial, 4, 'en').feedback).toContain('left of your guess')
  expect(grade(shot, initial, en.result!, 'en').feedback).toContain('right on your mark')
  expect(question({ ...initial, mirror: true }, 'en')).toContain('left rail')
  expect(validationMessage('scratch', 'en')).toContain('cue ball')
  expect(grade({ ...shot, events: [] }, initial, 2, 'en').error).toContain('missed')
  expect(signed(0.125, 2, 'en')).toBe('+0.13')
  expect(format(-0.001, 2, 'en')).toBe('0.00')
  expect(format(1.5, 1, 'id')).toBe('1,5')
})

it('switches in memory even when storage is denied', () => {
  vi.stubGlobal('localStorage', {
    setItem() {
      throw Error('denied')
    },
  })
  try {
    setLocale('en')
    expect(getLocale()).toBe('en')
  } finally {
    setLocale('id')
    vi.unstubAllGlobals()
  }
})

it('keeps Indonesian and English translation catalogs in key parity', () => {
  expect(Object.keys(resources.id).sort()).toEqual(Object.keys(resources.en).sort())
  for (const ns of Object.keys(resources.en) as (keyof typeof resources.en)[]) {
    expect(leafKeys(resources.id[ns]), `namespace "${ns}"`).toEqual(leafKeys(resources.en[ns]))
  }
})
