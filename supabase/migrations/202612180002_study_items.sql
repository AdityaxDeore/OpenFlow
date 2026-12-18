-- One private roadmap and one private note per exercise, isolated by learner.
create table public.study_items (
  learner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_key text not null check (item_key = 'roadmap' or item_key ~ '^note:[a-z0-9-]{1,160}$'),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 16384),
  revision uuid not null default gen_random_uuid(),
  primary key (learner_id, item_key),
  constraint study_item_shape check ((
    case when item_key = 'roadmap' then
      payload ?& array['created','days','done','focus'] and
      jsonb_typeof(payload->'created') = 'number' and
      payload->'days' in ('7'::jsonb, '15'::jsonb, '30'::jsonb) and
      jsonb_typeof(payload->'done') = 'array' and
      jsonb_typeof(payload->'focus') = 'array'
    else
      payload ?& array['note','category','resolved'] and
      jsonb_typeof(payload->'note') = 'string' and char_length(payload->>'note') <= 1000 and
      jsonb_typeof(payload->'resolved') = 'boolean' and
      payload->>'category' in ('Concept gap','Calculation','Wrong approach','Time management',
        'Careless mistake','Forgotten formula','Other')
    end
  ) is true)
);

alter table public.study_items enable row level security;
revoke all on public.study_items from public, anon, authenticated;
grant select, delete, insert (learner_id, item_key, payload), update (payload)
  on public.study_items to authenticated;
create policy own_study_items on public.study_items for all to authenticated
  using (learner_id = (select auth.uid()))
  with check (learner_id = (select auth.uid()));

create function openflow_internal.refresh_study_revision()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.revision := gen_random_uuid();
  return new;
end;
$$;
revoke all on function openflow_internal.refresh_study_revision() from public, anon, authenticated;
create trigger refresh_study_revision before update on public.study_items
  for each row execute function openflow_internal.refresh_study_revision();
