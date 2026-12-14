// OFFLINE SYNTHETIC B ONLY. No dataset loader, exchange, strategy tuning or C runner.
import {createHash} from 'node:crypto';
import {VARIANTS} from './variants.mjs';
import {START} from './input-adapter.mjs';
import {TRAIN_START,TRAIN_END,SIGNAL_END,freezeSignalStream,recostScenarios} from './shadow-execution.mjs';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const copy=x=>structuredClone(x);
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};

// Selection reads the entire continuous native journal; never resets/replays a
// warmup Engine or filters input bars. Validate provenance BEFORE excluding rows.
export function selectEvaluation(trajectory){
 const {metadata:m}=trajectory.serialize();if(!m||!Array.isArray(m.journal))throw Error('Known metadata required');
 const selected=[],excluded=[],alerts=[];const seen=new Set();
 for(const row of m.journal){
  if(row.type==='BREAKOUT_15'){alerts.push({at:row.at,evaluationEligible:row.at>=TRAIN_START&&row.at<SIGNAL_END});continue;}
  if(row.type!=='ENTRY')continue;
  const e=row.event,s=row.setupId&&m.setups[row.setupId];
  if(!e||!s||!['S1','S2'].includes(e.setup)||seen.has(row.setupId))throw Error('Unknown/duplicate ENTRY linkage');
  seen.add(row.setupId);
  if(!Number.isSafeInteger(e.time)||e.time<START||e.time>TRAIN_END||row.at!==e.time||e.time%(trajectory.tf*60000))throw Error('ENTRY outside causal input scope');
  if(!(s.initialRisk>0)||!Number.isFinite(s.initialEntry)||s.initialSL!==e.sl||s.structure?.targets?.[0]!==e.targets?.[0]||s.structure.setup!==e.setup||s.structure.dir!==e.dir)throw Error('Original ENTRY risk/levels mismatch');
  const signal={setupId:row.setupId,family:e.setup,dir:e.dir,tf:trajectory.tf,signalClose:e.time,originalSL:s.initialSL,originalTP1:s.structure.targets[0]};
  if(e.time<TRAIN_START)excluded.push({setupId:row.setupId,reason:'WARMUP'});
  else if(e.time>=SIGNAL_END)excluded.push({setupId:row.setupId,reason:'PURGE'});
  else selected.push(signal);
 }
 return freeze({stream:freezeSignalStream(selected),excluded,alerts,
  journalCounts:Object.fromEntries([...new Set(m.journal.map(r=>r.type))].sort().map(type=>[type,m.journal.filter(r=>r.type===type).length])),
  journalCountsBasis:'All continuous native input journal events, including warmup/purge; not trade denominators.',
  rejectionReasons:Object.fromEntries([...new Set(m.journal.flatMap(r=>r.reasons??[]))].sort().map(reason=>[reason,m.journal.filter(r=>r.reasons?.includes(reason)).length])),
  early15:{alerts:alerts.length,evaluationAlerts:alerts.filter(a=>a.evaluationEligible).length,winrate:null,expectancy:null,drawdown:null}});
}
const week=t=>{const d=new Date(t);d.setUTCHours(0,0,0,0);d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.getTime();};
const quantile=(a,p)=>{const s=[...a].sort((x,y)=>x-y),i=(s.length-1)*p,l=Math.floor(i);return s[l]+(s[Math.ceil(i)]-s[l])*(i-l);};
// Resample PAIRED calendar-week clusters, never independent trades. Range
// endpoints retain conditional funding uncertainty; CI is NOT exact-net/OOS.
export function weeklyInference(pairs,{start=TRAIN_START,end=SIGNAL_END}={}){
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<TRAIN_START||end>SIGNAL_END||start>=end)throw Error('Inference evaluation bounds');
 const bins=new Map();for(let t=week(start);t<end;t+=7*86400000)bins.set(t,[0,0]);
 for(const p of pairs){if(p.at<start||p.at>=end||!p.range||p.range.length!==2||!p.range.every(Number.isFinite)||p.range[0]>p.range[1])throw Error('Invalid paired range');const b=bins.get(week(p.at));b[0]+=p.range[0];b[1]+=p.range[1];}
 const weeks=[...bins].map(([at,range])=>({at,range})),n=weeks.length;
 const base={unit:'Paired calendar-week total conditional netR difference on common resolved opportunities',seed:20261214,resamples:2000,weeks,pairedOpportunities:pairs.length,partialBoundaryWeeks:true,
  zeroWeeksPolicy:'Weeks without common resolved opportunities contribute zero to this restricted common-opportunity estimand, not to all-signal expectancy.',
  limitations:['TRAIN descriptive only; no OOS superiority claim.','Common-resolved selection excludes censored/no-fill/unmatched opportunities; retention reported separately.','Sparse/clustered observations and partial boundary weeks limit inference.']};
 if(!pairs.length||n<2)return {...base,status:'INSUFFICIENT_SAMPLE',meanWeeklyDifferenceRange:null,bootstrap95Range:null};
 let state=20261214>>>0;const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
 const samples=[];for(let b=0;b<2000;b++){const sum=[0,0];for(let i=0;i<n;i++){const r=weeks[Math.floor(random()*n)].range;sum[0]+=r[0];sum[1]+=r[1];}samples.push(sum.map(v=>v/n));}
 return {...base,status:pairs.length<8?'SMALL_SAMPLE_DESCRIPTIVE':'CONDITIONAL_DESCRIPTIVE',meanWeeklyDifferenceRange:[0,1].map(i=>weeks.reduce((s,w)=>s+w.range[i],0)/n),bootstrap95Range:[quantile(samples.map(x=>x[0]),.025),quantile(samples.map(x=>x[1]),.975)]};
}
function distribution(rows){
 const closed=rows.filter(r=>r.trade.status==='CLOSED'),ranges=closed.map(r=>r.trade.primary.conditionalModelNetRRange);
 if(!closed.length||ranges.some(r=>!r))return {closedDenominator:closed.length,conditionalMedianNetRRange:null,conditionalProfitFactorRange:null};
 const pf=i=>{const gain=ranges.reduce((s,r)=>s+Math.max(0,r[i]),0),loss=-ranges.reduce((s,r)=>s+Math.min(0,r[i]),0);return loss?gain/loss:null;};
 return {closedDenominator:closed.length,conditionalMedianNetRRange:[0,1].map(i=>quantile(ranges.map(r=>r[i]),.5)),conditionalProfitFactorRange:[pf(0),pf(1)],profitFactorNullMeaning:'Undefined when modeled loss sum is zero; never Infinity.'};
}
function diagnostics(rows){const closed=rows.filter(r=>r.trade.status==='CLOSED'),filled=rows.filter(r=>r.trade.quantity>0);return {
 signalDenominator:rows.length,actualFilledDenominator:filled.length,closedDenominator:closed.length,
 noFillDenominator:rows.filter(r=>r.trade.status==='NO_FILL').length,censoredPending:rows.filter(r=>r.trade.previousStatus==='PENDING').length,censoredOpen:rows.filter(r=>r.trade.previousStatus==='OPEN').length,
 modeledFeesUSDT:closed.reduce((s,r)=>s+r.trade.primary.accounting.fees,0),conditionalFundingUSDT:closed.every(r=>r.trade.primary.funding.modelAmountRange)?[0,1].map(i=>closed.reduce((s,r)=>s+r.trade.primary.funding.modelAmountRange[i],0)):null,
 delayMsRange:filled.length?[Math.min(...filled.map(r=>r.trade.delayMs)),Math.max(...filled.map(r=>r.trade.delayMs))]:null,
 ...distribution(rows)};}
