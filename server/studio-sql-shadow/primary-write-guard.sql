-- Candidate primary: deny Cloud writes until an explicit single-writer cutover.
begin;
do $$
begin
  if current_database() <> 'studio_online_forward' then
    raise exception 'Wrong database for candidate primary';
  end if;
end $$;
create schema studio_runtime;
revoke all on schema studio_runtime from public;
create table studio_runtime.control (
  singleton boolean primary key check (singleton),
  accept_writes boolean not null,
  epoch bigint not null check(epoch>=0)
);
insert into studio_runtime.control values(true,false,0);
create function studio_runtime.guard_write() returns void
language plpgsql volatile security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock_shared(5107946,120904);
  if not coalesce((select accept_writes from studio_runtime.control where singleton),false) then
    raise sqlstate 'PT503' using message='Cloud writer is not authoritative';
  end if;
end $$;
create function studio_runtime.guard_request() returns void
language plpgsql volatile security definer set search_path='' as $$
declare
  method text:=current_setting('request.method',true);
  path text:=current_setting('request.path',true);
begin
  if method in ('GET','HEAD','OPTIONS') then return; end if;
  if method='POST' and path in (
    '/rpc/list_all_feedback','/rpc/list_feedback','/rpc/list_feedback_with_reaction',
    '/rpc/list_all_reviews','/rpc/list_reviews','/rpc/list_career_timeline',
    '/rpc/list_component_design','/rpc/list_page_visit_totals','/rpc/list_resource_click_totals',
    '/rpc/list_site_design','/rpc/get_visit_totals',
    '/rpc/admin_check','/rpc/admin_get_people','/rpc/admin_list_feedback','/rpc/admin_list_reviews'
  ) then return; end if;
  perform studio_runtime.guard_write();
end $$;
revoke all on function studio_runtime.guard_write(),studio_runtime.guard_request() from public;
grant usage on schema studio_runtime to anon;
grant execute on function studio_runtime.guard_write(),studio_runtime.guard_request() to anon;
commit;
