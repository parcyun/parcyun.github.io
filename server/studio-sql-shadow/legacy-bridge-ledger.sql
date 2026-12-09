begin;
do $$
begin
  if current_database() <> 'studio_api_compat' then
    raise exception 'Wrong database for bridge rehearsal';
  end if;
end $$;
create schema studio_bridge;
revoke all on schema studio_bridge from public;
create table studio_bridge.receipts (
  id uuid primary key,
  digest text not null,
  response jsonb,
  created_at timestamptz not null default now()
);
grant connect on database studio_api_compat to studio_bridge_probe;
grant usage on schema public, studio_bridge to studio_bridge_probe;
grant select, insert, update on studio_bridge.receipts to studio_bridge_probe;
grant execute on function public.toggle_feedback_like(bigint,text),
  public.toggle_review_like(bigint,text) to studio_bridge_probe;
commit;
