-- Resolve a 32-bit wal2json top-level XID near the exported snapshot's epoch.
-- Valid only for a live slot starting just before that snapshot; not old archives.
create or replace function studio_cdc.snapshot_contains(raw_xid bigint, seed pg_snapshot)
returns boolean language plpgsql immutable strict set search_path='' as $$
declare
  span constant bigint := 4294967296;
  horizon bigint := (pg_snapshot_xmax(seed)::text)::bigint;
  candidate bigint;
begin
  if raw_xid < 3 or raw_xid >= span then raise exception 'Invalid WAL transaction ID'; end if;
  candidate := (horizon / span) * span + raw_xid;
  if candidate - horizon > span / 2 then candidate := candidate - span; end if;
  if horizon - candidate > span / 2 then candidate := candidate + span; end if;
  if candidate < 3 or abs(candidate-horizon)=span/2 then raise exception 'Ambiguous WAL transaction epoch'; end if;
  return pg_visible_in_snapshot(candidate::text::xid8, seed);
end;
$$;
revoke all on function studio_cdc.snapshot_contains(bigint,pg_snapshot) from public;
