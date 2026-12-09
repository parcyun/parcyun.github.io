set local lock_timeout='750ms';
create role studio_cdc_reverse_apply nologin;
-- Run only with source authoritative. No public rows are changed by this setup.
do $$
begin
  if (select writer from studio_route.control where singleton) is distinct from 'source' then
    raise exception 'Prepare reverse role before switching writers';
  end if;
end $$;
create function studio_route.reverse_allowed() returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce((select writer='seoul' from studio_route.control where singleton),false)
$$;
revoke all on function studio_route.reverse_allowed() from public,anon,authenticated;
revoke execute on function studio_cdc.apply_envelope(text,pg_lsn,jsonb) from studio_rollback_apply;
delete from studio_cdc.allowed_relations;
insert into studio_cdc.allowed_relations(relation,source_table)
select format('public.%I',tablename)::regclass,tablename
from pg_tables where schemaname='public';
do $$
declare r record;
begin
  if (select count(*) from studio_cdc.allowed_relations)<>15 then raise exception 'Unexpected table scope'; end if;
  for r in select relation from studio_cdc.allowed_relations loop
    execute format('grant select,insert,update,delete on %s to studio_cdc_reverse_apply',r.relation);
    execute format('create policy studio_reverse_apply on %s for all to studio_cdc_reverse_apply using ((select studio_route.reverse_allowed())) with check ((select studio_route.reverse_allowed()))',r.relation);
    execute format('create policy studio_reverse_authority on %s as restrictive for all to studio_cdc_reverse_apply using ((select studio_route.reverse_allowed())) with check ((select studio_route.reverse_allowed()))',r.relation);
  end loop;
end $$;
grant usage on schema studio_cdc,studio_route,public to studio_cdc_reverse_apply;
grant execute on function studio_route.reverse_allowed(),studio_cdc.apply_envelope(text,pg_lsn,jsonb) to studio_cdc_reverse_apply;
grant select on studio_cdc.allowed_relations to studio_cdc_reverse_apply;
grant select,insert on studio_cdc.applied to studio_cdc_reverse_apply;
