# Product backlog

Physics Debug Mode and Shot Library are implemented. See [Repeat an experiment](README.md#repeat-an-experiment) and [Debug frames and CSV](PHYSICS.md#debug-frames-and-csv) for usage and data conventions. The next priority is to test the model against independent observations. Keep learner accuracy separate from model accuracy. New controls, explanations and accessible labels should ship in Indonesian and English.

## 1. Real-table validation

- Define repeatable trials for stop, draw, follow, cut throw and both directions of sidespin into a cushion. Record equipment, surface, speed, tip contact, entry state where measurable, ordered contact coordinates and resting centers.
- Compare observed and simulated values in the same frame with units, sample sizes and measurement uncertainty. Track model error separately from player guesses.
- Reserve independent trials to check any proposed coefficient changes. Document model versions, assumptions and regressions before adopting new parameters.

## 2. Ghost Ball & Tangent Line

Extend the guided contact illustration to editable free shots.

- Toggle a ghost ball at first contact, line of centers, tangent and 90° marker. Explain how residual roll, draw and throw can change the actual path.
- Handle a miss, full hit and grazing contact. Test mirror symmetry and keep hidden prediction segments out of the overlay.

## 3. Shot Sharing

- Copy a versioned link containing only the reproducible setup and optional drill settings. Exclude local history, grades and personal information.
- Validate the payload, reject out-of-range input, explain unsupported versions and require an explicit shot to reveal any prediction.
- Verify the same link on mobile and desktop in both languages. Share against a user-accessible origin when available.

## 4. Squirt and swerve

Teach immediate cue deflection and subsequent curvature separately. Specify cue elevation, shaft assumptions and experimental references. Check left/right symmetry and the level center-hit limit before exposing the effects in scored drills.

## 5. Video analysis

Pause the player's own recording before impact. Calibrate the table plane, collect a drawn prediction, then compare against the observed trajectory. Include manual correction, uncertainty and explicit handling for cuts, occlusion and missing frames. Keep video local by default.
