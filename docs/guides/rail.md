# Measure rail angles from video

[Panduan Bahasa Indonesia](rail.id.md)

## Try the right rail

1. Open **Free practice → Video analysis → Try rail bounce**. At frame 15, choose **Set strike frame**. Lock your prediction or choose **Continue without prediction**.
2. Open **Rail angles**. Set **Measured rail** to **Right rail**. Pause at frame 36, the closest frame to impact, and choose **Mark bounce**.
3. Tap the cue ball center at frames **30 and 35** on the way in, then **38 and 43** on the way out. If you have other marks, select these four in order. The bounce frame separates the two pairs.
4. Check that the ball stayed visible and bounced just once between the four marks. Confirm the contact order, choose **Lock angles**, then **Compare**.

## Why the rebound angle changes

Angles start at **0°** along the normal, the line perpendicular to the cushion. A larger angle means more travel along the rail. Check the direction label to see which way.

In the [sample](../../e2e/fixtures/README.md#right-cushion-with-left-sidespin), the cue ball approaches at **30°**. The model gives **36°** immediately after impact. Cloth friction then turns the path. The line joining the centers at frames 38 and 43 gives about **56°**.

The model samples positions two and seven frame intervals after the exact impact, giving about **58°**. Impact falls between frames 36 and 37, so rounding to frame 36 alone explains a difference of **−2°** (observed minus model). This synthetic clip checks the workflow. Physical validation requires independent recordings.

## Measure your own shot

- [Calibrate the table](video.md) with a fixed camera and the clip's constant frame rate. Pick one rebound on a solid cushion. Keep all four marks within 0.35 s of impact. Avoid cuts, occlusions, missing frames, pocket mouths and additional impacts.
- Under **Other cue ball contacts**, record each earlier collision involving the cue ball in order. Skip rail hits by the 1 ball. If you [estimated launch speed](speed.md), start the angle marks after that interval and check that the first contact agrees.
- Estimate **Position uncertainty** by marking a stationary center repeatedly. Wider spacing between marks reduces angular uncertainty but can include more curvature. The displayed ranges cover marking error only. Timing, calibration and model errors remain separate.

## Save and check the results

For a [journal trial](video-validation.md), select **Calibration** or **Holdout** before marking. Lock the angles, then mark the stationary cue ball on three later frames spanning at least 0.20 s. Choose **Review trial**, confirm rest and use **Save & compare**. The rebound and finish belong to one trial. The sample is for practice only.

Choose **Export CSV** in the video or journal. Both exports include the four centers, frame numbers, rail and contact order. For `rail_status=match`, compare `rail_exit_deg` with `rail_model_exit_deg`. Their difference is `rail_delta_exit_deg`. The instantaneous rebound appears separately as `rail_model_instant_exit_deg`. For matched rebounds, the table and CSV also report half-frame contact timing shifts (`−0.5` and `+0.5` frames) under `rail_timing_minus_half_*` and `rail_timing_plus_half_*` while keeping the nominal `0` offset fixed as the reported result. If the sequence, direction or time window prevents pairing, the unavailable angle differences stay blank.
