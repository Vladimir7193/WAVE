// Synthetic fixtures ONLY. No dataset, Engine, network, market run or OOS access.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ACCOUNTING_SHA256, TRAIN_START, TRAIN_END, SIGNAL_END, STEP, verifyAccountingBytes,
  freezeSignalStream, firstEligibleOpenIndex, executeShadow, recostScenarios, tiedShadowDrawdown} from './shadow-execution.mjs';

const T=TRAIN_START+86400000;
const fractional={kind:'FRACTIONAL_NOTIONAL',notionalUSDT:1000};
const candidate={kind:'HYPOTHETICAL_TICK_QTY',notionalUSDT:1000,tickSize:0.1,qtyStep:0.01};
const bar=(t=T,o=100,h=101,l=99,c=o)=>({t,tf:5,o,h,l,c});
const flat=(n,start=T)=>Array.from({length:n},(_,i)=>bar(start+i*STEP));
const signal=(dir=1,extra={})=>({setupId:'s1',family:'S1',tf:5,dir,signalClose:T,originalSL:dir===1?90:110,originalTP1:dir===1?110:90,...extra});
const stream=(dir=1,extra={})=>freezeSignalStream([signal(dir,extra)]);
const emptyCalendar=(extra={})=>({completeness:'CALLER_VERIFIED',coverageStart:TRAIN_START,coverageEnd:TRAIN_END-1,expectedTimestamps:[],records:[],...extra});
const run=(bars,options={},s=stream())=>executeShadow(s,bars,{sizing:fractional,schedule:emptyCalendar(),...options});
const trade=r=>r.opportunities[0].trade;
const closeTo=(a,b)=>assert.ok(Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(b)),`${a} != ${b}`);
const tpBar=(t,dir)=>dir===1?bar(t,100,111,99):bar(t,100,101,89);

