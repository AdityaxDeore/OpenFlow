# OpenFlow maintenance

## Dependency updates

Dependabot checks npm and GitHub Actions on Mondays at 09:00 India time.
Patch and minor updates share a PR per ecosystem. Major updates stay separate.
Version update PRs are capped at three for npm and two for Actions. Review each
group's changelog and lockfile changes. If a group fails, isolate the failing
dependency before accepting the others.

## Reviewing a pull request

1. Open the latest Checks run. Review the contributor report and verify the
   proposed merge against current main. A skipped or stale check is inconclusive.
2. For exercise changes, check the solution, distractors, examples and teaching
   value. For interface changes, check the preview on narrow and wide screens.
3. Inspect dependency changes, authentication, database permissions and workflow
   changes manually. Separate deployment authorization issues from code failures.
4. Confirm the right issue and contributor before applying program labels.
   Dependency bot PRs are maintenance work and do not earn program points.
5. After merging, check the new main commit's verification job and deployment.
   If either fails, investigate before merging further changes.

These files do not grant automatic merge permission or configure branch protection.
