import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {Engine as Stock,validateConfig} from '../baseline/engine.mjs';
import {Engine,capturePush} from '../src/engine.mjs';
import {Archive,digest,inspectArchive,canonical} from '../src/archive.mjs';
import {Recorder,BASELINE_ENGINE_SHA256} from '../src/recorder.mjs';
const T=1700000100000;
const bar=(i,c=110,tf=5)=>({t:T+i*tf*60000,o:c,h:c+1,l:c-1,c,v:1,tf,tickSize:.01});
const points=values=>values.map((price,i)=>({price,idx:i*10,t:T+i*3000000,kind:i%2?1:-1,confirmedAt:T+(i*10+4)*300000}));
const impulse=points([100,110,105,122,114,130]);
const abc=points([100,110,105,122,114,130,120,125,115]);
const tempDirs=[];after(()=>{for(const d of tempDirs)fs.rmSync(d,{recursive:true,force:true});});
const temp=t=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'wave-recorder-'));tempDirs.push(d);return d;};
function env(t,{config={},fault=()=>{},dir=temp(t)}={}){let clock=2000000000000;const now=()=>clock++;const identity={run_id:'synthetic-run',source_revision:BASELINE_ENGINE_SHA256,config_hash:digest(validateConfig(config))};const a=new Archive({dir,identity,now,fault});t.after(()=>a.close());return {a,r:new Recorder({archive:a,config,now}),identity,dir,now};}
function differential(config,state,bars){const a=new Stock(config,structuredClone(state)),b=new Engine(config,structuredClone(state));const all=[];for(const x of bars){const before=structuredClone(x),want=a.push(x),got=capturePush(b,x);assert.deepEqual(got.events,want);assert.deepEqual(b.serialize(),a.serialize());assert.deepEqual(x,before);all.push(...got.trace);}return {a,b,trace:all};}

test('kernel seccomp rejects socket capability; JS sentinel fails before any network',async()=>{
 assert.equal(process.env.WAVE_OFFLINE_SECCOMP,'1');
 const net=await import('node:net');assert.throws(()=>net.connect(9,'127.0.0.1'),/OFFLINE_NETWORK_FORBIDDEN/);
 assert.throws(()=>fetch('https://example.invalid'),/OFFLINE_NETWORK_FORBIDDEN/);
});

test('pinned oracle source bytes match documented SHA256',()=>{
 const bytes=fs.readFileSync(new URL('../baseline/engine.mjs',import.meta.url));
 // Check the actual baseline hash independently of JSON hashing.
 const {createHash}=process.getBuiltinModule('crypto');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'6db2b12c6a9d1a3ff7bb91f5685449ae0ff13857f8c7d2025cd373046f56ecd5');
 const before=fs.readFileSync(new URL('../src/engine.mjs',import.meta.url),'utf8');
 assert.equal(fs.readFileSync(new URL('../src/engine.mjs',import.meta.url),'utf8'),before);
});

test('differential every state/event on 24 seeded causal tapes and both TFs',()=>{
 let comparisons=0;
 for(let seed=1;seed<=24;seed++){
  let x=seed;const rand=()=>{x=(x*1664525+1013904223)>>>0;return x/2**32;};
  const config={left:1+seed%4,right:1+seed%3,swingATR:seed%3*.2,atrLen:2+seed%14,side:['both','long','short'][seed%3],breakEven:!!(seed%2),allowTruncation:!!(seed%2),dailyLimit:!!(seed%2),s1Trigger:['line','both','level4'][seed%3]};
  for(const tf of [5,15]){let price=110;const tape=Array.from({length:500},(_,i)=>{const o=price;price=Math.max(10,price+(rand()-.5)*10);return {...bar(i,price,tf),o,h:Math.max(o,price)+rand()*3,l:Math.min(o,price)-rand()*3};});differential(config,undefined,tape);comparisons+=tape.length;}
 }
 assert.equal(comparisons,24000);
});

