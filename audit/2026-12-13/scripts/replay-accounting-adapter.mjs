// Post-replay adapter only; no runner, Engine mutation, network or market access.
import {COST_SCENARIOS, settlementFunding, accountFilledTrade} from './settlement-accounting.mjs';
export const PINNED_RESEARCH_COMMIT='8ace9544ba17b616d08a735a55649bc9f2904392';
export const SAMPLED_MARK_APPROVAL=Object.freeze({at:'2026-12-13T13:58:18Z',model:'SAMPLED_5M_OPEN',exactNetClaimAllowed:false});
const ENGINE_SHA256='6db2b12c6a9d1a3ff7bb91f5685449ae0ff13857f8c7d2025cd373046f56ecd5';
const step=300000;
const finite=(v,label)=>{if(!Number.isFinite(v))throw Error(`Invalid ${label}`);};
function stats(rows) {
  const closed=rows.filter(o=>o.trade.status==='CLOSED');
  const complete=closed.filter(o=>o.trade.accounting.conditionalModelNetRange!==null);
  const range=closed.length && complete.length===closed.length ? complete.reduce((a,o)=>a.map((v,i)=>v+o.trade.accounting.conditionalModelNetRange[i]),[0,0]) : null;
  if(range)range.forEach(v=>finite(v,'aggregate range'));
  return {opportunities:rows.length,closed:closed.length,noFill:rows.filter(o=>o.trade.status==='NO_FILL').length,
    censored:rows.filter(o=>o.trade.status==='CENSORED').length,completeApproximation:complete.length,
    missingFundingInputs:closed.length-complete.length,approximateNetRange:range,
    netPnL:null,netWinRate:null,portfolioDrawdown:null,
    label:'Sampled-mark, ordering-sensitive approximation; not exact paid funding/net profitability or a portfolio.'};
}
export function adaptLegacyReplay(result,{referenceCommit,scenarioName,schedule}) {
  if(referenceCommit!==PINNED_RESEARCH_COMMIT)throw Error('Pinned research reference required');
  const m=result?.journal?.[0];
  if(m?.type!=='MANIFEST'||m.engineSha256!==ENGINE_SHA256||m.model!=='TP1_SL_TIME250_SHADOW_OHLC_LATER_OPEN')throw Error('Unrecognized replay manifest');
  const scenario=Object.hasOwn(COST_SCENARIOS,scenarioName)&&COST_SCENARIOS[scenarioName],c=m.execution;
  if(!scenario||!Number.isFinite(c?.feeBps)||Math.abs(c.feeBps-scenario.feePerSide*10000)>1e-12||!Number.isFinite(c.slippageBps)||Math.abs(c.slippageBps-scenario.slippagePerSide*10000)>1e-12||c.notionalUSDT!==1000||c.availabilityLagMs!==2000||c.processingLagMs!==100)throw Error('Execution/scenario mismatch');
  const bars=result.journal.filter(e=>e.type==='BAR_STATE');
  if(!bars.length||bars.some(e=>e.bar?.tf!==5))throw Error('5m replay required');
  if(!Array.isArray(result.opportunities))throw Error('Missing opportunities');
  if(schedule?.completeness!=='CALLER_VERIFIED'||!Array.isArray(schedule?.records)||schedule.records.some(r=>r.valuation!=='SAMPLED_5M_OPEN'))throw Error('Approved sampled-mark model required');
  const opportunities=result.opportunities.map(o=>{
    if(!['S1','S2'].includes(o.structure?.setup)||![1,-1].includes(o.structure.dir))throw Error('Unsupported opportunity');
    if(!['PASS','FAIL','UNKNOWN'].includes(o.filter?.status))throw Error('Invalid F2T status');
    const t=o.trade;
    if(!['CLOSED','NO_FILL','CENSORED','OPEN','PENDING'].includes(t?.status))throw Error('Unknown trade status');
    let trade;
    if(t.status==='CLOSED'){
      if(!Number.isSafeInteger(t.entryAt)||!Number.isSafeInteger(t.exitAt)||t.entryAt%step||t.exitAt%step||t.exitAt<t.entryAt+step)throw Error('Invalid 5m fill timestamps');
      if(t.exitTimePrecision!=='BAR_CLOSE_UPPER_BOUND'||!['SL','TP1','TIMEOUT','AMBIGUOUS_SL_FIRST'].includes(t.reason))throw Error('Unrecognized exit model');
      if(!(t.q>0&&t.entry>0&&t.exit>0))throw Error('Invalid fills');
      // Timeout executes at modeled candle close; all other OHLC exits retain
      // the full bar timing window, including gap exits (conservative superset).
      const exitWindow={earliest:t.reason==='TIMEOUT'?t.exitAt:t.exitAt-step,latest:t.exitAt};
      const funding=settlementFunding({dir:o.structure.dir,quantity:t.q,entryAt:t.entryAt,exitWindow,schedule});
      const accounting=accountFilledTrade({dir:o.structure.dir,quantity:t.q,entryFill:t.entry,exitFill:t.exit,scenarioName,funding});
      trade={status:'CLOSED',reason:t.reason,entryAt:t.entryAt,exitAt:t.exitAt,exitWindow,entry:t.entry,exit:t.exit,quantity:t.q,funding,accounting};
    }else{
      trade={status:['OPEN','PENDING'].includes(t.status)?'CENSORED':t.status,reason:t.reason??'UNRESOLVED_AT_DATASET_END',accounting:null};
    }
    // Deliberate allowlist: legacy journal, summary, fees, funding, netPnL/netR
    // and any other numeric outcome fields are NEVER forwarded or trusted.
    return {setupId:o.setupId,structure:structuredClone(o.structure),filter:structuredClone(o.filter),trade};
  });
  const families={};
  for(const family of ['S1','S2','ALL']){
    const rows=opportunities.filter(o=>family==='ALL'||o.structure.setup===family),known=rows.filter(o=>o.filter.status!=='UNKNOWN');
    const pass=rows.filter(o=>o.filter.status==='PASS');
    families[family]={baseline:stats(rows),f2t:stats(pass),filterPass:pass.length,filterFail:rows.filter(o=>o.filter.status==='FAIL').length,
      filterUnknown:rows.length-known.length,knownRetention:known.length?pass.length/known.length:null};
  }
  return {referenceCommit,approval:SAMPLED_MARK_APPROVAL,scenarioName,opportunities,summary:families,
    exactNetClaimAllowed:false,legacyAccountingDiscarded:true,
    limitations:['Post-replay adapter, not an authorized market runner','Caller must pin/verify legacy source and provide independently verified settlement calendar',
      'Legacy tick/qty rounding retained as a hypothetical execution constraint, NOT historical as-of fact','No split/purge/regime approval or implementation; no portfolio/exact net results']};
}
