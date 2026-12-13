# OpenFlow

OpenFlow helps students prepare for campus placement tests and technical interviews. Practice data structures and algorithms (DSA), aptitude, and CS fundamentals with **46 exercises** and an **eight-minute mock**. You can get started without an account or API key.

OpenFlow is a beginner-friendly, open-source learning platform for campus placements and technical interviews. Explore structured DSA, aptitude and computer science practice with **52 exercises**, timed assessments, study tools and optional personalized learning progress. Start without an account or API key.

[Explore learning tracks](https://open-flow-sable.vercel.app/tracks) · [Study tools](https://open-flow-sable.vercel.app/study) · [Live practice library](https://open-flow-sable.vercel.app/dashboard) · [Run locally](#run-locally) · [Find a good first issue](https://github.com/ali0786mehdi/OpenFlow/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22) · [Contribution guide](CONTRIBUTING.md)

## Support OpenFlow

- **Star the repository** if you find OpenFlow useful or enjoy contributing. Your support helps more students and first-time open-source contributors discover the project.
- **Share OpenFlow with fellow learners and developers** who are looking for a welcoming place to practise their skills and begin their open-source journey.
- **Explore our [good first issues](https://github.com/ali0786mehdi/OpenFlow/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22)** and [contribution guide](CONTRIBUTING.md) to get involved. Every thoughtful contribution helps improve the learning experience for the community.

Starring is entirely optional and is not a requirement for issue assignment or contribution review.

## Structured learning tracks

The homepage now features three dedicated subject cards. Each subject page groups actual exercises by topic and computes counts dynamically from the catalog. The learning journey is **Home → Track → Topic group → Exercise → Review**.

| Track | Exercises | What you do |
| --- | ---: | --- |
| [DSA](content/dsa.json) | 20 | Implement a solution in your editor, check the examples, then compare your approach and complexity with the Python reference. Topics include linked lists, binary search, graphs, heaps, dynamic programming, and greedy algorithms. |
| [Aptitude](content/aptitude.json) | 20 | Solve quantitative, logical, and verbal questions. Check the worked answers for topics such as recruiting-funnel data interpretation, work rates, probability, and ordering. |
| [CS fundamentals](content/cs.json) | 12 | Answer interview questions on SQL, databases, operating systems, networks, OOP, and Git. Each answer includes an explanation. |

Counts above reflect the current question banks; the website calculates exercise and topic counts automatically. Explore the dedicated subject pages using the website navigation below.

## Platform features

| Feature | Description |
| --- | --- |
| Learning hub | Three subject cards, dedicated track pages and topic-wise exercise lists. |
| DSA practice | Hints, examples, Python reference solutions and complexity analysis; self-reported completion. |
| Aptitude and CS quizzes | Multiple-choice questions with worked explanations. |
| Practice dashboard | Search, track filters, missed-question review and optional account progress. |
| Timed mock | Six questions in eight minutes with answer review. |
| Study tools | Daily challenge, recommended next exercises, completion summary, bookmarks and JSON progress export. |
| Learner accounts | Optional email sign-in and configured GitHub OAuth; private synced practice answers. |

### Website navigation

| Page | Route |
| --- | --- |
| Home | [`/`](https://open-flow-sable.vercel.app/) |
| Learning hub | [`/tracks`](https://open-flow-sable.vercel.app/tracks) |
| DSA | [`/tracks/dsa`](https://open-flow-sable.vercel.app/tracks/dsa) |
| Aptitude | [`/tracks/aptitude`](https://open-flow-sable.vercel.app/tracks/aptitude) |
| CS Fundamentals | [`/tracks/cs-fundamentals`](https://open-flow-sable.vercel.app/tracks/cs-fundamentals) |
| Practice | [`/dashboard`](https://open-flow-sable.vercel.app/dashboard) |
| Mock | [`/mock`](https://open-flow-sable.vercel.app/mock) |
| Study tools | [`/study`](https://open-flow-sable.vercel.app/study) |
| Account | [`/account`](https://open-flow-sable.vercel.app/account) (when configured) |

## Practice library and progress

For greedy interview practice, start with [room scheduling](https://open-flow-sable.vercel.app/practice/interview-room-bookings), then try [minimum-cost batch merging](https://open-flow-sable.vercel.app/practice/minimum-batch-merge-cost).

In `/dashboard`, combine search terms across title, topic, track, and DSA difficulty (for example, `medium greedy`) and use **Missed questions** to revisit incorrect quiz answers. DSA exercises are marked self-solved. Guest progress stays in the current browser. On deployments with accounts enabled, signed-in learners get a private dashboard, synced practice answers, and a next exercise for each track. Guest answers stay separate on shared computers. Timed mock attempts remain local to the current tab and learner.

Guest tabs on the same origin share progress. Each exercise is saved separately so edits to different exercises survive concurrent writes. If two tabs edit the same exercise, the last saved value wins. Older saved progress is read as a fallback until that exercise is updated or cleared. Guest progress stays separate across browsers, profiles, and origins, and clearing site data removes it.

For a timed attempt, open `/mock`. Each mock draws three aptitude questions and three CS questions. Refreshing the same tab preserves your answers and deadline. When you finish or time expires, review your score and the explanation for each answer.

Study-tool bookmarks are stored locally in the browser profile and are not synced to accounts. Completion includes self-reported coding exercises; it does not predict placement success.

## Technology and repository architecture

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 15, React 19, TypeScript |
| Design | Responsive CSS, dark-theme tokens and inline SVG icons |
| Curriculum | JSON question banks and catalog-driven topic grouping |
| Optional accounts and progress | Supabase Auth, PostgreSQL and row-level security |
| Testing | Python unittest, Node.js, TypeScript, Playwright, GitHub Actions |
| Hosting | Vercel |

```text
app/
  tracks/              Learning hub and subject routes
  dashboard/           Practice library
  practice/            Individual exercises
  mock/                Timed assessments
  study/               Study tools
  account/             Optional sign-in
components/tracks/     Shared learning cards and icons
content/               DSA, aptitude and CS JSON banks
lib/                   Catalog, topic grouping, auth and progress
supabase/              Database migrations and ownership checks
tests/                 Content, progress and browser tests
.github/               Repository workflows
```

## Run locally

Install Node.js 22 with npm, then run:

```sh
git clone https://github.com/ali0786mehdi/OpenFlow.git
cd OpenFlow
npm ci
npm run dev
```

Open the [local learning hub](http://localhost:3000/tracks) or [local practice library](http://localhost:3000/dashboard). For a first coding drill, try [Find a pair within the exact budget](http://localhost:3000/practice/pair-budget).

## Enable learner accounts

1. Create or select a Supabase project for OpenFlow. Apply [the practice answers migration](supabase/migrations/202612090001_practice_answers.sql) with the SQL editor or the Supabase CLI. It enables row-level security and restricts each learner to their own rows.
2. Enable the Email provider and configure an email sender for public sign-ups. Set the Auth Site URL to your OpenFlow origin. Allow the exact callback URL `https://YOUR-OPENFLOW-DOMAIN/account`. For local development, also allow `http://localhost:3000/account`. Email sign-in links must be opened in the browser that requested them.
3. Copy [.env.example](.env.example) to `.env.local` and set the project URL and **publishable** key. Add the same values to the OpenFlow Vercel project and rebuild. Keep secret and service-role keys out of frontend settings.
4. For GitHub sign-in, configure a GitHub OAuth application using the callback URL displayed by Supabase, enable the GitHub provider there, then set `NEXT_PUBLIC_GITHUB_SIGN_IN=true` and rebuild.
5. Visit `/account`, sign in, answer an exercise, and check the dashboard from a second device using the same account. On a test database run [the ownership checks](supabase/tests/owner_access.sql) to exercise guest and two-user permissions.

## Winter of Code Social 2026

OpenFlow is an accepted WOCS project. [Register with Code Social](https://woc.codesocial.tech), then choose a [WOCS issue](https://github.com/ali0786mehdi/OpenFlow/issues?q=is%3Aissue+is%3Aopen+label%3Awocs). Use the [Code Social Discord](https://discord.gg/MSTNyRSPYW) and look for OpenFlow under `#find-a-project` for public project discussions.

Pick an open issue, check its assignee, comment with your approach and request assignment. Wait for maintainer assignment before implementation. The contribution guide covers forking, adding an exercise, and opening a pull request. [Good first issues](https://github.com/ali0786mehdi/OpenFlow/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22) · [Contribution guide](CONTRIBUTING.md)

| If you enjoy… | Start here |
| --- | --- |
| Writing questions and explanations | Add an original exercise to a [question bank](content/). Include a boundary case for DSA or four distinct options and a worked answer for a quiz. |
| Frontend development | Improve the [practice library](app/dashboard/library.tsx) or the [timed mock](app/mock/page.tsx). The app uses Next.js, React, and TypeScript. |
| Testing | Extend the [Python content checks](tests/test_content.py), which validate question entries and run DSA reference solutions against their published examples. |

### Check a contribution

With Node.js 22, npm and Python 3 installed, run these checks from the repository root. See CONTRIBUTING.md for the full verification workflow. Browser tests run in guest mode without Supabase credentials.

```sh
python -m unittest discover -s tests
node --test tests/guest-progress.test.mjs
npm run typecheck
npm run build
npx playwright install chromium
npm run test:filters
```

## Roadmap

### Available now

- Structured learning tracks and topic groups ([#81](https://github.com/ali0786mehdi/OpenFlow/pull/81)).
- Practice dashboard, timed mocks, optional accounts and study tools.

### Current contributor priorities

- [#82 — Polish the three main learning cards](https://github.com/ali0786mehdi/OpenFlow/issues/82).
- [#83 — Improve topic cards and exercise lists](https://github.com/ali0786mehdi/OpenFlow/issues/83).
- [#84 — Refine track headers and navigation](https://github.com/ali0786mehdi/OpenFlow/issues/84).
- [#6 — SQL query-writing exercises](https://github.com/ali0786mehdi/OpenFlow/issues/6).
- Expand original exercises, including backtracking and longer verbal reasoning sets.

### Planned direction

- Dedicated topic lessons with concepts, worked examples and practice.
- Progressive beginner-to-advanced learning paths.
- Modular content folders while preserving existing exercise IDs.
- Topic-level progress, achievements and daily learning streaks.
- Coding assessments with language-specific test cases.

Planned milestones are not shipped features.

## The People Behind OpenFlow

<p align="center">
  <b>Built by contributors. Driven by curiosity. Open to everyone.</b>
</p>

Every contribution makes OpenFlow a better learning platform for the next developer.

<p align="center">
  <a href="https://github.com/ali0786mehdi/OpenFlow/graphs/contributors">
    <img src="https://contrib.rocks/image?repo=ali0786mehdi/OpenFlow" alt="OpenFlow Contributors" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/Adonaaai">@Adonaaai</a> ·
  <a href="https://github.com/KLATBOSS">@KLATBOSS</a> ·
  <a href="https://github.com/Nandaninaulaa">@Nandaninaulaa</a> ·
  <a href="https://github.com/Siddharth-AI">@Siddharth-AI</a> ·
  <a href="https://github.com/suirindo">@suirindo</a> ·
  <a href="https://github.com/YUCAVALCANTE">@YUCAVALCANTE</a>
</p>

The names above recognize community members with merged pull requests at the time of this update. Explore the contributor graph for ongoing contributions.

<p align="center">
  <b>Your next contribution starts here.</b>
</p>

<p align="center">
  <a href="https://github.com/ali0786mehdi/OpenFlow/issues">Explore Open Issues</a>
  ·
  <a href="./CONTRIBUTING.md">Contribution Guide</a>
  ·
  <a href="https://github.com/ali0786mehdi/OpenFlow/graphs/contributors">Meet Our Contributors</a>
</p>

[MIT license](LICENSE) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security policy](SECURITY.md)
