# Product backlog

Physics Debug Mode, Shot Library, [Ghost Ball and the tangent line](README.md#ghost-ball-and-the-tangent-line), [Shot Sharing](README.md#share-a-shot), the [real-table validation toolkit](VALIDATION.md), the [Squirt & Swerve lab](README.md#squirt-and-swerve) and [Video analysis](VIDEO.md) are implemented. See [Repeat an experiment](README.md#repeat-an-experiment) and [Debug frames and CSV](PHYSICS.md#debug-frames-and-csv) for usage and data conventions. The next priority is to test the model against independent observations. Keep learner accuracy separate from model accuracy. New controls, explanations and accessible labels should ship in Indonesian and English.

## 1. Collect independent table measurements

- The [six protocols](VALIDATION.md#six-protocols), custom layouts, local journal, repeated-trial metrics and CSV export are available. Actual table measurements are pending.
- Run a pilot with straight stop shots to check scale, center uncertainty and launch reproducibility. Then measure draw, follow, cut throw and both directions of sidespin. Record mismatched and missing events alongside the paired sample counts.
- Reserve independent trials before calibrating. Freeze any proposed coefficient changes, compare against held-out shots and document assumptions, model versions and regressions before adoption.

## 2. Bring reviewed video observations into table validation

- The [video lab](VIDEO.md) supports a fixed camera, four-point calibration, scale checks, prediction, manual cue ball tracking, uncertainty and CSV. Its bundled clip checks the workflow with simulated motion. The lab currently keeps no journal entries.
- Let the user identify a resting center, check a few neighboring frames and review the resulting trial before saving. Carry over setup, origin, frame rate and marking uncertainty. Keep unknown outcomes blank. Leave all media and filenames out of storage.
- Exclude the bundled example from physical trials. For a personal clip, record the source and the calibration or holdout choice before showing model errors. Count each strike once and keep the contributing frame count separate. Test that a cut, an occlusion or a missing frame cannot become a measured endpoint.

## 3. Evaluate cue effects on the full table

The isolated `deflection-1` lesson demonstrates squirt and swerve with pivot length and elevation controls. The [model note](PHYSICS.md#squirt-and-swerve-lab) describes its limitations. Compare observed headings and lateral offsets with the lab at matched speeds, elevations and tip contacts. Use independent measurements to decide whether a new opt-in practice model is warranted. Preserve existing `planar-1` setups, predictions, links and journals. Verify level center hits, mirrored outcomes, contact order and pot clearance before considering any scored variants.
