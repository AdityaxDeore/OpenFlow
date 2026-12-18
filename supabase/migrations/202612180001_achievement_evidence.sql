-- Requires practice_answers. Store at most four first-seen dates per exercise.
-- There is no client endpoint for awarding badges or supplying dates.
create table public.achievement_evidence (
  learner_id uuid not null references auth.users(id) on delete cascade,
  exercise_id text not null check (length(exercise_id) between 1 and 160),
  first_choice smallint not null check (first_choice between 0 and 3),
  choice_days jsonb not null check (jsonb_typeof(choice_days) = 'object'),
  primary key (learner_id, exercise_id)
);

alter table public.achievement_evidence enable row level security;
revoke all on public.achievement_evidence from public, anon, authenticated;
grant select on public.achievement_evidence to authenticated;
create policy read_own_achievements on public.achievement_evidence
  for select to authenticated using (learner_id = (select auth.uid()));

-- This trigger needs insert/update privileges that API clients must never have.
create schema if not exists openflow_internal;
revoke all on schema openflow_internal from public, anon, authenticated;
create function openflow_internal.capture_achievement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  choice smallint;
  stamp integer := (statement_timestamp() at time zone 'UTC')::date - date '1970-01-01';
begin
  if tg_relid <> 'public.practice_answers'::regclass
     or auth.uid() is distinct from new.learner_id
     or new.answer not in ('0'::jsonb, '1'::jsonb, '2'::jsonb, '3'::jsonb) then
    return new;
  end if;

  choice := (new.answer #>> '{}')::numeric::smallint;
  insert into public.achievement_evidence as evidence
    (learner_id, exercise_id, first_choice, choice_days)
  values (new.learner_id, new.exercise_id, choice, jsonb_build_object(choice::text, stamp))
  on conflict (learner_id, exercise_id) do update
    set choice_days = evidence.choice_days || excluded.choice_days
    where not (evidence.choice_days ? choice::text);
  return new;
end;
$$;
revoke all on function openflow_internal.capture_achievement() from public, anon, authenticated;

create trigger capture_achievement
after insert or update of answer on public.practice_answers
for each row execute function openflow_internal.capture_achievement();
