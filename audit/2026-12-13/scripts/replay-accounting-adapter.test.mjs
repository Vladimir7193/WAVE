import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {adaptLegacyReplay,PINNED_RESEARCH_COMMIT} from './replay-accounting-adapter.mjs';
const engineHash='6db2b12c6a9d1a3ff7bb91f5685449ae0ff13857f8c7d2025cd373046f56ecd5';
const trade=()=>({status:'CLOSED',entryAt:300000,exitAt:900000,entry:100,exit:110,q:10,reason:'TP1',exitTimePrecision:'BAR_CLOSE_UPPER_BOUND',netPnL:999999,netR:999999,funding:-999999});
const op=(status='PASS')=>({setupId:'synthetic',structure:{setup:'S1',dir:1},filter:{status},trade:trade()});
const result=()=>({journal:[{type:'MANIFEST',engineSha256:engineHash,model:'TP1_SL_TIME250_SHADOW_OHLC_LATER_OPEN',execution:{feeBps:6,slippageBps:3,notionalUSDT:1000,availabilityLagMs:2000,processingLagMs:100}},{type:'BAR_STATE',bar:{tf:5}}],opportunities:[op()],summary:{netPnL:999999}});
const opts=()=>({referenceCommit:PINNED_RESEARCH_COMMIT,scenarioName:'base',schedule:{coverageStart:0,coverageEnd:1200000,completeness:'CALLER_VERIFIED',expectedTimestamps:[450000,750000],records:[{at:450000,rate:.001,mark:100,valuation:'SAMPLED_5M_OPEN'},{at:750000,rate:.002,mark:100,valuation:'SAMPLED_5M_OPEN'}]}});
test('discard legacy accounting, retain approximate sensitivity and safe summary',()=>{
 const r=result(),before=JSON.stringify(r),a=adaptLegacyReplay(r,opts());
 assert.equal(JSON.stringify(r),before); assert.equal(a.exactNetClaimAllowed,false);
 assert.equal(a.journal,undefined);assert.equal(a.summary.ALL.baseline.netPnL,null);
 assert.deepEqual(a.opportunities[0].trade.funding.modelAmountRange,[1,3]);
 assert.deepEqual(a.summary.ALL.baseline.approximateNetRange,[95.74,97.74]);
 assert.equal(a.opportunities[0].trade.netR,undefined);
 const visit=x=>{if(typeof x==='number')assert.notEqual(x,999999);else if(x&&typeof x==='object')Object.values(x).forEach(visit);};visit(a);
});
test('missing settlement blocks aggregate, never treats incomplete trade as zero',()=>{
 const o=opts();o.schedule.records.pop();const a=adaptLegacyReplay(result(),o);
 assert.equal(a.summary.ALL.baseline.approximateNetRange,null);
 assert.equal(a.summary.ALL.baseline.missingFundingInputs,1);
});
test('NO_FILL and end censoring stay out of closed denominator; F2T is matched subset',()=>{
 const r=result(); r.opportunities.push({...op('FAIL'),trade:{status:'NO_FILL'}},{...op('UNKNOWN'),trade:{status:'OPEN'}});
 const s=adaptLegacyReplay(r,opts()).summary.ALL;
 assert.equal(s.baseline.opportunities,3);assert.equal(s.baseline.closed,1);
 assert.equal(s.baseline.noFill,1);assert.equal(s.baseline.censored,1);
 assert.equal(s.f2t.opportunities,1);assert.equal(s.filterUnknown,1);assert.equal(s.knownRetention,.5);
});
test('timeout close uses modeled exact timestamp but settlement equality remains unknown',()=>{
 const r=result();r.opportunities[0].trade.reason='TIMEOUT';const o=opts();
 o.schedule.expectedTimestamps=[900000];o.schedule.records=[{at:900000,rate:.001,mark:100,valuation:'SAMPLED_5M_OPEN'}];
 assert.deepEqual(adaptLegacyReplay(r,o).opportunities[0].trade.funding.modelAmountRange,[0,1]);
});
test('reject wrong pin, manifest, scenario/delay/size, valuation and timing',()=>{
 assert.throws(()=>adaptLegacyReplay(result(),{...opts(),referenceCommit:'main'}));
 const r=result();r.journal[0].engineSha256='bad';assert.throws(()=>adaptLegacyReplay(r,opts()));
 for(const [key,value] of [['feeBps',5.5],['slippageBps',1],['availabilityLagMs',0],['processingLagMs',0],['notionalUSDT',500]]){
  const r=result();r.journal[0].execution[key]=value;assert.throws(()=>adaptLegacyReplay(r,opts()));
 }
 const o=opts();o.schedule.records[0].valuation='EXACT_SETTLEMENT_MARK';assert.throws(()=>adaptLegacyReplay(result(),o));
 const wrongTF=result();wrongTF.journal[1].bar.tf=15;assert.throws(()=>adaptLegacyReplay(wrongTF,opts()));
 const t=result();t.opportunities[0].trade.exitAt=900001;assert.throws(()=>adaptLegacyReplay(t,opts()));
});
test('empty/short/censored-only samples never get a zero net or win rate',()=>{
 const r=result();r.opportunities=[];const s=adaptLegacyReplay(r,opts()).summary.ALL;
 assert.equal(s.baseline.approximateNetRange,null);assert.equal(s.baseline.netWinRate,null);assert.equal(s.knownRetention,null);
});
const root=process.env.WAVE_PINNED_RESEARCH_ROOT;
test('pinned PR#1 existing harness integration, synthetic 500 bars ONLY',{skip:!root},async()=>{
 const blob=(p,expected)=>{const b=readFileSync(resolve(root,p));const h=createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${b.length}\0`),b])).digest('hex');assert.equal(h,expected);return b;};
 blob('src/replay.mjs','f57b5c98a6efd22132ad2dbcea6d4e75b83c866e');
 blob('reference/waves/src/engine.mjs','702332d86324f1f0967192b56f1c61f2f3f47ecd');
 const raw=JSON.parse(blob('examples/synthetic-input.json','5234ceae6bcb00a7433bf300da55f8f325eb823d'));
 const {replay}=await import(pathToFileURL(resolve(root,'src/replay.mjs')).href);
 // Synthetic compatibility input only. Legacy constant funding is intentionally
 // nonzero here; the adapter must discard it, not mistake it for real funding.
 raw.execution.feeBps=6;raw.execution.slippageBps=3;raw.execution.fundingBpsPer8h=987;
 raw.execution.fundingAssumption='SYNTHETIC POISON VALUE; adapter must discard';
 const r=replay(raw),before=JSON.stringify(r),o=opts();
 o.schedule={coverageStart:raw.bars[0].t,coverageEnd:raw.bars.at(-1).t+300000,completeness:'CALLER_VERIFIED',expectedTimestamps:[],records:[]};
 const a=adaptLegacyReplay(r,o);assert.equal(JSON.stringify(r),before);
 assert.equal(raw.bars.length,500);assert.equal(a.summary.ALL.baseline.closed,1);
 assert.equal(a.opportunities[0].trade.accounting.netPnL,null);
 assert.deepEqual(a.opportunities[0].trade.funding.modelAmountRange,[0,0]);
 assert.notEqual(r.opportunities[0].trade.netPnL,a.opportunities[0].trade.accounting.pnlAfterFeesBeforeFunding);
 assert.equal(a.opportunities[0].structure.setup,r.opportunities[0].structure.setup);
});
