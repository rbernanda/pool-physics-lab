# Validate a shot from video

[Panduan Bahasa Indonesia](video-validation.id.md)

Record one real shot per file. Fix the camera overhead, keep all four corners in view and film until the cue ball has clearly stopped. The built-in sample is ineligible for the journal.

## Prepare the trial

Open **Free practice → Video analysis → Choose video**. During calibration, set **Clip purpose**. The default **Analysis only** leaves the journal unchanged. Use **Calibration** to investigate model settings. Reserve fresh **Holdout** shots for testing after you freeze those settings.

Confirm the shot is real. Enter the equipment and cloth conditions. Follow the [video guide](video.md) to check scale, match the clip FPS and reproduce the launch. At tip contact, choose **Set strike frame** to lock the setup. Draw and lock your prediction or skip it.

Use an independent speed reading when available. You can also [estimate launch speed](speed.md) before checking rest. If applied, the journal stores two extra positions, the average and original speeds, the selected end frame and any first contact limit. The three rest marks must come later. Keep a first contact limit at or before the first rest mark. The selected dataset stays unchanged. Both exports identify the speed source with `speed_method=manual` or `speed_method=cloth-1`.

To include a [rail measurement](rail.md), lock it after any speed estimate. The three rest marks must follow all four angle marks. The journal stores these observed centers and the earlier cue contact sequence with the same trial. Its CSV uses the `rail_` columns for angle evidence and comparison status. Both bundled clips are excluded from the journal.

## Check the resting center

Estimate **Position uncertainty** by marking a stationary ball repeatedly. Once the cue ball stops, pause and tap its center on three frames. At 30 fps, frames 90, 93 and 96 span 0.20 s.

- The last three marks must follow the strike and precede the first camera cut. After an occlusion or missing frame, mark three fresh positions.
- The marks must span at least 0.20 s. The distance between every pair must fit within your uncertainty radius.
- Choose **Review trial**. Use the frame buttons to review all three and check for slow drift. Confirm rest yourself. The journal uses the final mark.

## Save and interpret

**Save & compare** records one local trial before revealing model errors. The app stores the cue finish and supporting frame data. Instantaneous contact readings and the 1 ball finish stay blank. The player marks the centers. The app leaves the physics coefficients unchanged.

**Compare without saving** reveals the errors and ends the option to save this trial in this session. Exclude previously reviewed shots from independent tests.

Video errors compare positions at matching times. **Open journal** or **Table validation → Results** compares resting centers. Choose **Export CSV** there for the journal.

The journal CSV uses `source=user_clip` for video reviews and `source=manual` for a manual entry. A video review produces one `cueRest` row. It includes the three supporting frame numbers and positions in meters, FPS, strike and finish times in clip seconds, and uncertainty in cm. An exact match to one of the six standard setups gets its protocol name. Other shots use **Current setup**. Use the video CSV for the full time series.

Video and filename stay out of the journal. Use HTTPS or localhost for the local file check. The app reads the file in 4 MiB chunks and derives an ID using Web Crypto. Renaming a clip preserves its ID. The journal stores the ID locally and omits it from the CSV. Duplicate checks cover the same file within the current journal. Count each strike once, even across edits or devices. See the [field protocol](validation.md) for repeat measurements.
