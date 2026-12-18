-- Disposable PostgreSQL fixture only.
begin;
insert into auth.users (id) values
 ('f0000000-0000-4000-9000-000000000001'), ('f0000000-0000-4000-9000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-9000-000000000001',true);
insert into public.study_items(item_key, payload) values
 ('note:sql-null', '{"category":"Other","note":"check nulls","resolved":false}'),
 ('roadmap', '{"created":1,"days":7,"done":[],"focus":[]}');
do $$
declare old_revision uuid;
begin
  select revision into strict old_revision from public.study_items where item_key='roadmap';
  update public.study_items set payload=payload || '{"done":[1]}' where revision=old_revision;
  if not found then raise exception 'Owner write failed'; end if;
  delete from public.study_items where revision=old_revision;
  if found then raise exception 'Stale modification'; end if;
  begin
    update public.study_items set payload='{}' where item_key='roadmap';
    raise exception 'Invalid roadmap accepted';
  exception when check_violation then null; end;
  begin
    insert into public.study_items(learner_id,item_key,payload)
    values ('f0000000-0000-4000-9000-000000000002','note:vm','{"category":"Other","note":"","resolved":false}');
    raise exception 'Cross-user insert';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-9000-000000000002',true);
do $$
begin
  if exists (select from public.study_items) then raise exception 'Cross-user read'; end if;
  update public.study_items set payload=payload;
  if found then raise exception 'Cross-user update'; end if;
  delete from public.study_items;
  if found then raise exception 'Cross-user delete'; end if;
  if has_table_privilege('anon','public.study_items','SELECT,DELETE') or
     has_any_column_privilege('anon','public.study_items','INSERT,UPDATE')
    then raise exception 'Guest access'; end if;
end $$;
reset role;
delete from auth.users where id='f0000000-0000-4000-9000-000000000001';
do $$ begin
  if exists(select from public.study_items) then raise exception 'Account deletion did not cascade'; end if;
end $$;
rollback;
