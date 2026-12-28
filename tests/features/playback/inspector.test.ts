import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Inspector } from '@/features/playback/inspector'
import type { Contact } from '@/physics/model'
import { contacts, guided, initial } from '@/domain/scenarios'
import { freeStart, practice, straight } from '@/domain/practice'

function inspect(event: Contact, ideal = false) {
  return renderToStaticMarkup(createElement(Inspector, { event, guided: ideal }))
}

it('uses the local cushion frame for spin labels and labels ideal stun separately', () => {
  const rightFirst = guided(initial)
  const farFirst = guided({ ...initial, index: 5 })
  expect(inspect(rightFirst.events[0], true)).toContain('stun ideal')
  expect(inspect(contacts(rightFirst)[0], true)).toContain('Spin reverse')
  expect(inspect(contacts(farFirst)[0], true)).toContain('Spin running')
})

it('explains real throw, residual spin and captured balls from free-shot events', () => {
  const cut = practice(freeStart())
  expect(inspect(cut.events[0])).toContain('Throw')
  expect(inspect(cut.events.find((e) => e.kind === 'pocket' && e.id === 'object')!)).toContain(
    'Bola 1 masuk lubang',
  )
  for (const kind of ['draw', 'follow'] as const) {
    const report = inspect(practice(straight(kind)).events[0])
    expect(report).toContain('Sisa ' + kind)
    expect(report).toContain('45,0°')
  }
})
