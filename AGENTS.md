# Agent Guidelines — Pool Physics Lab

Project architecture, naming conventions, localization rules, and engineering invariants for coding agents working in this repository.

## 1. Architecture & Directory Layout

Follow the layered + vertical-slice structure under `src/`:

```text
src/
├── main.tsx              # Entry point (bootstraps styles, i18n, hash link listener, React root)
├── app/                  # Thin application shell (app.tsx, header.tsx, help-dialog.tsx, legend.tsx, tokens.css, style.css)
├── physics/              # Pure, DOM-free SI physics kernel (model, forces, simulate, deflection, kinematics)
├── shared/               # Cross-cutting infrastructure (i18n.ts, format.ts, download.ts, csv.ts, storage.ts, id.ts, keyboard.ts, ui/)
├── domain/               # Pure, DOM-free shared shot & measurement models (scenarios, practice, zone, ghost, inputs, playback, scoring, progress, sharing, measurement, protocols, speed, rail, video-rest)
├── state/                # Single cohesive Zustand lab store (lab-store.ts)
├── features/<feature>/   # Vertical feature slices colocating UI, feature logic, and feature CSS
├── locales/{id,en}/      # Namespace-scoped JSON translation catalogs (Indonesian default, English)
└── types/                # Ambient TypeScript declarations (i18next.d.ts)
```

### Dependency Direction Rules

- **Zero circular dependencies** across `src/`.
- Enforce downward layer flow: `app → features → state → domain → shared → physics`.
- `src/physics/` must stay 100% DOM-free and browser-free with zero imports outside `src/physics/`.
- `src/shared/` may import types from `src/physics/`, never from `domain/`, `state/`, `features/`, or `app/`.
- `src/domain/` must stay React-free, CSS-free, and store-free.
- `src/features/*` must never import from `src/app/`.
- Keep cross-feature math/kinematics helpers in `src/physics/kinematics.ts` and shared formatting helpers in `src/shared/format.ts` instead of reaching laterally into unrelated features.

## 2. File Naming Convention

- **Use strict lowercase `kebab-case`** for all files and directories in `src/`, `tests/`, `e2e/`, and `docs/` (for example: `challenge-panel.tsx`, `lab-store.ts`, `rail-comparison.ts`, `video-validation.md`).
- Export React components in `PascalCase` inside `kebab-case` files (for example: `export function ChallengePanel` in `src/features/prediction/challenge-panel.tsx`).
- **Standard exceptions**: Only standard index/rule files (`README.md`, `AGENTS.md`, `e2e/fixtures/README.md`) use uppercase.
- **Documentation**: Keep the repo root clean with only `README.md` and `AGENTS.md`. Place engineering docs in `docs/` (`docs/physics.md`, `docs/backlog.md`) and bilingual user/measurement guides in `docs/guides/<topic>{,.id}.md`. Always update relative Markdown links when moving docs.
- **Mirrored tests**: Mirror the `src/` folder structure inside `tests/` (`tests/physics/`, `tests/shared/`, `tests/domain/`, `tests/state/`, `tests/features/<feature>/`), with shared test helpers under `tests/fixtures/`.

## 3. Imports & Path Aliases

- Use the `@/` alias (configured in `tsconfig.json` and `vite.config.ts` to `./src/*`) for all cross-module imports in `src/`, `tests/`, and `e2e/`.
- Use `./` only for same-directory sibling imports.
- Do not introduce `../` parent-relative imports inside `src/`.

## 4. Internationalization (`i18next` + `react-i18next`)

- Every user-facing string, explanation, and accessible label must ship in both **Bahasa Indonesia (`id`, default)** and **English (`en`)**.
- Store all copy in centralized namespace JSON catalogs under `src/locales/id/<namespace>.json` and `src/locales/en/<namespace>.json` (one namespace per feature plus `common` and `app`), registered in `src/shared/i18n.ts` and typed via `src/types/i18next.d.ts`.
- Use `useTranslation('<namespace>')` (and `keyPrefix` for sub-sections) in React components, and `i18n.t('<ns>:<key>', { lng: locale, ... })` in non-React/pure TypeScript modules.
- Use `i18next` interpolation (`{{var}}`) and pluralization (`_one` / `_other`) instead of `locale === 'en'` string-building ternaries. Do not create inline bilingual copy objects or `copy.ts` files inside components.
- Keep `id` and `en` JSON catalogs in strict key parity (enforced by `tests/shared/i18n.test.ts`).
- Keep all translations statically bundled (zero runtime network requests) and decoupled from `lab-store.ts` so language switches update in place without resetting shots, playback, or progress.

## 5. Core Engineering Invariants

- **Offline & browser-only**: No runtime account, backend API, or network fetch is required beyond serving static assets.
- **Imperative playback clock**: Keep 60fps animation outside React via `clock` in `src/domain/playback.ts` (driving the 2D Canvas compositor in `src/features/table/table.tsx` and direct DOM `<output>` refs in timeline/debug views).
- **Single cohesive lab store**: Coordinate shot setup, undo history, playback phase, target zone, ghost guide, debug cursor, and shared links in `src/state/lab-store.ts` so transitions stay atomic.
- **Data isolation**: Keep learner prediction stats (`pool-physics-lab:attempts:v1`) strictly separate from real-table validation trials (`pool-physics-lab:trials:v1`), and never persist video blobs, filenames, or trajectories in the journal, shot library, or share links.

## 6. Commit Message Convention (Conventional Commits)

- Follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/):
  ```text
  <type>(<optional scope>): <concise imperative summary>
  ```
- Allowed types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `style`, `perf`, `build`, `ci`.
- Prefer scopes matching the repository architecture when changes are localized (for example: `physics`, `domain`, `shared`, `state`, `app`, `i18n`, `table`, `prediction`, `practice`, `zone`, `ghost`, `playback`, `debug`, `library`, `sharing`, `deflection`, `validation`, `video`, `docs`, `e2e`, `agents`, `deps`).
- Use lowercase imperative mood in the subject line (no trailing period, keep under 72 characters). Use `!` after the type/scope (or a `BREAKING CHANGE:` footer) for breaking changes.
- Keep commits atomic and single-purpose (for example, separate structural renames from feature logic or doc updates).

## 7. Verification & Dependency Hygiene

- Before committing, run:
  ```sh
  bun run typecheck
  bun run lint
  bun run test
  bun run build
  ```
- Run Playwright E2E (`bun run e2e` or `CHROMIUM_PATH=<path> bun run e2e`) when changing UI flows, storage, video analysis, or localization.
- Keep `bun.lock` in sync with `package.json` whenever dependencies change, and avoid committing duplicate lockfiles (such as `package-lock.json` or `pnpm-lock.yaml`).
