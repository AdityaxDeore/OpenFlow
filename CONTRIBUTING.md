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

Create one JSON object in `content/<track>/<topic>/<id>.json`. For example, see [pair-budget](content/dsa/hash-maps/pair-budget.json). Follow a neighboring entry as a complete example. Use an original prompt, an unambiguous answer and a stable lowercase hyphenated ID of at most 160 characters. Avoid the reserved name `constructor` because the app stores answers in JavaScript objects. Other contributors and saved progress refer to that ID.

| Bank | Required content |
| --- | --- |
| `content/dsa/` | Track, topic, difficulty (`level`), title, constraints in the prompt, hint, explanation, complexity and Python `solve` implementation. Add example pairs of `[argument_list, expected_return]`, including a boundary case. |
| `content/aptitude/` | Aptitude track, topic, title, prompt, four distinct options, zero-based correct answer index, and a worked explanation. Show units and intermediate calculations when relevant. |
| `content/cs-fundamentals/` | CS fundamentals track, topic, title, prompt, four distinct options, zero-based correct answer index and a technical explanation. State any language or database assumptions. |

Use content you have permission to publish under the repository license. Keep distractors plausible and check the answer independently. The quiz grader and mock use the same bank.

### Add or port a question

1. Choose the folder above. Convert the topic to lowercase with a hyphen between groups of letters or digits. For example, `Speed & distance` becomes `speed-distance`. The filename must match the ID exactly.
2. If your branch still edits an old shared bank, save your question before syncing with main. Copy its object into its own file, without the outer array or trailing comma. Keep the existing ID. Drop only your obsolete shared-bank and count edits after confirming the new file contains your changes.
3. Run `npm run catalog` and inspect the track totals. This also refreshes the catalog when a development server is running. Restarting `npm run dev` does the same thing.
4. Commit the exercise file. Leave `generated/`, `scripts/original-order.json` and README totals alone. The learning hub calculates live counts from the catalog.

CI compares IDs against the pull request base. To check locally, fetch the latest main and use `CATALOG_BASE_SHA=$(git rev-parse upstream/main) python -m unittest discover -s tests` in a POSIX shell, substituting your remote name if needed.


### Troubleshoot missing PR base commits

CI uses shallow checkouts (`fetch-depth: 2`), so the exact PR
base commit may be unavailable, causing `fatal: bad object`
or `fatal: not a tree object`.

Both CI jobs run `scripts/ensure_base_commit.py` using:
- `BASE_SHA`: Exact PR base commit SHA.
- `BASE_REPOSITORY`: Trusted base repository (owner/name).
- `BASE_REF`: Trusted base branch.

The helper verifies the commit and tree, fetches the exact SHA
at depth 1 if missing, then retries from the trusted base branch
at depths 64, 256 and 1024. It fails explicitly if the exact
base remains unavailable.

**Reproduce:** Create a temporary repository with diverged base
and feature branches. Shallow-clone the feature branch using
`git clone --depth 1` and a `file://` URL. Confirm that
`git cat-file -e "<base-sha>^{commit}"` fails. Fetch the exact
SHA with `git fetch --no-tags --depth=1 origin <base-sha>`,
then verify the commit, tree and `git diff` comparison succeed.

**Verify:**
```sh
python -m unittest discover -s tests -p "test_ensure_base_commit.py" -v
python -m unittest discover -s tests
```

Confirm both `contributor-review` and `verify` pass in PR CI.
If fetching fails, check the SHA, repository, branch and access;
contact a maintainer rather than skipping validation or
substituting a different commit.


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

Use `npm run typecheck` to run the TypeScript 7 CLI (`typescript7`). The separate `typescript` 5.x dependency remains installed for framework compatibility. Run both typecheck and the Next.js 16 production build; do not remove either compiler dependency without verifying compatibility.

The filter suite starts its own local server and uses Chromium in guest mode. It needs no account or Supabase credentials.

Open the exercise, try the incorrect and correct answers where applicable, and reload the page to check progress. For interface changes, also check keyboard navigation and a narrow screen. Push your branch to your fork and open a pull request against `ali0786mehdi/OpenFlow:main`. Link the issue, explain the change and list the checks you ran.

### Automated review

Open the PR’s **Checks** tab and follow the Actions run to its summary. The read-only `contributor-review` job compares added or edited exercises against the proposed merged catalog. Identical prompts after trimming with matching options, answer and code fail the check. Similar titles or prompts, placeholder explanations, repeated examples and similar choices are suggestions. A reviewer still needs to verify correctness, originality and difficulty.

Use a local issue number such as `Refs #123` in the PR title or description. The reviewer checks up to five issue references for status and assignment and checks for the same references in up to 100 open PRs. Missing links, assignment differences and overlaps are advisory. An unavailable lookup is reported separately. Edit the description or rerun checks to refresh the report.

The `verify` summary lists passed, failed and skipped steps, including browser tests. Neither job approves or merges changes, posts comments or awards points.

## Winter of Code Social 2026

Register at [Winter of Code Social](https://woc.codesocial.tech) to qualify for points. To claim an issue, check its assignee, comment with your proposed approach, and wait for a maintainer to assign it. If you need help or can no longer work on it, leave an update on the issue so someone else can pick it up. Keep design questions on GitHub or in OpenFlow’s project discussion under `#find-a-project` on the [Code Social Discord](https://discord.gg/MSTNyRSPYW).

### AI-assisted contributions

AI assistance is welcome. Describe what you used it for in your PR, verify the result, and be prepared to explain the change. For exercises, check the answer, examples and complexity yourself.

### Reviews and points

The issue label estimates the scope. Before merging an eligible PR, the project admin or assigned mentor reviews the actual contribution and applies `wocs` plus exactly one lowercase level label.

The read-only contributor review reports WOCS scoring readiness during normal PR checks. A separate lightweight `WOCS Scoring Readiness` workflow refreshes this advisory when PR labels are added or removed, without replacing required validation checks. Before manually merging, a maintainer reviews the actual contribution scope and confirms `wocs` plus exactly one lowercase level label. Reports do not verify registration, award points, approve PRs, or modify the webhook.

| PR label | Typical scope | Points |
| --- | --- | ---: |
| `level 1` | A focused beginner exercise, documentation change, or small UI fix | 2 |
| `level 2` | A multi-step implementation or a tested practice feature | 5 |
| `level 3` | A substantial change spanning features, data, and tests | 11 |

The level is final at merge. Tracking requires a registered contributor, correct PR labels, and an active program webhook. See the [WOCS leaderboard](https://woc.codesocial.tech/leaderboard).
