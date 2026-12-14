// SYNTHETIC ONLY: actual stateful Engines, no dataset/network/market runner.
import test from 'node:test';import assert from 'node:assert/strict';
import {loadVariants,Trajectory,VARIANTS} from './variants.mjs';
import {entryStreamFromTrajectory} from './entry-shadow-bridge.mjs';
import {executeShadow,TRAIN_START,TRAIN_END,STEP} from './shadow-execution.mjs';
const {modules}=await loadVariants();const T=TRAIN_START+86400000;
const bar=(i,c,extra={})=>({t:T+i*STEP,tf:5,o:c,h:c+.5,l:c-.5,c,...extra});
function fixture(name){
 const t=new Trajectory(name,modules[name],{config:{left:1,right:1,swingATR:0,atrLen:2,breakoutATR:0},syntheticOverrides:true});
 t.push(bar(0,120,{h:121,l:119}));t.push(bar(1,130,{h:131,l:129}));
 t.engine.pivots=[100,110,105,122,114].map((price,i)=>({price,idx:i-5,t:T-(5-i)*STEP,kind:i%2?1:-1,confirmedAt:T}));
 assert.deepEqual(t.push(bar(2,126,{h:127,l:125})).map(e=>e.type),['CANDIDATE','ENTRY']);return t;
}
const options={sizing:{kind:'FRACTIONAL_NOTIONAL',notionalUSDT:1000},schedule:{completeness:'CALLER_VERIFIED',coverageStart:TRAIN_START,coverageEnd:TRAIN_END-1,expectedTimestamps:[],records:[]}};
for(const name of VARIANTS) test(`${name}: actual native ENTRY metadata -> immutable stream -> delayed shadow TP1`,()=>{
 const t=fixture(name),before=t.serialize(),s=entryStreamFromTrajectory(t);
 assert.equal(s.signals.length,1);const signal=s.signals[0],entry=before.metadata.journal.find(x=>x.type==='ENTRY');
 assert.equal(signal.setupId,entry.setupId);assert.equal(signal.signalClose,T+3*STEP);
 assert.equal(signal.originalSL,entry.event.sl);assert.equal(signal.originalTP1,entry.event.targets[0]);
 const bars=[bar(3,126),bar(4,126,{h:127,l:118})];
 const r=executeShadow(s,bars,options),trade=r.opportunities[0].trade;
 assert.equal(trade.status,'CLOSED');assert.equal(trade.entryAt,T+4*STEP);assert.equal(trade.exitBarIndex,0);
 assert.equal(trade.primary.reason,'TP1');assert.equal(trade.primary.rawExit,signal.originalTP1);
 assert.equal(r.summary.S1.signals,1);assert.equal(r.summary.S1.closed,1);assert.equal(r.summary.S2.signals,0);
 assert.equal(r.summary.ALL.closed,1);assert.equal(r.summary.ALL.portfolioDD,null);assert.equal(trade.netR,null);
 assert(Object.isFrozen(s.signals[0]));assert.deepEqual(t.serialize(),before); // shadow cannot mutate native lifecycle
});
test('bridge fails closed for unknown legacy ENTRY provenance and original-level mismatch',()=>{
 const t=fixture('B+L'),row=t.meta.journal.find(x=>x.type==='ENTRY'),id=row.setupId;
 row.setupId=null;assert.throws(()=>entryStreamFromTrajectory(t),/Unknown ENTRY provenance/);row.setupId=id;
 t.meta.setups[id].initialSL+=1;assert.throws(()=>entryStreamFromTrajectory(t),/risk\/levels mismatch/);
});
test('non-entry native lifecycle journal is not invented as another trade',()=>{
 const t=fixture('B+L'),before=entryStreamFromTrajectory(t);t.push(bar(3,118,{h:127,l:117}));
 assert(t.meta.journal.some(x=>x.type==='TP1'));assert.deepEqual(entryStreamFromTrajectory(t),before);
});