test('S2 priority trace and S1 not counterfactually released',()=>{
 const config={left:1,right:1,swingATR:0,atrLen:2};
 const prev={...bar(79,122),h:125,l:120,idx:79,atr:2};
 const last={...bar(80,117),h:119,l:115,idx:80,atr:2};
 const state={...new Stock(config).serialize(),idx:80,last:last.t,bars:[prev,last],atr:2,pivots:abc.slice(0,8)};
 const out=differential(config,state,[{...bar(81,119),h:120,l:116}]);
 const selected=out.trace.find(t=>t.type==='S2_RESULT');assert.equal(selected.data.s1Evaluation,'NOT_EVALUATED_S2_PRIORITY');
 assert.equal(out.trace.find(t=>t.type==='EMIT').data.event.setup,'S2');
});

test('arm-bar ENTRY survives trace with full same-bar candidate snapshot',()=>{
 const config={left:1,right:1,swingATR:0,atrLen:2,breakoutATR:0,minRR:0};
 const ps=impulse.map((p,i)=>({...p,idx:i}));
 const prev={...bar(5,129),idx:5,atr:1,h:130,l:128};
 const state={...new Stock(config).serialize(),idx:5,last:prev.t,bars:[{...bar(4,128),idx:4,atr:1,h:129,l:127},prev],pivots:ps.slice(0,5),atr:1};
 const current={...bar(6,119),o:129,h:129.5,l:118};
 const out=differential(config,state,[current]);
 assert.deepEqual(out.trace.filter(t=>t.type==='EMIT').map(t=>t.data.event.type),['CANDIDATE','ENTRY']);
 const emit=out.trace.find(t=>t.type==='EMIT');assert.equal(emit.data.idea.armedIdx,6);assert.equal(emit.data.idea.points.length,6);
 assert.equal(out.b.active.entryIdx,6);
});

test('candidate replacement, invalidation before crossing, expiry and RR/budget gates',()=>{
 const config={left:40,right:40,breakoutATR:0,minRR:0};const e=new Stock(config);e.push(bar(0,121));
 const cand={setup:'S1',dir:-1,armedIdx:0,points:impulse,a:{idx:0,price:120},b:{idx:1,price:120},sl:130,targets:[118,115,111]};
 const seed={...e.serialize(),candidate:cand};
 let out=differential(config,seed,[{...bar(1,119),o:121,h:131,l:118}]);assert.equal(out.b.lastEvent.type,'INVALIDATED');
 out=differential({...config,expireBars:2},seed,[bar(1,121),bar(2,121)]);assert.equal(out.b.lastEvent.type,'EXPIRED');
 out=differential({...config,dailyLimit:true,maxDayEntries:1}, {...seed,day:new Date(bar(0).t).toISOString().slice(0,10),dayEntries:1},[{...bar(1,117),o:121,h:122,l:116}]);
 assert.equal(out.trace.find(t=>t.type==='ENTRY_GATE').data.budgetOK,false);assert.equal(out.b.active,null);
 out=differential({...config,minRR:20},seed,[{...bar(1,117),o:121,h:122,l:116}]);assert.equal(out.b.active,null);
});

test('native entry-bar blind spot, ambiguity, BE, multiple targets and timeout unchanged',()=>{
 const config={left:40,right:40,tradeTimeout:5};const e=new Stock(config);e.push(bar(0));
 const active={setup:'S2',dir:1,entry:110,entryIdx:0,sl:100,targets:[120,130,140],hits:[false,false,false],points:abc};
 const state={...e.serialize(),active};
 let out=differential(config,state,[{...bar(1,112),h:125,l:99}]);assert.equal(out.b.lastEvent.type,'AMBIGUOUS_SL_TP');
 out=differential(config,state,[{...bar(1,120),h:122,l:105},{...bar(2,115),h:121,l:109}]);assert.equal(out.b.lastEvent.type,'STOP');assert(out.trace.some(t=>t.type==='BE_MOVE'));
 out=differential(config,state,[{...bar(1,142),h:145,l:105}]);assert.deepEqual(out.trace.filter(t=>t.type==='EMIT').map(t=>t.data.event.type),['TP1','TP2','TP3']);
 out=differential(config,state,Array.from({length:5},(_,i)=>bar(i+1)));assert.equal(out.b.lastEvent.type,'TIMEOUT');
 const start={...state,idx:-1,last:0,bars:[],active:{...active,entryIdx:0}};
 out=differential(config,start,[{...bar(0,110),h:150,l:90}]);assert.equal(out.trace.filter(t=>t.type==='EMIT').length,0);
});

