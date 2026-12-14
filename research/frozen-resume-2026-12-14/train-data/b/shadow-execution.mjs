// Offline synthetic B building block, NOT a market runner or accepted B adapter.
// No Engine imports, signal gating, network, native lifecycle mutation or portfolio.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {COST_SCENARIOS, adverseFill, settlementFunding, accountFilledTrade} from '../reference/accounting/settlement-accounting.mjs';

export const ACCOUNTING_SHA256 = '89455a300c805b1ade55fe31ad55ff796837ec573e8dd32a2fb40bb5e0d08918';
export const TRAIN_START = Date.parse('2025-12-01T00:00:00Z');
export const TRAIN_END = Date.parse('2026-07-08T00:00:00Z');
export const SIGNAL_END = TRAIN_END - 21 * 3600000;
export const STEP = 300000;
const schema = 'WAVE_FROZEN_B_SHADOW_SIGNALS_V1';
const hash = x => createHash('sha256').update(x).digest('hex');
const digest = x => hash(JSON.stringify(x));
const clone = x => structuredClone(x);
const finite = (x, name) => { if (!Number.isFinite(x)) throw Error(`Invalid ${name}`); return x; };
const positive = (x, name) => { if (!(finite(x, name) > 0)) throw Error(`Invalid ${name}`); return x; };
const time = (x, name) => { if (!Number.isSafeInteger(x) || x < 0) throw Error(`Invalid ${name}`); return x; };
function freeze(x) {
  if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); }
  return x;
}

// Exact pinned bytes are checked on EVERY execution; the reference is not edited.
export function verifyAccountingBytes(bytes) {
  if (hash(bytes) !== ACCOUNTING_SHA256) throw Error('Pinned settlement-accounting hash mismatch');
  return ACCOUNTING_SHA256;
}
function verifyAccounting() {
  return verifyAccountingBytes(readFileSync(new URL('../reference/accounting/settlement-accounting.mjs', import.meta.url)));
}

function canonicalSignals(input) {
  if (!Array.isArray(input)) throw Error('signals must be an array');
  const seen = new Set();
  let previous = -1;
  return input.map(s => {
    if (!s || typeof s.setupId !== 'string' || !s.setupId || seen.has(s.setupId)) throw Error('Missing/duplicate setupId');
    seen.add(s.setupId);
    if (!['S1', 'S2'].includes(s.family) || ![1, -1].includes(s.dir) || ![5, 15].includes(s.tf)) throw Error('Only S1/S2, direction +/-1, tf5/15 trade signals supported; EARLY15 is alert-only');
    time(s.signalClose, 'signalClose');
    if (s.signalClose % (s.tf * 60000) || s.signalClose < TRAIN_START || s.signalClose >= SIGNAL_END || s.signalClose < previous) throw Error('Signal outside chronological TRAIN/purge grid');
    previous = s.signalClose;
    positive(s.originalSL, 'originalSL'); positive(s.originalTP1, 'originalTP1');
    if (!(s.dir * (s.originalTP1 - s.originalSL) > 0)) throw Error('Invalid frozen level geometry');
    // Allowlist intentionally discards native BE, fees, gate RR, outcomes and mutable native state.
    return {setupId:s.setupId, family:s.family, dir:s.dir, tf:s.tf, signalClose:s.signalClose,
      availableAt:s.signalClose + 2000, decisionAt:s.signalClose + 2100,
      originalSL:s.originalSL, originalTP1:s.originalTP1};
  });
}

export function freezeSignalStream(signals) {
  const rows = canonicalSignals(signals);
  return freeze({schema, sha256:digest({schema, signals:rows}), signals:rows});
}
function verifyStream(stream) {
  if (stream?.schema !== schema || !Array.isArray(stream.signals)) throw Error('Frozen signal stream required');
  const rows = canonicalSignals(stream.signals);
  if (JSON.stringify(rows) !== JSON.stringify(stream.signals) || stream.sha256 !== digest({schema, signals:rows})) throw Error('Signal stream integrity/timing mismatch');
  // Snapshot even a valid deserialized stream, so external mutation cannot rewrite this run.
  return freeze(clone(rows));
}

