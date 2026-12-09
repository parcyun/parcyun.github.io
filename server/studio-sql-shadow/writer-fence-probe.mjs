import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from 'pg';

assert.equal(process.env.PGDATABASE,'studio_api_compat','Use only the isolated database');
assert.equal(process.env.PGHOST,'127.0.0.1');
const clients = Array.from({length:3},()=>new Client({connectionTimeoutMillis:5000,statement_timeout:5000}));
const [old, next, coordinator] = clients;
const lock = '5107946,120904';
const waitForLock = async pid => {
  for(let i=0;i<40;i++){
    const {rows:[r]}=await old.query('select wait_event_type from pg_stat_activity where pid=$1',[pid]);
    if(r?.wait_event_type==='Lock') return;
    await delay(35);
  }
  throw Error('Expected session did not queue behind fence');
};
let created = false;
try {
  await Promise.all(clients.map(c=>c.connect()));
  await coordinator.query(`
    create schema studio_writer_fence_probe;
    create table studio_writer_fence_probe.control(singleton boolean primary key check(singleton),epoch int not null,writer text not null check(writer in ('source','seoul')));
    insert into studio_writer_fence_probe.control values(true,0,'source');
    create function studio_writer_fence_probe.route() returns table(writer text,epoch int)
      language plpgsql volatile set search_path='' as $$
      begin
        perform pg_advisory_xact_lock_shared(${lock});
        return query select c.writer,c.epoch from studio_writer_fence_probe.control c where c.singleton;
      end $$;
  `);
  created=true;
  const route='select * from studio_writer_fence_probe.route()';
  const coordPID=(await coordinator.query('select pg_backend_pid() pid')).rows[0].pid;
  const nextPID=(await next.query('select pg_backend_pid() pid')).rows[0].pid;
  // An already-open legacy request retains the old writer until it commits.
  await old.query('begin');
  assert.deepEqual((await old.query(route)).rows,[{writer:'source',epoch:0}]);
  const acquire=coordinator.query('select pg_advisory_lock('+lock+')');
  await waitForLock(coordPID);
  await old.query('commit');
  await acquire;
  // Requests arriving while the switch is fenced wait, then read the new writer.
  const arrival=next.query(route);
  await waitForLock(nextPID);
  const switched=await coordinator.query("update studio_writer_fence_probe.control set writer='seoul',epoch=epoch+1 where singleton and epoch=0 returning epoch");
  assert.deepEqual(switched.rows,[{epoch:1}]);
  await coordinator.query('select pg_advisory_unlock('+lock+')');
  assert.deepEqual((await arrival).rows,[{writer:'seoul',epoch:1}]);
  assert.equal((await coordinator.query("update studio_writer_fence_probe.control set writer='source' where singleton and epoch=0")).rowCount,0);
  console.log('Open legacy write drained, a queued request switched writers, stale epoch rejected');
} finally {
  await old.query('rollback').catch(()=>{});
  await coordinator.query('select pg_advisory_unlock_all()').catch(()=>{});
  await Promise.allSettled([old.end(),next.end()]);
  try{
    if(created){
      await coordinator.query('drop function studio_writer_fence_probe.route(); drop table studio_writer_fence_probe.control; drop schema studio_writer_fence_probe');
    }
  } finally {await coordinator.end();}
}
