# Straight stop fixture

`straight-stop.webm` is an original synthetic clip for calibration, playback and comparison tests. A fixed overhead camera shows a 127 × 254 cm playing surface. The clip contains 68 silent 480 × 800 frames encoded at 30 fps in VP8. The top rail displays the zero-based frame index and time in seconds. The app uses [the H.264 version](../../public/straight-stop.mp4) when the browser supports it and falls back to the VP8 version.

## Calibration

Use the crosshair centers inside the corner pockets. Normalized coordinates run from the top left of the whole frame.

| Point | Pixels (u, v) | Normalized (u, v) |
| --- | --- | --- |
| Near left | 60, 760 | 0.125, 0.950 |
| Near right | 420, 760 | 0.875, 0.950 |
| Far right | 420, 40 | 0.875, 0.050 |
| Far left | 60, 40 | 0.125, 0.050 |

The four small check rings lie at u = 60 or 420 and v = 220 or 580. Each horizontal or vertical pair spans 127 cm. The two center spots at (240, 220) and (240, 580) are also 127 cm apart.

## Timing and expected centers

Select **Lurus · Stop** or **Straight · Stop** and set the strike to frame 15 at 0.500 s. The balls collide at about 0.688 s. The 1 ball enters the far-right pocket at about 1.262 s. The last second shows the resting cue ball.

| Frame | Clip time (s) | Cue center (cm) | Normalized image center |
| ---: | ---: | --- | --- |
| 15 | 0.500 | 42.000, 169.000 | 0.373031, 0.351181 |
| 18 | 0.600 | 56.170, 183.170 | 0.456713, 0.300972 |
| 21 | 0.700 | 67.485, 194.485 | 0.523531, 0.260881 |
| 24 | 0.800 | 67.493, 194.493 | 0.523580, 0.260852 |

## Generation and limits

The generator used `practice(straight('stop'))` from `src/practice.ts` with model `planar-1`. For frame i, it read `sample(shot, Math.max(0, i / 30 - 0.5))` from `src/playback.ts`. Centers in meters mapped to pixels with u = 60 + 360x/1.27 and v = 760 − 720y/2.54. Each visible ball had an 8.1 px radius. The program drew the geometry at four times the output resolution, downsampled each frame and used FFmpeg with libvpx, YUV420P, CRF 8 and a 15-frame keyframe interval.

One source pixel corresponds to about 0.353 cm. Rendering, compression, pointer precision and millisecond timestamps introduce uncertainty. The fixture checks software consistency only. Physical model accuracy requires independent table observations.

## Checking the encoded frames

For each encoding, check that all 68 presentation timestamps are within 0.51 ms of `i / 30`. Decode to RGB24 and examine the 125 × 125 pixel region starting at (155, 180). Select pixels whose three channels all exceed 195. Take the largest four-connected region to exclude the white number patch on the 1 ball. Compare the mean of its pixel centers with the projected cue center above. With FFmpeg decoding, the maximum separation was 0.470 pixels for MP4 and 0.381 pixels for WebM. This check is specific to the colors and geometry of this clip. In the app the player marks centers manually.

## Journal UI fixture

`review-test.webm` is an independent synthetic 480 × 800 VP8 clip with 60 frames at 30 fps. The test table uses the same corner coordinates. A white dot moves from (180, 280) at frame 15 to (252, 208) at frame 24 and stays there. The browser tests exercise user confirmation, storage, deduplication and export only in isolated Playwright contexts. The clip is a UI test input and stays out of the production build. Never use its readings as real-table observations.

## Launch speed check

To check [launch speed](../../SPEED.md) on the encoded sample, take the centroid of the white region above at frames 15 through 21. Use the sample corners and `straight('stop')`, a 1 cm marking radius, 30 fps and strike frame 15. Pass the measured centers through each end frame to `measureSpeed` without supplying a contact cutoff. Rounded results in m/s from the two encodings are below.

| End frame | MP4 average | MP4 launch | WebM average | WebM launch |
| ---: | ---: | ---: | ---: | ---: |
| 17 | 2.0397 | 2.1031 | 2.0412 | 2.1045 |
| 18 | 2.0060 | 2.1020 | 2.0034 | 2.0995 |
| 19 | 1.9712 | 2.1000 | 1.9732 | 2.1020 |
| 20 | 1.9368 | 2.0982 | 1.9383 | 2.0998 |

The sample launched at 2.1 m/s. Both encodings trigger the contact guard at frame 21. With whole-pixel taps at (179, 281) and (219, 241), the interval to frame 18 instead gives 1.9956 m/s average and 2.0917 m/s estimated launch. Small differences in center marking matter. These eight measurements all use the same synthetic shot.
