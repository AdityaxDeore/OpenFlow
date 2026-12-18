# Account achievements

Apply the practice answers migration first, then the achievement migration. Deploy the matching web code after the database checks pass. No new environment variables or privileged browser keys are required.

## Data and ownership

A database trigger runs in the same transaction as each signed-in numeric practice answer. It checks ownership and records the initial choice and the first UTC day of each distinct choice for that learner and exercise. The primary key and conditional upsert prevent repeats from changing the original dates. Self-solved booleans are ignored. Retries delete the practice answer but keep the achievement record. Deleting the auth user removes both.

Only the owner can read the evidence through the API. API clients have no write grant. The trigger function lives in a non-exposed schema and uses a fixed search path. Keep that schema out of API settings. No user identifiers or badge data are publicly readable.

The app checks the current catalog answer against saved choices. Unknown exercises are ignored. Keep exercise IDs and option order stable or migrate evidence when changing a question. Account history starts when the migration is applied. Existing correct answers count toward totals but do not invent streak dates. Previous device-only history stays on that device and is excluded from signed-in counts. Guests still use local calendar days. A direct API submission is possible, so these are practice milestones, not verified credentials.

## Verification

The achievement database workflow runs PostgreSQL 17 with disposable auth roles and a minimal auth fixture. On an isolated Supabase test project, run supabase/tests/achievement_evidence.sql as postgres after applying both migrations. It uses two temporary users and rolls back. Never run the fixture on production.

The account Playwright suite uses a mock API to check two fresh browser contexts, guest isolation, read failures and retry. For a live smoke test, use a test account to miss a new quiz, retry it correctly, then reopen /achievements on a second device. Both should show the same correction.

## Rollback

Revert the application code first. To pause collection without deleting existing records, run the following as the migration owner.

```sql
alter table public.practice_answers disable trigger capture_achievement;
```

Re-enable with ENABLE TRIGGER after fixing the issue. No activity is collected during the pause. A failed database trigger rolls back the practice write. A failed badge read alone does not roll it back.