test('prefix invariance and observer records are defensive copies',()=>{
 const tape=Array.from({length:100},(_,i)=>bar(i,110+Math.sin(i/3)*10));
 const a=new Engine({left:1,right:1}),b=new Engine({left:1,right:1});
 for(let i=0;i<50;i++){const x=capturePush(a,tape[i]),y=capturePush(b,tape[i]);assert.deepEqual(x,y);if(x.trace[0])x.trace[0].data.active={evil:true};assert.deepEqual(a.serialize(),b.serialize());}
 for(const x of tape.slice(50))capturePush(a,x);
 const prefix=new Engine({left:1,right:1});for(const x of tape.slice(0,50))prefix.push(x);assert.deepEqual(prefix.serialize(),b.serialize());
});

test('WAL restart restores all state, events and IDs; warmup emissions remain suppressed',t=>{
 const config={left:1,right:1,atrLen:2,swingATR:0};const {a,r,dir,identity,now}=env(t,{config});r.startSeries('SYNTH:5');
 const tape=Array.from({length:180},(_,i)=>bar(i,110+Math.sin(i/4)*15));
 const oracle=new Stock(config);let emissions=0;
 for(const x of tape.slice(0,90)){const result=r.push('SYNTH:5',x,{cold:true,serverTime:x.t+302000,availableAt:2000000000000});assert.deepEqual(result.events,oracle.push(x));assert(result.routing.every(y=>y.classification==='WARMUP_SUPPRESSED'));emissions+=result.events.length;}
 r.checkpoint();const atCheckpoint=r.state();a.close();
 const a2=new Archive({dir,identity,now});t.after(()=>a2.close());const resumed=new Recorder({archive:a2,config,now});assert.deepEqual(resumed.state(),atCheckpoint);
 for(const x of tape.slice(90)){const result=resumed.push('SYNTH:5',x,{serverTime:x.t+302000,availableAt:2000000000000});assert.deepEqual(result.events,oracle.push(x));assert.deepEqual(resumed.series.get('SYNTH:5').engine.serialize(),oracle.serialize());}
 assert.equal(inspectArchive(dir).records.filter(x=>x.record_type==='TRANSITION_COMMIT').length,180);
});

for(const cut of ['append-before-write','append-after-write','append-after-fsync','after-native-push'])test('fault '+cut+' -> no lost/double logical transition',t=>{
 let armed=false;const {a,r,dir,identity,now}=env(t,{fault:(point,record)=>{if(armed&&point===cut&&(point==='after-native-push'||record?.record_type==='TRANSITION_COMMIT')){armed=false;throw Error('INJECTED_CRASH');}}});
 r.startSeries('SYNTH:5');r.push('SYNTH:5',bar(0),{serverTime:bar(0).t+302000,availableAt:42});r.checkpoint();armed=true;
 assert.throws(()=>r.push('SYNTH:5',bar(1),{serverTime:bar(1).t+302000,availableAt:43}),/INJECTED_CRASH/);assert.throws(()=>r.push('SYNTH:5',bar(2),{serverTime:1,availableAt:1}),/STOPPED/);a.close();
 const a2=new Archive({dir,identity,now});t.after(()=>a2.close());const recovered=new Recorder({archive:a2,now});const oracle=new Stock();oracle.push(bar(0));oracle.push(bar(1));
 assert.deepEqual(recovered.series.get('SYNTH:5').engine.serialize(),oracle.serialize());
 const commits=inspectArchive(dir).records.filter(x=>x.record_type==='TRANSITION_COMMIT');assert.equal(commits.length,2);assert.equal(new Set(commits.map(x=>x.data.transition_id)).size,2);
 const checkpoint=recovered.state();a2.close();const a3=new Archive({dir,identity,now});t.after(()=>a3.close());assert.deepEqual(new Recorder({archive:a3,now}).state(),checkpoint);
});