test('exact accounting reference pin and byte tamper rejection (no file mutation)',()=>{
  const bytes=readFileSync(new URL('../reference/accounting/settlement-accounting.mjs',import.meta.url));
  assert.equal(verifyAccountingBytes(bytes),ACCOUNTING_SHA256);
  assert.throws(()=>verifyAccountingBytes(Buffer.concat([bytes,Buffer.from('\n')])),/hash mismatch/);
});
test('stream snapshots originals, allowlists native BE/gate/outcome fields, freezes recursively',()=>{
  const original=signal(1,{nativeSL:100,netRR:-100,netR:999,accounting:{netPnL:999}});
  const s=freezeSignalStream([original]); original.originalSL=99;
  assert.equal(s.signals[0].originalSL,90);
  assert.equal(s.signals[0].decisionAt,T+2100); assert.equal(s.signals[0].availableAt,T+2000);
  assert.equal(s.signals[0].nativeSL,undefined); assert.equal(s.signals[0].netR,undefined);
  assert.ok(Object.isFrozen(s)&&Object.isFrozen(s.signals)&&Object.isFrozen(s.signals[0]));
  assert.throws(()=>{s.signals[0].originalSL=95;},TypeError);
  assert.equal(s.sha256,stream().sha256);
});
for(const [name,patch] of [
  ['EARLY15',{family:'EARLY15'}],['unknown family',{family:'S3'}],['bad direction',{dir:0}],['bad timeframe',{tf:1}],
  ['warmup',{signalClose:TRAIN_START-STEP}],['purge equality',{signalClose:SIGNAL_END}],['validation',{signalClose:TRAIN_END}],
  ['off-grid',{signalClose:T+1}],['NaN time',{signalClose:NaN}],['negative SL',{originalSL:-1}],
  ['missing original SL',{originalSL:undefined,nativeSL:90}],['infinite TP',{originalTP1:Infinity}],
  ['inverted geometry',{originalSL:110,originalTP1:90}],['missing identity',{setupId:''}],
]) test(`signal gate rejects ${name}`,()=>assert.throws(()=>stream(1,patch)));
test('signal endpoint, tf15, chronological simultaneous IDs and empty stream',()=>{
  assert.equal(freezeSignalStream([signal(1,{signalClose:SIGNAL_END-STEP})]).signals.length,1);
  assert.equal(stream(1,{tf:15}).signals[0].tf,15);
  assert.throws(()=>freezeSignalStream([signal(),signal()]),/duplicate/);
  assert.throws(()=>freezeSignalStream([signal(1,{signalClose:T+STEP}),signal(-1,{setupId:'s2'})]),/chronological/);
  const r=run(flat(2),{},freezeSignalStream([])); assert.equal(r.summary.ALL.signals,0);
  assert.equal(r.summary.ALL.conditionalTotalNetRRange,null); assert.equal(r.summary.ALL.primaryShadowDDRangeR,null);
});
test('serialized valid stream accepted; checksum, timing, originals and injected outcome tamper fail',()=>{
  const original=stream();
  assert.equal(run(flat(2),{},structuredClone(original)).signalStreamSha256,original.sha256);
  for(const mutate of [s=>s.sha256='bad',s=>s.signals[0].decisionAt=T,s=>s.signals[0].originalSL=99,s=>s.signals[0].netR=999]) {
    const s=structuredClone(original); mutate(s); assert.throws(()=>run(flat(2),{},s),/integrity/);
  }
});
test('strict open after decision: equality skipped; 2100ms is not a tick fill or signal-close fill',()=>{
  const bars=flat(3);
  assert.equal(firstEligibleOpenIndex(bars,T),1);
  assert.equal(firstEligibleOpenIndex(bars,T+STEP),2);
  assert.equal(firstEligibleOpenIndex(bars,T+2*STEP),-1);
  assert.throws(()=>firstEligibleOpenIndex(bars,NaN));
  bars[0]=bar(T,100,200,1); bars[1]=tpBar(T+STEP,1);
  const t=trade(run(bars)); assert.equal(t.entryAt,T+STEP); assert.equal(t.exitBarIndex,0);
  assert.equal(t.delayMs,STEP); assert.equal(t.primary.exitAt,T+2*STEP);
});
for(const [name,options] of [
  ['missing',{sizing:undefined}],['notional changed',{sizing:{...fractional,notionalUSDT:100}}],
  ['unknown kind',{sizing:{...fractional,kind:'HISTORICAL'}}],['silent tick',{sizing:{...fractional,tickSize:0.1}}],
  ['silent qty',{sizing:{...fractional,qtyStep:0.1}}],['zero tick',{sizing:{...candidate,tickSize:0}}],
  ['NaN step',{sizing:{...candidate,qtyStep:NaN}}],['negative minimum',{sizing:{...candidate,minQty:-1}}],
  ['unknown costs',{scenarioName:'free'}],
]) test(`explicit sizing/cost gate rejects ${name}`,()=>assert.throws(()=>run(flat(2),options)));
for(const [name,make] of [
  ['empty',()=>[]],['wrong tf',()=>[{...bar(),tf:15}]],['off grid',()=>[bar(T+1)]],
  ['warmup',()=>[bar(TRAIN_START-STEP)]],['hard boundary',()=>[bar(TRAIN_END)]],
  ['close at boundary',()=>[bar(TRAIN_END-STEP)]],['future',()=>[bar(TRAIN_END+STEP)]],
  ['nonpositive',()=>[bar(T,0,101,0)]],['NaN',()=>[{...bar(),h:NaN}]],['bad OHLC',()=>[bar(T,100,99,90)]],
  ['gap',()=>[bar(),bar(T+2*STEP)]],['duplicate',()=>[bar(),bar()]],['reversed',()=>[bar(T+STEP),bar()]],
  ['missing prefix',()=>[bar(T+STEP)]],
]) test(`bar/data gate rejects ${name}`,()=>assert.throws(()=>run(make())));
test('bar guard is independent of empty signal stream',()=>assert.throws(()=>run([bar(TRAIN_END)],{},freezeSignalStream([])),/TRAIN/));

