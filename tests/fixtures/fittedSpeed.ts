import { add, modelVersion, norm, sub, vec } from '../../src/physics/model'
import { straight } from '../../src/practice'
import type { Trial, VideoEvidence } from '../../src/validation/types'
import type { SpeedEvidence } from '../../src/video/speed'
import { speedMath } from '../../src/video/speedMath'

/** Three frame intervals of free travel followed by three checks at rest. */
export function fittedTrial(): Trial & { video: VideoEvidence & { speed: SpeedEvidence } } {
  const setup = straight('stop')
  const start = setup.cue
  const end = add(start, vec(Math.SQRT1_2, Math.SQRT1_2), 0.2)
  const fps = 30,
    strikeFrame = 15,
    endFrame = 18,
    uncertaintyCm = 1
  const { average, launch } = speedMath(
    norm(sub(end, start)),
    endFrame - strikeFrame,
    fps,
    uncertaintyCm,
    setup,
  )!
  const cueRest = vec(0.67, 1.94)
  return {
    id: 'fitted-1',
    dateMs: 123,
    modelVersion,
    protocol: 'custom',
    setup: { ...setup, speed: launch! },
    equipment: 'House cue',
    surface: 'Slow cloth',
    sample: 'holdout',
    uncertaintyCm,
    contacts: [],
    cueRest,
    video: {
      source: 'user_clip',
      clipId: 'c'.repeat(64),
      fps,
      strikeFrame,
      speed: {
        method: 'cloth-1',
        originalSpeed: setup.speed,
        start,
        end,
        endFrame,
        average,
        firstContactFrame: 20,
      },
      frames: [
        { frame: 60, position: vec(0.671, 1.94) },
        { frame: 63, position: vec(0.67, 1.941) },
        { frame: 66, position: cueRest },
      ],
    },
  }
}
