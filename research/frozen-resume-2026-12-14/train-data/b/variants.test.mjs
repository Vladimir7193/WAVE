import test from 'node:test';import assert from 'node:assert/strict';
import {loadVariants,Trajectory,VARIANTS,sources,configFor,hash} from './variants.mjs';
const {modules}=await loadVariants();
const start=Date.parse('2025-11-30T23:50Z');
const bar=(i,c=109,extra={})=>({t:start+i*300000,o:c,h:c+.5,l:c-.5,c,tf:5,...extra});
const points=(v=[100,110,105,122,114,130])=>v.map((price,i)=>({price,idx:i*10,t:start-(60-i*10)*300000,kind:i%2?1:-1,confirmedAt:start-300000}));
const candidate=(d=1)=>({setup:'S2',dir:d,armedIdx:0,points:points(),a:{idx:0,price:110},b:{idx:1,price:110},sl:d===1?100:120,targets:d===1?[130,140,150]:[90,80,70]});
const make=(name='B+L',config={})=>new Trajectory(name,modules[name],{config:{left:40,right:40,breakoutATR:0,...config},syntheticOverrides:true});
function seed(t,d=1){t.push(bar(0,d===1?109:111));t.engine.candidate=candidate(d);return t;}
test('source pin generation and exact six matrix; N0 actual PR7 unchanged',()=>{const s=sources();assert.deepEqual(Object.keys(s),VARIANTS);assert.equal(s.B0,s['B+L']);assert.equal(s.N0,s['B+ATR+NET+L']);assert.equal((s['B+NET+L'].match(/this\.atr!==null&&b\.tf===/g)||[]).length,0);assert.deepEqual(configFor('B+NET+L'),{feeBps:6,slippageBps:3,minNetRR:1});assert.deepEqual(configFor('N0'),{});});
test('B+L native events/state parity B0 at EVERY bar through entry, TP1 BE, stop and restore',()=>{
 const a=seed(make('B0')),b=seed(make('B+L'));for(const x of [bar(1,111),bar(2,130,{h:131,l:112}),bar(3,115,{l:110,h:116})]){assert.deepEqual(a.push(x),b.push(x));assert.deepEqual(a.engine.serialize(),b.engine.serialize());}
 assert.deepEqual(b.meta.journal.map(x=>x.type),['ENTRY','TP1','STOP']);const ids=new Set(b.meta.journal.map(x=>x.setupId));assert.equal(ids.size,1);const meta=Object.values(b.meta.setups)[0];assert.equal(meta.initialSL,100);assert.equal(meta.initialEntry,111);assert.equal(meta.initialRisk,11);assert.equal(b.engine.active,null);
 const state=b.serialize(),r=new Trajectory('B+L',modules['B+L'],{config:b.config,state,syntheticOverrides:true});assert.deepEqual(r.push(bar(4,109)),b.push(bar(4,109)));assert.deepEqual(r.serialize(),b.serialize());
});
test('selective readiness gate, six separate states, no postfilter entries',()=>{
 const trajectories=Object.fromEntries(VARIANTS.map(n=>[n,seed(make(n))]));const result=Object.fromEntries(VARIANTS.map(n=>[n,trajectories[n].push(bar(1,111)).map(x=>x.type)]));
 assert.deepEqual(result.B0,['ENTRY']);assert.deepEqual(result['B+L'],['ENTRY']);assert.deepEqual(result['B+NET+L'],['ENTRY']);for(const n of ['B+ATR+L','B+ATR+NET+L','N0'])assert.deepEqual(result[n],[]);
 assert(trajectories.B0.engine.active);assert.equal(trajectories.N0.engine.active,null);assert(trajectories.N0.engine.candidate);assert.notEqual(trajectories.B0.engine,trajectories['B+L'].engine);
});
test('NET rejection changes actual candidate/active/daily limits; ATR-only does not gate NET',()=>{
 const names=['B+L','B+ATR+L','B+NET+L','B+ATR+NET+L','N0'];const t=Object.fromEntries(names.map(n=>[n,seed(make(n,{atrLen:2}))]));for(const n of names){t[n].engine.candidate.targets=[122,140,150];t[n].push(bar(1,111));}
 for(const n of ['B+NET+L','B+ATR+NET+L']){assert.equal(t[n].engine.active,null);assert.equal(t[n].engine.dayEntries,0);assert(t[n].engine.candidate);assert(t[n].meta.journal.some(x=>x.reasons?.includes('MIN_NET_RR')));}
 for(const n of ['B+L','B+ATR+L','N0']){assert(t[n].engine.active);assert.equal(t[n].engine.dayEntries,1);}
});
test('pre-entry invalidation and expiry are not trades',()=>{
 const i=seed(make());i.push(bar(1,109,{h:110,l:99}));assert.equal(i.meta.journal[0].type,'INVALIDATED');assert.equal(i.engine.active,null);
 const e=seed(make('B+L',{expireBars:2}));e.push(bar(1));e.push(bar(2));assert.equal(e.meta.journal.at(-1).type,'EXPIRED');assert.equal(e.engine.dayEntries,0);
});
test('rejected crossing reason daily budget; invalidation priority; mirrored short lifecycle',()=>{
 const x=seed(make());x.engine.dayEntries=3;x.push(bar(1,111));assert(x.meta.journal.at(-1).reasons.includes('DAILY_BUDGET'));
 const y=seed(make());assert.deepEqual(y.push(bar(1,111,{h:112,l:99})).map(e=>e.type),['INVALIDATED']);
 const z=seed(make(),-1);assert.deepEqual(z.push(bar(1,109)).map(e=>e.type),['ENTRY']);assert.deepEqual(z.push(bar(2,90,{h:108,l:89})).map(e=>e.type),['TP1']);assert.equal(Object.values(z.meta.setups)[0].initialSL,120);
});
test('configuration revision/restore retains known history, existing IDs and immutable original risk',()=>{
 const t=seed(make());t.push(bar(1,111));const id=t.meta.journal[0].setupId;t.revise({...t.engine.c,breakEven:true});t.push(bar(2,130,{h:131,l:112}));assert.equal(t.meta.journal.at(-1).setupId,id);assert.equal(t.meta.setups[id].initialSL,100);assert.equal(t.engine.active.sl,111);assert.equal(t.meta.configHistory.length,2);
 const legacy=new Trajectory('B+L',modules['B+L'],{state:{engine:t.engine.serialize()},config:t.config,syntheticOverrides:true});assert.equal(legacy.meta.configHistory.length,1);assert.equal(legacy.meta.journal.length,0);assert.deepEqual(legacy.meta.setups,{});legacy.push(bar(3,110,{h:112,l:109}));assert.equal(legacy.meta.journal.at(-1).setupId,null); // No fabricated old history/IDs.
});
test('hard cutoff/default config guard',()=>{assert.throws(()=>new Trajectory('B0',modules.B0,{config:{minRR:0}}));assert.throws(()=>make().push({...bar(0),t:Date.parse('2026-07-08T00:00Z')}));});
test('non-flat continuous trajectory crossing TRAIN boundary and restore parity, native state B0=B+L',()=>{
 const a=make('B0',{left:1,right:1,swingATR:0,atrLen:2}),b=make('B+L',{left:1,right:1,swingATR:0,atrLen:2});let restore;
 const prices=[105,100,110,105,122,114,130,120,125,115,126,132,123,111,119,106,112,100,108,104,111,103,114];let events=0;
 for(let i=0;i<prices.length;i++){const x=bar(i,prices[i]);const ae=a.push(x),be=b.push(x);events+=ae.length;assert.deepEqual(be,ae);assert.deepEqual(a.engine.serialize(),b.engine.serialize());if(i===9)restore=new Trajectory('B+L',modules['B+L'],{config:b.config,state:b.serialize(),syntheticOverrides:true});else if(i>9){assert.deepEqual(restore.push(x),be);assert.deepEqual(restore.serialize(),b.serialize());}}
 assert(events>0);assert(a.engine.idx>2);assert(a.engine.bars.some(x=>x.t<Date.parse('2025-12-01T00:00Z')));assert(a.engine.bars.some(x=>x.t>=Date.parse('2025-12-01T00:00Z')));
});
test('actual candidate replacement emits linked SUPERSEDED',()=>{
 const t=make('B+L',{left:1,right:1,swingATR:0,atrLen:2});t.push(bar(0,120,{h:121,l:119}));t.push(bar(1,130,{h:131,l:129}));
 const p=points([100,110,105,122,114]);p.forEach((x,i)=>x.idx=i-5);t.engine.pivots=p;t.engine.candidate={...candidate(),points:points([90,100,95,112,104,120]),armedIdx:t.engine.idx};
 const events=t.push(bar(2,125,{h:126,l:124}));assert(events.some(e=>e.type==='CANDIDATE'));assert(t.meta.journal.some(e=>e.type==='SUPERSEDED'));assert.equal(t.meta.journal.find(e=>e.type==='SUPERSEDED').replacementId,t.meta.journal.find(e=>e.type==='CANDIDATE').setupId);
});
test('EARLY15 is alert only, readiness selective and time is completed 15m close',()=>{
 const build=n=>{const t=new Trajectory(n,modules[n],{tf:15,config:{left:40,right:40,breakoutATR:0},syntheticOverrides:true});t.push({...bar(0),tf:15});t.engine.early={setup:'EARLY15',dir:1,points:points([100,110,105]),armedIdx:0,level:110,invalid:100};return t;};
 const a=build('B+L'),b=build('B+ATR+L');const x={...bar(3,111,{l:108,h:112}),tf:15};assert.equal(a.push(x)[0].type,'BREAKOUT_15');assert.equal(a.meta.journal[0].at,x.t+900000);assert.equal(a.engine.active,null);assert.deepEqual(b.push(x),[]);
});

