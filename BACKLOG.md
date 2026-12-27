# Product backlog

The next priority is to make a real shot reproducible and measurable. Keep learner accuracy separate from model accuracy. New controls, explanations and accessible labels should ship in Indonesian and English.

## 1. Physics Debug Mode

A player validating a shot can see the state the solver used and compare it with a measurement.

- Offer an optional overlay with table coordinates (m), time (s), speed (m/s), spin on all three axes (RPM), and incoming and outgoing angles relative to the local contact normal.
- Step through strike, ball contacts, rail contacts, pockets and rest. Distinguish prescribed guided states and illustrative frames from free strikes.
- Export a CSV with model version, setup, coefficients, ball ID, event order, time, position, velocity, spin and contact frame. Include units, missing values and unresolved outcomes.
- Verify exports against the same event snapshots used for grading. Playback rate and interface language must leave the numeric data unchanged.

## 2. Shot Library

A player can repeat an experiment without rebuilding it from memory.

- Save named free setups locally, including positions, aim, power, tip offset, cloth, optional position target and model version.
- List, reopen, rename, duplicate and delete entries. Validate loaded data and handle disabled storage, corrupt rows and model-version changes.
- Verify a save/load round trip yields the same events under the same model. Loading or replaying a setup must never create a prediction attempt.

## 3. Real-table validation

- Define repeatable trials for stop, draw, follow, cut throw and both directions of sidespin into a cushion. Record equipment, surface, speed, tip contact, entry state where measurable, ordered contact coordinates and resting centers.
- Compare observed and simulated values in the same frame with units, sample sizes and measurement uncertainty. Track model error separately from player guesses.
- Reserve independent trials to check any proposed coefficient changes. Document model versions, assumptions and regressions before adopting new parameters.

## 4. Ghost Ball & Tangent Line

Extend the guided contact illustration to editable free shots.

- Toggle a ghost ball at first contact, line of centers, tangent and 90° marker. Explain how residual roll, draw and throw can change the actual path.
- Handle a miss, full hit and grazing contact. Test mirror symmetry and keep hidden prediction segments out of the overlay.

## 5. Shot Sharing

- Copy a versioned link containing only the reproducible setup and optional drill settings. Exclude local history, grades and personal information.
- Validate the payload, reject out-of-range input, explain unsupported versions and require an explicit shot to reveal any prediction.
- Verify the same link on mobile and desktop in both languages. Share against a user-accessible origin when available.

## 6. Squirt and swerve

Teach immediate cue deflection and subsequent curvature separately. Specify cue elevation, shaft assumptions and experimental references. Check left/right symmetry and the level center-hit limit before exposing the effects in scored drills.

## 7. Video analysis

Pause the player's own recording before impact. Calibrate the table plane, collect a drawn prediction, then compare against the observed trajectory. Include manual correction, uncertainty and explicit handling for cuts, occlusion and missing frames. Keep video local by default.
