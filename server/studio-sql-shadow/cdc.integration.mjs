import assert from 'node:assert/strict';
import { Client } from 'pg';
import { transferOne } from './cdc.mjs';

assert.equal(process.env.PGHOST, '127.0.0.1', 'Use an isolated local proxy');
const source = new Client({ database: 'studio_cdc_probe_src', user: 'studio_cdc_probe_replication', password: process.env.CDC_PROBE_PASSWORD });
const writer = new Client({ database: 'studio_cdc_probe_src' });
const target = new Client({ database: 'studio_cdc_probe_dst' });
const options = { slot: 'studio_cloud_probe', direction: 'forward' };
try {
  await Promise.all([source.connect(), writer.connect(), target.connect()]);
  assert.equal((await writer.query('select count(*)::int as n from fixture')).rows[0].n, 0);
  assert.equal((await target.query('select count(*)::int as n from fixture')).rows[0].n, 0);
  await source.query("select pg_create_logical_replication_slot('studio_cloud_probe','wal2json',true)");
  await writer.query("insert into fixture(body,votes) values ('new feedback',9007199254740993)");
  await assert.rejects(transferOne(source, target, { ...options, beforeAcknowledge() { throw Error('simulated worker interruption'); } }), /worker interruption/);
  assert.equal((await transferOne(source, target, options)).status, 'already-applied');
  assert.equal((await transferOne(source, target, options)).status, 'caught-up');
  assert.equal((await target.query('select votes::text from fixture')).rows[0].votes, '9007199254740993');
  await writer.query('update fixture set votes=votes+1');
  assert.equal((await transferOne(source, target, options)).status, 'applied');
  assert.equal((await target.query('select votes::text from fixture')).rows[0].votes, '9007199254740994');
  await writer.query('delete from fixture');
  assert.equal((await transferOne(source, target, options)).status, 'applied');
  assert.equal((await target.query('select count(*)::int as n from fixture')).rows[0].n, 0);
  assert.equal((await transferOne(source, target, options)).status, 'caught-up');
  const valid = { kind: 'insert', schema: 'public', table: 'fixture', columnnames: ['id', 'body', 'votes'], columnvalues: [22, 'uncommitted', 1] };
  const invalid = { ...valid, table: 'unmapped' };
  await assert.rejects(target.query('select studio_cdc.apply_envelope($1,$2,$3::jsonb)',
    ['forward', 'FFFFFFFF/FFFFFFFF', JSON.stringify({ change: [valid, invalid] })]), /Unmapped public relation/);
  assert.equal((await target.query('select count(*)::int as n from fixture')).rows[0].n, 0);
  assert.equal((await target.query("select count(*)::int as n from studio_cdc.applied where commit_lsn='FFFFFFFF/FFFFFFFF'")).rows[0].n, 0);
  console.log('Cloud WAL CDC: create, update, delete, commit-before-ack retry, and atomic rejection passed');
} finally {
  await Promise.allSettled([source.end(), writer.end(), target.end()]);
}
