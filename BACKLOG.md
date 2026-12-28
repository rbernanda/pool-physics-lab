# Product backlog

Physics Debug Mode, Shot Library, [Ghost Ball and the tangent line](README.md#ghost-ball-and-the-tangent-line), [Shot Sharing](README.md#share-a-shot), the [real-table validation toolkit](VALIDATION.md), the [Squirt & Swerve lab](README.md#squirt-and-swerve), [video analysis](VIDEO.md), [video-assisted validation](VIDEO-VALIDATION.md), [launch speed estimation](SPEED.md) and [video rail angles](RAIL.md) are implemented. See [Repeat an experiment](README.md#repeat-an-experiment) and [Debug frames and CSV](PHYSICS.md#debug-frames-and-csv) for usage and data conventions. The next priority is to test the model against independent observations. Keep learner accuracy separate from model accuracy. New controls, explanations and accessible labels should ship in Indonesian and English.

## 1. Collect independent table measurements

- The [six protocols](VALIDATION.md#six-protocols), custom layouts, local journal, repeated-trial metrics and CSV export are available. Actual table measurements are pending.
- Run a pilot with straight stop shots to check scale, center uncertainty and launch reproducibility. Then measure draw, follow, cut throw and both directions of sidespin. Record mismatched and missing events alongside the paired sample counts.
- Reserve independent trials before calibrating. Freeze any proposed coefficient changes, compare against held-out shots and document assumptions, model versions and regressions before adoption.
- Cross-check video launch estimates against an independent speed sensor. Record actual FPS, camera angle and marking uncertainty. Separate speed estimates that use the cloth model from independently measured inputs.

## 2. Quantify contact timing sensitivity

- For a reviewed rebound, compare the model at the selected contact time and at offsets of half a frame on either side. Keep the observed centers, rail, setup and contact order fixed. Show the separate effect of timing alongside position sensitivity.
- Preserve the original comparison. Flag unavailable windows and neighboring contacts. Avoid choosing the offset that minimizes error on holdout clips.
- Test a constant heading, a turning rebound, both signs of contact rounding and multiple frame rates. In the [rail example](RAIL.md), check how much of the approximately 2° difference is explained by the 30 fps time grid.

## 3. Evaluate cue effects on the full table

The isolated `deflection-1` lesson demonstrates squirt and swerve with pivot length and elevation controls. The [model note](PHYSICS.md#squirt-and-swerve-lab) describes its limitations. Compare observed headings and lateral offsets with the lab at matched speeds, elevations and tip contacts. Use independent measurements to decide whether a new opt-in practice model is warranted. Preserve existing `planar-1` setups, predictions, links and journals. Verify level center hits, mirrored outcomes, contact order and pot clearance before considering any scored variants.
