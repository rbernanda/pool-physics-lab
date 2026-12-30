# Pool Physics Lab

A bilingual, browser-only 9-foot pool practice table for learning where the cue ball goes after a cut. It pairs a deterministic planar physics kernel (`planar-1`) with scored 2nd- and 3rd-rail prediction drills, an editable two-ball sandbox, an isolated cue-deflection lab (`deflection-1`), physics debugging with CSV export, and real-table and video validation tools.

All fonts (`Fraunces Variable` and `Manrope Variable`), artwork, physics, and coaching run locally in the browser with no account, backend API, or runtime network fetches beyond serving the static app.

Live build: [pool-physics-lab.acappemenang.workers.dev](https://pool-physics-lab.acappemenang.workers.dev)

![2nd-rail prediction drill in dark mode showing the solid cue path, dashed green guess at 2.3 diamonds, dotted opposite-spin comparison path, error summary, and playback timeline](docs/screenshots/prediction-2nd-rail.webp)

## Local setup and deployment

Requires [Bun](https://bun.sh) 1.2+ (tested with Bun 1.5).

```sh
bun install
bun run dev
```

Open the local URL printed by Vite. To build and preview a production bundle locally:

```sh
bun run build
bunx vite preview
```

### Cloudflare Workers Static Assets

Static deployment is configured in [wrangler.jsonc](wrangler.jsonc) (`./dist` with SPA fallback) and [public/_headers](public/_headers) (security headers and immutable caching on `/assets/*`).

```sh
bunx wrangler login
bun run deploy
```

GitHub Actions workflows automate verification and publishing:

- [.github/workflows/ci.yml](.github/workflows/ci.yml) runs `format:check`, `typecheck`, `lint`, `test`, `build`, and Playwright E2E across desktop and phone viewports on pull requests and pushes to `main`.
- [.github/workflows/deploy.yml](.github/workflows/deploy.yml) verifies secrets, runs formatting, typecheck, lint, unit tests, and production build, then deploys `./dist` via `cloudflare/wrangler-action@v4` on pushes to `main` or manual `workflow_dispatch`. Add `CLOUDFLARE_API_TOKEN` (with **Edit Cloudflare Workers** permissions) and `CLOUDFLARE_ACCOUNT_ID` under GitHub **Settings -> Secrets and variables -> Actions**.

## Language and theme

Use the language dropdown (`ID` / `EN`) in the header to switch between Bahasa Indonesia (`id`, default) and English (`en`), and the sun/moon button to toggle between the dark default theme and the light theme. Both choices persist locally (`pool-physics-lab:language`, `pool-physics-lab:theme`) and update table labels, diamond numerals, legends, coaching, inspector readouts, and dialogs in place without resetting the active shot, comparison, or progress.

![Light theme and default Bahasa Indonesia interface on a 2nd-rail prediction drill with spin comparison](docs/screenshots/light-theme.webp)

## Core modes and tools

### Prediction drills

Open **Prediksi** / **Prediction** to guess where the cue ball contacts the target rail after potting the 1 ball into the gold pocket.

- **2nd-rail mode** focuses on the far half of the table across ten scored layouts (five cuts and their mirrors), each playable with left or right sidespin. Tap the far rail, drag the green marker, or use the slider and `±` buttons in 0.1-diamond steps.
- After shooting, compare the solid cue path against your dashed guess, read the signed error and deflection explanation, inspect cushion normals under **Detail kontak** / **Contact details**, cycle playback speed (1×, 0.5×, 0.25×), or choose **Bandingkan spin** / **Compare spin** to overlay the opposite spin against a dotted previous path.
- **Ulangi** / **Replay** animates again without counting another attempt. **Progres** / **Progress** tracks completed counts, mean absolute error, and directional bias.

### Multi-rail prediction

Switch to **Prediksi -> Rail ke-3** / **Prediction -> 3rd rail** to view the full table across ten scored 3rd-rail layouts. Follow the white guide through the first long-rail rebound and far-rail contact, then predict the next contact on the opposite numbered long rail (0 at the far end, 4 at the side pocket, 8 near the shooter; positive error means closer to the shooter). Second-rail and third-rail progress statistics are tracked separately.

![3rd-rail multi-rail prediction drill on the full 9-foot table showing numbered long-rail diamonds from 0 to 8, result error card, and playback controls](docs/screenshots/prediction-3rd-rail.webp)

### Free practice

Switch to **Latihan bebas** / **Free practice** for an editable two-ball sandbox on the full 9-foot table:

- Drag either ball, tap the cloth to aim, drag the tip on the front-view ball (or pick from the 9-point grid), and adjust power or cloth friction.
- Use the preset menu for the default cut, straight **Draw**, **Stop**, and **Follow** drills, or the guided far-rail-first example.
- Pin a baseline with **Simpan acuan** / **Save baseline** (dotted blue cue and pink 1-ball paths) to compare power, tip, or spin changes side by side. Moving either ball clears the baseline.
- Open companion labs from the **Alat lab** / **Studio tools** deck below the shot controls (**Shot library**, **Squirt & Swerve**, **Table validation**, and **Video analysis**).

![Free practice editable setup showing a shared rail-first shot with Ghost Ball tangent lines, an 8 cm target zone, aim, power, cloth friction, tip contact pad, and the Studio tools deck](docs/screenshots/free-practice.webp)

### Position play

Turn on **Zona target** / **Target zone** in Free practice to add an 8, 16, or 24 cm landing zone (try **Lurus · Stop** / **Straight · Stop** first). Drag the crosshair or use **Move** to place it. Pocket the 1 ball without scratching and finish with the cue ball center inside or on the rim. Final distance is measured in cm and diamonds (31.75 cm), and every saved baseline is measured against the current target. Position play never affects prediction progress.

### Ghost Ball and the tangent line

Turn on **Ghost Ball** in Free practice to display the cue ball center at first contact, the dashed gold line joining the centers, and the cyan tangent line perpendicular to it (the ideal stun-cut exit path). The guide updates live as you drag balls or change aim, tip, power, or cloth, including rail-first kick shots. After shooting, the card reports cut angle, surviving roll or draw, and measurable throw in the model. Unavailable in scored predictions and the guided far-rail-first example. See [first contact geometry](docs/physics.md#first-contact-geometry).

![Post-shot free practice result showing the cue ball finishing 0.5 cm from the 8 cm target zone center alongside Ghost Ball cut-angle and throw readouts](docs/screenshots/ghost-ball-zone.webp)

### Squirt and swerve

Open **Latihan bebas -> Squirt & Swerve** / **Free practice -> Squirt & Swerve** for an unscored single-ball experiment on uninterrupted cloth using the separate `deflection-1` model:

- Compare a level cue strike (**Stik datar** / **Level cue**, pure squirt) against an elevated cue (**Naikkan ke 10°** / **Raise to 10°**, squirt plus cloth-driven swerve) with a pinned cyan reference.
- Slide the measurement line between 20 and 200 cm, toggle between 5× horizontal magnification and **Skala asli** / **True scale**, mirror spin with **Balik spin** / **Reverse spin**, or adjust assumed shaft pivot length and sliding friction under **Shaft & kain** / **Shaft & cloth**.
- These values are [model estimates](docs/physics.md#squirt-and-swerve-lab) that exclude impact-time cloth friction, airborne motion, other balls, and cushions. Settings stay isolated inside the lab and never change full-table shots, progress, or saved data.

![Squirt and Swerve lab modal comparing a pinned level-cue reference against a 10-degree elevated cue swerve path crossing the aim line at 150 cm](docs/screenshots/squirt-and-swerve.webp)

### Share a shot

Use the share button beside the mode tabs to copy a versioned URL fragment (`#shot=...`) encoding only the current starting setup (balls, aim, speed, tip, cloth, and optional target for free shots; rail count, layout, orientation, and spin for guided shots).

- Recipients get an unplayed setup with no guesses, scores, saved names, output frames, or history included. URL fragments are not sent in HTTP requests.
- Opening a shared link clears temporary playback, undo history, and comparison baselines while keeping local language, theme, library entries, and progress intact.

To try a reproducible rail-first free shot, open the live link directly or append this fragment to your local URL and turn on Ghost Ball:

```text
#shot=1~planar-1~free~cut~0.36~2.12~0.767~1.72~0.35~2.6~-0.12~0.05~0.2~0.55~0.81~0.08
```

The cue ball hits the far rail first, pots the 1 ball into the right side pocket, and stops about 0.5 cm from the target center; **Compare spin** reverses horizontal tip offset and misses the 1 ball. The target is chosen near the simulated finish as a reproducible exercise, not an experimental accuracy claim.

### Repeat an experiment

#### Shot library

In **Latihan bebas -> Koleksi pukulan** / **Free practice -> Shot library**, save, load, rename, duplicate, or delete named starting setups (up to 60 characters; model version checked on load) with mini table previews and target-zone metadata. Guided far-rail-first examples have no editable strike to save.

![Shot library modal listing three saved free-practice setups with mini table previews, launch parameters, target zone metadata, and load, rename, duplicate, and delete actions](docs/screenshots/shot-library.webp)

#### Physics debug and CSV

After any shot, open **Debug fisika** / **Physics debug** below the timeline to jump to launch, any contact, or rest, step one stored snapshot at a time, toggle **Sebelum** / **Before** and **Sesudah** / **After** impact states, compare incoming and outgoing arrows against the dashed cushion normal, inspect live 3D spin (RPM) and velocities, and export locale-independent CSV. See [debug frames and CSV](docs/physics.md#debug-frames-and-csv).

![Physics debug workspace paused before a right-rail impact showing incoming and outgoing vectors against the dashed cushion normal, Before and After angle table, 3D spin meters, and CSV export](docs/screenshots/physics-debug.webp)

## Table validation and video analysis

Use the built-in validation tools under Free practice (**Studio tools**) to compare real-table observations against `planar-1`. Bundled synthetic sample clips (`straight-stop`, `rail-bounce`) exist strictly to verify calibration, timing, and workflow consistency; physical accuracy requires independent real-table footage.

| Workflow | What it does | Guides |
| --- | --- | --- |
| Table validation | Log real-table trials across six protocols or custom layouts, tag Calibration vs Holdout, compare resting centers and contacts, review repeated-trial series summaries (with video interval rail angles kept separate from instantaneous contact readings), and export journal CSV. | [English](docs/guides/validation.md) · [Indonesia](docs/guides/validation.id.md) |
| Video analysis | Calibrate a fixed-camera clip, sketch an expected cue path, mark frame centers, compare timed model positions, and export frame CSV. | [English](docs/guides/video.md) · [Indonesia](docs/guides/video.id.md) |
| Launch speed | Estimate launch speed from two marked frames with position/timing uncertainty ranges and an optional first-contact cutoff. | [English](docs/guides/speed.md) · [Indonesia](docs/guides/speed.id.md) |
| Rail rebound angles | Mark pre- and post-bounce frame pairs around a cushion contact to compare observed approach/rebound angles with time-matched model samples and ±½ frame contact timing sensitivity (`-0.5`, `0`, `+0.5` frames). | [English](docs/guides/rail.md) · [Indonesia](docs/guides/rail.id.md) |
| Video-assisted validation | Verify a settled cue ball across three frames (≥ 0.20 s) on real footage and record one deduplicated trial to the validation journal. | [English](docs/guides/video-validation.md) · [Indonesia](docs/guides/video-validation.id.md) |

Video clips, filenames, and frame trajectories stay on-device in memory for the active session and are never persisted to the journal, shot library, or share links.

![Table validation results modal displaying resting center error within position uncertainty, starting layout minimap, measured vs model coordinates, and right-rail rebound angle card](docs/screenshots/table-validation.webp)

![Video analysis results modal on the synthetic rail-bounce sample showing the calibrated frame overlay, observed vs model rebound angles, model-at-impact comparison, and the ±0.5 frame contact timing sensitivity table](docs/screenshots/video-analysis.webp)

## Accessibility and local storage

- **Keyboard and motion**: Includes a skip link to the table and controls, full Tab, Enter/Space, and arrow-key operation across sliders and tip controls, and visible focus indicators in both themes. Expand **Posisi dengan keyboard** / **Keyboard position** or focus **Move** on a target zone to nudge in 1 cm steps (Shift+arrow for 1 mm). With reduced motion enabled, new shots open on the final frame while explicit replays still animate.
- **Storage isolation**: Data stays per browser and origin with no cloud sync. If `localStorage` is unavailable, full, or modified by another tab, edits fall back to session memory and warn before reload. Unknown schema versions are preserved untouched.

| Key | Purpose |
| --- | --- |
| `pool-physics-lab:language` | Active UI locale (`id` or `en`). |
| `pool-physics-lab:theme` | Active color theme (`dark` or `light`). |
| `pool-physics-lab:attempts:v1` | Completed prediction rounds (strictly isolated from validation trials). |
| `pool-physics-lab:library:v1` | Named free-practice shot setups (inputs only, no trajectories). |
| `pool-physics-lab:trials:v1` | Real-table and video-assisted validation journal (inputs and observations only). |

## Architecture

The codebase follows a strict downward layered architecture (`app -> features -> state -> domain -> shared -> physics`) with zero circular dependencies, enforced by [boundary tests](tests/architecture/boundaries.test.ts):

- `src/physics/`: DOM-free SI physics kernel (`model.ts`, `forces.ts`, `simulate.ts`, `kinematics.ts`) and isolated `deflection-1` solver (`deflection.ts`).
- `src/domain/`: Pure, React-free shot, scoring, playback clock, sharing, and measurement models (`scenarios`, `practice`, `zone`, `ghost`, `inputs`, `playback`, `scoring`, `progress`, `sharing`, `measurement`, `protocols`, `speed`, `speed-math`, `rail`, `rail-comparison`, `video-rest`).
- `src/shared/`: Statically bundled `i18next` setup, dark/light theme manager (`theme.ts`), locale formatting, CSV and download helpers, versioned `localStorage` store, keyboard steps, and shared UI primitives.
- `src/state/lab-store.ts`: Single Zustand store coordinating setups, undo history, playback phase, target zone, ghost guide, debug cursor, and shared links while 60 fps animation runs outside React via the external playback clock.
- `src/features/`: Vertical feature slices (`table` cached 2D `<canvas>` felt and overlay compositor, `prediction`, `practice`, `zone`, `ghost`, `playback`, `debug`, `library`, `sharing`, `deflection`, `validation`, and `video`).
- `src/app/`: Thin shell (`app.tsx`, `header.tsx`, `help-dialog.tsx`, `legend.tsx`, design tokens, and base styles).
- `src/locales/{id,en}/`: Namespace-scoped JSON translation catalogs with enforced key parity.
- `tests/` and `e2e/`: Mirrored Vitest unit, physics, and boundary suites plus Playwright desktop and mobile (down to 320 px) flows.

See [AGENTS.md](AGENTS.md) for coding conventions and [docs/physics.md](docs/physics.md) for the mathematical model and measurement conventions.

## Verification and testing

```sh
bun run format:check
bun run typecheck
bun run lint
bun run test
bunx playwright install chromium
bun run e2e
bun run build
```

Use `bun run test` (not `bun test`) so Vitest runs with the Vite alias config. If Chromium is already installed, skip the browser download and pass `CHROMIUM_PATH=/usr/bin/chromium bun run e2e` on Linux (Playwright starts Vite on port 3000 or reuses an active instance; traces and screenshots go to `test-results/`).

## Documentation and backlog

- [Physics model and conventions](docs/physics.md)
- [Synthetic video fixtures](e2e/fixtures/README.md)
- [Prioritized backlog](docs/backlog.md): contact timing sensitivity (±½ frame) and repeated video rail interval-angle series summaries are shipped; next up is the independent table pilot, followed by held-out calibration checks and full-table cue-effect evaluation.
