// Synthetic state/geometry fixtures only. No market data, network or engine edits.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Trajectory,VARIANTS,loadVariants,hash} from './variants.mjs';
const {modules}=await loadVariants();
const START=Date.parse('2025-12-02T12:00Z'),clone=structuredClone;
const mirror=(x,d)=>d===1?x:220-x;
function bar(i,c=109,{d=1,l=c-.25,h=c+.25,o=c,...extra}={}){
 const a=[mirror(l,d),mirror(h,d)].sort((x,y)=>x-y);
 return {t:START+i*300000,tf:5,o:mirror(o,d),h:a[1],l:a[0],c:mirror(c,d),...extra};
}
function points(setup,d){
 const raw=setup==='S1'?[100,110,105,122,114,130]:[100,110,105,122,114,130,118,124,112];
 // S1 reverses the impulse; S2 follows it.
 const sign=setup==='S1'?-d:d;
 return raw.map((x,i)=>({price:mirror(x,sign),kind:(i%2?1:-1)*sign,idx:i-20,t:START+(i-30)*300000,confirmedAt:START-300000}));
}
function candidate(module,config,setup,d,tag=0){
 const s=module.makeCandidate(points(setup,d),setup,1,1,config);
 assert(s,'genuine makeCandidate geometry');assert.equal(s.dir,d);
 // Controlled synthetic pending state isolates lifecycle/crossing from geometry.
 s.points=s.points.map(p=>({...p,t:p.t-tag*90000000}));
 Object.assign(s,{armedIdx:1,a:{idx:0,price:110},b:{idx:1,price:110},level4:110,sl:mirror(100,d),targets:[130,140,150].map(x=>mirror(x,d))});
 return s;
}
function fixture(name,setup='S1',d=1,config={}){
 const t=new Trajectory(name,modules[name],{config:{left:40,right:40,atrLen:2,breakoutATR:0,tradeTimeout:5,...config},syntheticOverrides:true});
 t.push(bar(0,109,{d}));t.push(bar(1,109,{d}));
 t.engine.candidate=candidate(modules[name],t.engine.c,setup,d);
 const id=t.record('CANDIDATE',t.engine.candidate,{at:START+600000}).setupId;
 return {t,name,setup,d,id,native:new modules[name].Engine(t.config,clone(t.engine.serialize()))};
}
function sync(f){f.native=new modules[f.name].Engine(f.t.config,clone(f.t.engine.serialize()));}
function push(f,i,c=109,extra={}){
 const b=bar(i,c,{d:f.d,...extra}), expected=clone(f.native.push(b));
 const got=f.t.push(b);assert.deepEqual(got,expected,'wrapper native events');
 assert.deepEqual(f.t.engine.serialize(),f.native.serialize(),'wrapper native state');return got.map(e=>e.type);
}
function entry(f){assert.deepEqual(push(f,2,111),['ENTRY']);assert.equal(f.t.engine.dayEntries,1);return f.t.engine.active;}
function expectLink(f,types,id=f.id){const rows=f.t.meta.journal.slice(-types.length);assert.deepEqual(rows.map(x=>x.type),types);for(const r of rows)assert.equal(r.setupId,id);}
const cases={
 'stop-only then no duplicate terminal':f=>{entry(f);assert.deepEqual(push(f,3,105,{l:99,h:106}),['STOP']);expectLink(f,['STOP']);assert.deepEqual(push(f,4,105,{l:99,h:106}),[]);assert.equal(f.t.engine.active,null);},
 'stop wins all target touches and timeout':f=>{entry(f);f.t.engine.active.entryIdx=-2;sync(f);assert.deepEqual(push(f,3,120,{l:99,h:151}),['AMBIGUOUS_SL_TP']);expectLink(f,['AMBIGUOUS_SL_TP']);assert.equal(f.t.engine.active,null);},
 'TP1 BE then STOP retains original risk':f=>{entry(f);assert.deepEqual(push(f,3,131,{l:112,h:132}),['TP1']);assert.equal(f.t.engine.active.sl,mirror(111,f.d));assert.deepEqual(push(f,4,115,{l:110,h:116}),['STOP']);expectLink(f,['TP1','STOP']);const m=f.t.meta.setups[f.id];assert.equal(m.initialSL,mirror(100,f.d));assert.equal(m.initialRisk,11);},
 'BE disabled leaves original SL':f=>{entry(f);assert.deepEqual(push(f,3,131,{l:112,h:132}),['TP1']);assert.equal(f.t.engine.active.sl,mirror(100,f.d));assert.deepEqual(push(f,4,115,{l:110,h:116}),[]);},
 'TP1 TP2 TP3 same bar closes only once':f=>{entry(f);assert.deepEqual(push(f,3,140,{l:112,h:151}),['TP1','TP2','TP3']);expectLink(f,['TP1','TP2','TP3']);assert.equal(f.t.engine.active,null);assert.deepEqual(push(f,4,140,{l:112,h:151}),[]);},
 'TP3 wins timeout boundary':f=>{entry(f);f.t.engine.active.entryIdx=-2;sync(f);assert.deepEqual(push(f,3,140,{l:112,h:151}),['TP1','TP2','TP3']);assert.equal(f.t.engine.active,null);},
 'partial TP then TIMEOUT emitted in order':f=>{entry(f);f.t.engine.active.entryIdx=-2;sync(f);assert.deepEqual(push(f,3,131,{l:112,h:132}),['TP1','TIMEOUT']);expectLink(f,['TP1','TIMEOUT']);assert.equal(f.t.engine.active,null);},
 'timeout before and at exact age':f=>{entry(f);for(let i=3;i<=6;i++)assert.deepEqual(push(f,i,115),[]);assert.deepEqual(push(f,7,115),['TIMEOUT']);expectLink(f,['TIMEOUT']);assert.deepEqual(push(f,8,115),[]);},
 'entry bar target wick has no native exit':f=>{assert.deepEqual(push(f,2,111,{l:101,h:151}),['ENTRY']);assert.deepEqual(f.t.engine.active.hits,[false,false,false]);},
 'invalidation wins crossing and expiry equality':f=>{f.t.engine.candidate.armedIdx=-78;sync(f);assert.deepEqual(push(f,2,111,{l:100,h:112}),['INVALIDATED']);assert.equal(f.t.engine.dayEntries,0);expectLink(f,['INVALIDATED']);},
 'expiry wins crossing at equality':f=>{f.t.engine.candidate.armedIdx=-78;sync(f);assert.deepEqual(push(f,2,111),['EXPIRED']);assert.equal(f.t.engine.dayEntries,0);expectLink(f,['EXPIRED']);},
 'strict close crossing equality then recross':f=>{assert.deepEqual(push(f,2,110),[]);assert.deepEqual(push(f,3,111),['ENTRY']);},
 'no crossing when already above then rearm by recross':f=>{f.t.engine.bars.at(-1).c=mirror(111,f.d);sync(f);assert.deepEqual(push(f,2,112),[]);assert.equal(f.t.engine.active,null);assert.deepEqual(push(f,3,109),[]);assert.deepEqual(push(f,4,111),['ENTRY']);},
 'rejected daily count consumes nothing and can later recross':f=>{f.t.engine.dayEntries=3;sync(f);assert.deepEqual(push(f,2,111),[]);expectLink(f,['CROSS_REJECTED']);assert.deepEqual(f.t.meta.journal.at(-1).reasons,['DAILY_BUDGET']);assert.equal(f.t.engine.dayEntries,3);assert.equal(f.t.engine.dayRiskUsed,0);f.t.engine.dayEntries=0;sync(f);push(f,3,109);assert.deepEqual(push(f,4,111),['ENTRY']);},
 'rejected risk budget independently':f=>{f.t.engine.dayRiskUsed=1.25;sync(f);assert.deepEqual(push(f,2,111),[]);assert.deepEqual(f.t.meta.journal.at(-1).reasons,['DAILY_BUDGET']);assert.equal(f.t.engine.dayEntries,0);},
 'dailyLimit false bypasses count and risk caps':f=>{f.t.engine.dayEntries=3;f.t.engine.dayRiskUsed=1.5;sync(f);assert.deepEqual(push(f,2,111),['ENTRY']);assert.equal(f.t.engine.dayEntries,4);assert.equal(f.t.engine.dayRiskUsed,2);},
 'tick equality rejects strict risk boundary':f=>{assert.deepEqual(push(f,2,111,{tickSize:11}),[]);assert.deepEqual(f.t.meta.journal.at(-1).reasons,['RISK_TOO_SMALL']);assert.equal(f.t.engine.dayEntries,0);},
 'legacy candidate unknown across repeated restore and ENTRY':f=>{let t=new Trajectory(f.name,modules[f.name],{config:f.t.config,state:{engine:clone(f.t.engine.serialize())},syntheticOverrides:true});for(let i=0;i<3;i++){const saved=t.serialize();if(i===1)delete saved.legacyUnknown;t=new Trajectory(f.name,modules[f.name],{config:t.config,state:saved,syntheticOverrides:true});assert.equal(t.id(t.engine.candidate),null);}f.t=t;sync(f);assert.deepEqual(push(f,2,111),['ENTRY']);assert.equal(t.meta.journal.at(-1).setupId,null);assert.deepEqual(t.meta.setups,{});},
 'legacy active unknown terminal not invented':f=>{entry(f);let t=new Trajectory(f.name,modules[f.name],{config:f.t.config,state:{engine:clone(f.t.engine.serialize())},syntheticOverrides:true});t=new Trajectory(f.name,modules[f.name],{config:t.config,state:t.serialize(),syntheticOverrides:true});f.t=t;sync(f);assert.deepEqual(push(f,3,120,{l:99,h:151}),['AMBIGUOUS_SL_TP']);assert.equal(t.meta.journal.at(-1).setupId,null);assert.deepEqual(t.meta.setups,{});},
 'known state restore parity through BE and stop':f=>{entry(f);const restored=new Trajectory(f.name,modules[f.name],{config:f.t.config,state:f.t.serialize(),syntheticOverrides:true});for(const [i,c,x]of [[3,131,{l:112,h:132}],[4,115,{l:110,h:116}]]){const b=bar(i,c,{d:f.d,...x});assert.deepEqual(restored.push(b),f.t.push(b));assert.deepEqual(restored.serialize(),f.t.serialize());}assert.equal(restored.meta.setups[f.id].initialRisk,11);},
};
for(const name of VARIANTS)for(const setup of ['S1','S2'])for(const d of [1,-1])for(const [label,run]of Object.entries(cases)){
 test(`${name}/${setup}/${d}: ${label}`,()=>{const config=label.startsWith('BE disabled')?{breakEven:false}:label.startsWith('dailyLimit false')?{dailyLimit:false}:{};run(fixture(name,setup,d,config));});
}
// Active+pending is reachable by restoring arbitrary state, not established as
// naturally reachable from an empty Engine (native ENTRY consumes candidate).
// It nevertheless defines behavior the metadata wrapper must not misattribute.
for(const name of VARIANTS)for(const setup of ['S1','S2'])for(const d of [1,-1]){
 test(`${name}/${setup}/${d}: restored active blocks candidate crossing (no false rejection)`,()=>{
  const f=fixture(name,setup,d);entry(f);const pending=candidate(modules[name],f.t.engine.c,setup,d,1);f.t.engine.candidate=pending;const pendingId=f.t.record('CANDIDATE',pending).setupId;sync(f);
  f.t.engine.bars.at(-1).c=mirror(109,d);sync(f);const count=f.t.meta.journal.length;assert.deepEqual(push(f,3,111),[]);assert.equal(f.t.engine.candidate!==null,true);assert.equal(f.t.meta.journal.length,count,'blocked active is not a tested/rejected cross');assert.notEqual(pendingId,f.id);
 });
 for(const ending of ['STOP','AMBIGUOUS_SL_TP','TIMEOUT','TP3'])test(`${name}/${setup}/${d}: restored ${ending} then pending INVALIDATED links pending`,()=>{
  const f=fixture(name,setup,d);entry(f);const pending=candidate(modules[name],f.t.engine.c,setup,d,1);pending.sl=mirror(114,d);f.t.engine.candidate=pending;const pendingId=f.t.record('CANDIDATE',pending).setupId;
  let c=115,x={l:112,h:116};if(ending==='STOP')x={l:99,h:116};if(ending==='AMBIGUOUS_SL_TP')x={l:99,h:151};if(ending==='TIMEOUT')f.t.engine.active.entryIdx=-2;if(ending==='TP3'){c=140;x={l:112,h:151};}sync(f);
  const types=push(f,3,c,x);assert.equal(types.at(-1),'INVALIDATED');assert.equal(types[0],ending==='TP3'?'TP1':ending);assert.equal(f.t.meta.journal.at(-1).setupId,pendingId,'pending event must not inherit terminal active ID');assert.equal(f.t.meta.journal.at(-2).setupId,f.id);assert.equal(f.t.engine.candidate,null);
 });
}
function geometryFixture(name,setup,d=1,config={}){
 const sign=setup==='S1'?-d:d;
 const t=new Trajectory(name,modules[name],{config:{left:1,right:1,swingATR:0,atrLen:2,breakoutATR:0,...config},syntheticOverrides:true});
 const values=setup==='S1'?[120,130]:[118,112];
 t.push(bar(0,values[0],{d:sign,l:values[0]-1,h:values[0]+1}));
 t.push(bar(1,values[1],{d:sign,l:values[1]-1,h:values[1]+1}));
 const raw=setup==='S1'?[100,110,105,122,114]:[100,110,105,122,114,130,118,124];
 t.engine.pivots=raw.map((x,i)=>({price:mirror(x,sign),kind:(i%2?1:-1)*sign,idx:i-raw.length,t:START+(i-raw.length)*300000,confirmedAt:START}));
 return {t,name,setup,d:sign,native:new modules[name].Engine(t.config,clone(t.engine.serialize()))};
}
for(const name of VARIANTS)for(const setup of ['S1','S2'])for(const d of [1,-1]){
 test(`${name}/${setup}/${d}: actual pivot confirmation generates native family and replacement linkage`,()=>{
  const f=geometryFixture(name,setup,d);const old=candidate(modules[name],f.t.engine.c,setup,d,5);f.t.engine.candidate=old;const oldId=f.t.record('CANDIDATE',old).setupId;sync(f);
  const types=push(f,2,setup==='S1'?126:120,{l:setup==='S1'?125:119,h:setup==='S1'?127:121});assert.equal(types[0],'CANDIDATE');const row=f.t.meta.journal.find((x,i)=>i>0&&x.type==='CANDIDATE');assert.equal(row.event.setup,setup);assert.equal(row.event.dir,d);const superseded=f.t.meta.journal.find(x=>x.type==='SUPERSEDED');assert.equal(superseded.setupId,oldId);assert.equal(superseded.replacementId,row.setupId);
 });
 for(const terminal of [false,true])test(`${name}/${setup}/${d}: ${terminal?'terminal bar':'active'} suppresses newly confirmed candidate, preserves seen`,()=>{
  const f=geometryFixture(name,setup,d);const c=setup==='S1'?126:120;
  const active=candidate(modules[name],f.t.engine.c,setup,d,6);Object.assign(active,{entry:mirror(c,f.d),entryIdx:0,hits:[false,false,false],sl:terminal?mirror(c,f.d):mirror(d===f.d?0:220,f.d),targets:[1000,1100,1200].map(x=>mirror(x,d))});
  if(!terminal)active.sl=mirror(-100,d); // safely beyond this bar in active direction
  f.t.engine.active=active;f.t.engine.candidate=null;f.t.record('ENTRY',active);sync(f);const before=f.t.engine.pivots.length;
  const types=push(f,2,c,{l:c-1,h:c+1});assert(f.t.engine.pivots.length>before,'pivot still confirmed');assert.deepEqual(types,terminal?['STOP']:[]);assert.equal(f.t.engine.candidate,null);assert.equal(f.t.engine.seenS1,null);assert.equal(f.t.engine.seenS2,null);
 });
}
for(const name of VARIANTS)for(const sign of [1,-1])test(`${name}/${sign}: simultaneous feasible S2 and S1 geometry gives S2 priority`,()=>{
 const f=geometryFixture(name,'S2',sign,{allowTruncation:true});
 const raw=[100,110,105,130,114,125,108,112];f.t.engine.pivots=raw.map((x,i)=>({price:mirror(x,sign),kind:(i%2?1:-1)*sign,idx:i-8,t:START+(i-8)*300000,confirmedAt:START}));
 f.t.engine.bars[0]={...bar(0,110,{d:sign,l:109,h:111}),idx:0,atr:null};f.t.engine.bars[1]={...bar(1,105,{d:sign,l:104,h:106}),idx:1,atr:2};
 const final={price:mirror(104,sign),kind:-sign,idx:1,t:START+300000,confirmedAt:START+900000};const all=[...f.t.engine.pivots,final];
 assert.equal(modules[name].abc(all,f.t.engine.c),sign);assert.equal(modules[name].impulse(all.slice(-6),f.t.engine.c),-sign);sync(f);
 const types=push(f,2,110,{l:109,h:111});assert.equal(types[0],'CANDIDATE');const row=f.t.meta.journal.find(x=>x.type==='CANDIDATE');assert.equal(row.event.setup,'S2');assert.equal(row.event.dir,sign);assert.equal(f.t.engine.seenS2,1);assert.equal(f.t.engine.seenS1,null);
});
for(const name of VARIANTS)for(const setup of ['S1','S2'])for(const d of [1,-1]){
 for(const mode of setup==='S1'?['line','level4','both']:['line'])test(`${name}/${setup}/${d}/${mode}: sloped trigger uses separate previous/current coordinates`,()=>{
  const f=fixture(name,setup,d,{s1Trigger:mode});const s=f.t.engine.candidate;
  s.a={idx:1,price:mirror(109,d)};s.b={idx:2,price:mirror(111,d)};s.level4=mirror(110,d);sync(f);
  // Previous equal trigger, current strict equality is not a cross.
  if(mode==='level4'){assert.deepEqual(push(f,2,110),[]);assert.deepEqual(push(f,3,111),['ENTRY']);return;}
  assert.deepEqual(push(f,2,111),[]);assert.equal(f.t.engine.active,null);
  // At index3 line=113; close114 crosses while previous equality qualifies.
  assert.deepEqual(push(f,3,114),['ENTRY']);
 });
 test(`${name}/${setup}/${d}: ATR readiness follows actual native gates including invalidation`,()=>{
  const f=fixture(name,setup,d);f.t.engine.atr=null;f.t.engine.trCount=0;f.t.engine.trSum=0;f.t.engine.c.atrLen=14;f.t.config.atrLen=14;sync(f);
  const gated=['B+ATR+L','B+ATR+NET+L','N0'].includes(name);
  const types=push(f,2,109,{l:99,h:110});assert.deepEqual(types,gated?[]:['INVALIDATED']);assert.equal(Boolean(f.t.engine.candidate),gated);
 });
}
for(const name of VARIANTS)for(const setup of ['S1','S2'])for(const d of [1,-1])for(const ending of ['STOP','AMBIGUOUS_SL_TP','TIMEOUT','TP3'])for(const effect of ['EXPIRED','ENTRY'])test(`${name}/${setup}/${d}: restored ${ending} then pending ${effect} preserves distinct IDs`,()=>{
 const f=fixture(name,setup,d);entry(f);const pending=candidate(modules[name],f.t.engine.c,setup,d,8);pending.sl=mirror(90,d);pending.targets=[160,170,180].map(x=>mirror(x,d));if(effect==='EXPIRED')pending.armedIdx=-77;
 f.t.engine.candidate=pending;const pendingId=f.t.record('CANDIDATE',pending).setupId;f.t.engine.bars.at(-1).c=mirror(109,d);
 let x={l:101,h:112};if(ending==='STOP')x={l:99,h:112};if(ending==='AMBIGUOUS_SL_TP')x={l:99,h:151};if(ending==='TIMEOUT')f.t.engine.active.entryIdx=-2;if(ending==='TP3')x={l:101,h:151};sync(f);
 const types=push(f,3,111,x);assert.equal(types[0],ending==='TP3'?'TP1':ending);assert.equal(types.at(-1),effect);assert.equal(f.t.meta.journal.at(-1).setupId,pendingId);assert.equal(f.t.meta.journal.at(-2).setupId,f.id);assert.equal(f.t.engine.dayEntries,effect==='ENTRY'?2:1);
 if(effect==='ENTRY'){assert.equal(f.t.engine.active.entryIdx,3);assert.deepEqual(f.t.engine.active.hits,[false,false,false]);}else assert.equal(f.t.engine.active,null);
});
