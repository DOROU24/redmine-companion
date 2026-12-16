const test = require('node:test');
const assert = require('node:assert/strict');
const t = require('../src/timer-core.js');
const item={issue:'123',id:'local-test',title:'Синтетическая задача'};
test('pause is excluded, even across a reload', () => {
  const running=t.step(null,'start',1000,item);
  const restored=JSON.parse(JSON.stringify(t.step(running,'pause',5000,item)));
  assert.equal(t.elapsed(restored,9500),4000);
  const resumed=t.step(restored,'resume',9500,item);
  const ready=t.step(resumed,'finish',11500,item);
  assert.equal(ready.ms,6000);
  assert.equal(t.elapsed(ready,12000),6000);
});
test('failed or ambiguous logging preserves time, success clears it', () => {
  const ready=t.step(t.step(null,'start',0,item),'finish',80000,item);
  const pending=t.step(ready,'uncertain',81000,item);
  assert.equal(pending.ms,80000);
  assert.throws(()=>t.step(pending,'resume',82000,item));
  assert.deepEqual(t.step(pending,'retryAfterReview',82000,item),ready);
  assert.equal(t.step(pending,'saved',83000,item),null);
});
test('invalid actions and a second active issue are rejected', () => {
  const s=t.step(null,'start',0,item);
  assert.throws(()=>t.step(s,'start',100,item));
  assert.throws(()=>t.step(s,'finish',100,{id:'other'}));
  assert.equal(t.elapsed(s,0),0);
  assert.equal(t.hours(3600000), '1.00');
});
test('shared storage and lock serialize concurrent tabs; account is isolated', async () => {
  const values=new Map();
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  let queue=Promise.resolve();
  const locks={request:(key,fn)=>{const job=queue.then(fn); queue=job.catch(()=>{}); return job;}};
  let now=0;
  const make=user=>t.store(storage,locks,user,{now:()=>now});
  const a=make('11'),b=make('11'),c=make('12');
  const results=await Promise.allSettled([a.lock(l=>l.update('start',item)),b.lock(l=>l.update('start',item))]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  now=1200;
  await b.lock(l=>l.update('pause',item));
  assert.equal(a.read().ms,1200);
  assert.equal(c.read(),null);
});
test('malformed state is not overwritten', async () => {
  const storage={getItem:()=>'{',setItem:()=>assert.fail(),removeItem:()=>assert.fail()};
  const tab=t.store(storage,{request:async (key,fn)=>fn()},'9');
  await assert.rejects(tab.lock(l=>l.update('start',item)));
});
test('only the current, finished session can be discarded; not a pending time entry', () => {
  const running=t.step(null,'start',0,item);
  const paused=t.step(running,'pause',5000,item);
  const ready=t.step(paused,'finish',6000,item);
  const pending=t.step(ready,'uncertain',7000,item);
  for (const state of [running,paused,pending]) assert.throws(()=>t.step(state,'discard',8000,item));
  assert.throws(()=>t.step(ready,'discard',8000,{...item,id:'stale'}));
  assert.throws(()=>t.step(ready,'saved',8000,item));
  assert.equal(t.step(ready,'discard',8000,item),null);
  assert.equal(t.step(null,'start',9000,{...item,id:'next'}).ms,0);
});
test('the issue source URL keeps safe query and hash, rejects other origins, IDs, secrets and redirects',()=>{
  const base='https://redmine.example';
  assert.equal(t.issueLocation(base+'/issues/123?tab=history#note-3','123',base),'/issues/123?tab=history#note-3');
  for(const path of ['/issues/456','//other.example/issues/123','javascript:alert(1)','/issues/123?token=x','/issues/123?back_url=https%3A%2F%2Fbad.example','/issues/123#access_token=x']) {
    assert.equal(t.issueLocation(path,'123',base),null);
  }
  assert.equal(t.valid(t.step(null,'start',0,item)),true); // old stored timers still work
});
test('filling parks measured time without saving and allows a verified retry after refusal',()=>{
  const running=t.step(null,'start',1000,item);
  const filled=t.step(running,'fill',10000,{...item,ms:9000,fillId:'draft-a'});
  assert.equal(filled.phase,'filled');
  assert.equal(filled.since,null);
  assert.equal(t.elapsed(filled,10000000),9000);
  assert.equal(t.valid(JSON.parse(JSON.stringify(filled))),true);
  assert.throws(()=>t.step(filled,'saved',10100,item));
  assert.throws(()=>t.step(filled,'resume',10100,item));
  const pending=t.step(filled,'uncertain',10100,item);
  assert.throws(()=>t.step(pending,'fill',10200,{...item,ms:9000,fillId:'draft-b'}));
  assert.deepEqual(t.step(pending,'retryAfterReview',10300,item),filled);
  assert.equal(t.step(pending,'saved',10300,item),null);
  assert.equal(t.step(filled,'discard',10300,item),null);
});
test('verifying a time-entry requires a new unique id, exact task/user/amount and matching submitted properties',()=>{
  const expected={issue:'123',user:'7',hours:'1,25',activity:'6',comments:'Отчёт'};
  const row={id:3,issue:{id:123},user:{id:7},hours:1.25,activity:{id:6},comments:'Отчёт'};
  assert.equal(t.confirmedTimeEntry([row],[row],expected),null);
  assert.equal(t.confirmedTimeEntry([], [row],expected),'3');
  assert.equal(t.confirmedTimeEntry([], [row,{...row,id:4}],expected),null);
  assert.equal(t.confirmedTimeEntry([], [{...row,user:{id:8}}],expected),null);
  assert.equal(t.confirmedTimeEntry([], [{...row,hours:1.5}],expected),null);
  assert.equal(t.confirmedTimeEntry([], [{...row,activity:{id:8}}],expected),null);
  assert.equal(t.confirmedTimeEntry([], [{...row,comments:'Другой отчёт'}],expected),null);
});

test('legacy pending data parks atomically and can be restored without linking stale forms',async()=>{
  const values=new Map();
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const locks={request:async (key,fn)=>fn()};
  const a=t.store(storage,locks,'7',{now:()=>4000}), b=t.store(storage,locks,'7');
  const filled=t.step(t.step(null,'start',0,item),'fill',3500,{...item,ms:3500,fillId:'draft-a'});
  const old=t.step(filled,'uncertain',3600,item);
  values.set(a.key,JSON.stringify(old));
  assert.deepEqual(b.read(),old);
  await a.lock(l=>l.parkAfterReview(old,'not-needed'));
  assert.equal(b.read(),null);
  assert.equal(b.snapshot().recovery.ms,3500);
  assert.equal(b.snapshot().recovery.fillId,undefined);
  await a.lock(l=>l.update('start',{...item,id:'next'}));
  assert.equal(b.snapshot().recovery.ms,3500);
  await assert.rejects(a.lock(l=>l.restoreRecovery(old.id,'later')));
  await a.lock(l=>{
    const current=l.get();
    l.update('finish',current); l.update('discard',current);
  });
  const restored=await a.lock(l=>l.restoreRecovery(old.id,'restored-id'));
  assert.equal(restored.phase,'ready'); assert.equal(restored.ms,3500);
  assert.notEqual(restored.id,old.id);
  assert.deepEqual(b.snapshot(),{active:restored,recovery:null});
});
test('a second unresolved measurement exchanges slots rather than overwriting either one',async()=>{
  const values=new Map();
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const locks={request:async (key,fn)=>fn()};
  const t1=t.store(storage,locks,'1',{now:()=>3000});
  const old=t.step(t.step(t.step(null,'start',0,item),'finish',3000,item),'uncertain',3000,item);
  values.set(t1.key,JSON.stringify(old));
  await t1.lock(l=>{
    l.parkAfterReview(old,'not-needed');
    const next=l.update('start',{...item,id:'next',issue:'456'});
    l.update('finish',next);
    l.update('uncertain',next);
    l.parkAfterReview(next,'older-reopened');
  });
  assert.equal(t1.read().id,'older-reopened');
  assert.equal(t1.read().ms,3000);
  assert.equal(t1.snapshot().recovery.id,'next');
  assert.equal(t1.snapshot().recovery.issue,'456');
});
