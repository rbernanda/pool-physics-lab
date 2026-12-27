# Pool Physics Lab

A bilingual, browser-only practice table for learning where the cue ball goes after a cut. Version 0.1.0 ships ten scored positions with two spin choices each, two unscored rail-first variants, and a two-ball sandbox.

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

### Controls and storage

Use Tab and Enter or Space for controls. Arrow keys adjust focused sliders and the tip. Expand **Posisi dengan keyboard**, focus a ball and use arrows for 1 cm moves or Shift+arrow for 1 mm. The timeline jumps to contacts or scrubs continuously. Reduced motion starts new shots on the final frame. Explicit replay still animates.

Only completed prediction rounds enter progress. The versioned localStorage key is `pool-physics-lab:attempts:v1`. Entries include a submission ID, scenario, model version, spin, guess, unrounded result and Unix timestamp in ms. Unavailable storage falls back to session memory. Progress is per browser and origin. There is no sync between devices.

## Engineering

- `src/physics/` contains DOM-free SI state, impulses, cloth integration, event detection and snapshots.
- `src/scenarios.ts` generates the brief's six pairs and mirrors. `src/practice.ts` defines legal free setups and strike presets. `src/scoring.ts` derives grades from events. See [the model note](PHYSICS.md).
- `src/store.ts` coordinates Zustand transitions. `src/progress.ts` validates stored rows and computes statistics. `src/playback.ts` samples one trajectory per shot. Animation time runs outside React.
- `src/table/` composites procedurally drawn cloth, annotations and balls in PixiJS using its Canvas renderer. The focused guided view shows the far half. Free practice shows the entire surface.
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

- Position-play landing zones and multi-rail prediction challenges.
- Separate lessons on squirt and swerve.
- Pause the player's own video before contact and compare a drawn prediction with the observed path.