function compare(base,other){
 const a=new Map(base.map(r=>[r.signal.setupId,r])),b=new Map(other.map(r=>[r.signal.setupId,r]));
 const retained=[...a.keys()].filter(id=>b.has(id));
 for(const id of retained)if(['setupId','family','dir','tf','originalSL','originalTP1'].some(k=>a.get(id).signal[k]!==b.get(id).signal[k]))throw Error('Common opportunity identity collision');
 const timingDifferences=retained.filter(id=>a.get(id).signal.signalClose!==b.get(id).signal.signalClose).map(id=>({setupId:id,baselineSignalClose:a.get(id).signal.signalClose,variantSignalClose:b.get(id).signal.signalClose}));
 const common=retained.filter(id=>[a.get(id),b.get(id)].every(r=>r.trade.status==='CLOSED'&&r.trade.primary.conditionalModelNetRRange));
 const pairs=common.map(id=>{const x=a.get(id),y=b.get(id),ar=x.trade.primary.conditionalModelNetRRange,br=y.trade.primary.conditionalModelNetRRange;return {at:x.signal.signalClose,range:[br[0]-ar[1],br[1]-ar[0]]};});
 return {pairingBasis:'Stable structural candidate setupId; native entry times may differ. Weekly pairs anchored to baseline B0 signalClose, never retimed execution.',timingDifferences,baselineSignals:a.size,variantSignals:b.size,retained:retained.length,retentionDenominator:a.size,retentionRate:a.size?retained.length/a.size:null,retainedIds:retained.sort(),commonResolved:common.length,commonResolvedDenominator:retained.length,commonResolvedIds:common.sort(),baselineOnly:[...a.keys()].filter(id=>!b.has(id)).sort(),variantOnly:[...b.keys()].filter(id=>!a.has(id)).sort(),inference:weeklyInference(pairs)};
}
export function syntheticFinalReport(trajectories,bars,{schedule=null}={}){
 if(Object.keys(trajectories).length!==6||!VARIANTS.every(n=>trajectories[n]))throw Error('All six actual trajectories required');
 const variants={};
 for(const name of VARIANTS){const ts=Array.isArray(trajectories[name])?trajectories[name]:[trajectories[name]];
  if(!ts.length||ts.some(t=>t.name!==name)||new Set(ts.map(t=>`${t.symbol}/${t.tf}`)).size!==ts.length)throw Error('Trajectory variant/duplicate identity');
  const selections=ts.map(selectEvaluation),signals=selections.flatMap(x=>x.stream.signals).sort((a,b)=>a.signalClose-b.signalClose||a.setupId.localeCompare(b.setupId));
  const stream=freezeSignalStream(signals),costs=recostScenarios(stream,bars,{sizing:{kind:'FRACTIONAL_NOTIONAL',notionalUSDT:1000},schedule});
  variants[name]={selections,signalStreamSha256:stream.sha256,nativeSnapshotSha256:digest(ts.map(t=>t.serialize())),scenarios:Object.fromEntries(Object.entries(costs).map(([n,r])=>[n,{...r,diagnostics:Object.fromEntries(['ALL','S1','S2'].map(f=>[f,diagnostics(r.opportunities.filter(x=>f==='ALL'||x.signal.family===f))]))}]))};
 }
 const comparisons=Object.fromEntries(VARIANTS.map(n=>[n,Object.fromEntries(['low','base','stress'].map(c=>[c,Object.fromEntries(['ALL','S1','S2'].map(f=>[f,compare(variants.B0.scenarios[c].opportunities.filter(r=>f==='ALL'||r.signal.family===f),variants[n].scenarios[c].opportunities.filter(r=>f==='ALL'||r.signal.family===f))]))]))]));
 return freeze({schema:'WAVE_SYNTHETIC_B_FINAL_REPORT_V1',status:'SYNTHETIC_ONLY_NOT_B_ACCEPTANCE',variants,comparisons,
 provenance:{sourceSnapshot:'bd88f90a4fd8642cb3af0a67a2123e672b58517c plus separately hashed report increment',inputBarsSha256:digest(bars),fundingInputSha256:digest(schedule),evaluation:[TRAIN_START,SIGNAL_END],signalSelection:'Continuous native journals; warmup/purge entries excluded only at report selection.'},
 validation:'NOT_RUN',final:'NOT_RUN',C:'NOT_RUN',exactNetClaimAllowed:false,portfolioDD:null,
 limitations:['No market input/readiness certification or runner. Synthetic fixtures do not establish profitability or FULL-B acceptance.','Native combined S1/S2 priority preserved; EARLY15 alerts only.','1000USDT independent unlimited overlapping ideas, not executable portfolio.','All net ranges are conditional on supplied funding calendar/mark assumptions; exact net remains null.']});
}