for(const dir of [1,-1]) {
  const side=dir===1?'long':'short';
  test(`${side}: entrybar TP, actual-fill quantity/fees, one adverse slip, immutable R0`,()=>{
    const r=run([bar(),tpBar(T+STEP,dir)],{},stream(dir)),t=trade(r);
    const expectedEntry=100*(1+dir*0.0003),expectedExit=(dir===1?110:90)*(1-dir*0.0003);
    closeTo(t.entryFill,expectedEntry); closeTo(t.quantity,1000/expectedEntry);
    closeTo(t.r0,t.quantity*Math.abs(expectedEntry-(dir===1?90:110)));
    closeTo(t.primary.exitFill,expectedExit);
    closeTo(t.primary.accounting.grossPnL,t.quantity*dir*(expectedExit-expectedEntry));
    closeTo(t.primary.accounting.fees,t.quantity*(expectedEntry+expectedExit)*0.0006);
    assert.equal(t.status,'CLOSED'); assert.equal(t.primary.reason,'TP1'); assert.equal(t.exitBarIndex,0);
    assert.deepEqual(t.primary.exitWindow,{earliest:T+STEP,latest:T+2*STEP});
    assert.equal(t.primary.accounting.netPnL,null); assert.equal(t.primary.netR,null); assert.equal(t.netR,null);
    assert.equal(t.primary.funding.actualFunding,null); assert.equal(r.summary.ALL.portfolioDD,null);
    assert.equal(r.sizingAcceptance,'APPROVED_HYPOTHETICAL_RESEARCH_FRACTIONAL'); assert.equal(r.exactNetClaimAllowed,false);
    assert.equal(r.historicalInstrumentConstraintsVerified,false);
    assert.throws(()=>{t.r0=1;},TypeError); assert.throws(()=>{t.originalSL=100;},TypeError);
  });
  test(`${side}: entrybar SL and simultaneous TP preserve pessimistic/optimistic branches`,()=>{
    const stop=dir===1?bar(T+STEP,100,101,89):bar(T+STEP,100,111,99);
    const t=trade(run([bar(),stop],{},stream(dir)));
    assert.equal(t.primary.reason,'SL'); assert.equal(t.exitBarIndex,0); assert.equal(t.ambiguous,false);
    assert.deepEqual(t.primary,t.optimistic);
    const ambiguous=trade(run([bar(),bar(T+STEP,100,111,89)],{},stream(dir)));
    assert.equal(ambiguous.primary.reason,'AMBIGUOUS_SL_FIRST'); assert.equal(ambiguous.optimistic.reason,'AMBIGUOUS_TP_FIRST');
    assert.equal(ambiguous.ambiguous,true); assert.equal(ambiguous.primary.rawExit,dir===1?90:110);
    assert.equal(ambiguous.optimistic.rawExit,dir===1?110:90);
    assert.ok(ambiguous.primary.conditionalModelNetRRange[1]<ambiguous.optimistic.conditionalModelNetRRange[0]);
    assert.deepEqual(ambiguous.conditionalIntrabarEnvelopeNetRRange,[ambiguous.primary.conditionalModelNetRRange[0],ambiguous.optimistic.conditionalModelNetRRange[1]]);
  });
  test(`${side}: native BE and native output tampering cannot change frozen original SL/R0`,()=>{
    const bars=[bar(),bar(T+STEP,100,101,99),bar(T+2*STEP,100,105,95),tpBar(T+3*STEP,dir)];
    const native=stream(dir,{nativeSL:100,sl:100,currentStop:100,netR:1e9});
    const t=trade(run(bars,{},native)); assert.equal(t.primary.reason,'TP1'); assert.equal(t.exitBarIndex,2);
    assert.equal(t.originalSL,dir===1?90:110); assert.deepEqual(run(bars,{},native),run(bars,{},stream(dir)));
  });
  test(`${side}: stop gaps use worse open, TP gaps never improve target`,()=>{
    const stopGap=dir===1?bar(T+2*STEP,80,85,75):bar(T+2*STEP,120,125,115);
    const sl=trade(run([bar(),bar(T+STEP),stopGap],{},stream(dir)));
    assert.equal(sl.primary.rawExit,dir===1?80:120); assert.equal(sl.primary.reason,'SL');
    closeTo(sl.primary.exitFill,sl.primary.rawExit*(1-dir*0.0003));
    const targetGap=dir===1?bar(T+2*STEP,120,125,115):bar(T+2*STEP,80,85,75);
    const tp=trade(run([bar(),bar(T+STEP),targetGap],{},stream(dir)));
    assert.equal(tp.primary.rawExit,dir===1?110:90); assert.equal(tp.primary.reason,'TP1');
  });
  for(const invalid of ['stop','target']) test(`${side}: delayed open beyond ${invalid} is NO_FILL, not a loss`,()=>{
    const p=invalid==='stop'?(dir===1?89:111):(dir===1?111:89);
    const t=trade(run([bar(),bar(T+STEP,p,p+0.1,p-0.1)],{},stream(dir)));
    assert.equal(t.status,'NO_FILL'); assert.equal(t.accounting,null); assert.equal(t.netR,null);
  });
  test(`${side}: tiny positive reward has NO second RR gate`,()=>{
    const p=dir===1?109:91,entry=bar(T+STEP,p,p+0.2,p-0.2);
    const exit=dir===1?bar(T+2*STEP,p,111,p-0.2):bar(T+2*STEP,p,p+0.2,89);
    const t=trade(run([bar(),entry,exit],{},stream(dir)));
    assert.equal(t.status,'CLOSED'); assert.equal(t.primary.reason,'TP1');
    assert.ok(Math.abs(t.originalTP1-t.entryFill)/Math.abs(t.entryFill-t.originalSL)<0.1);
  });
  test(`${side}: timeout entry index0, stays open through249, closes250 inclusive`,()=>{
    const before=trade(run(flat(251),{},stream(dir)));
    assert.equal(before.status,'CENSORED'); assert.equal(before.previousStatus,'OPEN');
    const t=trade(run(flat(252),{},stream(dir)));
    assert.equal(t.primary.reason,'TIMEOUT'); assert.equal(t.exitBarIndex,250);
    assert.equal(t.primary.exitAt,T+252*STEP);
    assert.deepEqual(t.primary.exitWindow,{earliest:t.primary.exitAt,latest:t.primary.exitAt});
    assert.equal(t.primary.rawExit,100);
  });
  test(`${side}: SL/TP have priority over timeout on index250`,()=>{
    const bars=flat(252); bars[251]=tpBar(T+251*STEP,dir);
    assert.equal(trade(run(bars,{},stream(dir))).primary.reason,'TP1');
    bars[251]=bar(T+251*STEP,100,111,89);
    assert.equal(trade(run(bars,{},stream(dir))).primary.reason,'AMBIGUOUS_SL_FIRST');
  });
  test(`${side}: hypothetical adverse tick/quantity candidate separately labeled`,()=>{
    const t=trade(run([bar(),tpBar(T+STEP,dir)],{sizing:candidate},stream(dir)));
    const expected=dir===1?100.1:99.9;
    closeTo(t.entryFill,expected); closeTo(t.quantity,Math.floor(1000/expected/0.01)*0.01);
    assert.ok(t.entryFill*dir>=100*(1+dir*0.0003)*dir);
    assert.ok(t.primary.exitFill*dir<=(dir===1?110:90)*(1-dir*0.0003)*dir);
    assert.equal(t.originalSL,dir===1?90:110); assert.equal(t.originalTP1,dir===1?110:90);
    closeTo(t.r0,t.quantity*Math.abs(expected-t.originalSL));
  });
}

