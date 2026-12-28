# Video analysis

[Panduan Bahasa Indonesia](video.id.md)

Open **Free practice → Video analysis** to compare marked cue ball centers with your drawn prediction and the [practice simulation](../physics.md). Your clip stays on your device. Choose **Export CSV** before closing the lab or changing videos. Both actions discard the session. Trials saved to the local journal remain available.

To record an observed finish in the journal, use [video-assisted validation](video-validation.md). Choose a dataset before setting the strike.

## Try the sample

Choose **Try sample video**. The straight stop shot opens calibrated at frame 15, the strike at 0.500 s. Choose **Set strike frame**, draw from the white ball toward the 1 ball and choose **Lock prediction**. Mark the white ball's center at frames 15, 18 and 24, then choose **Compare**.

The expected centers in cm are approximately (42.00, 169.00), (56.17, 183.17) and (67.49, 194.49). The [synthetic clip](../../e2e/fixtures/README.md) uses the same solver as the comparison. It checks calibration, timing and marking. Physical accuracy requires independent observations.

## Measure a real shot

1. **Record one shot.** Fix the camera overhead with all four corners visible. Keep framing and zoom constant. Match the starting centers, aim, launch speed, tip and cloth in **Free practice**. Open **Video analysis → Choose video**.
2. **Calibrate.** Pause and tap the intersections of the cushion lines in order from the shooter's viewpoint. Start near left, then near right, far right and far left. The four points map the image to a 127 × 254 cm plane. Use **Check scale** on two known points on the cloth at several locations. One diamond interval along a cushion spans 31.75 cm. Use **Recalibrate** if distances disagree. Lens distortion and parallax from ball height can still bias the result. Expand **Simulation setup** to fine-tune the shot. Recalibrating restores the original positions and aim.
3. **Set the clock.** Match **Clip FPS** to the encoded frame rate. Step to cue tip contact and choose **Set strike frame**. Elapsed time is the frame difference divided by FPS. Playback speed leaves this calculation unchanged. Variable frame rates and retimed slow motion can invalidate timing. At 30 fps a ball traveling at 2 m/s moves about 6.7 cm per frame.
4. **Predict.** On the frozen frame, drag or tap at least two distinct points along your expected path. Choose **Lock prediction** or **Continue without prediction**.
5. **Mark.** Pause and tap the cue ball center. Tap again on the same frame to correct it. Use **Occluded** or **Missing frame** to break the trace. **Camera cut** ends comparisons from that frame onward. Start a new session for another camera angle.

To [estimate launch speed](speed.md), mark the strike and a later center before first contact. Review **Launch speed** before comparing. Applying the estimate excludes that entire interval from model statistics. The video CSV labels these rows with `speed_fit_interval=1` and retains the individual errors. The prediction was already locked and keeps its original sample.

For one [rail rebound](rail.md), choose the contact frame and rail, then lock two incoming and two outgoing centers before comparing. **Try rail bounce** opens a separate synthetic clip with shortcuts for all five frames. Changing the marks through the last selected frame, the speed input or position uncertainty releases the lock. Review the angles again after changes.

## Interpret the errors

**Model** compares each center at the same elapsed time. **Prediction** measures the shortest distance to your drawn line segments, ignoring timing. A low drawing error can coexist with a large speed error.

Estimate **Position uncertainty** in cm by repeatedly marking a stationary center. **In bounds** counts distances within that radius, including the boundary. Treat calibration and timing uncertainty separately. Mean and root mean square error (RMSE) use each comparison's paired frames. Gaps and unavailable comparisons leave errors blank. CSV positions use meters and errors use cm. Signed differences are observed minus comparison, positive right and away from the shooter.

The CSV records `clip_source` as `synthetic_sample` for the bundled example or `user_clip` for a file you selected. Either can contain simulated data. The file name stays private. The first data row also holds the drawing as ordered `x y` pairs separated by vertical bars. The `model_status` column identifies paired observations, gaps, cuts and unavailable comparisons. Positions marked before adding an earlier cut remain in the export with `camera_cut`. Ignore those positions because the calibration may no longer apply.

For [independent validation](validation.md), reserve fresh shots before tuning parameters. Keep parameters fixed for those shots and report the number of strikes separately from the number of marked frames.
