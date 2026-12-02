import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateIssueComment} from '../src/components/geoIssueComments.js';
test('rejects disguised insults, links, HTML and personal contact data',()=>{
  for(const text of ['씨발','씨. 발','ㅅ ㅂ','병\u200b신','ＦＵＣＫ','너 죽어','꺼져','http : //spam.com','https://spam.com','010-1234-5678','0 1 0 1 2 3 4 5 6 7 8','<img src=x>','name@example.com'])assert.ok(validateIssueComment(text),text);
});
test('allows respectful Korean comments without blocking the word 시발점',()=>{
  for(const text of ['우리가 함께 물을 아껴 써요.','문제 해결의 시발점을 알아봐요.','물고기가 죽어 가고 있어요.','불이 꺼져요.'])assert.equal(validateIssueComment(text),'',text);
});
test('requires text and caps the length',()=>{
  assert.ok(validateIssueComment('  '));assert.ok(validateIssueComment('가'.repeat(301)));assert.equal(validateIssueComment('가'.repeat(300)),'');
});
