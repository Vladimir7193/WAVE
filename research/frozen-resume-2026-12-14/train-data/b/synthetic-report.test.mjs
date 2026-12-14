import test from 'node:test';import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {loadVariants,Trajectory,VARIANTS} from './variants.mjs';
import {selectEvaluation,syntheticFinalReport,weeklyInference} from './synthetic-report.mjs';
import {TRAIN_START as T,TRAIN_END,SIGNAL_END,STEP} from './shadow-execution.mjs';
const {modules}=await loadVariants();
const bar=(t,c=126,extra={})=>({t,tf:5,o:c,h:c+.5,l:c-.5,c,...extra});
function fixture(name,time=T+86400000){
 const t=new Trajectory(name,modules[name],{config:{left:1,right:1,swingATR:0,atrLen:2,breakoutATR:0},syntheticOverrides:true});
 t.push(bar(time,120,{h:121,l:119}));t.push(bar(time+STEP,130,{h:131,l:129}));
 t.engine.pivots=[100,110,105,122,114].map((price,i)=>({price,idx:i-5,t:time-(5-i)*STEP,kind:i%2?1:-1,confirmedAt:time}));
 assert.deepEqual(t.push(bar(time+2*STEP,126,{h:127,l:125})).map(e=>e.type),['CANDIDATE','ENTRY']);return t;
}
const calendar={completeness:'CALLER_VERIFIED',coverageStart:T,coverageEnd:TRAIN_END-1,expectedTimestamps:[],records:[]};
const trajectories=()=>Object.fromEntries(VARIANTS.map(n=>[n,fixture(n)]));
const bars=()=>[bar(T+86400000+3*STEP),bar(T+86400000+4*STEP,126,{h:127,l:118})];
let report;
test('six native trajectories -> selection -> three fixed-stream costs -> final report with retained/common IDs',()=>{
 const ts=trajectories(),before=Object.fromEntries(VARIANTS.map(n=>[n,ts[n].serialize()]));report=syntheticFinalReport(ts,bars(),{schedule:calendar});
 for(const n of VARIANTS){const v=report.variants[n];assert.equal(v.selections[0].stream.signals.length,1);assert.equal(v.selections[0].journalCounts.ENTRY,1);
  assert.equal(new Set(Object.values(v.scenarios).map(r=>r.signalStreamSha256)).size,1);
  for(const c of ['low','base','stress']){const r=v.scenarios[c],d=r.diagnostics.ALL;assert.equal(r.summary.ALL.closed,1);assert.equal(d.closedDenominator,1);assert.equal(d.actualFilledDenominator,1);assert.equal(d.signalDenominator,1);assert(d.modeledFeesUSDT>0);assert.deepEqual(d.delayMsRange,[STEP,STEP]);assert.equal(r.summary.S2.closed,0);assert.equal(d.conditionalMedianNetRRange.length,2);assert.equal(report.comparisons[n][c].ALL.retained,1);assert.equal(report.comparisons[n][c].ALL.commonResolved,1);assert.deepEqual(report.comparisons[n][c].ALL.inference.meanWeeklyDifferenceRange,[0,0]);}
  assert.deepEqual(ts[n].serialize(),before[n]);assert.equal(v.selections[0].early15.expectancy,null);
 }
 assert.equal(report.exactNetClaimAllowed,false);assert.equal(report.C,'NOT_RUN');assert.equal(report.portfolioDD,null);assert(Object.isFrozen(report.variants));
});
for(const [label,time,reason]of [['warmup',T-86400000,'WARMUP'],['purge',SIGNAL_END-3*STEP,'PURGE']])test(`${label} native ENTRY is validated and excluded without changing state`,()=>{
 const t=fixture('B0',time),before=t.serialize(),s=selectEvaluation(t);assert.equal(s.stream.signals.length,0);assert.equal(s.excluded.length,1);assert.equal(s.excluded[0].reason,reason);assert.deepEqual(t.serialize(),before);
});
test('continuous warmup trajectory retains native state and selects only evaluation ENTRY',()=>{
 const t=fixture('B0',T-6*STEP),warm=selectEvaluation(t);assert.equal(warm.excluded.length,1);
 // Advance the SAME Engine continuously, no serialization reset/reseed. The
 // pre-TRAIN active position affects these bars and is not a report trade.
 for(let i=-3;i<8;i++)t.push(bar(T+i*STEP,118,{h:127,l:117}));
 const selected=selectEvaluation(t);assert.equal(selected.excluded.length,1);assert.equal(selected.stream.signals.length,0);assert(t.meta.journal.some(r=>r.type==='TP1'));assert.equal(t.engine.idx,13);
});
test('corrupt excluded ENTRY is rejected, never hidden by warmup filter',()=>{const t=fixture('B0',T-86400000);t.meta.journal.find(r=>r.type==='ENTRY').setupId=null;assert.throws(()=>selectEvaluation(t),/linkage/);});
test('EARLY15 is alert-only and excluded from trade denominators',()=>{const ts=trajectories();for(const t of Object.values(ts))t.meta.journal.push({type:'BREAKOUT_15',at:T+86400000});const r=syntheticFinalReport(ts,bars(),{schedule:calendar});assert.equal(r.variants.B0.selections[0].early15.evaluationAlerts,1);assert.equal(r.variants.B0.scenarios.base.summary.ALL.signals,1);assert.equal(r.variants.B0.selections[0].early15.winrate,null);});
test('missing calendar blocks net distributions and common-resolved inference, not closed count',()=>{const r=syntheticFinalReport(trajectories(),bars());const d=r.variants.B0.scenarios.base.diagnostics.ALL;assert.equal(d.closedDenominator,1);assert.equal(d.conditionalMedianNetRRange,null);assert.equal(r.comparisons.B0.base.ALL.commonResolved,0);assert.equal(r.comparisons.B0.base.ALL.inference.status,'INSUFFICIENT_SAMPLE');});
test('pending/open censoring not zeros; NO_FILL not loss/closed denominator',()=>{
 const ts=trajectories(),pending=syntheticFinalReport(ts,bars().slice(0,1),{schedule:calendar});assert.equal(pending.variants.B0.scenarios.base.diagnostics.ALL.censoredPending,1);assert.equal(pending.variants.B0.scenarios.base.diagnostics.ALL.closedDenominator,0);
 const open=syntheticFinalReport(ts,[bars()[0],bar(bars()[1].t)],{schedule:calendar});assert.equal(open.variants.B0.scenarios.base.diagnostics.ALL.censoredOpen,1);assert.equal(open.variants.B0.scenarios.base.diagnostics.ALL.conditionalMedianNetRRange,null);
 const no=syntheticFinalReport(ts,[bars()[0],bar(bars()[1].t,100)],{schedule:calendar});assert.equal(no.variants.B0.scenarios.base.diagnostics.ALL.noFillDenominator,1);assert.equal(no.variants.B0.scenarios.base.summary.ALL.closed,0);
});
test('retention missing variant ENTRY has explicit baseline denominator, not invented loss',()=>{const ts=trajectories();ts.N0.meta.journal=ts.N0.meta.journal.filter(r=>r.type!=='ENTRY');const r=syntheticFinalReport(ts,bars(),{schedule:calendar});assert.equal(r.comparisons.N0.base.ALL.retentionRate,0);assert.equal(r.comparisons.N0.base.ALL.retentionDenominator,1);assert.equal(r.comparisons.N0.base.ALL.commonResolved,0);assert.equal(r.variants.N0.scenarios.base.summary.ALL.closed,0);});
test('weekly paired bootstrap fixed seed/resamples, uncertainty and sample limits',()=>{
 const p=[{at:T+STEP,range:[-2,1]},{at:T+7*86400000,range:[1,3]}],a=weeklyInference(p),b=weeklyInference(p);assert.deepEqual(a,b);assert.equal(a.seed,20261214);assert.equal(a.resamples,2000);assert.equal(a.status,'SMALL_SAMPLE_DESCRIPTIVE');assert(a.bootstrap95Range[0]<=a.bootstrap95Range[1]);assert.equal(weeklyInference([]).status,'INSUFFICIENT_SAMPLE');assert.throws(()=>weeklyInference([{at:T,range:[2,1]}]));
});
test('six variants, duplicate TF and identity collision fail closed',()=>{const ts=trajectories();assert.throws(()=>syntheticFinalReport({B0:ts.B0},bars()));assert.throws(()=>syntheticFinalReport({...ts,B0:[ts.B0,ts.B0]},bars()));ts.N0.meta.setups[ts.N0.meta.journal.find(r=>r.type==='ENTRY').setupId].structure.targets[0]--;ts.N0.meta.journal.find(r=>r.type==='ENTRY').event.targets[0]--;assert.throws(()=>syntheticFinalReport(ts,bars(),{schedule:calendar}),/identity collision/);});
test('save synthetic final report example, never a market result',()=>{assert(report);writeFileSync(new URL('./synthetic-final-report.json',import.meta.url),JSON.stringify(report,null,2)+'\n');});

test('same structural opportunity may enter at later native crossing without identity collision',()=>{const ts=trajectories(),row=ts.N0.meta.journal.find(r=>r.type==='ENTRY');row.at+=STEP;row.event.time+=STEP;const bs=[...bars(),bar(bars()[1].t+STEP,126,{h:127,l:118})],r=syntheticFinalReport(ts,bs,{schedule:calendar}),c=r.comparisons.N0.base.ALL;assert.equal(c.retained,1);assert.equal(c.commonResolved,1);assert.equal(c.timingDifferences.length,1);assert.equal(c.timingDifferences[0].variantSignalClose-c.timingDifferences[0].baselineSignalClose,STEP);assert.match(c.pairingBasis,/baseline/);});
