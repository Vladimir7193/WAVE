// Offline research primitive only. No Engine imports, network, orders or market replay.
// Integration into the old replay/report is deliberately NOT enabled by this file.
export const COST_SCENARIOS = Object.freeze({
  low: Object.freeze({feePerSide: 0.0004, slippagePerSide: 0.0001}),
  base: Object.freeze({feePerSide: 0.0006, slippagePerSide: 0.0003}),
  stress: Object.freeze({feePerSide: 0.001, slippagePerSide: 0.0005}),
});
const finite = (v, name) => { if (!Number.isFinite(v)) throw Error(`Invalid ${name}`); };
const positive = (v, name) => { finite(v, name); if (v <= 0) throw Error(`Invalid ${name}`); };
const timestamp = (v, name) => { if (!Number.isSafeInteger(v) || v < 0) throw Error(`Invalid ${name}`); };
const direction = d => { if (d !== 1 && d !== -1) throw Error('direction must be +1/-1'); };
const scenario = name => { if (!Object.hasOwn(COST_SCENARIOS, name)) throw Error('Unknown cost scenario'); return COST_SCENARIOS[name]; };

// Apply once to raw execution reference prices. No tick/quantity constraints are
// invented from today's metadata; callers must disclose the sizing/filter model.
export function adverseFill(rawPrice, dir, isEntry, scenarioName) {
  positive(rawPrice, 'rawPrice'); direction(dir);
  if (typeof isEntry !== 'boolean') throw Error('isEntry must be boolean');
  const side = isEntry ? dir : -dir;
  const filled = rawPrice * (1 + side * scenario(scenarioName).slippagePerSide);
  positive(filled, 'computed adverse fill');
  return filled;
}

/**
 * Historical settlement calculation conditional on supplied marks and schedule.
 * coverage is inclusive and must cover the WHOLE possible position interval.
 * expectedTimestamps is an independently supplied settlement calendar, NOT a
 * hardcoded 8h schedule. A missing expected record/mark blocks the calculation.
 * An empty calendar needs explicit caller attestation just like a nonempty one.
 * Caller must derive/verify calendar completeness; this function cannot certify it.
 *
 * exitWindow bounds the unknown OHLC fill timestamp. At entry equality or any
 * possible exit equality, exposure is optional; no hidden ordering policy.
 * SAMPLED_5M_OPEN amounts/ranges are model sensitivity, NOT certified bounds on
 * actual paid funding. Even EXACT_SETTLEMENT_MARK does not settle exposure order.
 */