function validateSizing(sizing) {
  if (!sizing || sizing.notionalUSDT !== 1000 || !['FRACTIONAL_NOTIONAL', 'HYPOTHETICAL_TICK_QTY'].includes(sizing.kind)) throw Error('Explicit proposed sizing policy with notionalUSDT=1000 required');
  if (sizing.kind === 'FRACTIONAL_NOTIONAL') {
    if (['tickSize','qtyStep','minQty','minNotional'].some(k => Object.hasOwn(sizing,k))) throw Error('Fractional policy must not silently round/filter');
    return {kind:sizing.kind, notionalUSDT:1000};
  }
  positive(sizing.tickSize,'hypothetical tickSize'); positive(sizing.qtyStep,'hypothetical qtyStep');
  const minQty = sizing.minQty ?? 0, minNotional = sizing.minNotional ?? 0;
  if (finite(minQty,'minQty') < 0 || finite(minNotional,'minNotional') < 0) throw Error('Negative hypothetical constraint');
  return {kind:sizing.kind, notionalUSDT:1000, tickSize:sizing.tickSize, qtyStep:sizing.qtyStep, minQty, minNotional};
}
function validateBars(bars, signals) {
  if (!Array.isArray(bars) || !bars.length) throw Error('Nonempty contiguous closed 5m bars required');
  const rows = bars.map((b,i) => {
    time(b?.t,'bar open');
    // Information at TRAIN_END is outside the half-open TRAIN window: reject,
    // rather than inspect the last candle's OHLC and then suppress its exits.
    if (b.tf !== 5 || b.t % STEP || b.t < TRAIN_START || b.t >= TRAIN_END || b.t + STEP >= TRAIN_END) throw Error('Hard TRAIN closed-information guard');
    for (const k of ['o','h','l','c']) positive(b[k],`bar ${k}`);
    if (b.l > Math.min(b.o,b.c) || b.h < Math.max(b.o,b.c) || b.l > b.h) throw Error('Invalid OHLC');
    if (i && b.t !== bars[i-1].t + STEP) throw Error('Gap/duplicate/reversed bars');
    return {t:b.t,tf:5,o:b.o,h:b.h,l:b.l,c:b.c};
  });
  if (signals.length && rows[0].t > signals[0].signalClose) throw Error('Missing entry-prefix coverage');
  return rows;
}

