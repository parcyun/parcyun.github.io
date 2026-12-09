import assert from 'node:assert/strict';
import { Client } from 'pg';
import { transferOne } from './cdc.mjs';

assert.equal(process.env.PGHOST, '127.0.0.1', 'Use the isolated proxy');
const src = 'studio_cdc_probe_src', dst = 'studio_cdc_probe_dst';
const slot = new Client({ database: src, user: 'studio_cdc_probe_replication', password: process.env.CDC_PROBE_PASSWORD });
const writer = new Client({ database: src });
const exporter = new Client({ database: src });
const importer = new Client({ database: src });
const target = new Client({ database: dst });
const all = [slot, writer, exporter, importer, target];
const values = client => client.query('select id::text, body, votes::text from public.fixture order by id');
try {
  await Promise.all(all.map(client => client.connect()));
  assert.equal((await values(writer)).rows.length, 0);
  assert.equal((await values(target)).rows.length, 0);
  await slot.query("select pg_create_logical_replication_slot('studio_seed_cloud_probe','wal2json',true)");
  await writer.query("insert into fixture(body,votes) values ('in seed',1)");
  await writer.query('begin');
  await writer.query("insert into fixture(body,votes) values ('in flight',2)");
  await exporter.query('begin isolation level repeatable read read only');
  const { rows: [snapshot] } = await exporter.query('select pg_export_snapshot() exported,pg_current_snapshot()::text logical');
  assert.match(snapshot.exported, /^[0-9A-Fa-f-]+$/);
  await importer.query('begin isolation level repeatable read read only');
  await importer.query("set transaction snapshot '" + snapshot.exported + "'");
  await writer.query('commit');
  await writer.query("update fixture set votes=3 where body='in seed'");
  const seed = (await values(importer)).rows;
  assert.equal(seed.length, 1);
  assert.equal(seed[0].votes, '1');
  for (const row of seed) {
    await target.query('insert into fixture(id,body,votes) overriding system value values ($1,$2,$3)',
      [row.id, row.body, row.votes]);
  }
  await importer.query('commit');
  await exporter.query('commit');
  const config = { slot: 'studio_seed_cloud_probe', direction: 'forward', seedSnapshot: snapshot.logical };
  assert.equal((await transferOne(slot, target, config)).status, 'in-snapshot');
  assert.equal((await transferOne(slot, target, config)).status, 'applied');
  assert.equal((await transferOne(slot, target, config)).status, 'applied');
  assert.equal((await transferOne(slot, target, config)).status, 'caught-up');
  assert.deepEqual((await values(target)).rows, (await values(writer)).rows);
  console.log('Exported snapshot and WAL joined without duplicate or lost commits');
} finally {
  await Promise.allSettled(all.map(client => client.end()));
}
