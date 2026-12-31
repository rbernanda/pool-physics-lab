# Pool Physics Lab

A bilingual, browser-only pool physics trainer for beginners building core cue-ball feel and league players drilling multi-ball shape, throw, diamond kick systems, banks, and mini-runouts.

It combines two deterministic SI rigid-sphere kernels (`planar-1` for backward-compatible 2-ball drills and validation journals, and `planar-2` for N-ball continuous-collision setups across four table presets) with a 3-track interactive curriculum (12 modules, 34 calibrated drills), a multi-ball Practice Studio, and an isolated Advanced Physics Lab (`deflection-1`, real-table validation, video analysis, and opt-in Physics Debug).

All fonts (`Fraunces Variable` and `Manrope Variable`), felt artwork, physics, and coaching run locally in the browser with no account, backend API, or runtime network requests beyond serving static assets.

Live build: [pool-physics-lab.acappemenang.workers.dev](https://pool-physics-lab.acappemenang.workers.dev)

![Pool Physics Lab Curriculum landing view in dark mode showing the Track 1 half-ball cut drill, Contact Readout cut-overlap diagram and arrival pill, Ghost Ball tangent guide, and Curriculum, Studio, and Lab navigation](docs/screenshots/curriculum-hero.webp)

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

Use the header language selector (`ID` / `EN`) to switch between Bahasa Indonesia (`id`, default) and English (`en`), and the sun/moon button to toggle between dark and light themes. Both preferences persist locally (`pool-physics-lab:language`, `pool-physics-lab:theme`) and update table labels, diamond coordinates, coaching copy, readouts, and dialogs in place without resetting shots, playback, or progress.

![Light theme and default Bahasa Indonesia interface on the Track 3 Ball-in-Hand 2-ball pattern drill showing Place cue and Aim shot controls, diamond coordinates, and keyboard nudges](docs/screenshots/light-theme.webp)

## Product workspace

### 1. Curriculum (3 tracks, 12 modules, 34 drills)

Pool Physics Lab opens directly onto the active or next recommended drill on the live table. All three tracks are unlocked from day one with mirror-aware mastery: every drill ships with left and right mirror variants, and passing both sides cleanly without pre-shot hints or retries earns **Mastered**.

![Curriculum map modal showing recommended next drill, Track 1 modules, drill mechanics, and per-drill mastery status](docs/screenshots/curriculum-map.webp)

| Track | Focus | Modules (drills) |
| --- | --- | --- |
| **Track 1: Core feel** | Beginners building aim, stun, follow, draw, and speed before touching sidespin | Aiming & cut thickness (3), 90° tangent & stop shot (2), 30° follow & draw control (3), Speed control & natural roll (2) |
| **Track 2: Cue-ball control & shape** | Multi-ball shape, blockers, throw, and rail sidespin | Next-ball shape (3), Traffic & blocker avoidance (2), Cut-induced & spin-induced throw (3), Running vs. reverse rail sidespin (3) |
| **Track 3: Systems & runouts** | Kick systems, banks, and 2-3 ball consecutive patterns | 1-rail kicks (3), 2-3 rail Corner-5 & Plus kicks (3), Bank shots & bar-box cushions (3), 2-3 ball mini-runouts with fixed and Ball-in-Hand openings (4) |

Drills combine four interactive mechanics:

- **Cloth prediction (`predict-cloth`)**: Tap or drag on the felt (or drop and nudge with the keyboard) where the cue ball will finish under pure stun vs. 30° natural follow, then compare against the simulated path and cyan slide-to-roll transition diamonds.
- **Rail prediction**: Scored 2nd- and 3rd-rail sidespin prediction drills with signed diamond error, opposite-spin comparison, and dedicated MAE/bias statistics.
- **Shot execution**: Solve cut-thickness, stun/draw/follow, next-ball shape-angle wedge, blocker-avoidance, CIT/gearing/SIT throw, 1-3 rail kick escape/pot, and rail-before-pot bank challenges.
- **Multi-shot mini-runouts**: 2-3 ball patterns where Shot 2 and Shot 3 start from wherever the cue ball actually came to rest. Includes free Step 1 **Ball-in-Hand** (`Place cue` / `Aim shot`) drills plus `7ft Bar` and `9ft Tournament` table variants. Missing Shot 2 or 3 lets you retry that exact lie to learn the shot, while mastery requires an unbroken clean run from Shot 1.

![Track 1 cloth-prediction drill post-shot showing the 30-degree natural follow mint guide, 90-degree cyan tangent line, cyan slide-to-roll diamond, Contact Readout with cut overlap and throw, and distance feedback](docs/screenshots/track1-follow30.webp)

![Track 2 2-rail escape around a charcoal blocker showing the post-shot 2-rail cue path clearing the obstacle into the green next-ball shape-angle wedge on the 2 ball](docs/screenshots/track2-shape-blocker.webp)

![Track 3 3-rail Corner-5 diamond kick drill with hint active showing Corner-5 rail diamond badges, 3-rail geometric sight-line, two-ball snooker wall, and full tip control](docs/screenshots/track3-corner5.webp)

#### Set up on a real table

Every drill and Practice Studio layout includes a compact **Di meja nyata** / **On real table** card translating the exact table position into pool-hall measurements: 4×8 diamond coordinates from the near-left corner, tip contact in quarter-tip increments, qualitative speed bands (`Soft`, `Pocket speed`, `Medium`, `Firm`), and an expandable SI table (`cm`, `m/s`, and cloth friction).

![Set up on a real table modal displaying a diamond table diagram, diamond coordinates for cue, target, and blocker balls, stroke speed band, tip cue, and expandable SI specifications](docs/screenshots/real-table-card.webp)

### 2. Multi-Ball Practice Studio

Switch to **Studio** (or click **Open in Studio** from any Curriculum drill) to experiment freely on the full table:

- **Multi-ball editor**: Add, select, drag, nudge (`1 cm` / `Shift` for `1 mm`), and remove up to 8 balls (white cue ball, numbered pool target balls, and charcoal blockers).
- **Explicit interaction modes**: Toggle **Aim**, **Move balls**, and **Target** so phone screens avoid accidental ball drags while aiming.
- **Four table presets**: Switch between `9ft-tournament`, `9ft-club`, `8ft-club`, and `7ft-bar` with proportional diamond-coordinate rescaling and preset cloth/rail physics.
- **Teaching overlays**: Toggle **Ghost Ball** (contact ring, line of centers, 90° tangent, 30° natural follow, post-shot throw vector, and contextual next-ball shape guide) and **Diamond lines** (rail diamond numbers plus live geometric 1-rail kick and bank reflections).
- **Target zone**: Add an 8, 16, or 24 cm landing zone measured in cm and diamonds.

![Multi-Ball Practice Studio on a 7-foot bar box with numbered target balls, charcoal blocker, Diamond lines live rail reflection, Target zone, table preset selector, and Aim, Move balls, and Target mode bar](docs/screenshots/studio-multi-diamonds.webp)

#### A/B Route Comparison

Pin any shot as **Route A** (rendered as a dimmed dashed overlay), tweak aim, tip, or speed, and shoot **Route B** to compare potted balls, cue rail count, zone gap, next-ball cut angle, and cue-ball stop separation side by side. Moving a ball clears Route A automatically.

![Practice Studio Route A vs Route B comparison showing dotted Route A paths overlaid beneath solid Route B paths alongside the metrics comparison table and stop-separation readout](docs/screenshots/studio-route-compare.webp)

#### Versioned Share Links (`#shot=1` and `#shot=2`)

Use the header share button to copy a stateless URL fragment encoding only starting inputs (no names, guesses, scores, or history; fragments stay client-side):

- **`#shot=1~planar-1~...`**: Preserved verbatim for 2-ball `9ft-club` Studio setups and guided 2nd/3rd-rail prediction layouts.
- **`#shot=2~planar-2~multi~...`**: Encodes multi-ball layouts (up to 8 balls with roles and numbers), table preset, optional cloth friction override, shot input, and optional target zone.

Try a reproducible rail-first 2-ball shot by appending this fragment and turning on Ghost Ball:

```text
#shot=1~planar-1~free~cut~0.36~2.12~0.767~1.72~0.35~2.6~-0.12~0.05~0.2~0.55~0.81~0.08
```

#### Unified Shot Library (v2)

Open **Koleksi pukulan** / **Shot library** to save, preview, load, rename, duplicate, or delete both 2-ball (`planar-1`) and multi-ball (`planar-2`) setups. Existing `pool-physics-lab:library:v1` entries migrate transparently into `pool-physics-lab:library:v2` on first load while keeping the original `v1` key untouched on disk.

![Unified v2 Shot library modal showing a saved 7-foot bar box 4-ball planar-2 setup with multi-ball preview above a transparently migrated planar-1 entry](docs/screenshots/shot-library-v2.webp)

### 3. Physics Lab (Advanced)

Calibration and deep telemetry tools live under **Lab** so everyday training stays uncluttered:

![Physics Lab hub showing launchers for Squirt and Swerve, Table validation, and Video analysis plus the opt-in Physics debug toggle](docs/screenshots/physics-lab.webp)

- **Squirt & Swerve (`deflection-1`)**: Isolated single-ball cue-deflection and elevation-swerve lab comparing level cue vs. elevated cue paths across 20 to 200 cm, true scale vs. 5× magnification, spin mirror, and shaft/cloth controls.
- **Table validation**: Log real-table trials across six measurement protocols or custom setups with Calibration vs. Holdout separation, repeated-trial series summaries, and CSV export ([English](docs/guides/validation.md) · [Indonesia](docs/guides/validation.id.md)).
- **Video analysis**: Calibrate fixed-camera footage via homography, mark ball centers per frame, estimate launch speed with uncertainty bounds ([English](docs/guides/speed.md) · [Indonesia](docs/guides/speed.id.md)), compare observed vs. model rail rebound angles with ±½ frame timing sensitivity ([English](docs/guides/rail.md) · [Indonesia](docs/guides/rail.id.md)), and save deduplicated settled-rest trials ([English](docs/guides/video-validation.md) · [Indonesia](docs/guides/video-validation.id.md)). Video files stay in memory for the active session and are never persisted.
- **Physics Debug (opt-in)**: Enable the Lab switch to reveal **Physics debug** after any shot in Curriculum or Studio (`planar-1` and `planar-2`), inspect before/after impact vectors against cushion normals, read per-ball velocity and 3D spin (RPM), and export locale-independent CSV.

![Physics debug view paused before contact on a planar-2 4-ball shot showing incoming and outgoing velocity vectors, per-ball position and 3D spin telemetry cards, frame stepping, and CSV export](docs/screenshots/physics-debug.webp)

![Squirt and Swerve lab modal comparing a pinned level-cue reference against a 10-degree elevated cue swerve path crossing the aim line at 150 cm](docs/screenshots/squirt-and-swerve.webp)

![Table validation results modal displaying resting center error within position uncertainty, starting layout minimap, measured vs model coordinates, and right-rail rebound angle card](docs/screenshots/table-validation.webp)

![Video analysis results modal on the synthetic rail-bounce sample showing the calibrated frame overlay, observed vs model rebound angles, model-at-impact comparison, and the ±0.5 frame contact timing sensitivity table](docs/screenshots/video-analysis.webp)

## Accessibility and local storage

- **Keyboard and motion**: Includes a skip link, full keyboard operation across dialogs, sliders, tip pads, Ball-in-Hand nudges, and cloth prediction markers, 44 px minimum touch targets, visible focus rings in dark and light themes, and `prefers-reduced-motion` support.
- **Storage isolation**: All data stays per browser and origin with optimistic concurrency checks and in-memory session fallback when `localStorage` is unavailable or full. Unknown future schema versions are preserved untouched.

| Key | Purpose |
| --- | --- |
| `pool-physics-lab:language` | Active UI locale (`id` or `en`). |
| `pool-physics-lab:theme` | Active color theme (`dark` or `light`). |
| `pool-physics-lab:debug-enabled` | Opt-in Physics Debug visibility toggle (`0` or `1`). |
| `pool-physics-lab:curriculum:last` | Most recently opened Curriculum drill ID. |
| `pool-physics-lab:curriculum:v1` | Mirror-aware Curriculum clean mastery and practice history. |
| `pool-physics-lab:attempts:v1` | Scored 2nd- and 3rd-rail sidespin prediction attempts (isolated from validation trials). |
| `pool-physics-lab:library:v2` | Unified `planar-1` and `planar-2` Shot Library (auto-migrates `pool-physics-lab:library:v1` losslessly). |
| `pool-physics-lab:trials:v1` | Real-table and video-assisted validation journal (inputs and observations only). |

## Architecture

The codebase enforces strict downward layer boundaries (`app -> features -> state -> domain -> shared -> physics`) with zero circular dependencies and zero parent-relative `../` imports inside `src/`, verified by [boundary tests](tests/architecture/boundaries.test.ts):

- `src/physics/`: Pure, DOM-free SI physics kernels (`model.ts`, `forces.ts`, `simulate.ts`, `kinematics.ts`, `presets.ts`, `multi-model.ts`, `multi-simulate.ts`) and isolated `deflection-1` solver (`deflection.ts`).
- `src/domain/`: Pure, React-free curriculum, multi-ball setup/shot/shape, diamond-system geometry, cut geometry, playback clocks, sharing (`#shot=1` and `#shot=2`), real-table card, scoring, and measurement/video models.
- `src/shared/`: Statically bundled `i18next` setup, dark/light theme manager, preferences, locale formatting, CSV/download helpers, versioned `localStorage` store, and keyboard/UI helpers.
- `src/state/`: Single cohesive Zustand store (`lab-store.ts`) plus pure curriculum session transitions (`curriculum-session.ts`), while 60 fps canvas animation runs imperatively outside React via `clock`.
- `src/features/`: Vertical feature slices (`curriculum`, `table`, `practice`, `prediction`, `zone`, `ghost`, `playback`, `debug`, `library`, `sharing`, `lab`, `deflection`, `validation`, `video`).
- `src/app/`: Thin application shell (`app.tsx`, `header.tsx`, `help-dialog.tsx`, `legend.tsx`, design tokens, and base CSS).
- `src/locales/{id,en}/`: Namespace-scoped Indonesian and English catalogs with automated key-parity tests.
- `tests/` and `e2e/`: 56 Vitest suites (372 tests) plus 90 Playwright E2E tests across desktop and mobile viewports (down to 320 px).

See [AGENTS.md](AGENTS.md) for contributor guidelines, [docs/vision.md](docs/vision.md) for the product vision and architecture decisions, and [docs/physics.md](docs/physics.md) for the mathematical model and measurement conventions.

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

Use `bun run test` (not `bun test`) so Vitest runs with the Vite alias config. If Chromium is already installed, pass `CHROMIUM_PATH=/path/to/chromium bun run e2e`.

## Documentation and backlog

- [Product vision and roadmap](docs/vision.md)
- [Physics model and conventions](docs/physics.md)
- [Synthetic video fixtures](e2e/fixtures/README.md)
- [Prioritized calibration backlog](docs/backlog.md)
