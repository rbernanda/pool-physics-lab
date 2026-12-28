# Product backlog

Physics Debug Mode, Shot Library, [Ghost Ball and the tangent line](README.md#ghost-ball-and-the-tangent-line), [Shot Sharing](README.md#share-a-shot) and the [real-table validation toolkit](VALIDATION.md) are implemented. See [Repeat an experiment](README.md#repeat-an-experiment) and [Debug frames and CSV](PHYSICS.md#debug-frames-and-csv) for usage and data conventions. The next priority is to test the model against independent observations. Keep learner accuracy separate from model accuracy. New controls, explanations and accessible labels should ship in Indonesian and English.

## 1. Collect independent table measurements

- The [six protocols](VALIDATION.md#six-protocols), custom layouts, local journal, repeated-trial metrics and CSV export are available. Actual table measurements are pending.
- Run a pilot with straight stop shots to check scale, center uncertainty and launch reproducibility. Then measure draw, follow, cut throw and both directions of sidespin. Record mismatched and missing events alongside the paired sample counts.
- Reserve independent trials before calibrating. Freeze any proposed coefficient changes, compare against held-out shots and document assumptions, model versions and regressions before adoption.

## 2. Squirt and swerve

Teach immediate cue deflection and subsequent curvature separately. Specify cue elevation, shaft assumptions and experimental references. Check left/right symmetry and the level center-hit limit before exposing the effects in scored drills.

## 3. Video analysis

Pause the player's own recording before impact. Calibrate the table plane, collect a drawn prediction, then compare against the observed trajectory. Include manual correction, uncertainty and explicit handling for cuts, occlusion and missing frames. Keep video local by default.
