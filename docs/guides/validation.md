# Real-table validation

[Panduan Bahasa Indonesia](validation.id.md)

Open **Free practice → Table validation → Record trial**. Start with **Straight stop**. Record the cue ball's resting center, then choose **Save & compare**. This measures agreement with a physical shot. Player guesses never enter the comparison.

A [trial from video](video-validation.md) adds one cue ball finish to the same journal. **Repeat manually** copies its inputs for a fresh strike and clears the video evidence and measured outcome.

## Before each series

- Measure ball centers in **cm** from the near-left corner of the playing area. X increases rightward to 127 and Y away from you to 254. Aim increases clockwise from +Y. Ball radius R is 2.8575 cm.
- Record the table, cue, balls, cloth and conditions. Use consistent descriptions across repeats. If filming, fix the camera overhead, check its timestamps and calibrate distances at ball-center height. Check known distances across the frame for distortion.
- Measure a stationary center several times. Use the spread and scale error to estimate a radial **Position uncertainty** in cm. This bound applies to each measured center. It does not include errors in aim, speed or spin.
- Decide the number of repeats and assign **Calibration** or **Holdout** before measuring. Use calibration shots to investigate changes. Keep independent holdout shots for a check after freezing the parameters.

## Six protocols

Copy the displayed starting layout. Coordinates below are rounded to 0.01 cm. Tip offsets are in ball radii, positive right and above center as seen by the shooter. The presets use sliding friction 0.20.

| Protocol | Cue center | 1 ball center | Aim | Launch m/s | Tip (X, Y) | What to measure |
| --- | --- | --- | --- | --- | --- | --- |
| Straight stop | (42, 169) | (71.50, 198.50) | 45° | 2.1 | (0, −0.1962) | Cue finish relative to contact |
| Straight draw | (42, 169) | (71.50, 198.50) | 45° | 2.1 | (0, −0.40) | Cue travel back from contact |
| Straight follow | (42, 169) | (71.50, 198.50) | 45° | 2.1 | (0, +0.08) | Cue travel forward or scratch |
| Cut throw | (64, 130) | (61.14, 172) | 0° | 1.0 | (0, 0) | Signed throw on a 30° cut |
| Cushion · Left spin | (80, 145) | (32, 40) | 60° | 1.0 | (−0.20, 0) | Right rail entry and rebound |
| Cushion · Right spin | (80, 145) | (32, 40) | 60° | 1.0 | (+0.20, 0) | Repeat with opposite spin |

Use **Current setup** for your own free-practice layout. Adjust launch speed and tip to match the strike. Launch speed is the cue ball's center speed immediately after the strike. Keep a separate note of estimated inputs.

## Record the shot

Enter only observed values. Leave unknowns blank. Use **Add contact** and count all events for both balls starting at 1, including pockets. If the second event is unmeasured, label the third event 3. Record the moving ball's center at a rail or pocket and the cue center at a ball collision. Enter final centers separately or mark **Pocketed**.

For pocket events the rail label identifies the first line the center crosses one radius inside the cushion. Several openings can share the same rail. If a corner crossing is ambiguous, omit that event and mark only the final **Pocketed** outcome. A pocketed ball cannot reappear later in the shot.

Under **Contact motion**, estimate velocities using short tracks immediately before and after impact. Divide displacement in meters by elapsed seconds. A long track can hide curvature.

- **Entry** uses the incoming ball's speed, incidence and Z spin. At a ball collision use the cue ball. Measure spin in RPM about the vertical axis, positive counterclockwise from above.
- **Incidence and rebound** run from 0° along the normal to 90° parallel to the tangent. The normal is perpendicular to the rail or along the line of centers. At the right rail, a horizontal path is 0°.
- **Throw** uses the line from cue center to 1 ball center at impact. Looking along it, measure the initial direction of the previously stationary 1 ball. Left is positive and right is negative. For a moving 1 ball use its velocity change. See [First contact geometry](../physics.md#first-contact-geometry).

## Read and repeat

**Error = measured − model.** A matching contact requires the same event at the same order. Matching describes the event category. Check speed, angle and spin errors separately. After a sequence disagreement, later contact errors stay blank. Completed shots still support independent finish comparisons. A matched pocket is a categorical outcome.

For a measured center with a prediction, the detail view places the measured cross at its center and the predicted green ring at the model offset. The cyan circle shows the uncertainty radius. The view scales to fit both the radius and offset. Use the cm values when comparing different shots.

Use **Repeat trial** for each fresh strike. The series summary groups identical setups, speed methods, protocol, model version, equipment, conditions and dataset. A manual repeat of a [video estimate](speed.md) keeps the effective launch as an editable input and starts a separate manual series. Each measurement point has its own counts. Report mismatches and unpaired readings alongside the sample size for each quantity.

- Position error is the distance from measured to predicted center. Compare mean distance, root mean square distance (RMSE), signed X/Y bias and the count within each trial's uncertainty radius, including the boundary.
- For motion readings, bias is the mean signed error. Mean absolute error (MAE) ignores sign. Missing values contribute to neither metric.

**Export CSV** downloads all valid trials in this browser, including equipment and cloth descriptions. Each observed contact or finish has one row. Positions use meters, position errors use cm and aim uses radians. The file records time in Unix milliseconds, speed in m/s, spin in RPM and contact angles in degrees. Blank fields represent missing or inapplicable values. Older model versions retain observations with prediction and error fields blank.

The [planar model](../physics.md) omits cue deflection, swerve, cushion deformation and detailed pocket jaws. Review launch variation and measurement limits before attributing a discrepancy to friction. Document proposed parameter changes, model versions and regressions across all six protocols before adopting a change.