// Legacy unknown setup IDs must not become invented IDs after saving metadata.
test('unknown legacy active provenance survives repeated save/restore and old metadata migration',()=>{
 const source=seed(make());source.push(bar(1,111));
 let legacy=new Trajectory('B+L',modules['B+L'],{state:{engine:source.engine.serialize()},config:source.config,syntheticOverrides:true});
 for(let i=0;i<3;i++){
  const saved=legacy.serialize();assert.equal(saved.legacyUnknown.length,1);
  if(i===1)delete saved.legacyUnknown; // Migration from previous buggy checkpoint.
  legacy=new Trajectory('B+L',modules['B+L'],{state:saved,config:source.config,syntheticOverrides:true});
  assert.equal(legacy.id(legacy.engine.active),null);
 }
 legacy.push(bar(2,130,{h:131,l:112}));legacy.push(bar(3,110,{h:112,l:109}));
 assert(legacy.meta.journal.length>0);assert(legacy.meta.journal.every(x=>x.setupId===null));assert.deepEqual(legacy.meta.setups,{});
});
test('unknown legacy candidate roundtrip does not fabricate ENTRY linkage; known revision0 ID survives migration',()=>{
 const source=seed(make());let legacy=new Trajectory('B+L',modules['B+L'],{state:{engine:source.engine.serialize()},config:source.config,syntheticOverrides:true});
 legacy=new Trajectory('B+L',modules['B+L'],{state:legacy.serialize(),config:source.config,syntheticOverrides:true});
 legacy.push(bar(1,111));assert.equal(legacy.meta.journal.at(-1).setupId,null);
 source.push(bar(1,111));const known=source.meta.journal[0].setupId,saved=source.serialize();delete saved.legacyUnknown;
 const restored=new Trajectory('B+L',modules['B+L'],{state:saved,config:source.config,syntheticOverrides:true});
 assert.equal(restored.id(restored.engine.active),known);assert.equal(restored.legacyUnknown.length,0);
});

