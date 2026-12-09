import { Client } from 'pg';
import { setTimeout as delay } from 'node:timers/promises';
import { transferOne } from './cdc.mjs';

const { CDC_SOURCE_HOST, CDC_SOURCE_USER, CDC_SOURCE_PASSWORD, CDC_SOURCE_CA, PGDATABASE, PGUSER } = process.env;
if (!/^aws-[0-9]+-ap-northeast-1\.pooler\.supabase\.com$/.test(CDC_SOURCE_HOST || '') ||
    !/^studio_cdc_forward\.[a-z0-9]+$/.test(CDC_SOURCE_USER || '') ||
    PGDATABASE !== 'studio_online_forward' || PGUSER !== 'studio_cdc_apply' || !CDC_SOURCE_CA || !CDC_SOURCE_PASSWORD) {
  throw Error('Refusing to run outside the isolated forward-replication pair');
}
const source = new Client({ host: CDC_SOURCE_HOST, database: 'postgres', port: 5432, user: CDC_SOURCE_USER,
  password: CDC_SOURCE_PASSWORD, ssl: { ca: CDC_SOURCE_CA, rejectUnauthorized: true },
  connectionTimeoutMillis: 5000, statement_timeout: 12000, application_name: 'studio-cdc-forward' });
const target = new Client({ connectionTimeoutMillis: 5000, statement_timeout: 12000 });
const validity = new AbortController();
process.once('SIGTERM', () => validity.abort());
source.on('error', () => validity.abort());
target.on('error', () => validity.abort());
const leaseMs = Number(process.env.CDC_LEASE_MS || 540000);
if (!Number.isSafeInteger(leaseMs) || leaseMs < 5000 || leaseMs > 82800000) throw Error('Invalid CDC lease');
const deadline = Date.now() + leaseMs;
let stats = { applied: 0, 'already-applied': 0, 'in-snapshot': 0 };
try {
  await Promise.all([source.connect(), target.connect()]);
  const { rows: [config] } = await target.query("select slot, seed_snapshot from studio_cdc.forward_seed where id=true");
  if (!config || config.slot !== 'studio_forward_1209') throw Error('Missing seed checkpoint');
  console.log(JSON.stringify({ state: 'connected', mode: 'forward-only' }));
  let last = 0;
  while (!validity.signal.aborted && Date.now() < deadline) {
    const { status } = await transferOne(source, target, { slot: config.slot, direction: 'forward', seedSnapshot: config.seed_snapshot });
    if (Object.hasOwn(stats,status)) stats[status]++;
    else if (status !== 'busy' && status !== 'caught-up') throw Error('Unknown CDC outcome');
    if (Date.now()-last >= 10000) {
      const { rows: [lag] } = await source.query(
        'select pg_wal_lsn_diff(pg_current_wal_lsn(),confirmed_flush_lsn)::bigint::text as bytes,wal_status from pg_replication_slots where slot_name=$1',[config.slot]);
      if (!lag || ['lost','unreserved'].includes(lag.wal_status) || Number(lag.bytes) > 268435456) throw Error('Replication retention limit at risk');
      console.log(JSON.stringify({ state: status, walBytesBehind: lag.bytes, ...stats }));
      last=Date.now();
    }
    if (status === 'busy' || status === 'caught-up') {
      try { await delay(1200, null, { signal: validity.signal }); } catch (error) {
        if (error.name !== 'AbortError') throw error;
      }
    }
  }
} catch (error) {
  // No rows, connection strings, or libpq error detail in Cloud Logging.
  console.error(JSON.stringify({ state: 'stopped', failure: error.code || 'replication-check' }));
  process.exitCode = 1;
} finally {
  await Promise.allSettled([source.end(), target.end()]);
}
