import { describe, expect, it } from 'vitest'
import { vec } from '@/physics/model'
import { drillById, initialShotForStep, isMultiDrill } from '@/domain/curriculum'
import { runMultiShot } from '@/domain/multi-shot'
import { shotCsvMulti, traceMulti } from '@/features/debug/telemetry'

describe('planar-2 multi-ball debug telemetry and CSV', () => {
  it('traces all frames and exports deterministic N-ball CSV rows', () => {
    const drill = drillById('shape-right-side')!
    expect(isMultiDrill(drill)).toBe(true)
    if (!isMultiDrill(drill)) return

    const shotInput = { ...initialShotForStep(drill.steps[0], drill.setup), tip: vec(0, -0.25) }
    const outcome = runMultiShot(drill.setup, shotInput)
    const rows = traceMulti(outcome.result)

    expect(rows[0].phase).toBe('strike')
    expect(rows.at(-1)?.phase).toBe('rest')
    expect(rows.some((r) => r.phase === 'before' && r.event?.kind === 'ball')).toBe(true)

    const csv = shotCsvMulti(outcome.result, {
      setup: drill.setup,
      shotInput,
      drillId: drill.id,
    })
    const lines = csv.trim().split('\r\n')
    // 1 header + 3 balls per frame
    expect(lines).toHaveLength(1 + outcome.result.frames.length * 3)
    expect(lines[0]).toContain('model_version')
    expect(lines[0]).toContain('table_preset')
    expect(lines[1]).toContain('planar-2')
    expect(lines[1]).toContain('9ft-club')
    expect(csv).toContain('cuex1')
  })
})
