# OpenFlow architecture

The curriculum uses individual JSON files. Application routes and feature modules retain their existing paths.

## Decision

Retain a single Next.js App Router application with React, TypeScript, CSS and optional Supabase. Use a feature-oriented modular monolith. Avoid microservices, additional state libraries, monorepo tooling or a separate backend without measured need.

## Current layout

- app/: routes, page composition, route-local UI and global styles.
- components/tracks/: shared learning track cards and icons.
- lib/: curriculum, track selectors, account, progress and filter helpers.
- content/: one authoritative JSON object per exercise, grouped by track and topic.
- tests/: Python content tests, Node guest-progress tests and Playwright browser tests.
- supabase/: migrations and ownership checks.

## Target layout (incremental, not current)

```text
src/
  app/                  # URL routes, metadata, page composition
  features/
    learning/           # curriculum types, catalog, selectors, track UI
    practice/           # exercise UI and search filters
    assessment/         # mock session, timer, scoring and UI
    progress/           # progress validation, storage adapters, hooks
    auth/               # account provider, hooks and sign-in UI
    study/              # bookmarks, daily challenge, recommendations, export
  components/           # genuinely shared UI and layout
  lib/supabase/         # technical client configuration
  styles/               # global tokens, resets and accessibility
content/                # author-facing curriculum
  dsa/<topic>/<id>.json
  aptitude/<topic>/<id>.json
  cs-fundamentals/<topic>/<id>.json
schemas/                # content contracts when introduced
scripts/                # deterministic generation and verification
tests/                  # content, unit, browser
supabase/               # unchanged database migrations and policy tests
docs/
```

Do not create empty directories. The src/ move is optional until its benefits outweigh import/config churn; make it a separate mechanical PR if adopted. Until migration, follow existing paths.

## Dependency boundaries

Routes compose features. Learning owns curriculum types and selectors; practice, assessment and study may consume that public API. Progress consumes curriculum validation and auth identity; auth must not depend on progress. Shared UI and technical infrastructure must not import feature internals. Keep server-only code out of client imports, keep browser storage behind client boundaries, and never expose service-role keys. Avoid circular dependencies and speculative abstractions. Prefer explicit imports and existing @/ alias; update tsconfig and test imports together if moving to src/.

## Naming and style

Use lowercase kebab-case for folders, helpers, content IDs and topic slugs; PascalCase for named React components and their CSS modules; use Next.js reserved filenames for routes. Keep route-specific styles scoped. Reuse global --bg, --surface, --line, --ink, --muted and --accent tokens and existing track accents; preserve visible focus, contrast, reduced-motion preferences and responsive layout. Do not rename public URL segments or exercise IDs as part of cleanup.

## Curriculum migration contract

The Node generator reads the track folders, checks IDs, track names and paths, and writes ignored JSON arrays to `generated/` for application and test imports. The npm dev, build, typecheck and browser test scripts regenerate them first. For direct tool invocations run `npm run catalog` first. Run the Python suite to check raw duplicate keys, exercise schemas, examples, source parity and deterministic order.

The frozen `scripts/original-order.json` preserves the sequence of the original exercises. New exercises follow those IDs sorted by ASCII ID within each track, independent of filesystem enumeration. Adding an exercise can change the daily selection or next link. URLs and stored answers use stable IDs. The README links to the live counts on the learning hub so simultaneous contributions do not require editing the same lines.

## Compatibility and quality gates

Preserve public routes, exercise IDs, guest storage keys and legacy fallback, account identity boundaries, Supabase policies, mock session keys and deadlines, bookmark behavior and current features. Each refactor needs tests proportional to risk: content/reference checks, guest storage tests, typecheck, production build, browser navigation and mobile tests; authenticated persistence and RLS checks on a safe test environment before changes affecting those paths. Run existing checks from CONTRIBUTING.md. Never bypass required checks or use elevated credentials for untrusted contributor code; Python -I is not a sandbox.

## Migration sequence

1. Restore README validation and verify baseline CI.
2. Publish these conventions and coordinate active work.
3. Finish or coordinate overlapping contributor PRs; extract one feature at a time with behavior parity.
4. Introduce explicit curriculum types and validation; coordinate indexed catalog issue.
5. Migrate content atomically with parity checks, automated stats and updated contributor instructions.
6. Scope CSS and strengthen tests as affected features are migrated.

Each step requires its own reviewable PR. Do not move active contributor files until their owners are coordinated. See [migration coordination](MIGRATION.md) for the phase-0 snapshot.
