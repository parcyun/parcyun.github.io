import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { makeBridge } from './legacy-bridge.mjs';

test('legacy bridge rejects unsigned, stale, and unsupported traffic without opening SQL', async () => {
  const now=1796789000000, key='a'.repeat(64);
  let acquired=0;
  const server=makeBridge({ async connect(){ acquired++;throw Error('unexpected SQL'); } },key,()=>now);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port+'/bridge';
  const body=JSON.stringify({requestId:randomUUID(),rpc:'admin_check',args:{p_pw:'ignored'}});
  const sign=(ts,text)=>createHmac('sha256',key).update(ts+'.'+text).digest('hex');
  const opts=(ts,sig)=>({method:'POST',body,headers:{'x-studio-timestamp':ts,'x-studio-signature':sig}});
  try {
    const ts=String(now/1000), stale=String(now/1000-61);
    assert.equal((await fetch(url,{method:'POST',body})).status,401);
    assert.equal((await fetch(url,opts(ts,sign(ts,body+' ')))).status,401);
    assert.equal((await fetch(url,opts(stale,sign(stale,body)))).status,401);
    assert.equal((await fetch(url,opts(ts,sign(ts,body)))).status,400);
    assert.equal(acquired,0);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
});