for(const name of VARIANTS) test(`${name}: same-bar native candidate/replacement/ENTRY stays linked and no entry-bar native exit`,()=>{
 const t=make(name,{left:1,right:1,swingATR:0,atrLen:2});
 t.push(bar(0,120,{h:121,l:119}));t.push(bar(1,130,{h:131,l:129}));
 const p=points([100,110,105,122,114]);p.forEach((x,i)=>x.idx=i-5);t.engine.pivots=p;
 const old={...candidate(),points:points([90,100,95,112,104,120]),armedIdx:t.engine.idx};t.engine.candidate=old;
 const oldId=t.record('CANDIDATE',old,{at:bar(1).t+300000}).setupId;
 const events=t.push(bar(2,126,{h:127,l:125}));assert.deepEqual(events.map(e=>e.type),['CANDIDATE','ENTRY']);
 const recent=t.meta.journal.slice(1);assert.deepEqual(recent.map(x=>x.type),['CANDIDATE','SUPERSEDED','ENTRY']);
 const id=recent[0].setupId;assert.notEqual(id,oldId);assert.equal(recent[1].setupId,oldId);assert.equal(recent[1].replacementId,id);assert.equal(recent[2].setupId,id);
 assert.equal(t.engine.active.entryIdx,t.engine.idx);assert.equal(t.engine.candidate,null);
 assert.equal(t.meta.setups[id].initialEntry,126);assert.equal(t.engine.dayEntries,1);
});

