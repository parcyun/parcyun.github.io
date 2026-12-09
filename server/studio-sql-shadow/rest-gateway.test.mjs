import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { makeGateway } from './rest-gateway.mjs';

test('site path routes to an IAM-protected allowlistable PostgREST without forwarding browser auth', async () => {
  const sent=[];
  const upstream='https://studio-sql-compat-example.a.run.app';
  const server=makeGateway({upstream,identity:async()=>'private-test-token',send:async(url,options)=>{
    sent.push({url,options});
    return new Response('[]',{status:200,headers:{'content-type':'application/json'}});
  }});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port;
  try{
    const headers={origin:'https://parcyun.github.io',authorization:'Bearer browser-value',apikey:'browser-key'};
    const response=await fetch(url+'/rest/v1/resources?select=id',{headers});
    assert.equal(response.status,200);
    assert.equal(response.headers.get('access-control-allow-origin'),headers.origin);
    assert.equal(sent[0].url,upstream+'/resources?select=id');
    assert.equal(sent[0].options.headers.authorization,undefined);
    assert.equal(sent[0].options.headers.apikey,undefined);
    assert.equal(sent[0].options.headers['x-serverless-authorization'],'Bearer private-test-token');
    assert.equal((await fetch(url+'/rest/v1/resources',{headers:{origin:'https://unknown.example'}})).status,403);
    assert.equal((await fetch(url+'/rest/v1/feedback_votes')).status,404);
    assert.equal((await fetch(url+'/rest/v1/rpc/rls_auto_enable',{method:'POST'})).status,404);
    assert.equal((await fetch(url+'/rest/v1/resources',{method:'PATCH'})).status,404);
    assert.equal(sent.length,1);
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