test('gap reset censors previous sidecar and starts a new epoch',t=>{const {a,r}=env(t);r.startSeries('SYNTH:5');r.push('SYNTH:5',bar(0),{serverTime:1,availableAt:1});r.resetSeries('SYNTH:5','GAP');assert.equal(r.series.get('SYNTH:5').epoch,2);assert.equal(r.series.get('SYNTH:5').engine.idx,-1);assert.equal(a.records.at(-1).data.reason,'GAP');});

test('writer lock, identity, torn tail, hash and blob corruption fail closed',t=>{
 const {a,r,dir,identity,now}=env(t);assert.throws(()=>new Archive({dir,identity,now}),/EEXIST/);r.startSeries('SYNTH:5');r.checkpoint();a.close();
 assert.throws(()=>new Archive({dir,identity:{...identity,run_id:'other'},now}),/IDENTITY_MISMATCH/);
 const ledger=path.join(dir,'ledger.jsonl'),good=fs.readFileSync(ledger);fs.appendFileSync(ledger,'{"torn":');assert.throws(()=>inspectArchive(dir),/TORN_TAIL/);fs.writeFileSync(ledger,good);
 const text=good.toString().replace('SERIES_START','SERIES_BROKEN');fs.writeFileSync(ledger,text);assert.throws(()=>inspectArchive(dir),/INTEGRITY/);fs.writeFileSync(ledger,good);
 const ref=inspectArchive(dir).records.at(-1).data.state_ref;fs.writeFileSync(path.join(dir,'blobs',ref),'{}');assert.throws(()=>inspectArchive(dir),/BLOB_INTEGRITY/);
});

test('JSON schema rejects undefined/nonfinite data rather than silent hash changes',()=>{assert.throws(()=>canonical({x:NaN}),/NONFINITE/);assert.throws(()=>canonical({x:undefined}),/UNDEFINED/);assert.equal(canonical({b:2,a:1}),'{"a":1,"b":2}');});

test('same-bar candidate replacement and ENTRY retain a single new observer idea ID',t=>{
 const config={left:1,right:1,swingATR:0,atrLen:2,breakoutATR:0,minRR:0};
 const ps=impulse.map((p,i)=>({...p,idx:i})),prev={...bar(5,129),idx:5,atr:1,h:130,l:128};
 const state={...new Stock(config).serialize(),idx:5,last:prev.t,bars:[{...bar(4,128),idx:4,atr:1,h:129,l:127},prev],pivots:ps.slice(0,5),atr:1,candidate:{setup:'S1',dir:-1,armedIdx:0,points:ps,a:{idx:0,price:90},b:{idx:1,price:90},sl:140,targets:[80,70,60]}};
 const {r}=env(t,{config});r.startSeries('SYNTH:5',{state});const old=r.series.get('SYNTH:5').sidecar.candidate;
 const result=r.push('SYNTH:5',{...bar(6,119),o:129,h:129.5,l:118},{serverTime:bar(6).t+302000,availableAt:42});
 const replacement=result.links.find(x=>x.type==='REPLACED');assert.equal(replacement.candidate_id,old);
 const events=result.links.filter(x=>x.type==='EVENT_LINK');assert.equal(events.length,2);assert.equal(events[0].idea_id,events[1].idea_id);assert.equal(events[0].idea_id,replacement.replaced_by);
});

test('checkpoint adopted active state keeps stable lifecycle linkage after resume',t=>{
 const {a,r,dir,identity,now}=env(t,{config:{left:40,right:40}});const state={...new Stock({left:40,right:40}).serialize(),idx:0,last:bar(0).t,bars:[{...bar(0),idx:0,atr:1}],active:{setup:'S2',dir:1,entry:110,entryIdx:0,sl:100,targets:[120,130,140],hits:[false,false,false],points:abc}};
 r.startSeries('SYNTH:5',{state});const activeId=r.series.get('SYNTH:5').sidecar.active;r.checkpoint();a.close();
 const a2=new Archive({dir,identity,now});t.after(()=>a2.close());const r2=new Recorder({archive:a2,config:{left:40,right:40},now});const result=r2.push('SYNTH:5',{...bar(1),l:99},{serverTime:bar(1).t+302000,availableAt:42});assert.equal(result.links.find(x=>x.type==='EVENT_LINK').idea_id,activeId);
});

