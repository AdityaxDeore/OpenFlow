-- Test fixture only. Always roll back. Requires both OpenFlow migrations.
begin;
insert into auth.users (id) values
  ('f0200000-0000-4000-8000-000000000001'),
  ('f0200000-0000-4000-8000-000000000002');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'f0200000-0000-4000-8000-000000000001', true);
insert into public.practice_answers (exercise_id, answer)
  values ('pair-budget','true'), ('sql-null','2');
delete from public.practice_answers where exercise_id = 'sql-null';
insert into public.practice_answers (exercise_id, answer) values ('sql-null','0');
update public.practice_answers set answer = '2' where exercise_id = 'sql-null';
do $$
declare
  stamp integer := (statement_timestamp() at time zone 'UTC')::date - date '1970-01-01';
begin
  if (select count(*) from public.achievement_evidence) <> 1 or not exists (
    select 1 from public.achievement_evidence where exercise_id = 'sql-null'
      and first_choice = 2 and choice_days = jsonb_build_object('2', stamp, '0', stamp)
  ) then raise exception 'First choice or days lost across retries'; end if;
  if has_table_privilege(current_user, 'public.achievement_evidence', 'INSERT,UPDATE,DELETE,TRUNCATE')
     or has_schema_privilege(current_user, 'openflow_internal', 'USAGE') then
    raise exception 'Learner has write or internal access';
  end if;
end $$;

select set_config('request.jwt.claim.sub', 'f0200000-0000-4000-8000-000000000002', true);
do $$
begin
  if exists (select 1 from public.achievement_evidence) then raise exception 'Cross-user read'; end if;
end $$;
insert into public.practice_answers (exercise_id, answer) values ('sql-null','1');
do $$
begin
  if (select count(*) from public.achievement_evidence where first_choice = 1) <> 1 then
    raise exception 'Second learner evidence missing';
  end if;
end $$;
reset role;
do $$
begin
  if has_table_privilege('anon', 'public.achievement_evidence', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
    then raise exception 'Guest has table privileges'; end if;
end $$;
delete from auth.users where id = 'f0200000-0000-4000-8000-000000000001';
do $$
begin
  if exists (select 1 from public.achievement_evidence where learner_id = 'f0200000-0000-4000-8000-000000000001')
    then raise exception 'Account deletion left evidence'; end if;
end $$;
rollback;
