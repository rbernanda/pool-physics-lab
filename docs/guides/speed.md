# Estimate launch speed from video

[Panduan Bahasa Indonesia](speed.id.md)

## Try the straight stop shot

1. Open **Free practice → Video analysis → Try sample video**. At frame 15 choose **Set strike frame**. Draw and lock your prediction or choose **Continue without prediction**.
2. In **Mark**, tap the cue ball center at frame 15. Advance to frame 18 and mark it again. Expand **Launch speed** and choose 18 as the **End frame**. The start stays at the strike.
3. Step through the interval. Confirm that the cue ball travels straight and remains visible, with no cut, missing frame or contact. To exclude the first collision with a ball, rail or pocket, go to that frame and mark **First contact**. The end frame must come earlier.
4. After review, choose **Apply estimate** to use the estimated launch speed. Otherwise the original speed stays in effect. **Restore speed** brings it back.

## Read the estimate

At 30 fps, three frame intervals take 0.10 s. The [sample centers](../../e2e/fixtures/README.md) are about 20 cm apart, giving an **average speed** near 2.0 m/s. To estimate **launch speed**, the app finds the initial speed that reproduces that distance in `planar-1` with the selected tip offset and cloth friction. The sample was generated at 2.1 m/s. It checks the workflow only.

## Use a real recording

Follow the [calibration guide](video.md). Use a fixed camera and constant frame rate. Allow at least two frame intervals and at most 0.25 s. The average speed range allows ±2r in distance for a marking radius r at each endpoint, and ±1/FPS seconds in duration for half a frame at each endpoint. These bounds exclude calibration bias and model error. They carry no statistical confidence level.

For [journal trials](video-validation.md), choose **Calibration** or **Holdout** before marking. Prefer an independent speed reading. If you fit speed from video, exclude the fitted frames from independent accuracy checks.

## Check the sources of error

Suppose the marks are 20 cm apart at 30 fps with 1 cm of position uncertainty per mark. At three frame intervals the average is 2.0 m/s. Position alone allows 1.8–2.2 m/s. Timing alone allows 1.5–3.0 m/s. Try moving the end mark one frame later while staying before contact. A longer interval reduces sensitivity to a one-frame error. Changing the FPS or the strike frame to get a better agreement would bias the comparison.

Editing an interval mark or changing position uncertainty restores the manual input. Later marks leave an applied estimate in effect. With the sample, mark frame 24 and choose **Compare**. That later observation contributes to the model statistics. The earlier fitting frames remain visible in the frame log and contribute to the locked drawing score.

## Reproduce an estimate

The video CSV flags fitted frames with `speed_fit_interval=1`. Both the video and journal CSVs store `speed_method` (`manual` or `cloth-1`) and the effective `start_speed_m_s`. A fit also includes `original_speed_m_s`, both endpoint centers in meters, `speed_end_frame`, `average_speed_m_s` and the optional `first_contact_frame`. Reconstruct the start index from `start_s × fps` rounded to the nearest integer in the video export or use `strike_frame` in the journal. See the [equations and assumptions](../physics.md#launch-speed-from-video).