test('hypothetical quantity zero/minQty/minNotional reject with NO_FILL',()=>{
  for(const sizing of [{...candidate,qtyStep:100},{...candidate,minQty:11},{...candidate,minNotional:1001}]) {
    const r=run([bar(),tpBar(T+STEP,1)],{sizing}); assert.equal(trade(r).status,'NO_FILL');
    assert.equal(r.summary.ALL.closed,0); assert.equal(r.summary.ALL.conditionalMeanNetRRange,null);
  }
});
test('hypothetical rounding can invalidate delayed geometry without an RR filter',()=>{
  const r=run([bar(),bar(T+STEP,109,109.1,108.9)],{sizing:{...candidate,tickSize:10}});
  assert.equal(trade(r).status,'NO_FILL'); assert.equal(trade(r).attemptedEntryFill,110);
});
test('fractional no-rounding does not quietly adopt current historical constraints',()=>{
  const t=trade(run([bar(),tpBar(T+STEP,1)]));
  assert.notEqual(t.quantity,Math.floor(t.quantity*100)/100); closeTo(t.quantity*t.entryFill,1000);
});
test('pending/open censoring never fabricates zeros or closed-trade denominators',()=>{
  const pending=run([bar()]); assert.equal(trade(pending).previousStatus,'PENDING'); assert.equal(trade(pending).entryFill,undefined);
  const open=run(flat(2)); assert.equal(trade(open).previousStatus,'OPEN'); assert.ok(trade(open).r0>0);
  for(const r of [pending,open]) {
    assert.equal(trade(r).status,'CENSORED'); assert.equal(trade(r).accounting,null);
    assert.equal(r.summary.ALL.closed,0); assert.equal(r.summary.ALL.censored,1);
    assert.equal(r.summary.ALL.conditionalWinrateRange,null); assert.equal(r.summary.ALL.conditionalTotalNetRRange,null);
  }
  assert.equal(pending.summary.ALL.actualFills,0); assert.equal(open.summary.ALL.actualFills,1);
});
test('latest permitted signal remains inside TRAIN through its maximum timeout interval',()=>{
  const start=SIGNAL_END-STEP,bars=flat(252,start),s=stream(1,{signalClose:start});
  const t=trade(run(bars,{},s)); assert.equal(t.primary.reason,'TIMEOUT'); assert.ok(t.primary.exitAt<TRAIN_END);
  assert.equal(t.primary.exitAt,TRAIN_END-STEP);
});

