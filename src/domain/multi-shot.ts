import { launch, type Rail } from '@/physics/model'
import {
  ballById,
  multiBall,
  withBallId,
  type BallId,
  type MultiBall,
  type MultiResult,
} from '@/physics/multi-model'
import { simulateMulti } from '@/physics/multi-simulate'
import {
  classifyPocket,
  legalMultiSetup,
  setupModel,
  type MultiShotInput,
  type PocketId,
  type TableSetup,
} from './multi-setup'

export type PottedBall = {
  id: BallId
  pocket: PocketId
  time: number
}

export type MultiShotOutcome = {
  result: MultiResult
  status: MultiResult['status']
  potted: PottedBall[]
  scratched: boolean
  firstHit: BallId | null
  cueRailsBeforeHit: Rail[]
  cueRailsAfterHit: Rail[]
  objectRailsBeforePot: Partial<Record<BallId, Rail[]>>
  blockerContacts: BallId[]
  nextSetup: TableSetup
}

export type ShotSequenceResult = {
  shots: MultiShotOutcome[]
  finalSetup: TableSetup
  completed: boolean
  stoppedAt: number | null
  scratched: boolean
}

export function runMultiShot(setup: TableSetup, shot: MultiShotInput): MultiShotOutcome {
  if (!legalMultiSetup(setup, shot)) throw new RangeError('Invalid multi-ball shot setup')
  const m = setupModel(setup)
  const initialBalls: MultiBall[] = setup.balls.map((spec) =>
    spec.role === 'cue'
      ? withBallId(spec.id, launch(spec.p, shot.angle, shot.speed, shot.tip))
      : multiBall(spec.id, spec.p),
  )

  const result = simulateMulti(initialBalls, m)
  const blockerIds = new Set(setup.balls.filter((b) => b.role === 'blocker').map((b) => b.id))
  const blockerContactSet = new Set<BallId>()
  const potted: PottedBall[] = []
  const pottedIds = new Set<BallId>()
  const cueRailsBeforeHit: Rail[] = []
  const cueRailsAfterHit: Rail[] = []
  const objectRails = new Map<BallId, Rail[]>()
  const lastObjectRail = new Map<BallId, { rail: Rail; time: number }>()
  let scratched = false
  let firstHit: BallId | null = null
  let lastCueRail: { rail: Rail; time: number } | undefined

  for (const event of result.events) {
    if (event.kind === 'ball') {
      if (firstHit === null && (event.a === 'cue' || event.b === 'cue')) {
        firstHit = event.a === 'cue' ? event.b : event.a
      }
      if (blockerIds.has(event.a)) blockerContactSet.add(event.a)
      if (blockerIds.has(event.b)) blockerContactSet.add(event.b)
      continue
    }

    if (event.kind === 'pocket') {
      const beforeBall = ballById(event.before, event.id)
      if (event.id === 'cue') {
        scratched = true
      } else if (beforeBall) {
        pottedIds.add(event.id)
        potted.push({
          id: event.id,
          pocket: classifyPocket(beforeBall.p, event.rail, m),
          time: event.before.time,
        })
      }
      continue
    }

    if (event.id === 'cue') {
      const duplicate =
        lastCueRail &&
        lastCueRail.rail === event.rail &&
        event.before.time - lastCueRail.time <= m.epsilon
      if (!duplicate) {
        if (firstHit === null) cueRailsBeforeHit.push(event.rail)
        else cueRailsAfterHit.push(event.rail)
        lastCueRail = { rail: event.rail, time: event.before.time }
      }
    } else if (!pottedIds.has(event.id)) {
      const prev = lastObjectRail.get(event.id)
      const duplicate =
        prev && prev.rail === event.rail && event.before.time - prev.time <= m.epsilon
      if (!duplicate) {
        const list = objectRails.get(event.id) ?? []
        list.push(event.rail)
        objectRails.set(event.id, list)
        lastObjectRail.set(event.id, { rail: event.rail, time: event.before.time })
      }
    }
  }

  const objectRailsBeforePot: Partial<Record<BallId, Rail[]>> = {}
  for (const [id, rails] of objectRails) objectRailsBeforePot[id] = rails

  const finalFrame = result.frames.at(-1)!
  const survivingBalls = setup.balls.flatMap((spec) => {
    const finalBall = ballById(finalFrame, spec.id)
    if (!finalBall || finalBall.gone) return []
    return [{ ...spec, p: { ...finalBall.p } }]
  })

  const nextSetup: TableSetup = {
    preset: setup.preset,
    balls: survivingBalls,
    ...(setup.overrides ? { overrides: { ...setup.overrides } } : {}),
  }

  return {
    result,
    status: result.status,
    potted,
    scratched,
    firstHit,
    cueRailsBeforeHit,
    cueRailsAfterHit,
    objectRailsBeforePot,
    blockerContacts: [...blockerContactSet],
    nextSetup,
  }
}

/** Run consecutive shots from a starting layout, stopping on scratch, invalid state, or non-rest. */
export function runShotSequence(
  initialSetup: TableSetup,
  shots: readonly MultiShotInput[],
): ShotSequenceResult {
  const outcomes: MultiShotOutcome[] = []
  let current = initialSetup

  for (let i = 0; i < shots.length; i++) {
    if (!legalMultiSetup(current, shots[i])) {
      return {
        shots: outcomes,
        finalSetup: current,
        completed: false,
        stoppedAt: i,
        scratched: false,
      }
    }
    const outcome = runMultiShot(current, shots[i])
    outcomes.push(outcome)
    current = outcome.nextSetup
    if (outcome.status !== 'rest' || outcome.scratched) {
      return {
        shots: outcomes,
        finalSetup: current,
        completed: false,
        stoppedAt: i,
        scratched: outcome.scratched,
      }
    }
  }

  return {
    shots: outcomes,
    finalSetup: current,
    completed: true,
    stoppedAt: null,
    scratched: false,
  }
}