export function firstEligibleOpenIndex(bars, decisionAt) {
  time(decisionAt,'decisionAt');
  return bars.findIndex(b => b.t > decisionAt);
}
function modeledFill(raw, dir, entry, scenarioName, sizing) {
  let p = adverseFill(raw,dir,entry,scenarioName); // Slippage exactly ONCE.
  if (sizing.kind === 'HYPOTHETICAL_TICK_QTY') {
    const units = p / sizing.tickSize;
    // Never round a buy down or a sell up. No epsilon that could improve a fill.
    p = ( (entry ? dir : -dir) === 1 ? Math.ceil(units) : Math.floor(units) ) * sizing.tickSize;
  }
  return finite(p,'modeled fill');
}
function missingFunding(dir,quantity,entryAt,exitWindow) {
  return {basis:{dir,quantity,entryAt,exitWindow:clone(exitWindow)},status:'INCOMPLETE',issues:['MISSING_CALENDAR'],
    modelAmountRange:null,settlements:[],actualFunding:null,fullyCostedNetEligible:false};
}
function closeBranch({s,entry,quantity,r0,bar,raw,reason,scenarioName,sizing,schedule}) {
  const exit = modeledFill(raw,s.dir,false,scenarioName,sizing);
  positive(exit,'exit fill');
  const exitAt = bar.t + STEP;
  if (!(s.signalClose >= TRAIN_START && entry.entryAt >= TRAIN_START && exitAt < TRAIN_END)) throw Error('Signal-to-exit information outside TRAIN');
  const exitWindow = {earliest:reason === 'TIMEOUT' ? exitAt : bar.t, latest:exitAt};
  const funding = schedule == null ? missingFunding(s.dir,quantity,entry.entryAt,exitWindow)
    : settlementFunding({dir:s.dir,quantity,entryAt:entry.entryAt,exitWindow,schedule});
  const accounting = accountFilledTrade({dir:s.dir,quantity,entryFill:entry.entryFill,exitFill:exit,scenarioName,funding});
  return {reason,exitFill:exit,rawExit:raw,exitAt,exitWindow,exitTimePrecision:reason === 'TIMEOUT' ? 'MODELED_BAR_CLOSE' : 'BAR_CLOSE_UPPER_BOUND',
    funding,accounting,conditionalModelNetRRange:accounting.conditionalModelNetRange?.map(x=>finite(x/r0,'conditional netR')) ?? null,
    netR:null};
}
function executeOne(s,bars,scenarioName,sizing,schedule) {
  const index = firstEligibleOpenIndex(bars,s.decisionAt);
  if (index < 0) return {status:'CENSORED',previousStatus:'PENDING',reason:'PERMITTED_INPUT_END',accounting:null,netR:null};
  const b = bars[index], entryFill = modeledFill(b.o,s.dir,true,scenarioName,sizing);
  let quantity = entryFill > 0 ? 1000 / entryFill : 0;
  if (sizing.kind === 'HYPOTHETICAL_TICK_QTY') quantity = Math.floor(quantity / sizing.qtyStep) * sizing.qtyStep;
  const geometryOK = entryFill > 0 && s.dir*(entryFill-s.originalSL)>0 && s.dir*(s.originalTP1-entryFill)>0;
  const sizeOK = Number.isFinite(quantity) && quantity > 0 && (sizing.kind !== 'HYPOTHETICAL_TICK_QTY' ||
    (quantity >= sizing.minQty && quantity*entryFill >= sizing.minNotional));
  if (!geometryOK || !sizeOK) return {status:'NO_FILL',reason:'INVALID_SIZE_OR_LEVELS_AT_DELAYED_OPEN',attemptedAt:b.t,
    attemptedEntryFill:entryFill,originalSL:s.originalSL,originalTP1:s.originalTP1,accounting:null,netR:null};
  const r0 = positive(quantity*Math.abs(entryFill-s.originalSL),'immutable executed R0');
  const entry = {entryAt:b.t,entryFill,rawEntry:b.o,quantity,r0,originalSL:s.originalSL,originalTP1:s.originalTP1,
    delayMs:b.t-s.signalClose};
  for (let i=index;i<bars.length;i++) {
    const bar=bars[i], stop=s.dir===1 ? bar.l<=s.originalSL : bar.h>=s.originalSL;
    const target=s.dir===1 ? bar.h>=s.originalTP1 : bar.l<=s.originalTP1;
    // Known open precedes all unknown intrabar extremes. Equality is a touch.
    // Entry geometry above is checked against adverse entryFill, not raw open;
    // near SL, adverse entry slip can make a raw boundary touch a valid fill.
    const openStop=s.dir*(bar.o-s.originalSL)<=0;
    const openTarget=s.dir*(bar.o-s.originalTP1)>=0;
    const ambiguous=!openStop&&!openTarget&&stop&&target;
    let reason,raw;
    if (openStop) { reason='SL'; raw=bar.o; }
    else if (openTarget) { reason='TP1'; raw=s.originalTP1; }
    else if (stop) { reason=ambiguous?'AMBIGUOUS_SL_FIRST':'SL'; raw=s.dir===1?Math.min(bar.o,s.originalSL):Math.max(bar.o,s.originalSL); }
    else if (target) { reason='TP1'; raw=s.originalTP1; }
    else if (i-index>=250) { reason='TIMEOUT'; raw=bar.c; }
    else continue;
    const args={s,entry,quantity,r0,bar,scenarioName,sizing,schedule};
    const primary=closeBranch({...args,raw,reason});
    const optimistic=ambiguous ? closeBranch({...args,raw:s.originalTP1,reason:'AMBIGUOUS_TP_FIRST'}) : clone(primary);
    const ranges=[primary.conditionalModelNetRRange,optimistic.conditionalModelNetRRange];
    return {status:'CLOSED',...entry,exitBarIndex:i-index,ambiguous,openBoundary:openStop?'SL':openTarget?'TP1':null,primary,optimistic,
      conditionalIntrabarEnvelopeNetRRange:ranges.every(Boolean)?[Math.min(...ranges.map(r=>r[0])),Math.max(...ranges.map(r=>r[1]))]:null,
      netR:null};
  }
  return {status:'CENSORED',previousStatus:'OPEN',reason:'PERMITTED_INPUT_END',...entry,accounting:null,netR:null};
}

