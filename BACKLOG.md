# Product backlog

Physics Debug Mode, Shot Library, [Ghost Ball and the tangent line](README.md#ghost-ball-and-the-tangent-line), [Shot Sharing](README.md#share-a-shot), the [real-table validation toolkit](VALIDATION.md), the [Squirt & Swerve lab](README.md#squirt-and-swerve), [Video analysis](VIDEO.md) and [video-assisted validation](VIDEO-VALIDATION.md) are implemented. See [Repeat an experiment](README.md#repeat-an-experiment) and [Debug frames and CSV](PHYSICS.md#debug-frames-and-csv) for usage and data conventions. The next priority is to test the model against independent observations. Keep learner accuracy separate from model accuracy. New controls, explanations and accessible labels should ship in Indonesian and English.

## 1. Collect independent table measurements

- The [six protocols](VALIDATION.md#six-protocols), custom layouts, local journal, repeated-trial metrics and CSV export are available. Actual table measurements are pending.
- Run a pilot with straight stop shots to check scale, center uncertainty and launch reproducibility. Then measure draw, follow, cut throw and both directions of sidespin. Record mismatched and missing events alongside the paired sample counts.
- Reserve independent trials before calibrating. Freeze any proposed coefficient changes, compare against held-out shots and document assumptions, model versions and regressions before adoption.

## 2. Estimate launch speed from video

- The existing [review flow](VIDEO-VALIDATION.md) records one verified cue finish and the last three supporting marks. It leaves the launch speed as a manual input.
- Let the player choose a short interval immediately after the strike and before the first collision. Show the observed average speed and the uncertainty from position and timing separately. Explain why the average over that interval can differ from launch speed.
- Reject intervals spanning cuts, missing marks, occlusions or contact. Test against constant-speed tracks, sliding deceleration and deliberately mistimed synthetic clips. Require review before applying any estimate and keep the original inputs reproducible.
- Compare with independent speed readings before suggesting corrections. Preserve the assignment of calibration and holdout data.

## 3. Evaluate cue effects on the full table

The isolated `deflection-1` lesson demonstrates squirt and swerve with pivot length and elevation controls. The [model note](PHYSICS.md#squirt-and-swerve-lab) describes its limitations. Compare observed headings and lateral offsets with the lab at matched speeds, elevations and tip contacts. Use independent measurements to decide whether a new opt-in practice model is warranted. Preserve existing `planar-1` setups, predictions, links and journals. Verify level center hits, mirrored outcomes, contact order and pot clearance before considering any scored variants.
