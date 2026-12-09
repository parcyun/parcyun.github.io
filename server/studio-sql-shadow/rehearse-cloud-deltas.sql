-- Synthetic rehearsal only. No public table is referenced.
begin;
create temporary table rehearsal_rows (
  collection text not null,
  key text not null,
  value jsonb not null,
  primary key (collection,key)
) on commit drop;
create temporary table rehearsal_outbox (
  seq bigint generated always as identity primary key,
  collection text not null,
  key text not null,
  value jsonb
) on commit drop;

create function pg_temp.record_rehearsal_delta() returns trigger language plpgsql as $$
begin
  if TG_OP = 'DELETE' then
    insert into pg_temp.rehearsal_outbox(collection,key,value) values (OLD.collection, OLD.key, null);
    return OLD;
  end if;
  insert into pg_temp.rehearsal_outbox(collection,key,value) values (NEW.collection, NEW.key, NEW.value);
  return NEW;
end;
$$;

-- Initial state already present at the rollback destination.
insert into rehearsal_rows values ('review_votes','old:visitor','{"liked":true}');
create trigger record_rehearsal_delta after insert or update or delete on rehearsal_rows
for each row execute function pg_temp.record_rehearsal_delta();

insert into rehearsal_rows values ('feedback_posts','new-request','{"status":"pending"}');
insert into rehearsal_rows values ('feedback_votes','new-request:visitor','{"liked":true}');
insert into rehearsal_rows values ('review_votes','review:visitor','{"liked":true}');
delete from rehearsal_rows where collection='review_votes' and key='old:visitor';
update rehearsal_rows set value='{"status":"published"}' where collection='feedback_posts' and key='new-request';
select json_build_object(
  'events', (select json_agg(e order by seq) from rehearsal_outbox e),
  'expected', (select jsonb_agg(to_jsonb(r) order by collection, key) from rehearsal_rows r)
);
rollback;