function fundingFixture(dir,{at=T+2*STEP,rate=0.01,mark=100,valuation='SAMPLED_5M_OPEN',...extra}={}) {
  return emptyCalendar({expectedTimestamps:[at],records:[{at,rate,mark,valuation}],...extra});
}
for(const dir of [1,-1]) test(`${dir===1?'long':'short'}: historical settlement sign, certain exposure and actual quantity`,()=>{
  const bars=[bar(),bar(T+STEP),bar(T+2*STEP),tpBar(T+3*STEP,dir)];
  const t=trade(run(bars,{schedule:fundingFixture(dir)},stream(dir)));
  const amount=dir*t.quantity*100*0.01;
  assert.deepEqual(t.primary.funding.modelAmountRange,[amount,amount]);
  assert.equal(t.primary.funding.settlements[0].exposure,'INCLUDED');
  closeTo(t.primary.accounting.conditionalModelNetRange[0],t.primary.accounting.pnlAfterFeesBeforeFunding-amount);
  closeTo(t.primary.conditionalModelNetRRange[0],t.primary.accounting.conditionalModelNetRange[0]/t.r0);
});
test('entry equality, exit equality and intrabar settlement exposures retain uncertainty',()=>{
  for(const at of [T+STEP,T+2*STEP]) {
    const t=trade(run([bar(),tpBar(T+STEP,1)],{schedule:fundingFixture(1,{at})}));
    assert.deepEqual(t.primary.funding.modelAmountRange,[0,t.quantity]);
    assert.equal(t.primary.funding.settlements[0].exposure,'ORDERING_OR_EXIT_TIME_AMBIGUOUS');
    assert.equal(t.primary.accounting.netPnL,null);
  }
  const t=trade(run([bar(),tpBar(T+STEP,1)],{schedule:fundingFixture(1,{at:T+STEP+1234,rate:-0.01,valuation:'EXACT_SETTLEMENT_MARK'})}));
  assert.deepEqual(t.primary.funding.modelAmountRange,[-t.quantity,0]);
  assert.equal(t.primary.funding.actualFunding,null); assert.equal(t.primary.accounting.netWin,null);
});
test('no calendar, missing rates/marks, insufficient coverage block all conditional-net aggregates',()=>{
  const schedules=[null,emptyCalendar({expectedTimestamps:[T+STEP]}),fundingFixture(1,{mark:null,at:T+STEP}),
    emptyCalendar({coverageStart:T+2*STEP}),emptyCalendar({coverageEnd:T+STEP})];
  for(const schedule of schedules) {
    const r=run([bar(),tpBar(T+STEP,1)],{schedule}),t=trade(r);
    assert.equal(t.primary.funding.status,'INCOMPLETE'); assert.equal(t.primary.funding.modelAmountRange,null);
    assert.equal(t.primary.accounting.conditionalModelNetRange,null); assert.equal(t.primary.conditionalModelNetRRange,null);
    assert.equal(t.conditionalIntrabarEnvelopeNetRRange,null); assert.equal(r.summary.ALL.conditionalMeanNetRRange,null);
    assert.equal(r.summary.ALL.primaryShadowDDRangeR,null); assert.equal(r.summary.ALL.missingFundingInputs,1);
    assert.deepEqual(r.summary.ALL.conditionalWinrateRange,[0,1]); assert.equal(r.summary.ALL.netPnL,null);
  }
});
for(const [name,make] of [
  ['unverified',()=>emptyCalendar({completeness:'UNVERIFIED'})],
  ['missing calendar fields',()=>({completeness:'CALLER_VERIFIED'})],
  ['duplicate expected',()=>emptyCalendar({expectedTimestamps:[T+STEP,T+STEP]})],
  ['unexpected settlement',()=>emptyCalendar({records:[{at:T+STEP,rate:0,mark:100,valuation:'SAMPLED_5M_OPEN'}]})],
  ['invalid mark',()=>fundingFixture(1,{mark:-1})],['invalid rate',()=>fundingFixture(1,{rate:NaN})],
  ['unlabeled valuation',()=>fundingFixture(1,{valuation:'SPOT'})],
]) test(`funding negative fixture rejects ${name}, including pending trades`,()=>assert.throws(()=>run([bar()],{schedule:make()})));
test('uncertainty may cross zero, never turns into exact profit or a win',()=>{
  const r=run([bar(),tpBar(T+STEP,1)],{schedule:fundingFixture(1,{at:T+STEP,rate:1})});
  const range=trade(r).primary.conditionalModelNetRRange;
  assert.ok(range[0]<0&&range[1]>0); assert.equal(r.summary.ALL.uncertain,1);
  assert.deepEqual(r.summary.ALL.conditionalWinrateRange,[0,1]); assert.equal(r.summary.ALL.netR,null);
});

