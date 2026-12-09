// Apply before acknowledging. The destination ledger and data share one transaction.
// WAL is kept as text until PostgreSQL parses it, avoiding JS numeric rounding.
export async function transferOne(source, target, { slot, direction, seedSnapshot, beforeAcknowledge = async () => {} }) {
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(slot) || !['forward', 'reverse'].includes(direction)) {
    throw new Error('Invalid replication identity');
  }
  // This lock covers peek/apply/advance and is released automatically on a broken session.
  const { rows: [lock] } = await source.query(
    'select pg_try_advisory_lock(hashtextextended($1, 0)) as acquired', ['studio-cdc:' + slot],
  );
  if (!lock.acquired) return { status: 'busy' };
  try {
    const { rows: [change] } = await source.query(
      "select lsn::text, data from pg_logical_slot_peek_changes($1, null, 1, 'format-version','1','include-lsn','1','include-xids','1')",
      [slot],
    );
    if (!change) return { status: 'caught-up' };
    let alreadyInSeed = false;
    if (seedSnapshot) {
      const { rows: [seed] } = await target.query(
        "select studio_cdc.snapshot_contains(($1::jsonb->>'xid')::bigint,$2::pg_snapshot) as visible",
        [change.data, seedSnapshot],
      );
      if (typeof seed.visible !== 'boolean') throw new Error('WAL transaction missing XID');
      alreadyInSeed = seed.visible;
    }
    const { rows: [result] } = alreadyInSeed ? { rows: [{ applied: false }] } : await target.query(
      'select studio_cdc.apply_envelope($1,$2::pg_lsn,$3::jsonb) as applied',
      [direction, change.lsn, change.data],
    );
    await beforeAcknowledge();
    await source.query('select pg_replication_slot_advance($1,$2::pg_lsn)', [slot, change.lsn]);
    return { status: alreadyInSeed ? 'in-snapshot' : result.applied ? 'applied' : 'already-applied' };
  } finally {
    await source.query('select pg_advisory_unlock(hashtextextended($1, 0))', ['studio-cdc:' + slot]);
  }
}
