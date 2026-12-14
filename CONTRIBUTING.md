# Contributing to OpenFlow

Choose an [open issue](https://github.com/ali0786mehdi/OpenFlow/issues). Comment with your approach and check the assignee before starting overlapping work. For a new exercise, open a practice-content issue with its track, topic and learning objective.

## Set up your fork

Fork OpenFlow on GitHub. Replace YOUR-USERNAME with your GitHub login.

```sh
git clone https://github.com/YOUR-USERNAME/OpenFlow.git
cd OpenFlow
git remote add upstream https://github.com/ali0786mehdi/OpenFlow.git
git switch -c feature/your-topic
npm ci
npm run dev
```

Use Node.js 22 and Python 3. Visit `http://localhost:3000/dashboard`.

## Start another contribution

Finish or save any work in progress first. Run `git status --short` and
continue only if it prints nothing. Keep using the `upstream` remote from
your fork setup:

```sh
git switch main &&
git fetch upstream &&
git merge --ff-only upstream/main
```

If this fails, stop and inspect your local `main`; do not reset it or use
your previous topic branch as the base. If it succeeds, run
`git log --oneline upstream/main..main`. If the log shows local commits,
stop and move that work to a separate branch before continuing. Otherwise
create a fresh topic branch:

```sh
git switch -c feature/next-topic
```

You are now on `feature/next-topic`, based on the current upstream
`main`. Your previous topic branch is unchanged.

## Add an exercise

Add one entry to the relevant bank. Follow a neighboring entry as a complete example. Use an original prompt, an unambiguous answer and a stable lowercase hyphenated ID of at most 160 characters. Avoid the reserved name `constructor` because the app stores answers in JavaScript objects. Other contributors and saved progress refer to that ID.

| Bank | Required content |
| --- | --- |
| `content/dsa.json` | Track, topic, difficulty (`level`), title, constraints in the prompt, hint, explanation, complexity and Python `solve` implementation. Add example pairs of `[argument_list, expected_return]`, including a boundary case. |
| `content/aptitude.json` | Aptitude track, topic, title, prompt, four distinct options, zero-based correct answer index, and a worked explanation. Show units and intermediate calculations when relevant. |
| `content/cs.json` | CS fundamentals track, topic, title, prompt, four distinct options, zero-based correct answer index and a technical explanation. State any language or database assumptions. |

Use content you have permission to publish under the repository license. Keep distractors plausible and check the answer independently. The quiz grader and mock use the same bank.

### Resolve a catalog conflict

Keep each distinct exercise in its own object, separated by a comma. Compare IDs against the latest base before resolving a conflict. Accepting both sides can leave duplicate keys inside one object, silently hiding an exercise. Keep existing IDs stable so saved progress still resolves.

After editing a bank, run these commands from the repository root. Replace upstream/main with your local reference to the latest OpenFlow main branch if needed.

```sh
python scripts/catalog_counts.py
CATALOG_BASE_SHA=$(git rev-parse upstream/main) python -m unittest discover -s tests
git diff --check
```

The first command refreshes the README total and track counts. Review and commit the README alongside the bank. The comparison flags missing IDs in each bank, even when the total stays unchanged.

## Verify and submit

```sh
python -m unittest discover -s tests
node --test tests/guest-progress.test.mjs
npm run typecheck
npm run build
npx playwright install chromium
npm run test:filters
npx playwright test -c tests/account/playwright.config.ts
```

The filter suite starts its own local server and uses Chromium in guest mode. It needs no account or Supabase credentials.

Open the exercise, try the incorrect and correct answers where applicable, and reload the page to check progress. For interface changes, also check keyboard navigation and a narrow screen. Push your branch to your fork and open a pull request against `ali0786mehdi/OpenFlow:main`. Link the issue, explain the change and list the checks you ran.

## Winter of Code Social 2026

Register at [Winter of Code Social](https://woc.codesocial.tech) to qualify for points. To claim an issue, check its assignee, comment with your proposed approach, and wait for a maintainer to assign it. If you need help or can no longer work on it, leave an update on the issue so someone else can pick it up. Keep design questions on GitHub or in OpenFlow’s project discussion under `#find-a-project` on the [Code Social Discord](https://discord.gg/MSTNyRSPYW).

### AI-assisted contributions

AI assistance is welcome. Describe what you used it for in your PR, verify the result, and be prepared to explain the change. For exercises, check the answer, examples and complexity yourself.

### Reviews and points

The issue label estimates the scope. Before merging an eligible PR, the project admin or assigned mentor reviews the actual contribution and applies `wocs` plus exactly one lowercase level label.

| PR label | Typical scope | Points |
| --- | --- | ---: |
| `level 1` | A focused beginner exercise, documentation change, or small UI fix | 2 |
| `level 2` | A multi-step implementation or a tested practice feature | 5 |
| `level 3` | A substantial change spanning features, data, and tests | 11 |

The level is final at merge. Tracking requires a registered contributor, correct PR labels, and an active program webhook. See the [WOCS leaderboard](https://woc.codesocial.tech/leaderboard).
