# Pool Physics Lab

A bilingual, browser-only practice table for learning where the cue ball goes after a cut. The app includes ten scored positions per prediction mode with two spin choices each, a far-rail-first example with either spin, and a two-ball sandbox with optional position play. Save setups in the Shot Library and inspect or export a shot in Physics Debug Mode.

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

### Repeat an experiment

1. In **Latihan bebas → Koleksi pukulan** / **Free practice → Shot library**, name the current setup and choose **Simpan** / **Save**. Try a straight draw shot with an 8 cm target. The library saves the original ball positions, aim, launch speed, tip, cloth friction, preset, optional target and model version. Saving after a shot captures its starting setup.
2. Use the small table preview and settings to identify a shot. Load, rename, duplicate or delete it from the list. **Buka** / **Load** clears the temporary baseline, undo history and playback, then waits for **Pukul** / **Shoot**. A different model version requires confirmation. The current model runs the shot. The guided far-rail-first example has no editable strike to save.
3. After the result appears, open **Debug fisika** / **Physics debug** under the timeline. A selected contact opens on its incoming frame. Use **Lompat ke kontak** / **Jump to contact** to find the launch, a contact, or the last frame. Use the arrows or the focused slider to step one stored snapshot at a time. **Sebelum** / **Before** and **Sesudah** / **After** show the two sides of an impact at the same instant.
4. Compare the cyan incoming and green outgoing arrows with the dashed normal. Read both centers, speeds and three spin components while playing. The clock shows simulation seconds. Debug includes the complete shot beyond the last scored cushion. The back arrow restores the original playhead and speed. Inspection and replay leave the score unchanged.
5. Download **CSV**, reload the same setup and repeat. With unchanged inputs and model in the same runtime, both exports should match exactly. To isolate one variable, raise the speed one step, save a second named setup and compare the first collision and resting centers. See [the trace conventions](PHYSICS.md#debug-frames-and-csv) before comparing a guided example with table observations.

The library uses the localStorage key `pool-physics-lab:library:v1` with a versioned list of named setups. It stores no trajectories, guesses or progress. Names are trimmed and limited to 60 characters. Invalid or duplicate-ID rows are skipped with a count. The next successful write retains the valid entries. An unreadable collection or unknown schema stays untouched. If storage is blocked, full or changed since the dialog opened, edits stay in memory until reload. Saved setups are local to this browser and origin.

### Controls and storage

Use Tab and Enter or Space for controls. Arrow keys adjust focused sliders and the tip. Expand **Posisi dengan keyboard**, focus a ball and use arrows for 1 cm moves or Shift+arrow for 1 mm. The timeline jumps to contacts or scrubs continuously. Reduced motion starts new shots on the final frame. Explicit replay still animates.

Only completed prediction rounds enter progress. The versioned localStorage key is `pool-physics-lab:attempts:v1`. Entries include a submission ID, scenario, target rail count, model version, spin, guess, unrounded result and Unix timestamp in ms. Unavailable storage falls back to session memory. Progress is per browser and origin. There is no sync between devices.

## Engineering

- `src/physics/` contains DOM-free SI state, impulses, cloth integration, event detection and snapshots.
- `src/scenarios.ts` generates the brief's six pairs and mirrors. `src/practice.ts` defines legal free setups and strike presets. `src/scoring.ts` derives grades from events. See [the model note](PHYSICS.md).
- `src/store.ts` coordinates Zustand transitions. `src/progress.ts` validates stored rows and computes statistics. `src/playback.ts` samples one trajectory per shot. Animation time runs outside React.
- `src/library.ts` validates and persists shot inputs. `src/telemetry.ts` pairs exact frame references with contacts and writes locale-independent CSV. `src/DebugView.tsx` drives numeric readouts directly from the external playback clock.
- `src/table/` composites procedurally drawn cloth, annotations and balls in PixiJS using its Canvas renderer. The second-rail view focuses on the far half. Third-rail predictions and editable free practice show the entire surface.
- `tests/` contains Vitest fixtures, geometry regression, contact invariants and state tests. `e2e/` runs the Chromium flows on desktop and emulated phone, including 320 px width.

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

See [the prioritized backlog and acceptance criteria](BACKLOG.md) for real-table validation, Ghost Ball & Tangent Line, Shot Sharing, squirt and swerve, and video analysis.
