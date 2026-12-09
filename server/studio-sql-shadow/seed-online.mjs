// Build a fresh, non-serving database from a Supabase snapshot and temporary WAL slot.
import { readFileSync } from 'node:fs';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { transferOne } from './cdc.mjs';
const run = promisify(execFile);
const path = process.env.STUDIO_SEED_ARCHIVE;
const role = process.env.STUDIO_SEED_ROLE;
const sourceHost = process.env.STUDIO_SEED_HOST;
const sourceUser = process.env.STUDIO_SEED_USER;
const caFile = process.env.STUDIO_SEED_CA;
assert.match(role, /^studio_seed_[a-z0-9_]+$/);
assert.match(sourceHost, /^aws-[0-9]+-ap-northeast-1\.pooler\.supabase\.com$/);
assert.match(sourceUser, /^studio_seed_[a-z0-9_]+\.[a-z0-9]+$/);
assert.match(path, /^\/Users\/parcyun\/Downloads\/Codex\/studio-online-seed\.[a-zA-Z0-9]+\/public\.dump$/);
assert.equal(process.env.PGHOST, '127.0.0.1');
const keepForwardSlot = process.env.STUDIO_KEEP_FORWARD_SLOT === '1';
assert.equal(process.env.PGDATABASE, keepForwardSlot ? 'studio_online_forward' : 'studio_online_seed');
const sourceConfig = { host: sourceHost, port: 5432, database: 'postgres', user: sourceUser,
  password: process.env.STUDIO_SEED_PASSWORD, ssl: { ca: readFileSync(caFile, 'utf8'), rejectUnauthorized: true },
  connectionTimeoutMillis: 5000, statement_timeout: 15000 };
const source = new Client(sourceConfig);
const exporter = new Client(sourceConfig);
const target = new Client({ connectionTimeoutMillis: 5000, statement_timeout: 15000 });
const slot = keepForwardSlot ? 'studio_forward_1209' : role + '_probe';
let hasSlot = false;
let completed = false;
let step = 'connect';
try {
  await Promise.all([source.connect(), exporter.connect(), target.connect()]);
  const tables = await target.query("select count(*)::int n from pg_tables where schemaname='public'");
  assert.equal(tables.rows[0].n, 0, 'Target must be empty');
  step = 'create-slot';
  await source.query("select pg_create_logical_replication_slot($1,'wal2json',$2)", [slot,!keepForwardSlot]);
  hasSlot = true;
  step = 'export-snapshot';
  await exporter.query('begin isolation level repeatable read read only');
  const { rows: [snap] } = await exporter.query('select pg_export_snapshot() exported,pg_current_snapshot()::text logical');
  assert.match(snap.exported, /^[0-9A-Fa-f-]+$/);
  step = 'dump-snapshot';
  await run('pg_dump', ['--schema=public', '--snapshot=' + snap.exported, '--format=custom', '--file=' + path], {
    env: { ...process.env, PGHOST: sourceHost, PGPORT: '5432', PGDATABASE: 'postgres', PGUSER: sourceUser,
      PGPASSWORD: process.env.STUDIO_SEED_PASSWORD, PGSSLMODE: 'verify-full', PGSSLROOTCERT: caFile },
    timeout: 25000,
  });
  await exporter.query('commit');
  step = 'restore';
  const { stdout } = await run('pg_restore', ['--no-owner', '--no-acl', '-f', '-', path], { maxBuffer: 12 * 1024 * 1024 });
  const restore = stdout.replace(/^CREATE SCHEMA public;\s*$/m, '');
  await new Promise((resolve, reject) => {
    const child = spawn('psql', ['-Xq', '-1', '-v', 'ON_ERROR_STOP=1'], { stdio: ['pipe','ignore','ignore'] });
    child.on('error', reject);
    child.stdin.on('error', reject);
    child.on('close', code => code === 0 ? resolve() : reject(Error('Seed restore SQL failed: ' + code)));
    child.stdin.end(restore);
  });
  await run('psql', ['-Xq', '-v', 'ON_ERROR_STOP=1', '-f', new URL('./cdc.sql', import.meta.url).pathname]);
  await run('psql', ['-Xq', '-v', 'ON_ERROR_STOP=1', '-f', new URL('./snapshot-xid.sql', import.meta.url).pathname]);
  await target.query("insert into studio_cdc.allowed_relations select format('%I.%I',schemaname,tablename)::regclass from pg_tables where schemaname='public'");
  step = 'replay';
  const stats = { applied: 0, 'already-applied': 0, 'in-snapshot': 0 };
  for (let i = 0; i < 300; i++) {
    const { status } = await transferOne(source, target, { slot, direction: 'forward', seedSnapshot: snap.logical });
    if (status === 'caught-up') {
      const { rows: [r] } = await target.query("select count(*)::int n from studio_cdc.allowed_relations");
      if (keepForwardSlot) {
        await target.query("create table studio_cdc.forward_seed(id boolean primary key check(id),slot text not null,seed_snapshot text not null)");
        await target.query('insert into studio_cdc.forward_seed values (true,$1,$2)', [slot,snap.logical]);
      }
      completed = true;
      console.log(JSON.stringify({ tables: r.n, reachedCaughtUp: true, ...stats }));
      break;
    }
    if (!Object.hasOwn(stats, status) || i === 299) throw Error('Seed replay requires a bounded catch-up');
    stats[status]++;
  }
} catch (error) {
  // Neither WAL contents nor pg_dump rows belong in logs.
  console.error('Online seed failed at', step, ':', error.code || 'uncoded');
  process.exitCode = 1;
} finally {
  if (hasSlot && (!keepForwardSlot || !completed)) {
    try { await source.query('select pg_drop_replication_slot($1)', [slot]); }
    catch { console.error('Explicit slot cleanup failed; inspect the probe slot'); process.exitCode = 1; }
  }
  await Promise.allSettled([source.end(), exporter.end(), target.end()]);
}
