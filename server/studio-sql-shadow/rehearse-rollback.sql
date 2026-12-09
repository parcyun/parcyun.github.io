-- Inputs: psql -v events='<json array>' -v expected='<json array>'.
-- All relations are temporary and the transaction always rolls back on disconnect.
begin;
create temporary table rehearsal_input(events jsonb, expected jsonb) on commit drop;
insert into rehearsal_input values (:'events'::jsonb, :'expected'::jsonb);
create temporary table rollback_rehearsal_rows (
  collection text, key text, value jsonb,
  primary key (collection,key)
) on commit drop;
create temporary table rollback_rehearsal_applied (seq bigint primary key) on commit drop;
insert into rollback_rehearsal_rows values ('review_votes','old:visitor','{"liked":true}');

do $rehearse$
declare e record; pass int; actual jsonb; desired jsonb;
begin
  select expected into desired from pg_temp.rehearsal_input;
  for pass in 1..2 loop
    for e in
      select d.* from pg_temp.rehearsal_input i
      cross join lateral jsonb_to_recordset(i.events) as d(seq bigint, collection text, key text, value jsonb)
      order by d.seq
    loop
      insert into pg_temp.rollback_rehearsal_applied values (e.seq) on conflict do nothing;
      if not found then continue; end if;
      if e.value is null then
        delete from pg_temp.rollback_rehearsal_rows r where r.collection=e.collection and r.key=e.key;
      else
        insert into pg_temp.rollback_rehearsal_rows values (e.collection,e.key,e.value)
        on conflict (collection,key) do update set value=excluded.value;
      end if;
    end loop;
    select jsonb_agg(to_jsonb(r) order by collection,key) into actual from pg_temp.rollback_rehearsal_rows r;
    if actual is distinct from desired then
      raise exception 'Rollback rehearsal did not reproduce Cloud SQL rows';
    end if;
  end loop;
end $rehearse$;
select count(*) as applied_once, (select count(*) from rollback_rehearsal_rows) as resulting_rows
from rollback_rehearsal_applied;
rollback;