test('scenario recost uses same original signal stream, with actual-fill R0 per scenario and no gate recomputation',()=>{
  const source=[signal(1,{nativeGateFee:0.0006,netRR:1.001}),signal(-1,{setupId:'s2',family:'S2'})];
  const s=freezeSignalStream(source),before=JSON.stringify(s),bars=[bar(),bar(T+STEP,100,111,89)];
  const result=recostScenarios(s,bars,{sizing:fractional,schedule:emptyCalendar()});
  assert.equal(JSON.stringify(s),before);
  for(const name of ['low','base','stress']) {
    assert.equal(result[name].signalStreamSha256,s.sha256);
    assert.deepEqual(result[name].opportunities.map(o=>o.signal),s.signals);
    assert.equal(result[name].opportunities.length,2); assert.equal(result[name].summary.S1.signals,1); assert.equal(result[name].summary.S2.signals,1);
    for(const {signal:sig,trade:t} of result[name].opportunities) closeTo(t.r0,t.quantity*Math.abs(t.entryFill-sig.originalSL));
  }
  assert.ok(trade(result.low).entryFill<trade(result.base).entryFill&&trade(result.base).entryFill<trade(result.stress).entryFill);
  assert.notEqual(trade(result.low).r0,trade(result.stress).r0);
  assert.ok(Object.isFrozen(result.base.opportunities));
  assert.throws(()=>recostScenarios(s,bars,{sizing:fractional,scenarios:[]}));
  assert.throws(()=>recostScenarios(s,bars,{sizing:fractional,scenarios:['base','base']}));
  assert.throws(()=>recostScenarios(s,bars,{sizing:fractional,scenarios:['free']}));
});
test('cost-dependent delayed NO_FILL does not regate/drop a signal or rewrite stream',()=>{
  const s=stream(1,{originalTP1:100.04}),bars=[bar(),bar(T+STEP,100,100.1,99.9)];
  const r=recostScenarios(s,bars,{sizing:fractional,schedule:emptyCalendar()});
  assert.equal(trade(r.low).status,'CLOSED'); assert.equal(trade(r.base).status,'CLOSED'); assert.equal(trade(r.stress).status,'NO_FILL');
  for(const x of Object.values(r)) assert.equal(x.signalStreamSha256,s.sha256);
});
test('simultaneous opposite trades are independent unlimited-overlap ideas, not global capital management',()=>{
  const s=freezeSignalStream([signal(),signal(-1,{setupId:'other',family:'S2'})]);
  const r=run([bar(),bar(T+STEP,100,111,89)],{},s);
  assert.equal(r.summary.ALL.actualFills,2); assert.equal(r.summary.ALL.closed,2); assert.equal(r.summary.ALL.ambiguous,2);
  for(const o of r.opportunities) closeTo(o.trade.entryFill*o.trade.quantity,1000);
  assert.equal(r.summary.ALL.portfolioDD,null);
});

