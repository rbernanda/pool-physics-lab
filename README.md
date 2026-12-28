# Pool Physics Lab

A bilingual, browser-only practice table for learning where the cue ball goes after a cut. The app includes ten scored positions per prediction mode with two spin choices each, a far-rail-first example with either spin, and a two-ball sandbox with optional position play. Study the first contact with Ghost Ball, share a shot by link, save setups in the Shot Library and inspect or export a shot in Physics Debug Mode. Use [Table validation](docs/guides/validation.md) to compare observed shots with the model. The [Squirt & Swerve lab](#squirt-and-swerve) isolates cue-ball deflection before any collision.

## Local setup

Use Node 22.12+ or 24 and npm. The release was checked with Node 24 and Chromium.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Installing packages and the test browser needs network access. Fonts, artwork, physics and coaching are local. No runtime account, server API or network fetch is required beyond serving the app. To serve a production build locally, run `npm run build` and `npx vite preview`.

## Language

Use the globe in the header to switch between Bahasa Indonesia (ID, default) and English (EN). The selection is stored in `pool-physics-lab:language` when local storage is available. A switch updates the table, accessibility labels, coaching, inspector and number formats in place. The simulation, saved comparison and progress data are shared across languages.

## Two-minute walkthrough

1. **0:00** Open **Prediksi**. The player faces up the table. Ball 1 goes to the gold pocket. The white guide ends at the first cushion. Guess the next contact by tapping the far rail or dragging the green label. The slider and ± buttons move in 0.1-diamond steps.
2. **0:20** Press **Pukul**. Compare the solid trail with the dashed prediction. Read the signed error and the reason for the deflection. Choose **Rail kanan** and expand **Detail kontak**. The dashed reference is the cushion normal. Press the speed control to cycle through half, quarter and normal speed.
3. **0:45** Select **Bandingkan spin**. The dotted path keeps the previous shot. **Ulangi** replays without counting another guess. **Posisi lain** switches between each cut and its mirror. Tap the spin chip before shooting to select a different initial spin. Open **Progres** for counts, mean absolute error and directional bias.
4. **1:05** Switch to **Latihan bebas**. Try the default cut and reverse the side. Ball-to-ball friction can turn a pot into a miss. Choose **Simpan acuan**, change the power or tip position and shoot again. White and gold are the new shot. Dotted blue and pink trace the saved cue and object paths. Moving either ball clears the reference.
5. **1:35** Use the dropdown to try **Lurus · Draw**, **Stop**, **Follow** or **Cut kiri · Rail depan dulu**. The last example uses the guided impact model. In the sandbox drag either ball, tap the cloth to aim, then drag the tip on the front-view ball. **Ubah** returns to the current setup. **Atur ulang** restores its preset.

### Multi-rail prediction

Choose **Prediksi → Rail ke-3** or **Prediction → 3rd rail** to see the whole table. The white guide gives the first long-rail rebound and the far-rail contact. Predict the next contact on the **opposite long rail** by tapping or dragging along the numbered edge. The slider and ± buttons use the same 0.1-diamond increments as the second-rail drill.

- Both long rails count from 0 at the far end through 4 at the side pocket to 8 near the shooter. A positive difference means the ball came closer to the shooter than predicted.
- Shoot, then inspect the far rail to check the actual surviving spin and rebound angle before the last leg. Compare spins to see both paths on the same layout.
- **Next layout** alternates each cut with its mirror. Changing the target rail, layout or initial spin starts a new round and cancels old playback.
- In **Progress**, the rail selector changes only the statistics being viewed. Older attempts stay in the second-rail group.

### Position play

Open **Latihan bebas** / **Free practice**, select a cut or straight drill, and turn on **Zona target** / **Target zone**. A simple first exercise is **Lurus · Stop** / **Straight · Stop**. Shoot once with the defaults, save a baseline, then change power by one step and compare where the cue ball stops.

- Choose an 8, 16 or 24 cm radius. Drag the crosshair or choose **Move** and tap the cloth. With **Move** focused, arrow keys nudge the center 1 cm, or 1 mm with Shift. Use **Move** when a ball covers the target. Undo reverts one gesture.
- Pocket the 1 ball without scratching and leave the cue ball center inside or on the rim. Crossing the zone during the shot earns nothing. A dashed line connects the final center to the target. Distance uses the same diamond spacing as prediction (31.75 cm). No final distance is shown for a scratch or unfinished simulation.
- The target is locked during playback. Each saved baseline is measured against the current target for a fair comparison. Editing a shot retains the target. Reset and changing free presets restore the preset target if enabled. Leaving full-table practice clears the zone. These exercises never count toward prediction statistics.

### Ghost Ball and the tangent line

In **Latihan bebas** / **Free practice**, leave the default cut selected and turn on **Ghost Ball** next to the library. The white ring shows where the cue ball center arrives at first contact with the 1 ball. The dashed gold line joins the two centers. The cyan line is perpendicular to it. On an ideal stun cut the cue ball would leave along this tangent.

- Drag a ball or change the aim, power, tip or cloth. For a kick shot, the white approach follows the rebound up to the first ball contact. A miss or an early stop has no ghost. On a full hit the tangent has no preferred direction.
- Shoot and compare the solid paths with the dashed references. The card reports the cut angle, surviving roll or draw, and any measurable throw of the 1 ball in the model. Try a different tip height to see how cloth friction changes the cue ball's path.
- The guide stays active across editable presets and spin comparisons. Loading a saved or shared shot starts with it off. The guide is unavailable in scored predictions and the guided far-first example. See [the geometry note](docs/physics.md#first-contact-geometry).

### Squirt and swerve

Open **Latihan bebas → Squirt & Swerve** / **Free practice → Squirt & Swerve**. This unscored experiment follows a single ball on uninterrupted cloth. It starts from a fixed example so the same controls reproduce the lesson from any practice preset.

1. Choose **Stik datar** / **Level cue**. The default tip contact is 0.35 ball radii right of center. The model launches the ball about 1.99° left of aim. This immediate change in heading is squirt. At 150 cm, both the yellow launch ray and the green center path give a lateral offset of −5.21 cm.
2. Choose **Simpan acuan** / **Pin reference**, then **Naikkan ke 10°** / **Raise to 10°**. Elevation tilts the spin axis. The cloth bends the sliding ball toward the right. At the same 150 cm the model adds +6.75 cm of swerve and the center ends up +1.55 cm right of aim. The total uses full precision before display rounding. The cyan reference stays at the original settings.
3. Drag the measurement line or use the distance slider between 20 and 200 cm. All offsets compare the same forward distance. Positive is right. The diamond marks the start of straight rolling when visible. After that point the path can still move farther from the launch ray. The plot initially magnifies horizontal displacement fivefold. Choose **Skala asli** / **True scale** to see actual angles.
4. Increase speed and watch where rolling begins. A slow shot can stop short, in which case the lab reports the stop instead of predicting a position beyond it. **Balik spin** / **Reverse spin** mirrors the current strike. Try **Shaft & kain** / **Shaft & cloth** to vary the assumed natural pivot length and sliding friction separately.
5. Reset to the defaults or close the lab. Opening it pauses active playback. The reference lasts only inside the lab. It leaves the current practice setup, shot library, share link, measurements and progress unchanged.

These are [model estimates](docs/physics.md#squirt-and-swerve-lab). The separate model uses an assumed tip curvature and pivot length. It excludes impact-time cloth friction, airborne motion, other balls and cushions. Its controls do not affect scored or free shots.

### Share a shot

Choose the share icon beside the mode buttons, then **Salin link** / **Copy link**. When clipboard access is unavailable the field selects the link for manual copying. The recipient needs access to the same app address. A local address works on the serving device and a private preview retains its access restrictions.

- Free links include the initial ball positions, preset, aim, launch speed, tip, cloth and optional target. Guided links include rail count, layout, orientation and spin. The link always uses the current shot, including after a spin comparison.
- The recipient gets an unplayed setup. A prediction starts at the midpoint, with no answer until **Pukul** / **Shoot**. Opening a link clears the temporary comparison, undo and playback. It leaves the local language, library and completed attempts intact.
- A versioned URL fragment holds the inputs. It is readable by anyone with the link. The fragment is omitted from the HTTP request. No saved names, guesses, output frames, scores, account details or history are included. The app strips credentials, query parameters and older fragments when constructing a link.
- Reloading a shared URL reopens its original inputs. Use the share button to copy any changes. A malformed link, unknown format or different model version shows a warning and leaves the active setup intact.

To try a rail-first free shot locally, append `#shot=1~planar-1~free~cut~0.36~2.12~0.767~1.72~0.35~2.6~-0.12~0.05~0.2~0.55~0.81~0.08` to the app URL. Turn on Ghost Ball and watch the cue reach the far rail before contacting the 1 ball. The model pots the 1 ball in the right side pocket and stops the cue center about 0.5 cm from the target center. **Compare spin** reverses the horizontal tip offset and the cue misses the 1 ball. This demonstration uses a target chosen near the simulated finish. It is a reproducible exercise and carries no experimental accuracy claim.

### Repeat an experiment

1. In **Latihan bebas → Koleksi pukulan** / **Free practice → Shot library**, name the current setup and choose **Simpan** / **Save**. Try a straight draw shot with an 8 cm target. The library saves the original ball positions, aim, launch speed, tip, cloth friction, preset, optional target and model version. Saving after a shot captures its starting setup.
2. Use the small table preview and settings to identify a shot. Load, rename, duplicate or delete it from the list. **Buka** / **Load** clears the temporary baseline, undo history and playback, then waits for **Pukul** / **Shoot**. A different model version requires confirmation. The current model runs the shot. The guided far-rail-first example has no editable strike to save.
3. After the result appears, open **Debug fisika** / **Physics debug** under the timeline. A selected contact opens on its incoming frame. Use **Lompat ke kontak** / **Jump to contact** to find the launch, a contact, or the last frame. Use the arrows or the focused slider to step one stored snapshot at a time. **Sebelum** / **Before** and **Sesudah** / **After** show the two sides of an impact at the same instant.
4. Compare the cyan incoming and green outgoing arrows with the dashed normal. Read both centers, speeds and three spin components while playing. The clock shows simulation seconds. Debug includes the complete shot beyond the last scored cushion. The back arrow restores the original playhead and speed. Inspection and replay leave the score unchanged.
5. Download **CSV**, reload the same setup and repeat. With unchanged inputs and model in the same runtime, both exports should match exactly. To isolate one variable, raise the speed one step, save a second named setup and compare the first collision and resting centers. See [the trace conventions](docs/physics.md#debug-frames-and-csv) before comparing a guided example with table observations.

The library uses the localStorage key `pool-physics-lab:library:v1` with a versioned list of named setups. It stores no trajectories, guesses or progress. Names are trimmed and limited to 60 characters. Invalid or duplicate-ID rows are skipped with a count. The next successful write retains the valid entries. An unreadable collection or unknown schema stays untouched. If storage is blocked, full or changed since the dialog opened, edits stay in memory until reload. Saved setups are local to this browser and origin.

### Check a shot on a real table

[Panduan pengukuran dalam Bahasa Indonesia](docs/guides/validation.id.md)

1. Open **Latihan bebas → Validasi meja** / **Free practice → Table validation** with any editable shot. Choose **Stop lurus** / **Straight stop**, one of the other five [protocols](docs/guides/validation.md#six-protocols), or your current layout.
2. Copy the starting centers, aim and tip to a 9 ft table. Enter equipment, cloth conditions and the estimated uncertainty in the center position. Choose **Kalibrasi** / **Calibration** or **Uji independen** / **Holdout** before entering measurements. Adjust speed and tip to reflect the actual launch.
3. Measure resting centers in cm from the near-left corner or mark a ball pocketed. Add any observed contacts in shot order. Leave unknown values blank. Both decimal commas and points work.
4. Choose **Simpan & bandingkan** / **Save & compare**. Select a contact or finish to compare the cyan cross with the green model marker. Use **Ulangi pengukuran** / **Repeat trial** for a fresh strike with the same settings. Read the sample counts alongside the errors. This never changes prediction scores or the free-practice setup.
5. **Ekspor CSV** / **Export CSV** downloads all valid measurements in the journal, including descriptions of equipment and cloth. The file is for analysis. There is no CSV import.

The journal starts empty. Measurements and inputs stay in this browser and origin under `pool-physics-lab:trials:v1`. They are excluded from shot links, library entries and debug exports. An unknown schema is preserved. Invalid rows are counted and skipped, and only valid entries survive the next successful write. A warning appears if storage is unavailable, full or changed by another tab. Export before reloading in that case.

### Analyze a video

1. Choose **Latihan bebas → Analisis video → Coba video contoh** / **Free practice → Video analysis → Try sample video** with any editable shot. The bundled straight stop shot opens at frame 15, with the camera already calibrated.
2. Set the strike frame. Draw the expected cue ball path by tapping successive points or dragging on the frozen image, then lock it. For keyboard control, focus the video and use arrows and Enter. Shift moves the cursor in larger steps.
3. Tap the cue ball center on frames 15, 18 and 24. Choose **Bandingkan** / **Compare**. The cyan marks show your observations. The green model uses the same elapsed time as the clip. Each mark also gets a distance to the nearest point on your dashed yellow prediction. Select a frame number to inspect its signed model error.
4. Choose **Ekspor CSV** / **Export CSV** before leaving. Clips and annotations stay on the device and are discarded when the session ends. The example uses the same solver as the model. Its errors check software consistency only.

For your own video, see the [English guide](docs/guides/video.md) or [panduan Bahasa Indonesia](docs/guides/video.id.md). Use a fixed camera, a single shot and a known constant frame rate. The lab copies your starting layout. Free practice and scores stay unchanged. **Analysis only** keeps the clip outside the measurement journal.

### Estimate launch speed

[English guide](docs/guides/speed.md) · [Panduan Bahasa Indonesia](docs/guides/speed.id.md)

1. In the sample, mark frames 15 and 18. Before comparing, expand **Laju awal** / **Launch speed** and select frame 18. About 20 cm in 0.10 s gives an average near 2 m/s. The estimated launch is near 2.1 m/s because the cue ball slows on the cloth.
2. Check the two ranges for average speed. One varies marking position, the other timing. Inspect the intervening frames for obscured motion or contact. Optionally set **Kontak pertama** / **First contact** on frame 21 to exclude it and all later frames from the estimate.
3. Confirm the interval and choose **Pakai estimasi** / **Apply estimate**. Mark frame 24 and compare. Only that later mark contributes to the model summary. Edit marks and choose **Pulihkan laju** / **Restore speed** to return to the original input.

### Measure a rail rebound

[English guide](docs/guides/rail.md) · [Panduan Bahasa Indonesia](docs/guides/rail.id.md)

1. Open **Analisis video → Coba pantulan rail** / **Video analysis → Try rail bounce**. Set the strike at frame 15, then lock or skip your prediction.
2. Use the frame shortcuts below the video. Pause at frame **36**. Under **Sudut rail** / **Rail angles**, select the right rail and choose **Tandai pantulan** / **Mark bounce**. Mark the cue center at **30, 35, 38 and 43**. The shortcuts only move the playhead.
3. Review the two pairs and confirm the complete cue ball contact sequence. Choose **Kunci sudut** / **Lock angles**, then **Bandingkan** / **Compare**. The arrows show the measured directions relative to the normal. Shading shows sensitivity to position uncertainty.
4. In this example the rebound angle changes from 36° at impact to about 56° over the measured interval. The model samples matching offsets from the exact bounce. Each CSV preserves the four centers, the measured and comparable angles and any mismatched contact.

### Validate a real shot from video

[English guide](docs/guides/video-validation.md) · [Panduan Bahasa Indonesia](docs/guides/video-validation.id.md)

1. Choose **Pilih video** / **Choose video**. Under **Tujuan rekaman** / **Clip purpose**, select **Kalibrasi** / **Calibration** or **Uji independen** / **Holdout**. Confirm a real shot and enter the equipment and cloth conditions. Use HTTPS or localhost for the local file check.
2. Calibrate the table, check scale and match the launch. Set the strike and lock or skip the prediction. Mark the cue ball after it settles on three frames spanning at least 0.20 s. For example, use frames 90, 93 and 96 at 30 fps.
3. Choose **Tinjau percobaan** / **Review trial**. Seek to the marks, verify the finish and confirm the ball stopped. **Simpan & bandingkan** / **Save & compare** records the last center as one trial. The other two marks support the visual check.
4. Use **Buka jurnal** / **Open journal** for the final position comparison and the journal CSV. The video CSV still contains the full frame log. Choosing **Compare without saving** ends journal collection for this session.

Use the bundled synthetic clips only for practice. No recorded video or filename goes into the journal. Reopening the same file in this browser detects a saved duplicate, even if renamed. Count edited copies of one strike only once.

### Controls and storage

Use Tab and Enter or Space for controls. Arrow keys adjust focused sliders and the tip. Expand **Posisi dengan keyboard**, focus a ball and use arrows for 1 cm moves or Shift+arrow for 1 mm. The timeline jumps to contacts or scrubs continuously. Reduced motion starts new shots on the final frame. Explicit replay still animates.

Only completed prediction rounds enter progress. The versioned localStorage key is `pool-physics-lab:attempts:v1`. Entries include a submission ID, scenario, target rail count, model version, spin, guess, unrounded result and Unix timestamp in ms. Unavailable storage falls back to session memory. Progress is per browser and origin. There is no sync between devices.

## Engineering

- `src/physics/` contains DOM-free SI state, impulses, cloth integration, kinematics, event detection, snapshots, and the isolated `deflection-1` solver (`src/physics/deflection.ts`).
- `src/domain/` holds pure, DOM-free shot and measurement models shared across features: guided pairs and mirrors (`scenarios.ts`), legal free setups and strike presets (`practice.ts`), target zone geometry (`zone.ts`), first-contact geometry (`ghost.ts`), shared input validation (`inputs.ts`), trajectory sampling and external playback clock (`playback.ts`), prediction grading (`scoring.ts`), local attempt statistics (`progress.ts`), shot link encoding (`sharing.ts`), shared video/validation measurement checks (`measurement.ts`, `protocols.ts`, `speed-math.ts`, `speed.ts`, `rail.ts`, `rail-comparison.ts`, `video-rest.ts`). See [the model note](docs/physics.md).
- `src/locales/{id,en}/` stores namespace-scoped JSON translation catalogs loaded statically by `i18next` + `react-i18next` with typed keys in `src/types/i18next.d.ts`.
- `src/shared/` provides the `i18next` configuration and locale helpers (`i18n.ts`), locale-aware formatting (`format.ts`), CSV encoding and download (`csv.ts`, `download.ts`), versioned localStorage persistence (`storage.ts`), ID generation (`id.ts`), keyboard arrow steps (`keyboard.ts`), and shared modal UI controls (`ui/`).
- `src/state/lab-store.ts` coordinates Zustand transitions while animation time runs outside React.
- `src/app/` holds the thin application shell (`app.tsx`, `header.tsx`, `help-dialog.tsx`, `legend.tsx`, design tokens in `tokens.css`, and base stylesheet `style.css`).
- `src/features/` organizes vertical feature slices:
  - `table/` composites cached procedural felt, dynamic annotations, and balls onto a 2D `<canvas>`. The second-rail view focuses on the far half; third-rail predictions and editable free practice show the entire surface.
  - `prediction/` implements scored 2nd/3rd-rail challenges and progress summaries.
  - `practice/`, `zone/`, and `ghost/` render the free-practice controls, target zone play, and Ghost Ball guide.
  - `playback/` renders the scrubber timeline and contact inspector.
  - `debug/` pairs exact frame references with contacts, writes locale-independent CSV (`telemetry.ts`), and drives numeric readouts directly from the external playback clock (`debug-view.tsx`).
  - `library/` persists named shot inputs locally (`library.ts`).
  - `sharing/` renders the versioned URL sharing dialog and link banner (`shot-sharing.tsx`).
  - `deflection/` renders the Squirt & Swerve measurement plane, controls, reference and bilingual coaching.
  - `validation/` keeps trial inputs and measured data separate from the solver. The result view and CSV share event matching, units and error calculations. The journal stores no trajectories. See [measurement conventions](docs/physics.md#real-table-comparisons) and [how a measured finish is selected](docs/physics.md#video-assisted-validation).
  - `video/` separates browser playback and SVG annotations from the [table projection and comparisons](docs/physics.md#video-measurements). The [synthetic clip](e2e/fixtures/README.md) exercises frame seeking, scale and center marking. See [launch speed assumptions](docs/physics.md#launch-speed-from-video) and [rail angle conventions](docs/physics.md#rail-angles-from-video).
- `tests/` mirrors `src/` with Vitest fixtures, geometry regression, contact invariants and state tests. `e2e/` runs the Chromium flows on desktop and emulated phone, including 320 px width.

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run e2e
npm run build
```

If Chromium is already installed, skip the browser download and use `CHROMIUM_PATH=/usr/bin/chromium npm run e2e` on Linux. Playwright starts Vite on port 3000 or uses an existing instance there. Screenshots and failure traces go under ignored `test-results/`.

## Backlog

The [prioritized backlog](docs/backlog.md) starts with contact timing sensitivity (±½ frame). It also covers the independent table pilot, launch speed checks, held-out calibration tests and evaluation of cue effects on the full table.