export function settlementFunding({dir, quantity, entryAt, exitWindow, schedule}) {
  direction(dir); positive(quantity, 'quantity'); timestamp(entryAt, 'entryAt');
  const {earliest, latest} = exitWindow ?? {};
  timestamp(earliest, 'exit earliest'); timestamp(latest, 'exit latest');
  if (earliest < entryAt || latest < earliest) throw Error('Invalid exit window');
  if (!schedule || !Array.isArray(schedule.expectedTimestamps) || !Array.isArray(schedule.records)) throw Error('Explicit schedule/calendar required');
  timestamp(schedule.coverageStart, 'coverageStart'); timestamp(schedule.coverageEnd, 'coverageEnd');
  if (schedule.coverageEnd < schedule.coverageStart) throw Error('Invalid coverage');
  if (schedule.completeness !== 'CALLER_VERIFIED') throw Error('Calendar completeness must be explicitly attested');
  const expected = schedule.expectedTimestamps;
  const expectedSet = new Set();
  for (const at of expected) {
    timestamp(at, 'expected timestamp');
    if (at < schedule.coverageStart || at > schedule.coverageEnd || expectedSet.has(at)) throw Error('Invalid/duplicate expected timestamp');
    expectedSet.add(at);
  }
  const byTime = new Map();
  for (const r of schedule.records) {
    timestamp(r.at, 'settlement timestamp');
    if (!expectedSet.has(r.at) || byTime.has(r.at)) throw Error('Unexpected/duplicate settlement');
    finite(r.rate, 'funding rate'); // Negative rates are valid, zero must be explicit.
    if (r.mark != null) positive(r.mark, 'settlement mark');
    if (!['SAMPLED_5M_OPEN', 'EXACT_SETTLEMENT_MARK'].includes(r.valuation)) throw Error('Explicit mark valuation required');
    byTime.set(r.at, r);
  }
  const issues = [];
  if (schedule.coverageStart > entryAt || schedule.coverageEnd < latest) issues.push('INSUFFICIENT_CALENDAR_COVERAGE');
  let lower = 0, upper = 0;
  const settlements = [];
  for (const at of [...expected].sort((a,b) => a-b)) {
    if (at < entryAt || at > latest) continue;
    const r = byTime.get(at);
    if (!r) { issues.push(`MISSING_RATE_RECORD:${at}`); continue; }
    if (r.mark == null) { issues.push(`MISSING_MARK:${at}`); continue; }
    // Positive means a cost to the position; negative means a receipt.
    const amount = dir * quantity * r.mark * r.rate;
    finite(amount, 'computed settlement amount');
    const certain = at > entryAt && at < earliest;
    const range = certain ? [amount, amount] : [Math.min(0, amount), Math.max(0, amount)];
    lower += range[0]; upper += range[1];
    finite(lower, 'funding sum'); finite(upper, 'funding sum');
    settlements.push({at, rate:r.rate, mark:r.mark, valuation:r.valuation,
      exposure:certain ? 'INCLUDED' : 'ORDERING_OR_EXIT_TIME_AMBIGUOUS', modelAmountRange:range});
  }
  const complete = issues.length === 0;
  return {basis:{dir, quantity, entryAt, exitWindow:{earliest, latest}}, status:complete ? 'COMPLETE_CONDITIONAL_MODEL' : 'INCOMPLETE', issues,
    modelAmountRange:complete ? [lower, upper] : null, settlements,
    actualFunding:null, fullyCostedNetEligible:false,
    warning:'Conditional on supplied calendar/marks; no approved exact valuation/ordering policy. Sampled marks do not bound actual paid funding.'};
}

// entryFill/exitFill MUST already include slippage, once. Fees use actual modeled
// exit notional, not initial fixed 1000 USDT. No pro-rata/constant funding fallback.
export function accountFilledTrade({dir, quantity, entryFill, exitFill, scenarioName, funding}) {
  direction(dir); positive(quantity, 'quantity'); positive(entryFill, 'entryFill'); positive(exitFill, 'exitFill');
  const c = scenario(scenarioName);
  if (!funding || !['COMPLETE_CONDITIONAL_MODEL', 'INCOMPLETE'].includes(funding.status)) throw Error('Explicit settlement result required');
  if (funding.basis?.dir !== dir || funding.basis?.quantity !== quantity) throw Error('Funding direction/quantity does not match trade');
  const range = funding.modelAmountRange;
  if (funding.status === 'COMPLETE_CONDITIONAL_MODEL' && (!Array.isArray(range) || range.length !== 2 || !range.every(Number.isFinite) || range[0] > range[1])) throw Error('Invalid funding range');
  if (funding.status === 'INCOMPLETE' && range !== null) throw Error('Incomplete funding must not expose a range');
  const grossPnL = quantity * dir * (exitFill-entryFill);
  const fees = quantity * (entryFill+exitFill) * c.feePerSide;
  const pnlAfterFeesBeforeFunding = grossPnL-fees;
  for (const value of [grossPnL, fees, pnlAfterFeesBeforeFunding]) finite(value, 'computed accounting amount');
  const conditionalModelNetRange = range ? [pnlAfterFeesBeforeFunding-range[1], pnlAfterFeesBeforeFunding-range[0]] : null;
  if (conditionalModelNetRange) conditionalModelNetRange.forEach(value => finite(value, 'computed conditional net')); 
  return {scenarioName, hypotheticalCosts:true, grossPnL, fees, pnlAfterFeesBeforeFunding,
    conditionalModelNetRange, fundingBasis:structuredClone(funding.basis),
    netPnL:null, netWin:null, fullyCostedNetEligible:false,
    limitation:'Not a fully costed result; no liquidity/historical instrument-filter/portfolio model. Slippage is already in fills.'};
}