const ddRow=(at,range,optimistic=range)=>({primary:{exitAt:at,conditionalModelNetRRange:range},optimistic:{exitAt:at,conditionalModelNetRRange:optimistic}});
test('drawdown aggregates exact exit ties BEFORE peaks, independent of input/ID order',()=>{
  const rows=[ddRow(T,[5,5]),ddRow(T,[-5,-5]),ddRow(T+STEP,[-2,-2]),ddRow(T+2*STEP,[4,4])];
  assert.deepEqual(tiedShadowDrawdown(rows),[2,2]); assert.deepEqual(tiedShadowDrawdown([...rows].reverse()),[2,2]);
  assert.deepEqual(tiedShadowDrawdown([ddRow(T,[-2,1]),ddRow(T+STEP,[-3,2])]),[0,5]);
  assert.deepEqual(tiedShadowDrawdown([ddRow(T,[-5,-5],[2,2])],'optimistic'),[0,0]);
  assert.equal(tiedShadowDrawdown([]),null); assert.equal(tiedShadowDrawdown([ddRow(T,null)]),null);
  assert.throws(()=>tiedShadowDrawdown([ddRow(T,[2,1])])); assert.throws(()=>tiedShadowDrawdown(rows,'portfolio'));
});
test('integration DD equals tied closed-only ranges; funding incompleteness does not leak a partial aggregate',()=>{
  const s=freezeSignalStream([signal(),signal(-1,{setupId:'opposite',family:'S2'})]);
  const bars=[bar(),bar(T+STEP,100,111,89)],r=run(bars,{},s);
  const closed=r.opportunities.map(x=>x.trade);
  assert.deepEqual(r.summary.ALL.primaryShadowDDRangeR,tiedShadowDrawdown(closed));
  assert.deepEqual(r.summary.ALL.optimisticShadowDDRangeR,tiedShadowDrawdown(closed,'optimistic'));
  const missing=run(bars,{schedule:null},s); assert.equal(missing.summary.ALL.conditionalTotalNetRRange,null);
  assert.equal(missing.summary.ALL.primaryShadowDDRangeR,null);
});
test('execution is deterministic and never mutates input bars/calendar/stream',()=>{
  const bars=[bar(),tpBar(T+STEP,1)],schedule=emptyCalendar(),s=stream();
  const before=JSON.stringify({bars,schedule,s}); const a=run(bars,{schedule},s),b=run(bars,{schedule},s);
  assert.deepEqual(a,b); assert.equal(JSON.stringify({bars,schedule,s}),before);
});


