import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChartNoAxesCombined, Check, Trash2 } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import { railName } from '@/shared/format'
import type { Rail } from '@/physics/model'
import type { Mark } from '@/domain/measurement'
import type { Transport } from './transport'
import { RailReport } from '@/features/validation/rail-report'
import {
  measureRail,
  sides,
  type CueContact,
  type RailContext,
  type RailFrames,
  type RailReading,
} from '@/domain/rail'
import './rail.css'

export type RailDraft = {
  rail: Rail
  frame?: number
  frames?: RailFrames
  contacts: CueContact[]
}
export const initialRail: RailDraft = { rail: 'right', contacts: [] }
type Props = RailContext & {
  player: Transport
  marks: Mark[]
  canMark: boolean
  example: boolean
  top: () => void
  draft: RailDraft
  select: (value: RailDraft) => void
  locked?: RailReading
  lock: (value?: RailReading) => void
  firstContact?: number
}

export function RailPanel({
  player,
  marks,
  canMark,
  example,
  top,
  draft,
  select,
  locked,
  lock,
  firstContact,
  strikeFrame,
  fps,
  object,
  speed,
  uncertaintyCm,
}: Props) {
  const { t } = useTranslation('video', { keyPrefix: 'rail' })
  const locale = useLocale()
  const { rail, frame, contacts } = draft
  const [kind, setKind] = useState<CueContact['kind']>('ball')
  const [reviewed, review] = useState<RailReading>()
  const { frames, before, after } = useMemo(() => {
    const all = marks.flatMap((m) => ('position' in m ? [Math.round(m.time * fps)] : []))
    const before = all.filter((f) => frame !== undefined && f < frame)
    const after = all.filter((f) => frame !== undefined && f > frame)
    const frames: RailFrames | undefined =
      before.length >= 2 && after.length >= 2
        ? draft.frames?.every((f, i) => (i < 2 ? before : after).includes(f))
          ? draft.frames
          : [before.at(-2)!, before.at(-1)!, after[0], after[1]]
        : undefined
    return { frames, before, after }
  }, [draft.frames, frame, marks, fps])
  const result = useMemo(() => {
    if (frame === undefined || !frames) return
    if (firstContact !== undefined && firstContact !== Math.min(contacts[0]?.frame ?? frame, frame))
      return { ok: false, reason: 'speed' } as const
    return measureRail({
      marks,
      frame,
      rail,
      frames,
      contacts,
      strikeFrame,
      fps,
      object,
      speed,
      uncertaintyCm,
    })
  }, [
    frame,
    rail,
    frames,
    contacts,
    marks,
    strikeFrame,
    fps,
    object,
    speed,
    uncertaintyCm,
    firstContact,
  ])
  const ready = result?.ok ? result.reading : undefined
  const current = player.frame
  const seek = (f: number) => {
    player.seek(f)
    top()
  }
  const options = sides.map((side) => (
    <option key={side} value={side}>
      {railName(side, locale)}
    </option>
  ))
  const currentUsed = contacts.some((c) => c.frame === current)
  return (
    <details className="clip-rail">
      <summary>
        <ChartNoAxesCombined size={18} aria-hidden="true" />
        {t('title')}
        <b>{locked ? t('locked') : frame !== undefined ? 'F ' + frame : ''}</b>
      </summary>
      <div className="clip-trial">
        {locked ? (
          <>
            <RailReport reading={locked} diagram={false} />
            <button type="button" className="clip-alt" onClick={() => lock()}>
              {t('unlock')}
            </button>
          </>
        ) : (
          <>
            {example && <p>{t('sample')}</p>}
            <p>{t('choose')}</p>
            <div className="clip-row">
              <select
                aria-label={t('rail')}
                value={rail}
                onChange={(e) => select({ ...draft, rail: e.target.value as Rail })}
              >
                {options}
              </select>
              {frame === undefined ? (
                <button
                  type="button"
                  disabled={!canMark || current <= strikeFrame}
                  onClick={() => select({ ...draft, frame: current })}
                >
                  {t('mark')}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    aria-label={t('seek') + ' ' + frame}
                    onClick={() => seek(frame)}
                  >
                    F {frame}
                  </button>
                  <button
                    type="button"
                    aria-label={t('clear')}
                    onClick={() => select({ ...draft, frame: undefined, frames: undefined })}
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
            {frame !== undefined && (
              <>
                <p>{t('points')}</p>
                {frames ? (
                  <div className="rail-picks">
                    {frames.map((f, i) => {
                      const letter = 'ABCD'[i]
                      const label = (i < 2 ? t('entry') : t('exit')) + ' ' + letter
                      return (
                        <div key={i}>
                          <button
                            type="button"
                            aria-label={t('seek') + ' ' + letter + ' ' + f}
                            className="clip-alt"
                            onClick={() => seek(f)}
                          >
                            {letter}
                          </button>
                          <select
                            aria-label={label}
                            value={f}
                            onChange={(e) => {
                              const updated: RailFrames = [...frames]
                              updated[i] = Number(e.target.value)
                              select({ ...draft, frames: updated })
                            }}
                          >
                            {(i < 2 ? before : after).map((id) => (
                              <option key={id} value={id}>
                                F {id}
                              </option>
                            ))}
                          </select>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <b>
                    {t('entry')} · {Math.min(2, before.length)}/2 · {t('exit')} ·{' '}
                    {Math.min(2, after.length)}/2
                  </b>
                )}
                <details className="rail-contacts">
                  <summary>
                    {t('more')} ({contacts.length})
                  </summary>
                  <p>{t('order')}</p>
                  <div className="clip-row">
                    <select
                      aria-label={t('other')}
                      value={kind}
                      onChange={(e) => setKind(e.target.value as CueContact['kind'])}
                    >
                      <option value="ball">{t('ball')}</option>
                      {options}
                    </select>
                    <button
                      type="button"
                      disabled={!canMark || currentUsed || current === frame}
                      onClick={() => {
                        const updated = [...contacts, { frame: current, kind }].sort(
                          (a, b) => a.frame - b.frame,
                        )
                        select({ ...draft, contacts: updated })
                      }}
                    >
                      {t('add')} · F {current}
                    </button>
                  </div>
                  {contacts.map((c) => (
                    <div key={c.frame} className="clip-row">
                      <button type="button" onClick={() => seek(c.frame)}>
                        {c.kind === 'ball' ? t('ball') : railName(c.kind, locale)} · F {c.frame}
                      </button>
                      <button
                        type="button"
                        aria-label={t('remove') + ' ' + c.frame}
                        onClick={() =>
                          select({ ...draft, contacts: contacts.filter((v) => v !== c) })
                        }
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </details>
                {result && !result.ok && <p role="status">{t(result.reason)}</p>}
                {ready && (
                  <>
                    <RailReport reading={ready} diagram={false} />
                    <label className="clip-consent">
                      <input
                        type="checkbox"
                        checked={reviewed === ready}
                        onChange={(e) => review(e.target.checked ? ready : undefined)}
                      />
                      {t('confirm')}
                    </label>
                    <button
                      type="button"
                      className="primary"
                      disabled={reviewed !== ready || player.seeking || player.playing}
                      onClick={() => {
                        select({ ...draft, frames: ready.frames })
                        lock(ready)
                        review(undefined)
                      }}
                    >
                      <Check aria-hidden="true" />
                      {t('lock')}
                    </button>
                    <p>{t('pending')}</p>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </details>
  )
}

/** Jump targets only. Every center and the bounce still require a human mark. */
export function RailShortcuts({
  player,
  marks,
  frame,
}: {
  player: Transport
  marks: readonly Mark[]
  frame?: number
}) {
  const { t } = useTranslation('video', { keyPrefix: 'rail' })
  return (
    <div className="rail-shortcuts">
      {[30, 35, 36, 38, 43].map((f) => {
        const marked =
          f === 36 ? frame === f : marks.some((m) => 'position' in m && m.time === f / player.fps)
        return (
          <button
            type="button"
            key={f}
            aria-label={t('exampleFrame') + ' ' + f}
            data-marked={marked}
            aria-current={player.frame === f}
            onClick={() => player.seek(f)}
          >
            F {f}
          </button>
        )
      })}
    </div>
  )
}
