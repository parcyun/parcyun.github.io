import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { makeServer } from './server.mjs';

test('read-only shadow allows named list contracts and denies production mutations', async () => {
  const queries = [];
  const server = makeServer({ async query(query, params) {
    queries.push({ query, params });
    return { rows: [{ payload: [{ id: 1, liked: false }] }] };
  } });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/rest/v1/rpc/';
  const send = (name, args) => fetch(base + name, { method: 'POST', body: JSON.stringify(args) });
  try {
    const response = await send('list_feedback_with_reaction', { p_service_key: 'geoweb', p_voter_id: 'shadow-voter' });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), [{ id: 1, liked: false }]);
    assert.deepEqual(queries[0].params, ['geoweb', 'shadow-voter']);
    assert.equal((await send('toggle_feedback_like', {})).status, 404);
    assert.equal((await send('admin_check', {})).status, 404);
    assert.equal((await send('list_all_reviews', { p_voter_id: 'a', extra: 'b' })).status, 400);
    assert.equal((await fetch(base + 'list_all_feedback')).status, 405);
    assert.equal(queries.length, 1);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
