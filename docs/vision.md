# Product Vision and Roadmap

Pool Physics Lab is an interactive, physics-backed pool trainer for two core audiences:

1. **Beginners building core feel**: aiming, cut thickness, the 90° tangent line, stun, follow, draw, and speed control before touching sidespin.
2. **League and serious players drilling systems and cue-ball control**: multi-ball position play, angle-in/angle-out shape, throw compensation, diamond kick systems, bank shots, and short multi-shot runouts.

## Guiding Principles

- **Off-table mental training first, with a light bridge to real felt.** Players can open the app anywhere for 5-10 minutes of visual intuition training with no account, login, or backend. Every drill and custom layout exposes a compact "Set up on a real table" card (diamond coordinates from the near-left rail, tip cue in tips, speed feel band such as Soft / Pocket / Medium / Firm, plus expandable exact `m/s` and `cm` numbers) so the same exercise transfers directly to a pool hall.
- **Real physics over arcade mechanics.** Shots run on a deterministic SI rigid-sphere kernel with sliding friction, rolling resistance, spin transfer, throw, and rail grip. No synthetic power bars, fantasy spin, or AI opponents.
- **Commit first, then see proof.** Drills ask the player to commit before playback: predict a rail contact or resting zone, or choose aim, tip, and speed to solve a shape or kick problem. Feedback explains the physical cause (rolling before contact, wrong side of the shot line, cut-induced throw, running vs. check English).
- **Deflection stays isolated in Advanced mode.** Cue squirt and swerve (`deflection-1`) remain inside the Advanced Physics Lab rather than mixed into beginner or core rail drills.
- **Calibration tools stay accessible without cluttering training.** Real-table validation, video analysis, and Squirt & Swerve live under a dedicated Physics Lab destination. Physics Debug sits behind an opt-in Advanced toggle in post-shot review and supports both `planar-1` and `planar-2` shots.
- **Bilingual and offline-first.** Every drill, explanation, and accessible label ships in Bahasa Indonesia (`id`, default) and English (`en`), running fully in the browser.

## Product Structure

### 1. Curriculum (Primary Experience)

Table-first landing opens directly on the active or next recommended drill on the live table, with a top switcher for the Curriculum map, Practice Studio, and Physics Lab. All three tracks are open from day one with a Recommended next path and per-module mastery badges so league players are never blocked behind beginner drills.

Drills use three reusable mechanics: **Predict** (commit where the cue ball goes before shooting), **Execute** (play a shot to pot, land in a shape window, or make a kick/bank), and **Multi-shot mini-runouts** (2-3 ball patterns where each shot begins from where the cue ball actually came to rest).

#### Track 1: Core Feel (Beginners)
- **Aiming and cut thickness**: ghost ball alignment, fractional hits (full, 3/4, 1/2, 1/4 ball), and how small aim errors grow with distance.
- **The 90° tangent line and stun**: sliding vs. rolling at ball contact, and choosing tip height plus speed to arrive at stun across short and long distances.
- **Follow (30° rule) and draw**: bending forward or pulling back off the tangent line based on tip height, speed, and cloth friction.
- **Speed control and natural roll**: lagging to zones and feeling cloth deceleration before introducing sidespin.

#### Track 2: Cue-Ball Control and Shape (Intermediate to League)
- **Multi-ball position play**: potting the 1-ball and landing on the correct side of the 2-ball's shot line within a playable cut-angle window, clear of blockers, with comfortable distance and rail clearance.
- **Traffic and obstacle avoidance**: clearing blockers and avoiding scratches with draw, follow, or rail routes.
- **Throw and gearing**: Cut-Induced Throw (CIT), Spin-Induced Throw (SIT), and gearing outside English so players stop over-cutting slow shots.
- **Running vs. check sidespin off rails**: the existing 2-rail and 3-rail sidespin prediction drills live here as a core module.

#### Track 3: Systems, Escapes, and Runouts (League / Serious)
- **1-rail kicks**: midpoint and mirror systems for escaping snookers around blockers.
- **2-rail and 3-rail kicks**: Corner-5 and Plus systems with running English and speed adjustments.
- **Bank shots**: natural bank angles, speed shortening/lengthening, and transfer spin.
- **Multi-shot mini-runouts**: 2-3 ball pattern puzzles with fixed starting cue positions plus dedicated Ball-in-hand opening drills, including select `7ft Bar` and `9ft Tournament` cloth scenarios.

### 2. Practice Studio (Multi-Ball Sandbox)

- Place, drag, and remove multiple balls: white cue ball, numbered target balls (`1`, `2`, `3`...) in standard pool colors, and muted charcoal blocker balls for obstacles.
- Explicit table interaction mode toggle (`Aim` / `Move balls` / `Target`) plus tap-to-select a ball with fine-nudge and add/remove controls so 320-390px phone screens avoid accidental drags.
- Switch across four table presets (`9ft-tournament`, `9ft-club`, `8ft-club`, `7ft-bar`) with uniform pocket mouth widths in Phase 1.
- Toggle teaching overlays: Ghost Ball, 90° tangent line, 30° follow guide, throw vector, diamond kick lines, and next-ball shape angle cone.
- **A/B route comparison**: pin and overlay any two shots on the same layout (for example, 1-rail draw vs. 3-rail running English, or soft vs. firm speed).
- **Set up on a real table card**: diamond coordinates, pool-hall tip/speed cues, and expandable SI values.
- Multi-ball Shot Library and versioned Share Links (`#shot=2`).

