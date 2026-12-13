import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COST_SCENARIOS, adverseFill, settlementFunding, accountFilledTrade} from './settlement-accounting.mjs';
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-9, `${a} != ${b}`);
const record = (at, rate=.001, mark=100) => ({at, rate, mark, valuation:'SAMPLED_5M_OPEN'});
const input = (records=[record(200)], overrides={}) => ({dir:1,quantity:10,entryAt:100,exitWindow:{earliest:300,latest:400},schedule:{coverageStart:0,coverageEnd:500,completeness:'CALLER_VERIFIED',expectedTimestamps:records.map(r=>r.at),records},...overrides});
const funding = x => settlementFunding(input(undefined,x));
test('approved cost scenarios and immutable values', () => {
  assert.deepEqual(Object.values(COST_SCENARIOS).map(x=>[x.feePerSide,x.slippagePerSide]),[[.0004,.0001],[.0006,.0003],[.001,.0005]]);
  assert.throws(()=>{COST_SCENARIOS.base.feePerSide=0;});
});
test('adverse slippage mirrors long/short and both sides', () => {
  near(adverseFill(100,1,true,'base'),100.03); near(adverseFill(100,1,false,'base'),99.97);
  near(adverseFill(100,-1,true,'base'),99.97); near(adverseFill(100,-1,false,'base'),100.03);
});
test('flat raw-price round trip matches approved approximate costs, excluding funding', () => {
  for (const [name,cost] of [['low',1],['base',1.8],['stress',3]]) {
    const entryFill=adverseFill(100,1,true,name),exitFill=adverseFill(100,1,false,name);
    const a=accountFilledTrade({dir:1,quantity:1000/entryFill,entryFill,exitFill,scenarioName:name,funding:funding({quantity:1000/entryFill})});
    assert.ok(Math.abs(-a.pnlAfterFeesBeforeFunding-cost)<.002);
  }
});
test('historical rate times settlement mark, NOT entry notional or pro-rata duration', () => {
  const f=settlementFunding(input([record(200,.002,120)]));
  assert.deepEqual(f.modelAmountRange,[2.4,2.4]); assert.equal(f.actualFunding,null);
  assert.equal(f.fullyCostedNetEligible,false);
});
test('funding rate and direction signs mirror correctly; explicit zero valid', () => {
  assert.deepEqual(funding({dir:-1}).modelAmountRange,[-1,-1]);
  assert.deepEqual(settlementFunding(input([record(200,-.001)])).modelAmountRange,[-1,-1]);
  assert.deepEqual(settlementFunding(input([record(200,0)])).modelAmountRange,[0,0]);
});
test('entry equality and full OHLC exit window are ambiguous including endpoints', () => {
  const f=settlementFunding(input([100,200,300,350,400].map(at=>record(at))));
  assert.deepEqual(f.modelAmountRange,[1,5]);
  assert.equal(f.settlements.filter(r=>r.exposure==='INCLUDED').length,1);
});
test('negative optional funding widens lower rather than upper amount', () => {
  const f=settlementFunding(input([record(100,-.002),record(350,.003)]));
  assert.deepEqual(f.modelAmountRange,[-2,3]);
});
test('outside exposure records do not charge funding; schedule can be non-8h', () => {
  const f=settlementFunding(input([0,99,201,247,401,500].map(at=>record(at))));
  assert.deepEqual(f.modelAmountRange,[2,2]);
});
test('exact exit timestamp still has settlement equality ambiguity', () => {
  const f=settlementFunding(input([record(300)],{exitWindow:{earliest:300,latest:300}}));
  assert.deepEqual(f.modelAmountRange,[0,1]);
});
test('missing expected settlement blocks rather than substitutes zero', () => {
  const i=input(); i.schedule.expectedTimestamps.push(250);
  const f=settlementFunding(i); assert.equal(f.status,'INCOMPLETE'); assert.equal(f.modelAmountRange,null);
  assert.ok(f.issues.includes('MISSING_RATE_RECORD:250'));
});
test('missing mark blocks even a known zero rate', () => {
  const f=settlementFunding(input([record(200,0,null)]));
  assert.equal(f.modelAmountRange,null); assert.ok(f.issues.includes('MISSING_MARK:200'));
});
test('insufficient calendar coverage and unattested completeness fail closed', () => {
  const i=input(); i.schedule.coverageEnd=350;
  assert.equal(settlementFunding(i).modelAmountRange,null);
  i.schedule.completeness='UNKNOWN'; assert.throws(()=>settlementFunding(i));
});
test('empty explicit verified calendar permits conditional zero, never an exact net', () => {
  const f=settlementFunding(input([])); assert.deepEqual(f.modelAmountRange,[0,0]);
  assert.equal(f.actualFunding,null); assert.equal(f.fullyCostedNetEligible,false);
});
test('fees use actual modeled exit notional and do not apply slippage twice', () => {
  const a=accountFilledTrade({dir:1,quantity:10,entryFill:100,exitFill:110,scenarioName:'base',funding:funding()});
  near(a.fees,1.26); near(a.pnlAfterFeesBeforeFunding,98.74);
  assert.deepEqual(a.conditionalModelNetRange,[97.74,97.74]);
  assert.equal(a.netPnL,null); assert.equal(a.netWin,null);
});
test('net sensitivity reverses funding amount bounds; missing funding blocks model net', () => {
  const f=settlementFunding(input([record(350,-.002)]));
  const args={dir:1,quantity:10,entryFill:100,exitFill:100,scenarioName:'base',funding:f};
  assert.deepEqual(accountFilledTrade(args).conditionalModelNetRange,[-1.2,.8]);
  const i=input([record(200,.001,null)]);
  assert.equal(accountFilledTrade({...args,funding:settlementFunding(i)}).conditionalModelNetRange,null);
});
test('invalid directions, nonfinite rates/prices, duplicates, calendars and scenarios rejected', () => {
  assert.throws(()=>funding({dir:0})); assert.throws(()=>funding({quantity:0}));
  assert.throws(()=>funding({entryAt:NaN})); assert.throws(()=>funding({exitWindow:{earliest:99,latest:400}}));
  assert.throws(()=>settlementFunding(input([record(200,NaN)])));
  assert.throws(()=>settlementFunding(input([record(200,.001,-1)])));
  assert.throws(()=>settlementFunding(input([record(200),record(200)])));
  const i=input(); i.schedule.records.push(record(250)); assert.throws(()=>settlementFunding(i));
  const j=input(); j.schedule.records[0].valuation='UNSPECIFIED'; assert.throws(()=>settlementFunding(j));
  assert.throws(()=>adverseFill(100,1,true,'toString')); assert.throws(()=>adverseFill(100,1,1,'base'));
  assert.throws(()=>adverseFill(Infinity,1,true,'base'));
});
test('caller data is immutable and record ordering cannot alter results', () => {
  const i=input([record(350,-.002),record(200)]),before=JSON.stringify(i);
  const a=settlementFunding(i); assert.equal(JSON.stringify(i),before);
  i.schedule.records.reverse(); i.schedule.expectedTimestamps.reverse(); assert.deepEqual(settlementFunding(i),a);
});
test('exact-mark label does not silently approve a valuation/ordering policy', () => {
  const i=input(); i.schedule.records[0].valuation='EXACT_SETTLEMENT_MARK';
  const f=settlementFunding(i); assert.equal(f.actualFunding,null); assert.equal(f.fullyCostedNetEligible,false);
});

test('accounting rejects funding from different quantity/direction and arithmetic overflow', () => {
  const args={dir:1,quantity:10,entryFill:100,exitFill:110,scenarioName:'base',funding:funding()};
  assert.throws(()=>accountFilledTrade({...args,quantity:11}));
  assert.throws(()=>accountFilledTrade({...args,dir:-1}));
  assert.throws(()=>settlementFunding(input([record(200,1e308,1e308)])));
  assert.throws(()=>accountFilledTrade({...args,exitFill:1e308}));
});
test('enumerating all optional exposure choices yields the signed range endpoints', () => {
  for (const dir of [1,-1]) for (const r1 of [-.003,0,.001]) for (const r2 of [-.002,0,.004]) {
    const f=settlementFunding(input([record(100,r1,110),record(200,.002,105),record(350,r2,90)],{dir}));
    const outcomes=[];
    for (const a of [0,1]) for (const b of [0,1]) outcomes.push(dir*10*(a*110*r1+105*.002+b*90*r2));
    near(f.modelAmountRange[0],Math.min(...outcomes)); near(f.modelAmountRange[1],Math.max(...outcomes));
  }
});