// Regression: a later wick cannot reverse a boundary already touched at open.
for(const dir of [1,-1]) for(const scenarioName of ['low','base','stress']) {
  const side=dir===1?'long':'short';
  for(const boundary of ['SL','TP1']) for(const equality of [false,true]) {
    test(`${side}/${scenarioName}: known ${boundary} ${equality?'equality':'gap'} beats opposite wick`,()=>{
      const level=boundary==='SL'?(dir===1?90:110):(dir===1?110:90);
      const open=equality?level:level+dir*(boundary==='SL'?-10:10);
      const both=bar(T+2*STEP,open,Math.max(111,open+1),Math.min(89,open-1));
      const r=run([bar(),bar(T+STEP),both],{scenarioName},stream(dir)),t=trade(r);
      assert.equal(t.status,'CLOSED'); assert.equal(t.exitBarIndex,1);
      assert.equal(t.openBoundary,boundary); assert.equal(t.ambiguous,false);
      assert.equal(t.primary.reason,boundary); assert.deepEqual(t.primary,t.optimistic);
      assert.equal(t.primary.rawExit,boundary==='SL'?open:level);
      assert.equal(r.summary.ALL.ambiguous,0);
      assert.deepEqual(t.conditionalIntrabarEnvelopeNetRRange,t.primary.conditionalModelNetRRange);
      const slip={low:.0001,base:.0003,stress:.0005}[scenarioName];
      closeTo(t.primary.exitFill,t.primary.rawExit*(1-dir*slip));
      // Preserve conservative information/funding exposure window, not exact timing.
      assert.deepEqual(t.primary.exitWindow,{earliest:both.t,latest:both.t+STEP});
      assert.equal(t.primary.exitAt,both.t+STEP); assert.equal(t.netR,null);
    });
  }
}
for(const dir of [1,-1]) test(`${dir}: stop-open cannot collect later TP on a following bar`,()=>{
  const stop=dir===1?bar(T+2*STEP,80,85,75):bar(T+2*STEP,120,125,115);
  const r=run([bar(),bar(T+STEP),stop,tpBar(T+3*STEP,dir)],{},stream(dir));
  const t=trade(r);assert.equal(t.primary.reason,'SL');assert.deepEqual(t.primary,t.optimistic);
  assert.equal(t.exitBarIndex,1);assert.equal(r.summary.ALL.closed,1);assert.equal(r.summary.ALL.signals,1);
});

for(const dir of [1,-1]) test(`${dir}: raw entry at SL may be adverse-fill-valid then immediately stopped, never TP`,()=>{
  const level=dir===1?90:110;
  const entry=bar(T+STEP,level,111,89);
  const t=trade(run([bar(),entry],{},stream(dir)));
  assert.equal(t.status,'CLOSED');assert.equal(t.exitBarIndex,0);assert.equal(t.openBoundary,'SL');
  assert(dir*(t.entryFill-level)>0);assert(t.r0>0);assert.equal(t.primary.rawExit,level);
  assert.equal(t.primary.reason,'SL');assert.deepEqual(t.primary,t.optimistic);assert.equal(t.ambiguous,false);
  closeTo(t.quantity,1000/t.entryFill);assert.equal(t.netR,null);
});