test('combined crossing reasons retain rejected candidate and do not consume daily limits',()=>{
 const t=seed(make('B+NET+L',{atrLen:2}));t.engine.candidate.targets=[115,140,150];t.engine.dayEntries=3;
 t.push(bar(1,111,{tickSize:20}));const x=t.meta.journal.at(-1);
 assert.equal(x.type,'CROSS_REJECTED');assert.deepEqual(x.reasons,['RISK_TOO_SMALL','MIN_RR','MIN_NET_RR','DAILY_BUDGET']);
 assert.equal(t.engine.active,null);assert(t.engine.candidate);assert.equal(t.engine.dayEntries,3);
 const noReward=seed(make('B+NET+L',{atrLen:2}));noReward.engine.candidate.targets=[110,140,150];noReward.push(bar(1,111));
 assert.deepEqual(noReward.meta.journal.at(-1).reasons,['NO_REWARD','MIN_RR','MIN_NET_RR']);
});

test('N0 compatibility readiness rejection is reported rather than an empty reason list',()=>{
 const t=seed(make('N0'));t.push(bar(1,111));assert.equal(t.engine.active,null);
 assert.deepEqual(t.meta.journal.at(-1).reasons,['ATR_NOT_READY']);
});

test('candidate from revision0 entering revision1 retains identity and origin, current event revision explicit',()=>{
 const t=seed(make());const s=t.engine.candidate;
 const first=t.record('CANDIDATE',s,{at:bar(0).t+300000}),id=first.setupId;
 t.revise({...t.engine.c,breakEven:false});const before=t.serialize();
 const restored=new Trajectory('B+L',modules['B+L'],{config:t.config,state:before,syntheticOverrides:true});
 assert.deepEqual(t.push(bar(1,111)),restored.push(bar(1,111)));assert.deepEqual(t.serialize(),restored.serialize());
 const entry=t.meta.journal.at(-1);assert.equal(entry.setupId,id);assert.equal(entry.revision,1);
 assert.equal(t.meta.setups[id].revision,0);assert.equal(t.meta.setups[id].initialSL,100);
 assert.equal(t.meta.configHistory.length,2);
});

test('native all-target lifecycle in one bar links every event, closes once and preserves originals',()=>{
 const t=seed(make());t.push(bar(1,111));const id=t.meta.journal[0].setupId;
 const events=t.push(bar(2,140,{h:151,l:112}));assert.deepEqual(events.map(e=>e.type),['TP1','TP2','TP3']);
 assert.equal(t.engine.active,null);assert(t.meta.journal.every(x=>x.setupId===id));
 assert.equal(t.meta.setups[id].initialSL,100);assert.equal(t.meta.setups[id].initialRisk,11);
 assert.deepEqual(t.push(bar(3,140,{h:151,l:112})),[]);
});
