# Product backlog

Physics Debug Mode, Shot Library, [Ghost Ball and the tangent line](README.md#ghost-ball-and-the-tangent-line) and [Shot Sharing](README.md#share-a-shot) are implemented. See [Repeat an experiment](README.md#repeat-an-experiment) and [Debug frames and CSV](PHYSICS.md#debug-frames-and-csv) for usage and data conventions. The next priority is to test the model against independent observations. Keep learner accuracy separate from model accuracy. New controls, explanations and accessible labels should ship in Indonesian and English.

## 1. Real-table validation

- Define repeatable trials for stop, draw, follow, cut throw and both directions of sidespin into a cushion. Record equipment, surface, speed, tip contact, entry state where measurable, ordered contact coordinates and resting centers.
- Compare observed and simulated values in the same frame with units, sample sizes and measurement uncertainty. Track model error separately from player guesses.
- Reserve independent trials to check any proposed coefficient changes. Document model versions, assumptions and regressions before adopting new parameters.

## 2. Squirt and swerve

Teach immediate cue deflection and subsequent curvature separately. Specify cue elevation, shaft assumptions and experimental references. Check left/right symmetry and the level center-hit limit before exposing the effects in scored drills.

## 3. Video analysis

Pause the player's own recording before impact. Calibrate the table plane, collect a drawn prediction, then compare against the observed trajectory. Include manual correction, uncertainty and explicit handling for cuts, occlusion and missing frames. Keep video local by default.