function maxDD(increments) {
  let equity=0,peak=0,dd=0;
  for (const x of increments) { equity=finite(equity+x,'cumulative conditional R'); peak=Math.max(peak,equity); dd=Math.max(dd,peak-equity); }
  return dd;
}
// Tie aggregation is BEFORE high-water/drawdown calculation; ID ordering is logs only.
export function tiedShadowDrawdown(closed,branch='primary') {
  if (!['primary','optimistic'].includes(branch)) throw Error('Unknown drawdown branch');
  if (!closed.length) return null;
  const groups=new Map();
  for (const t of closed) {
    const b=t[branch],r=b?.conditionalModelNetRRange;
    if (!r) return null;
    if (r.length!==2 || !r.every(Number.isFinite) || r[0]>r[1]) throw Error('Invalid conditional R range');
    time(b.exitAt,'drawdown exit timestamp');
    const group=groups.get(b.exitAt)??[0,0];
    groups.set(b.exitAt,group.map((x,i)=>finite(x+r[i],'tie aggregate R')));
  }
  const values=[...groups].sort((a,b)=>a[0]-b[0]).map(([,r])=>r);
  return [maxDD(values.map(r=>r[1])),maxDD(values.map(r=>r[0]))];
}
function summary(rows) {
  const closed=rows.filter(x=>x.trade.status==='CLOSED').map(x=>x.trade);
  const primary=closed.map(t=>t.primary.conditionalModelNetRRange);
  const complete=primary.filter(Boolean).length;
  const sum=closed.length&&complete===closed.length?primary.reduce((a,r)=>a.map((v,i)=>finite(v+r[i],'aggregate R')),[0,0]):null;
  const positiveCount=primary.filter(r=>r&&r[0]>0).length, negativeCount=primary.filter(r=>r&&r[1]<0).length;
  return {signals:rows.length,actualFills:rows.filter(x=>x.trade.status==='CLOSED'||x.trade.previousStatus==='OPEN').length,
    closed:closed.length,noFill:rows.filter(x=>x.trade.status==='NO_FILL').length,censored:rows.filter(x=>x.trade.status==='CENSORED').length,
    ambiguous:closed.filter(t=>t.ambiguous).length,missingFundingInputs:closed.length-complete,
    definitelyPositive:positiveCount,definitelyNegative:negativeCount,uncertain:closed.length-positiveCount-negativeCount,
    conditionalWinrateRange:closed.length?[positiveCount/closed.length,primary.filter(r=>!r||r[1]>0).length/closed.length]:null,
    conditionalTotalNetRRange:sum,conditionalMeanNetRRange:sum?.map(x=>x/closed.length)??null,
    primaryShadowDDRangeR:tiedShadowDrawdown(closed,'primary'),optimisticShadowDDRangeR:tiedShadowDrawdown(closed,'optimistic'),
    netPnL:null,netR:null,portfolioDD:null,
    drawdownBasis:'Closed-trade sequence conditional netR; exact-timestamp ties aggregated. Censored positions are NOT zero returns. Not portfolio equity.'};
}

export function executeShadow(stream,bars,{scenarioName='base',sizing,schedule=null}={}) {
  verifyAccounting();
  if (!Object.hasOwn(COST_SCENARIOS,scenarioName)) throw Error('Unknown cost scenario');
  const signals=verifyStream(stream),policy=validateSizing(sizing),input=validateBars(bars,signals);
  // Validate a supplied calendar even if there are no closes; never silently bless
  // an unverified calendar merely because this particular fixture did not use it.
  if (schedule != null) settlementFunding({dir:1,quantity:1,entryAt:input[0].t,
    exitWindow:{earliest:input[0].t,latest:input[0].t},schedule});
  const rows=signals.map(signal=>({signal,trade:executeOne(signal,input,scenarioName,policy,schedule)}));
  const families=Object.fromEntries(['S1','S2','ALL'].map(f=>[f,summary(rows.filter(r=>f==='ALL'||r.signal.family===f))]));
  return freeze({model:'FROZEN_B_SYNTHETIC_SHADOW_TP1_SL_TIME250',signalStreamSha256:stream.sha256,
    accountingSha256:ACCOUNTING_SHA256,scenarioName,hypotheticalCosts:true,notionalUSDT:1000,
    sizingPolicy:policy,sizingAcceptance:policy.kind === 'FRACTIONAL_NOTIONAL' ? 'APPROVED_HYPOTHETICAL_RESEARCH_FRACTIONAL' : 'PROPOSED_PENDING_REVIEW_NOT_APPROVED',historicalInstrumentConstraintsVerified:false,
    exactNetClaimAllowed:false,opportunities:rows,summary:families,
    limitations:['Synthetic building block only; no six-variant stateful replay or B/C acceptance.',
      'Fractional sizing is approved for hypothetical research only; rounded policy remains proposed. No historical tick/quantity/min-notional certainty.',
      'Funding/calendar/mark/exposure ordering remains conditional; exact net is always null.',
      'Known open boundary precedes intrabar extremes; only opens strictly inside SL/TP can have SL-first/TP-first ambiguity. Exit timestamps/funding windows remain conservative.',
      'Independent overlapping 1000USDT ideas, unlimited overlaps; no liquidity, capital, margin or portfolio guarantee.']});
}

export function recostScenarios(stream,bars,{scenarios=['low','base','stress'],...options}={}) {
  if (!Array.isArray(scenarios)||!scenarios.length||new Set(scenarios).size!==scenarios.length) throw Error('Unique nonempty scenarios required');
  verifyStream(stream);
  // Same immutable signal stream. Delayed fill/size/exits may differ because costs
  // differ, but no Engine/gate is imported or reevaluated and no signals are dropped.
  return freeze(Object.fromEntries(scenarios.map(scenarioName=>[scenarioName,executeShadow(stream,bars,{...options,scenarioName})])));
}
