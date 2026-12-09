-- The forward consumer can apply data only to the isolated, non-serving replica.
begin;
do $$
begin
  if current_database() <> 'studio_online_forward' then
    raise exception 'Wrong database for forward replication grants';
  end if;
end $$;
grant usage on schema public, studio_cdc to studio_cdc_apply;
grant select on studio_cdc.allowed_relations, studio_cdc.forward_seed to studio_cdc_apply;
grant select, insert on studio_cdc.applied to studio_cdc_apply;
grant execute on function studio_cdc.apply_envelope(text, pg_lsn, jsonb),
  studio_cdc.snapshot_contains(bigint, pg_snapshot) to studio_cdc_apply;
select format('grant select, insert, update, delete on %s to studio_cdc_apply', relation)
from studio_cdc.allowed_relations
\gexec
select format('create policy studio_cdc_replica_apply on %s for all to studio_cdc_apply using (true) with check (true)', relation)
from studio_cdc.allowed_relations
\gexec
commit;
