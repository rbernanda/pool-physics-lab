# Product backlog

The next priority is **collecting independent real-table measurements**. Changes to physics coefficients depend on independent measurements.

Keep player prediction scores separate from model errors. Ship new controls, explanations and accessible labels in Indonesian and English. Verify both languages on desktop and phone.

## 1. Quantify contact timing sensitivity (±½ frame)

Completed. Matched video rail rebounds now evaluate `δ` in `−0.5, 0, +0.5` frames at `τ + (frame − H − δ) / fps` while keeping `δ = 0` as the nominal reported result, checking shifted windows independently, reproducing across journal reload, and exporting `rail_timing_minus_half_*` / `rail_timing_plus_half_*` columns in video and journal CSVs.

- [x] For a [matched rebound](physics.md#rail-angles-from-video), evaluate three possible video contact times. For marked frame `H` and offset `δ` in `−0.5, 0, +0.5` frames, sample each model center at `τ + (frame − H − δ) / fps`, where `τ` is the exact solver impact time. Keep the four measured centers, setup, rail, contact order and solver trajectory fixed.
- [x] Show the entry and exit angles and signed errors for each offset. Keep the original comparison at zero offset as the reported result. Explain timing separately from position uncertainty. Never select the smallest residual or count offsets as extra trials.
- [x] Check each shifted window for valid motion, direction and neighboring contacts. Explain unavailable comparisons and leave their values blank. A missing or mismatched contact cannot be rescued by shifting time.
- [x] Reproduce the comparison after [journal](guides/video-validation.md) reload and in both video and journal CSV exports. Preserve older entries and nominal CSV fields. Keep holdout results hidden until review is complete.
- [x] Test straight and turning paths, earlier and later contacts, multiple frame rates and invalid windows. In the [30 fps sample](guides/rail.md#why-the-rebound-angle-changes), reproduce about 56.1° observed versus 58.0° nominal and check the known +0.45 frame offset against the simulated centers. Use the sample only to test the method.

## 2. Collect independent table measurements

The [validation toolkit](guides/validation.md) is available. Real table measurements are pending.

- [ ] Run a straight stop pilot. Check scale across the table at ball-center height, repeat marks on a stationary ball and measure launch repeatability. Record actual FPS, camera angle, equipment, cloth and marking uncertainty. Decide the repeat counts and reserve holdout strikes before collecting results.
- [ ] Cross-check [video launch estimates](guides/speed.md) against an independent speed sensor on the same strikes. Report signed bias, mean absolute error and paired sample counts. Keep sensor readings separate from cloth-based estimates and exclude fitted frames from independent checks.
- [ ] Complete the [six protocols](guides/validation.md#six-protocols) with draw, follow, cut throw and both sidespin directions. Keep one journal trial per strike. Record missing events, contact order disagreements and scratches alongside usable pairs.

## 3. Evaluate calibration on held-out shots

- [x] Summarize repeated trials by setup, conditions, speed source, model version and dataset. Report finish errors in cm and angular errors in degrees with their own sample counts. Keep video angles measured over a time interval separate from instantaneous contact readings.
- [ ] Compare the current model and a candidate on identical inputs. Fit only on calibration shots, then freeze the parameters and evaluation criteria before opening the holdout results.
- [ ] Record the coefficients, assumptions, uncertainty, improvements and regressions across all six protocols. Repeat the deterministic physics and mirrored drill checks before adopting any change. Retain the current model if the evidence is inconclusive.

## 4. Evaluate cue effects on the full table

- [ ] Follow the [experimental check](physics.md#squirt-and-swerve-lab) for the isolated `deflection-1` lab. Measure the shaft's pivot length, then compare initial headings and lateral offsets at common distances for mirrored shots at matched speeds, elevations and tip contacts.
- [ ] Use independent measurements to decide whether to offer an optional full-table practice model. Preserve existing `planar-1` setups, predictions, links and journals. Verify level center hits, mirror symmetry, contact order and pot clearance before considering scored variants.

## Already available

- [Multi-rail prediction](../README.md#multi-rail-prediction), [position play](../README.md#position-play), [Ghost Ball and the tangent line](../README.md#ghost-ball-and-the-tangent-line) and the [Squirt & Swerve lab](../README.md#squirt-and-swerve).
- [Physics Debug Mode and CSV](physics.md#debug-frames-and-csv), [Shot Library](../README.md#repeat-an-experiment) and [Shot Sharing](../README.md#share-a-shot).
- [Real-table validation](guides/validation.md), [video analysis](guides/video.md), [video-assisted validation](guides/video-validation.md), [launch speed estimation](guides/speed.md) and [video rail angles](guides/rail.md).