### 3. Physics Lab (Advanced)

Lives cleanly inside a secondary destination so serious tinkerers and contributors can inspect and calibrate the model without adding noise to player training:

- **Squirt and Swerve (`deflection-1`)**: isolated cue-deflection and elevation-swerve lab.
- **Real-Table Validation Journal**: six measurement protocols, calibration/holdout separation, and repeated-trial series summaries.
- **Video Analysis Lab**: homography calibration, frame marking, launch-speed estimation, and ±½-frame rail rebound sensitivity.
- **Physics Debug Inspector**: opt-in Advanced toggle in post-shot review for both `planar-1` and `planar-2` trajectories, with frame-by-frame velocity/RPM telemetry and locale-independent CSV export.

## Settled Design Decisions

- **Physics versioning**: Keep `planar-1` frozen for existing 2-ball drills, validation journals, and `#shot=1` links. Introduce `planar-2` as the N-ball continuous-collision kernel with 4 table presets (`9ft-tournament`, `9ft-club`, `8ft-club`, `7ft-bar`) and uniform pocket mouths (`cornerMouth = 0.072 m`, `sideMouth = 0.057 m`).
- **Presets inside Curriculum**: Drills run on their authored preset (`9ft-club` by default, plus dedicated `7ft-bar` and `9ft-tournament` drills in Track 3), with a one-tap **Open in Practice Studio** handoff to experiment on any other table preset.
- **Focused aiming ergonomics**: Pre-align aim to the pocket in tip, speed, and shape drills (still adjustable to compensate for throw); require manual aim with fine-nudge controls in aiming, throw, kick, and bank drills.
- **Scaffolded teaching overlays**: Track 1 intro drills show guides live then fade them off for mastery checks; Tracks 2 and 3 hide overlays before commit, offering an optional Hint button and full post-shot physical review overlays.
- **Mirror-aware mastery**: Each drill ships with its left/right mirror variant. Passing cleanly without pre-shot hints (and in an unbroken run for multi-shot drills) earns drill mastery; mastering every drill in a module masters the module.
- **Multi-shot failure handling**: When Shot 2 or Shot 3 fails in a mini-runout, players can retry that exact lie to learn the shot, while mastery requires an unbroken clean run from Shot 1.
- **Next-ball shape evaluation**: Evaluates side of the next shot line (`left` / `right` / `straight`), cut-angle range, unobstructed cue-to-ghost and object-to-pocket paths, plus optional cue-to-target distance bounds and minimum rail clearance.
- **Additive, lossless data migration**: Keep `pool-physics-lab:trials:v1` completely isolated and untouched. Keep `pool-physics-lab:attempts:v1` feeding Track 2 sidespin statistics, add `pool-physics-lab:curriculum:v1` for new drill mastery, accept both `#shot=1` (`planar-1`) and `#shot=2` (`planar-2`) share links, and load v1 library entries cleanly inside the upgraded library.

## Preserved Engineering Invariants

- Existing `planar-1` two-ball simulations, validation trials, share links, and calibration protocols remain backward-compatible. Real-table calibration work in [backlog.md](backlog.md) continues independently of UI feature expansion.
- Learner progress and drill stats stay strictly isolated from real-table validation records.
- The codebase keeps downward layer boundaries (`app -> features -> state -> domain -> shared -> physics`) with `src/physics/` 100% pure and DOM-free.

## Phased Roadmap

1. **Phase 1: Multi-ball physics kernel, table presets, and multi-shot state foundation.**
   Pure `src/physics/` and `src/domain/` expansion: N-ball continuous collision detection (`planar-2`), `7ft`/`8ft`/`9ft` table and cloth presets, multi-shot state transitions, next-ball shape-window evaluation (including optional distance and rail clearance bounds), and multi-ball playback interpolation. Zero regressions to `planar-1`.
2. **Phase 2: App navigation shell and Curriculum runner.**
   Table-first navigation shell (Curriculum map, Practice Studio, Physics Lab), reusable drill runner supporting Predict, Execute, and Multi-shot drills with mirror-aware mastery (`curriculum:v1`), and the pool-hall "Set up on a real table" coordinate card.
3. **Phase 3: Track 1 (Beginner Core Feel) and visual teaching overlays.**
   Author Track 1 drills (cut thickness, tangent/stun, follow/draw, speed control) plus table overlays (cut fraction guides, stun/slide state indicator, 30° follow guide).
4. **Phase 4: Track 2 (Cue-Ball Control, Shape, Throw) and Multi-Ball Practice Studio.**
   Author Track 2 drills (next-ball shape windows, traffic avoidance, CIT/SIT throw, migrated 2/3-rail sidespin drills) and upgrade Practice Studio with multi-ball rendering (numbered targets + charcoal blockers), explicit `Aim`/`Move balls`/`Target` modes, and A/B route comparison.
5. **Phase 5: Track 3 (Diamond Kick Systems, Banks, Multi-Shot Runouts) and Multi-Ball Sharing.**
   Author Track 3 drills (1/2/3-rail kicks, banks, 2-3 ball runouts with fixed and ball-in-hand openings, plus `7ft Bar` / `9ft Tournament` variants), add diamond sight-line overlays, and upgrade Shot Library and Share Links (`#shot=2`) losslessly.
