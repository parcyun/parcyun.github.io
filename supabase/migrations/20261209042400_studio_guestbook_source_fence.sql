set local lock_timeout='750ms';
-- Prepare legacy direct inserts and outbound HTTPS. The source writer does not change.
create extension if not exists http with schema extensions;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure signature from pg_proc p join pg_depend d on d.objid=p.oid
  join pg_extension e on e.oid=d.refobjid
  where d.classid='pg_proc'::regclass and d.refclassid='pg_extension'::regclass and d.deptype='e' and e.extname='http'
  loop
    execute format('revoke execute on function %s from public,anon,authenticated', f.signature);
  end loop;
end $$;

create function studio_route.guestbook_insert() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  -- The reverse consumer replays rows already committed in Seoul.
  if session_user='studio_cdc_reverse_apply' or studio_route.source_writer() then return new; end if;
  if char_length(new.message) not between 1 and 500 or
     char_length(coalesce(new.name,''))>40 or char_length(coalesce(new.context,''))>120 then
     raise exception 'Invalid guestbook entry';
  end if;
  perform studio_route.forward_rpc('studio_legacy_guestbook_insert',jsonb_build_object(
    'p_context',new.context,'p_name',new.name,'p_message',new.message,
    'p_approved',new.approved,'p_created_at',new.created_at));
  return null;
end;
$$;
revoke all on function studio_route.guestbook_insert() from public,anon,authenticated;
create trigger studio_guestbook_single_writer before insert on public.guestbook
for each row execute function studio_route.guestbook_insert();
