import test from 'node:test';
import assert from 'node:assert/strict';
import {replay,f2t,openTrade,closeTrade,fill,hash} from '../src/replay.mjs';
import {Engine,DEFAULTS,makeCandidate,addPivot} from '../reference/waves/src/engine.mjs';
const c={feeBps:5.5,slippageBps:1,fundingBpsPer8h:0,availabilityLagMs:2000,processingLagMs:100,tickSize:.01,qtyStep:.001,notionalUSDT:1000,fundingAssumption:'Synthetic test: zero funding, not account tariff'};
import {fixture} from './fixture.mjs';
const points=idx=>idx.map((x,i)=>({idx:x,price:[100,110,105,122,114,130,120,125,115][i],kind:i%2?1:-1,t:x*300000,confirmedAt:(x+4)*300000}));
test('F2T inclusive 4, FAIL>4, UNKNOWN and EARLY N/A; S2 ignores ABC durations',()=>{
 assert.equal(f2t({setup:'S1',points:points([0,1,2,3,7,8])}).status,'PASS');
 assert.equal(f2t({setup:'S1',points:points([0,1,2,3,8,9])}).status,'FAIL');
 assert.equal(f2t({setup:'S1',points:points([0,1,1,3,4,5])}).status,'UNKNOWN');
 assert.equal(f2t({setup:'S2',points:points([0,1,2,3,7,8,100,200,300])}).qt,4);
 assert.equal(f2t({setup:'EARLY15'}).status,'NOT_APPLICABLE');
});
test('B0 exact event and final-state reproducibility, default settings frozen',()=>{
 const input=fixture(),r=replay(input),e=new Engine(),events=input.bars.flatMap(b=>e.push({...b,tickSize:c.tickSize}));
 assert.deepEqual(r.journal.filter(x=>x.type==='BASELINE_EVENT').map(x=>x.event),events);
 assert.deepEqual(r.baselineState,e.serialize());assert(events.some(x=>x.type==='ENTRY'),'fixture must exercise ENTRY');
 for(const row of r.journal.filter(x=>x.type==='BASELINE_EVENT'))assert(row.structure,'all baseline events retain structure');
 assert.throws(()=>replay({...input,config:{minRR:0}}));
});
test('appending future candles cannot change past decisions/events/state rows',()=>{
 const full=fixture(2500),a=replay({...full,bars:full.bars.slice(0,1700)}),b=replay(full);
 // MANIFEST input hash intentionally changes with complete dataset; decisions do not.
 assert.deepEqual(a.journal.slice(1),b.journal.slice(1,a.journal.length));
});
test('all entries strictly after knownAt and confirmed pivot information',()=>{
 const r=replay(fixture());for(const o of r.opportunities){assert(o.availableAt>=o.closeTime+2000);assert(o.decisionAt>=o.availableAt);assert(o.confirmedAt<=o.closeTime);if(o.trade.entryAt)assert(o.trade.entryAt>o.decisionAt);}
});
test('frozen candidate copies survive later pivot replacements',()=>{
 const p=points([0,10,20,30,40,50]),s=makeCandidate(p,'S1',1,54),snap=JSON.stringify(s);addPivot(p,{idx:55,t:55*300000,confirmedAt:59*300000,kind:1,price:140},0);assert.equal(JSON.stringify(s),snap);assert.equal(s.points[5].price,130);
});
test('input gaps, duplicate bars, bad volume, missing costs fail closed',()=>{
 const a=fixture(20);assert.throws(()=>replay({...a,execution:{}}));assert.throws(()=>replay({...a,bars:a.bars.filter((_,i)=>i!==5)}));assert.throws(()=>replay({...a,bars:[a.bars[0],a.bars[0]]}));assert.throws(()=>replay({...a,bars:a.bars.map((b,i)=>i===5?{...b,v:-1}:b)}));
});
test('gap stop and ambiguous bar use SL first, adverse fills, fee not double counted',()=>{
 const op={structure:{dir:1,sl:95,targets:[110]}};const b={t:0,tf:5,o:100,h:101,l:99,c:100};const tr=openTrade(op,b,0,c);assert.equal(tr.entry,100.01);assert.equal(tr.sl,95);
 const end=closeTrade(tr,op,{...b,t:300000,o:93,h:112,l:90},1,c);assert.equal(end.reason,'AMBIGUOUS_SL_FIRST');assert(end.exit<=93);assert.equal(end.netPnL,end.grossPnL-end.fees-end.funding);assert(end.fees>0);
});
test('short symmetry and TP conservative gap cap',()=>{
 const cc={...c,slippageBps:0,feeBps:0},op={structure:{dir:-1,sl:105,targets:[90]}},b={t:0,tf:5,o:100,h:101,l:99,c:100};const tr=openTrade(op,b,0,cc),end=closeTrade(tr,op,{...b,t:300000,o:89,l:88,h:92},1,cc);assert.equal(end.exit,90);assert.equal(end.netR,2);
});
test('TIMEOUT is 250 bars after actual entry; end-of-data censored',()=>{
 const cc={...c,slippageBps:0},op={structure:{dir:1,sl:90,targets:[110]}},b={t:0,tf:5,o:100,h:101,l:99,c:100},tr=openTrade(op,b,10,cc);assert.equal(closeTrade(tr,op,b,259,cc),null);assert.equal(closeTrade(tr,op,b,260,cc).reason,'TIMEOUT');const r=replay(fixture(4000));assert(!r.opportunities.some(x=>['PENDING','OPEN'].includes(x.trade.status)));
});
test('EARLY15 no trades, no expectancy, N/A only',()=>{const r=replay(fixture(1000,15));assert.equal(r.opportunities.length,0);assert(r.journal.filter(x=>x.type==='F2T_DECISION').every(x=>x.filter.status==='NOT_APPLICABLE'));});
test('shadow reject never changes original state or opportunity stream',()=>{const r=replay(fixture(15000));assert(r.opportunities.some(x=>x.filter.status==='FAIL'));assert(r.opportunities.every(x=>x.trade.status));assert.equal(r.summary.S1.opportunities+r.summary.S2.opportunities,r.opportunities.length);});

test('journal denied crossing uses supplied instrument tick, not absent raw bar tick',()=>{
 const input=fixture(4000);input.execution={...input.execution,tickSize:10};
 const r=replay(input),denied=r.journal.filter(x=>x.type==='BASELINE_CROSS_REJECTED');
 const onlyTick=denied.filter(x=>x.risk>0&&x.risk<=10&&x.reward>0&&x.rr>=DEFAULTS.minRR&&x.reasons.length===1&&x.reasons[0]==='RISK_TOO_SMALL');
 assert(onlyTick.length>0,'must exercise actual baseline denial with tick-only reason');
 for(const row of denied.filter(x=>x.risk>0&&x.risk<=10))assert(row.reasons.includes('RISK_TOO_SMALL'));
});
