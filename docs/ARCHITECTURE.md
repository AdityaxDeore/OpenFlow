# OpenFlow architecture

Status: accepted direction for incremental modernization; proposed paths are not yet migrated. Scope of phases 0–1: stabilization and documentation only.

## Decision

Retain a single Next.js App Router application with React, TypeScript, CSS and optional Supabase. Use a feature-oriented modular monolith. Avoid microservices, additional state libraries, monorepo tooling or a separate backend without measured need.

## Current layout

- app/: routes, page composition, route-local UI and global styles.
- components/tracks/: shared learning track cards and icons.
- lib/: curriculum, track selectors, account, progress and filter helpers.
- content/: three JSON banks; still the authoritative curriculum.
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

Until a dedicated migration is merged, add exercises to the current JSON banks and maintain the existing README count contract. Future per-exercise files must preserve exact IDs, payloads, track labels, topic strings and catalog ordering (including next-exercise behavior and daily challenge selection). Use an explicit ordering manifest or equivalent stable rule, not filesystem order. Build a deterministic validated catalog from source files, reject duplicate IDs and invalid schemas, and ensure build/dev/test entrypoints use it consistently. Avoid dual writable sources. Automate README statistics through a clearly delimited generated section; retain strict validation and test stale counts. Do not migrate content or alter its schema during phases 0–1.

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