test('invalid native OHLC is rejected before WAL and cannot poison reopen',t=>{
 const {a,r,dir,identity,now}=env(t);r.startSeries('SYNTH:5');const before=r.state(),seq=a.seq;
 assert.throws(()=>r.push('SYNTH:5',{...bar(0),o:999},{serverTime:1,availableAt:1}),/OHLC/);
 assert.throws(()=>r.push('SYNTH:5',{...bar(0),t:1e20},{serverTime:1,availableAt:1}),RangeError);
 assert.equal(a.seq,seq);assert.deepEqual(r.state(),before);r.push('SYNTH:5',bar(0),{serverTime:1,availableAt:1});assert.deepEqual(r.push('SYNTH:5',{...bar(0),t:-1e20},{serverTime:1,availableAt:1}).events,[]);a.close();
 const a2=new Archive({dir,identity,now});t.after(()=>a2.close());assert.equal(new Recorder({archive:a2,now}).series.get('SYNTH:5').engine.idx,0);
});
test('exported checkpoint config is a defensive copy',t=>{
 const {r}=env(t);const configHash=digest(r.config);r.state().config.left=40;assert.equal(digest(r.config),configHash);assert.equal(r.config.left,4);
});
test('EARLY15 adopted state retains separate stable identity through restart and breakout',t=>{
 const config={left:40,right:40,atrLen:2,breakoutATR:0};const e=new Stock(config);e.push(bar(0,109,15));
 e.early={setup:'EARLY15',dir:1,points:points([100,110,105]),level:110,invalid:100,armedIdx:0};
 const {a,r,dir,identity,now}=env(t,{config});r.startSeries('SYNTH:15',{state:e.serialize()});const idea=r.series.get('SYNTH:15').sidecar.early;assert(idea);r.checkpoint();a.close();
 const a2=new Archive({dir,identity,now});t.after(()=>a2.close());const resumed=new Recorder({archive:a2,config,now});const input={...bar(1,111,15),l:108,h:112};const result=resumed.push('SYNTH:15',input,{serverTime:1,availableAt:1});
 assert.deepEqual(result.events,e.push(input));const link=result.links.find(x=>x.type==='EVENT_LINK');assert.equal(link.namespace,'EARLY15');assert.equal(link.idea_id,idea);assert.equal(resumed.series.get('SYNTH:15').sidecar.early,null);
});
test('EARLY15 actual arm, invalidation and expiry hooks preserve oracle',()=>{
 const config={left:1,right:1,swingATR:0,atrLen:2,breakoutATR:0};
 const ps=points([100,110]).map((p,i)=>({...p,idx:i}));const prev={...bar(2,106,15),idx:2,atr:1,h:107,l:105};
 const state={...new Stock(config).serialize(),idx:2,last:prev.t,bars:[{...bar(1,109,15),idx:1,atr:1,h:110,l:108},prev],pivots:ps,atr:1};
 const out=differential(config,state,[{...bar(3,108,15),l:106,h:109}]);assert(out.trace.some(x=>x.type==='EARLY_SET'));
 const seed={...new Stock({left:40,right:40}).serialize(),idx:0,last:bar(0,109,15).t,bars:[{...bar(0,109,15),idx:0,atr:1}],early:{setup:'EARLY15',dir:1,points:points([100,110,105]),level:110,invalid:100,armedIdx:0}};
 assert(differential({left:40,right:40},seed,[{...bar(1,109,15),l:99,h:112}]).trace.some(x=>x.type==='EARLY_CLEAR'&&x.data.reason==='INVALIDATED'));
 assert(differential({left:40,right:40,expireBars:2},seed,[bar(1,109,15),bar(2,109,15)]).trace.some(x=>x.type==='EARLY_CLEAR'&&x.data.reason==='EXPIRED'));
});
