// Offline only. No network, server, Telegram, order placement or production imports.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Engine, DEFAULTS, triggerAt, makeCandidate} from '../reference/waves/src/engine.mjs';
export const BASE_COMMIT='c85efc59a2de44f519701caa2c841d24282dc3ef';
export const ENGINE_SHA256='6db2b12c6a9d1a3ff7bb91f5685449ae0ff13857f8c7d2025cd373046f56ecd5';
export const hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const copy=x=>structuredClone(x);
const id=x=>hash(x).slice(0,32);
export function f2t(s){
 if(s?.setup==='EARLY15')return {status:'NOT_APPLICABLE',reason:'TWO_CORRECTIONS_NOT_PRESENT'};
 if(!['S1','S2'].includes(s?.setup)||s.points?.length<(s.setup==='S2'?9:6))return {status:'UNKNOWN',reason:'MISSING_POINTS'};
 const p=s.points.slice(0,6),t2=p[2].idx-p[1].idx,t4=p[4].idx-p[3].idx;
 if(!p.every(x=>Number.isInteger(x.idx))||!(t2>0&&t4>0))return {status:'UNKNOWN',reason:'INVALID_DURATIONS'};
 const qt=Math.max(t2,t4)/Math.min(t2,t4);
 return {status:qt<=4?'PASS':'FAIL',t2,t4,qt,threshold:4};
}
export function validate(input){
 const {symbol,tf,bars,execution,provenance}=input;
 if(typeof symbol!=='string'||!symbol||![5,15].includes(tf)||!Array.isArray(bars)||!bars.length)throw Error('symbol, tf=5/15 and bars required');
 if(!provenance?.source||!provenance?.universePolicy||!provenance?.purpose)throw Error('Explicit source, universePolicy, purpose required');
 for(const k of ['feeBps','slippageBps','fundingBpsPer8h','availabilityLagMs','processingLagMs','tickSize','qtyStep','notionalUSDT'])if(!Number.isFinite(execution?.[k]))throw Error('Explicit finite execution.'+k+' required');
 for(const k of ['feeBps','slippageBps','availabilityLagMs','processingLagMs'])if(execution[k]<0)throw Error(k+' must be nonnegative');
 if(execution.availabilityLagMs<2000||execution.tickSize<=0||execution.qtyStep<=0||execution.notionalUSDT<=0)throw Error('Invalid delay or instrument/size');
 if(!execution.fundingAssumption)throw Error('fundingAssumption must explain constant funding approximation');
 const step=tf*60000;
 bars.forEach((b,i)=>{
  if(![b.t,b.o,b.h,b.l,b.c,b.v].every(Number.isFinite)||b.t%step!==0||b.tf!==tf||b.v<0||b.l<=0||b.l>b.h||b.o<b.l||b.o>b.h||b.c<b.l||b.c>b.h)throw Error('Invalid candle '+i);
  if(i&&b.t!==bars[i-1].t+step)throw Error('Gap/duplicate/out-of-order at '+i);
 });
 if(input.config&&hash({...DEFAULTS,...input.config})!==hash(DEFAULTS))throw Error('B0 DEFAULTS frozen; overrides not allowed');
 return input;
}
const ceilTick=(p,t)=>Math.ceil((p/t)-1e-10)*t;
const floorTick=(p,t)=>Math.floor((p/t)+1e-10)*t;
// All fills adverse-rounded; SL adverse, TP conservative towards entry.
export function fill(price,d,entry,c){const side=entry?d:-d;const p=price*(1+side*c.slippageBps/10000);return side===1?ceilTick(p,c.tickSize):floorTick(p,c.tickSize);}
export function openTrade(op,b,idx,c){
 const s=op.structure,d=s.dir,entry=fill(b.o,d,true,c),sl=d===1?floorTick(s.sl,c.tickSize):ceilTick(s.sl,c.tickSize),tp=d===1?floorTick(s.targets[0],c.tickSize):ceilTick(s.targets[0],c.tickSize);
 const q=Math.floor((c.notionalUSDT/entry)/c.qtyStep+1e-10)*c.qtyStep;
 if(!(q>0&&d*(entry-sl)>0&&d*(tp-entry)>0))return {status:'NO_FILL',reason:'INVALID_SIZE_OR_LEVELS_AT_DELAYED_OPEN'};
 return {status:'OPEN',entryAt:b.t,entryIdx:idx,entry,sl,tp,q,r0:q*Math.abs(entry-sl)};
}
export function closeTrade(trade,op,b,idx,c){
 const d=op.structure.dir,stop=d===1?b.l<=trade.sl:b.h>=trade.sl,target=d===1?b.h>=trade.tp:b.l<=trade.tp;
 let reason,raw,exitAt;
 if(stop){reason=target?'AMBIGUOUS_SL_FIRST':'SL';raw=d===1?Math.min(b.o,trade.sl):Math.max(b.o,trade.sl);exitAt=b.t+b.tf*60000;}
 else if(target){reason='TP1';raw=trade.tp;exitAt=b.t+b.tf*60000;}
 else if(idx-trade.entryIdx>=250){reason='TIMEOUT';raw=b.c;exitAt=b.t+b.tf*60000;}
 else return null;
 const exit=fill(raw,d,false,c),grossPnL=trade.q*d*(exit-trade.entry),fees=trade.q*(trade.entry+exit)*c.feeBps/10000;
 // Explicit constant-rate duration approximation, NOT historical funding settlement.
 const funding=trade.q*trade.entry*d*c.fundingBpsPer8h/10000*(exitAt-trade.entryAt)/(8*3600000);
 return {status:'CLOSED',reason,exit,exitAt,exitTimePrecision:'BAR_CLOSE_UPPER_BOUND',grossPnL,fees,funding,netPnL:grossPnL-fees-funding,netR:(grossPnL-fees-funding)/trade.r0,ambiguous:stop&&target};
}
export function summarize(opportunities){
 const out={};
 for(const family of ['S1','S2']){
  const all=opportunities.filter(o=>o.structure.setup===family),closed=all.filter(o=>o.trade.status==='CLOSED');
  const stats=rows=>{const pnl=rows.map(o=>o.trade.netPnL),r=rows.map(o=>o.trade.netR),gain=pnl.filter(x=>x>0).reduce((a,b)=>a+b,0),loss=-pnl.filter(x=>x<0).reduce((a,b)=>a+b,0);return {closed:rows.length,meanNetR:r.length?r.reduce((a,b)=>a+b,0)/r.length:null,netPnL:pnl.reduce((a,b)=>a+b,0),profitFactor:loss?gain/loss:null};};
  const resolved=all.filter(o=>['CLOSED','NO_FILL'].includes(o.trade.status));
  const pass=all.filter(o=>o.filter.status==='PASS'),known=all.filter(o=>['PASS','FAIL'].includes(o.filter.status));
  out[family]={opportunities:all.length,filterPass:pass.length,filterFail:all.filter(o=>o.filter.status==='FAIL').length,unknown:all.length-known.length,retention:known.length?pass.length/known.length:null,noFill:all.filter(o=>o.trade.status==='NO_FILL').length,censored:all.filter(o=>['OPEN','PENDING','CENSORED'].includes(o.trade.status)).length,baseline:stats(closed),f2t:stats(closed.filter(o=>o.filter.status==='PASS')),rejectedCounterfactual:stats(closed.filter(o=>o.filter.status==='FAIL')),matchedResolvedOpportunities:resolved.length,baselineNetRPerResolvedOpportunity:resolved.length?resolved.reduce((a,o)=>a+(o.trade.netR??0),0)/resolved.length:null,f2tNetRPerResolvedOpportunity:resolved.length?resolved.reduce((a,o)=>a+(o.filter.status==='PASS'?(o.trade.netR??0):0),0)/resolved.length:null};
 }
 return out;
}
export function replay(raw){
 const input=validate(raw),{bars,symbol,tf,execution:c}=input;
 const actual=hash(readFileSync(new URL('../reference/waves/src/engine.mjs',import.meta.url),'utf8'));
 if(actual!==ENGINE_SHA256)throw Error('Reference Engine hash mismatch');
 const engine=new Engine(),journal=[],opportunities=[];let seq=0;
 const write=(type,data)=>journal.push(copy({seq:seq++,type,...data}));
 const key=s=>s?id({symbol,tf,setup:s.setup,dir:s.dir,armedIdx:s.armedIdx,points:s.points}):null;
 write('MANIFEST',{baseCommit:BASE_COMMIT,engineSha256:actual,config:DEFAULTS,inputSha256:hash(input),provenance:input.provenance,execution:c,filter:{name:'F2T',threshold:4},model:'TP1_SL_TIME250_SHADOW_OHLC_LATER_OPEN',warning:'RESEARCH_ONLY_NOT_MARKET_EXECUTION; NO_PORTFOLIO_MODEL'});
 bars.forEach((b,idx)=>{
  // Execution open is strictly AFTER information availability; next immediate open is normally too early.
  for(const op of opportunities){
   if(op.trade.status==='PENDING'&&b.t>op.entryEligibleAfter){op.trade=openTrade(op,b,idx,c);write(op.trade.status==='OPEN'?'RESEARCH_ENTRY':'NO_FILL',{setupId:op.setupId,at:b.t,trade:op.trade});}
   if(op.trade.status==='OPEN'){const end=closeTrade(op.trade,op,b,idx,c);if(end){Object.assign(op.trade,end);write('RESEARCH_EXIT',{setupId:op.setupId,trade:op.trade});}}
  }
  const before=copy({candidate:engine.candidate,active:engine.active,early:engine.early,pivots:engine.pivots}),prev=engine.bars.at(-1),prevATR=engine.atr??0;
  const events=engine.push({...b,tickSize:c.tickSize}),closeTime=b.t+tf*60000,availableAt=closeTime+c.availabilityLagMs,decisionAt=availableAt+c.processingLagMs;
  const timing={closeTime,confirmedAt:null,availableAt,observedAt:availableAt,decisionAt};
  if(hash(before.pivots)!==hash(engine.pivots))write('PIVOT_VERSION',{...timing,pivots:engine.pivots,confirmedAt:closeTime});
  // Clone immediately: later same-type pivot replacements cannot rewrite historical versions.
  let emittedCandidate=null;
  for(const event of events){
   if(event.type==='CANDIDATE')emittedCandidate=makeCandidate(engine.pivots.slice(event.setup==='S2'?-9:-6),event.setup,engine.atr??0,engine.idx,DEFAULTS);
   let s=event.type==='CANDIDATE'?emittedCandidate:event.type==='ENTRY'?engine.active:(before.active??emittedCandidate??before.candidate??before.early);
   if(event.type==='BREAKOUT_15'&&(!s||s.setup!=='EARLY15'))s={setup:'EARLY15',dir:event.dir,points:copy(engine.pivots.slice(-3)),armedIdx:engine.idx};
   const structure=copy(s),setupId=key(s);
   write('BASELINE_EVENT',{...timing,confirmedAt:s?.points?.at(-1)?.confirmedAt??null,setupId,event,structure});
   if(event.type==='ENTRY'){
    if(!s)throw Error('ENTRY structure missing');
    if(s.points.some(p=>!Number.isFinite(p.confirmedAt)||p.confirmedAt>closeTime))throw Error('Unconfirmed/future pivot');
    const op={setupId,signalIndex:idx,...timing,confirmedAt:s.points.at(-1).confirmedAt,structure,filter:f2t(s),entryEligibleAfter:decisionAt,trade:{status:'PENDING'}};
    opportunities.push(op);write('F2T_DECISION',op);
   }
   if(event.type==='BREAKOUT_15')write('F2T_DECISION',{...timing,setupId,filter:f2t({setup:'EARLY15'}),tradingEvaluation:'EXCLUDED'});
  }
  if(before.candidate&&events.some(e=>e.type==='CANDIDATE')&&key(before.candidate)!==key(engine.candidate??engine.active))write('SUPERSEDED',{...timing,setupId:key(before.candidate),replacementId:key(engine.candidate??engine.active),previous:before.candidate});
  // Baseline emits no event for denied crossing; retain reason without changing it.
  const s=engine.candidate;
  if(s&&prev&&!events.some(e=>e.type==='ENTRY')){
   const d=s.dir,t=triggerAt(s,engine.idx,DEFAULTS),pt=triggerAt(s,engine.idx-1,DEFAULTS);
   if(d*(b.c-t)>(engine.atr??0)*DEFAULTS.breakoutATR&&d*(prev.c-pt)<=prevATR*DEFAULTS.breakoutATR){
    const risk=d*(b.c-s.sl),reward=d*(s.targets[0]-b.c),rr=risk>0?reward/risk:-1,budgetOK=!DEFAULTS.dailyLimit||(engine.dayEntries<DEFAULTS.maxDayEntries&&engine.dayRiskUsed+DEFAULTS.riskPct<=DEFAULTS.dayRiskBudget+.000001);
    write('BASELINE_CROSS_REJECTED',{...timing,setupId:key(s),structure:s,reasons:[...(!(risk>(b.tickSize??0))?['RISK_TOO_SMALL']:[]),...(reward<=0?['NO_REWARD']:[]),...(rr<DEFAULTS.minRR?['MIN_RR']:[]),...(!budgetOK?['DAILY_BUDGET']:[])],risk,reward,rr});
   }
  }
  write('BAR_STATE',{...timing,index:idx,bar:b,pivots:engine.pivots,candidate:engine.candidate,active:engine.active,early:engine.early,status:engine.status,day:engine.day,dayEntries:engine.dayEntries,dayRiskUsed:engine.dayRiskUsed});
 });
 // Censoring belongs to final report, not causal journal; appending future data preserves journal prefix.
 const final=copy(opportunities);for(const op of final)if(['OPEN','PENDING'].includes(op.trade.status)){op.trade.previousStatus=op.trade.status;op.trade.status='CENSORED';op.trade.reason='DATASET_END';}
 return {journal,opportunities:final,summary:summarize(final),baselineState:copy(engine.serialize()),limitations:['OHLC-only delayed-open execution; no liquidity proof','constant funding approximation, no settlement archive','independent per-opportunity shadow trades, no portfolio equity/drawdown','no statistical or market-performance conclusion without preregistered data/splits']};
}
