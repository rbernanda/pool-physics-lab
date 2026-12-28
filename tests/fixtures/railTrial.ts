import { modelVersion, vec } from '../../src/physics/model'
import { protocolSetup } from '../../src/validation/protocols'
import type { Trial, VideoEvidence } from '../../src/validation/types'
import { measureRail, type RailFrames, type RailReading } from '../../src/video/rail'

/** Rounded synthetic cue centers in meters around the right cushion.
 * The three later rest checks belong to the same strike. */
export function railTrial(): Trial & { video: VideoEvidence & { rail: RailReading } } {
  const setup = protocolSetup('left')
  const fps = 30,
    strikeFrame = 15,
    uncertaintyCm = 1
  const frames: RailFrames = [30, 35, 38, 43]
  const points = [vec(1.12, 1.635), vec(1.215, 1.689), vec(1.221, 1.722), vec(1.184, 1.776)]
  const result = measureRail({
    strikeFrame,
    fps,
    uncertaintyCm,
    object: setup.object,
    rail: 'right',
    frame: 36,
    frames,
    marks: frames.map((frame, i) => ({ time: frame / fps, position: points[i] })),
    contacts: [],
  })
  if (!result.ok) throw new Error(result.reason)
  const cueRest = vec(0.976, 2.186)
  return {
    id: 'rail-1',
    dateMs: 123,
    modelVersion,
    protocol: 'left',
    setup,
    equipment: 'House cue',
    surface: 'Slow cloth',
    sample: 'holdout',
    uncertaintyCm,
    contacts: [],
    cueRest,
    video: {
      source: 'user_clip',
      clipId: 'd'.repeat(64),
      fps,
      strikeFrame,
      rail: result.reading,
      frames: [
        { frame: 121, position: vec(0.975, 2.186) },
        { frame: 124, position: vec(0.976, 2.185) },
        { frame: 127, position: cueRest },
      ],
    },
  }
}
