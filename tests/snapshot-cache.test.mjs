import test from 'node:test';
import assert from 'node:assert/strict';
import {cachedSnapshot,rememberSnapshot,encodeSnapshot} from '../server/snapshot-cache.mjs';
import {sharedScan} from '../server/golden-store.mjs';

test('only the exact revision and audience can read a snapshot; callers receive separate copies',async()=>{
 const data={rows:[{entry:12.3456789}],at:42};
 await rememberSnapshot('members','a',encodeSnapshot(data));
 assert.equal(await cachedSnapshot('members','b'),null);
 assert.equal(await cachedSnapshot('public_feed','a'),null);
 (await cachedSnapshot('members','a')).rows.pop();
 assert.deepEqual(await cachedSnapshot('members','a'),data);
 await rememberSnapshot('members','b','corrupt');
 assert.equal(await cachedSnapshot('members','b'),null);
});

test('Golden uses one cold payload over 12 scans, reloads after external writer, and never publishes a lost lease',async()=>{
 let revision=10,reads=0,lose=false;
 const data=n=>({market:{id:'XAUUSD'},updatedAt:n,rows:[n]});
 const sql=async parts=>{
  const q=parts.join('?');
  if(q.includes('SET owner_id=')&&q.includes('RETURNING revision'))return [{revision}];
  if(q.includes('SELECT payload')){reads++;return [{payload:encodeSnapshot(data(revision))}]}
  if(q.includes('SET payload='))return lose?[]:[{revision:++revision}];
  if(q.includes('SELECT revision,failed'))return [{revision,failed:false,payload:null}];
  throw Error(q);
 };
 const scan=()=>sharedScan(sql,'XAUUSD',async(_,old)=>{
  assert.deepEqual(old,data(revision));return data(revision+1);
 });
 for(let i=0;i<12;i++)assert.deepEqual((await scan()).data,data(revision));
 assert.equal(reads,1);
 revision+=2;
 await scan();
 assert.equal(reads,2);
 lose=true;
 assert.deepEqual((await scan()).data,data(revision));
 assert.equal(await cachedSnapshot('golden/XAUUSD',revision+1),null);
});
