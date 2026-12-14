// Synthetic contract replay, NOT historical market data or author-strategy validation.
// No seeded Engine state, no runtime source modifications, default config throughout.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Engine,DEFAULTS} from './source/engine.mjs';
import {Scanner} from './source/scanner.mjs';
const T=Date.UTC(2026,0,1),D=300000,copy=x=>structuredClone(x);
const sha=x=>createHash('sha256').update(x).digest('hex');
function series(points,tf=5){const out=[];for(let k=0;k<points.length-1;k++){const [a,x]=points[k],[b,y]=points[k+1];for(let i=a;i<b;i++){const c=x+(y-x)*(i-a)/(b-a);out.push({t:T+i*tf*60000,o:c,h:c+.1,l:c-.1,c,tf});}}const [i,c]=points.at(-1);out.push({t:T+i*tf*60000,o:c,h:c+.1,l:c-.1,c,tf});return out;}
const S1=[[0,106],[10,100],[20,110],[30,105],[40,123],[50,116],[60,130],[75,121],[90,110]];
const S2=[[0,106],[10,100],[20,110],[30,105],[40,122],[50,114],[60,130],[70,120],[80,125],[90,115],[105,130],[120,140]];
const mirror=bs=>bs.map(b=>({...b,o:300-b.o,h:300-b.l,l:300-b.h,c:300-b.c}));
const s1=series(S1),s2=series(S2),wick=s1.slice(0,68);
wick.push(...series([[68,126],[70,129],[71,131],[80,134]]));wick[68].l=124;
const failed=s1.slice(0,69);failed.push(...series([[69,127],[70,131],[80,134]]));
const range=series(Array.from({length:15},(_,i)=>[i*10,i%2?102:100]));
const fixtures=[
 {name:'monotone-up',bars:series([[0,100],[150,150]]),expected:'no-pattern',forbid:['CANDIDATE','ENTRY']},
 {name:'range',bars:range,expected:'no impulse in equal alternating range',forbid:['CANDIDATE','ENTRY']},
 {name:'incomplete-wave',bars:s1.slice(0,63),expected:'sixth pivot lacks right=3 confirmation',forbid:['CANDIDATE','ENTRY']},
 {name:'S1-short-native',bars:s1,expected:'natural S1 short ENTRY and complete TP lifecycle'},
 {name:'S1-long-native',bars:mirror(s1),expected:'natural mirrored S1 long ENTRY and complete TP lifecycle'},
 {name:'S2-long-native',bars:s2,expected:'natural S2 long ENTRY after ABC; old S1 may fail RR'},
 {name:'S2-short-native',bars:mirror(s2),expected:'natural mirrored S2 short ENTRY'},
 {name:'wick-only-false-breakout',bars:wick,expected:'wick crosses but close does not: no ENTRY',forbid:['ENTRY']},
 {name:'closed-breakout-then-failure',bars:failed,expected:'valid close ENTRY followed by STOP, not a forbidden-signal test'},
 {name:'early15-native',bars:series([[0,106],[10,100],[20,115],[30,108],[45,120],[60,122]],15),expected:'natural BREAKOUT_15 alert only',forbid:['ENTRY','CANDIDATE']},
 {name:'S1-on-15m',bars:s1.map((b,i)=>({...b,t:T+i*900000,tf:15})),expected:'never trading ENTRY on15m',forbid:['ENTRY','CANDIDATE']},
];
const checks=[],scenarios=[];
function check(name,fn){try{fn();checks.push({name,pass:true});}catch(e){checks.push({name,pass:false,error:e.message});}}
function replay(f){const e=new Engine(),events=[],trace=[],refs=[];let mutations=0;for(const b of f.bars){const old=copy(e.pivots),before={candidate:copy(e.candidate),active:copy(e.active),lastClose:e.bars.at(-1)?.c??null,atr:e.atr};const emitted=e.push(copy(b));for(const p of e.pivots){assert.ok(p.idx<=e.idx-DEFAULTS.right);assert.ok(p.confirmedAt<=b.t+b.tf*60000);}for(let k=0;k<Math.min(old.length,e.pivots.length);k++)if(old[k].idx!==e.pivots[k].idx)mutations++;
 for(const ev of emitted){assert.equal(ev.time,b.t+b.tf*60000);assert.equal(ev.candleTime,b.t);const state=e.active??e.candidate;const points=state?.points??[];assert.ok(points.every(p=>p.confirmedAt<=ev.time));events.push({atIndex:e.idx,event:copy(ev),reason:{status:e.status,previousCandidate:before.candidate,currentCandidate:copy(e.candidate),active:copy(e.active),previousClose:before.lastClose,previousATR:before.atr,currentATR:e.atr}});refs.push({ref:ev,bytes:JSON.stringify(ev)});}
 trace.push({idx:e.idx,bar:copy(b),status:e.status,candidate:e.candidate?{setup:e.candidate.setup,dir:e.candidate.dir,armedIdx:e.candidate.armedIdx,trigger:e.candidate.trigger,sl:e.candidate.sl,targets:copy(e.candidate.targets)}:null,active:e.active?{setup:e.active.setup,dir:e.active.dir,entryIdx:e.active.entryIdx,entry:e.active.entry,sl:e.active.sl,hits:copy(e.active.hits)}:null,pivots:copy(e.pivots),stateHash:sha(JSON.stringify(e.serialize()))});}
 assert.ok(refs.every(x=>JSON.stringify(x.ref)===x.bytes),'published event mutated later');
 const entryIds=events.filter(x=>x.event.type==='ENTRY').map(x=>x.event.setupId);assert.equal(new Set(entryIds).size,entryIds.length);
 return {name:f.name,expected:f.expected,bars:f.bars.length,counts:events.reduce((a,x)=>(a[x.event.type]=(a[x.event.type]??0)+1,a),{}),events,trace,finalState:copy(e.serialize()),pivotReplacementObservations:mutations};}
for(const f of fixtures){const r=replay(f);scenarios.push(r);
 check(f.name+': expected forbidden events absent',()=>{for(const type of f.forbid??[])assert.equal(r.counts[type]??0,0);});
 check(f.name+': prefix-only causality',()=>{for(let n=1;n<=f.bars.length;n++){const e=new Engine();for(const b of f.bars.slice(0,n))e.push(copy(b));assert.equal(sha(JSON.stringify(e.serialize())),r.trace[n-1].stateHash);}});
 check(f.name+': split serialize/restore exact events and final state',()=>{const split=Math.floor(f.bars.length/2),a=new Engine();for(const b of f.bars.slice(0,split))a.push(copy(b));const restored=new Engine({},copy(a.serialize()));const out=f.bars.slice(split).flatMap(b=>restored.push(copy(b)));assert.deepEqual(out,r.events.filter(x=>x.atIndex>=split).map(x=>x.event));assert.deepEqual(restored.serialize(),r.finalState);});
 check(f.name+': duplicate/out-of-order no mutation',()=>{const e=new Engine();for(const b of f.bars.slice(0,65))e.push(copy(b));const state=copy(e.serialize());for(const b of [f.bars[0],f.bars[Math.min(64,f.bars.length-1)]])assert.deepEqual(e.push(copy(b)),[]);assert.deepEqual(e.serialize(),state);});
}
check('natural nonzero S1 both sides',()=>{for(const name of ['S1-short-native','S1-long-native']){const r=scenarios.find(x=>x.name===name);assert.equal(r.counts.ENTRY,1);assert.equal(r.counts.TP3,1);assert.equal(r.events.find(x=>x.event.type==='ENTRY').event.setup,'S1');}});
check('natural nonzero S2 both sides',()=>{for(const name of ['S2-long-native','S2-short-native']){const r=scenarios.find(x=>x.name===name);assert.equal(r.counts.ENTRY,1);assert.equal(r.events.find(x=>x.event.type==='ENTRY').event.setup,'S2');}});
check('closed false breakout produces real stop',()=>{const r=scenarios.find(x=>x.name==='closed-breakout-then-failure');assert.equal(r.counts.ENTRY,1);assert.equal(r.counts.STOP,1);});
check('natural EARLY15 emitted',()=>assert.ok(scenarios.find(x=>x.name==='early15-native').counts.BREAKOUT_15>0));
// Scanner uses the exact native module. Only API/Telegram are in-memory stubs;
// sync() does not persist. No saveState(), tick(), configure(), network or delivery invoked.
const scannerCases=[];
function mockScanner(responses,now){const calls=[],eligible=[];const scanner=new Scanner({dir:'/not-writable',bybit:{candles:async(...args)=>{calls.push(copy(args));const next=responses.shift();if(next instanceof Error)throw next;return copy(next);}},telegram:{eligible:e=>{eligible.push(copy(e));return true;},enabled:true},now:()=>now});return {scanner,calls,eligible};}
const pair={symbol:'SYNTHETICUSDT',tickSize:.001},response=bars=>({bars,serverTime:bars.at(-1).t+D+2000});
async function scannerCase(name,fn){try{scannerCases.push({name,...await fn()});}catch(e){scannerCases.push({name,harnessError:e.stack});}}
await scannerCase('native cold warmup suppresses historical signals',async()=>{const m=mockScanner([response(s1)],s1.at(-1).t+D+2000);await m.scanner.sync(pair,5);assert.equal(m.scanner.state.events.length,0);assert.equal(m.scanner.state.outbox.length,0);return {pass:true,engineIdx:m.scanner.engines.get(pair.symbol+':5').idx,events:[]};});
await scannerCase('native incremental live ENTRY matches Engine',async()=>{let now=s1[67].t+D+2000;const responses=[response(s1.slice(0,68)),response([s1[68]])];const m=mockScanner(responses,now);m.scanner.now=()=>now;await m.scanner.sync(pair,5);now=s1[68].t+D+4000;await m.scanner.sync(pair,5);const entries=m.scanner.state.events.filter(x=>x.type==='ENTRY');assert.equal(entries.length,1);assert.equal(m.scanner.state.outbox.length,1);return {pass:true,calls:m.calls,events:m.scanner.state.events,outbox:m.scanner.state.outbox};});
await scannerCase('R1 empty cold then retry',async()=>{const m=mockScanner([{serverTime:T+100*D,bars:[]},response(s1.slice(0,30))],T+100*D);let error;try{await m.scanner.sync(pair,5);}catch(e){error=e.message;}const retained=m.scanner.engines.has(pair.symbol+':5');await m.scanner.sync(pair,5);return {finding:retained&&m.calls[1][2]?.start===D,error,retainedAfterFailure:retained,calls:m.calls,engineIdx:m.scanner.engines.get(pair.symbol+':5').idx};});
await scannerCase('R1 malformed cold prefix then retry leaks warmup notification',async()=>{const bad=copy(s1.slice(0,68));bad[67].h=bad[67].c-1;const healthy=s1.slice(0,69);let now=healthy.at(-1).t+D+2000;const m=mockScanner([response(bad),response(healthy)],now);m.scanner.now=()=>now;let error;try{await m.scanner.sync(pair,5);}catch(e){error=e.message;}const retainedIdx=m.scanner.engines.get(pair.symbol+':5')?.idx;now+=5000;await m.scanner.sync(pair,5);/* R1 regression: observe legacy vulnerability; expected leak is not a passing requirement. */return {finding:m.scanner.state.outbox.length>0,error,retainedIdx,calls:m.calls,events:m.scanner.state.events,outbox:m.scanner.state.outbox};});
await scannerCase('native gap deletes warm state before future bar push',async()=>{const bars=s1.slice(0,30);let now=T+100*D;const m=mockScanner([response(bars),response([s1[31]])],now);m.scanner.now=()=>now;await m.scanner.sync(pair,5);now+=2*D;let error;try{await m.scanner.sync(pair,5);}catch(e){error=e.message;}return {pass:!m.scanner.engines.has(pair.symbol+':5'),error,calls:m.calls,events:m.scanner.state.events};});
// Exact normalizeKlines function extracted as source text: external proxy imports
// are intentionally NOT imported. Its hash is recorded; not full network integration.
const networkSource=readFileSync(new URL('./source/network.mjs',import.meta.url),'utf8');
const normalizeSource=networkSource.slice(networkSource.indexOf('export function normalizeKlines'));
const {normalizeKlines}=await import('data:text/javascript;base64,'+Buffer.from(normalizeSource).toString('base64'));
const nrow=b=>[b.t,b.o,b.h,b.l,b.c,1].map(String),one=nrow(s1[10]),conflict=[...one];conflict[4]=String(Number(one[4])+.05);
const normAB=normalizeKlines([one,conflict],5,T+100*D),normBA=normalizeKlines([conflict,one],5,T+100*D);
const zero={t:T,o:0,h:1,l:-1,c:0,tf:5},eZero=new Engine();let zeroError=null;try{eZero.push(zero);}catch(e){zeroError=e.message;}
const robust={normalizeSourceSHA256:sha(normalizeSource),conflictingDuplicate:{input:[one,conflict],AB:normAB,BA:normBA,orderDependent:JSON.stringify(normAB)!==JSON.stringify(normBA)},identicalDuplicateCount:normalizeKlines([one,one],5,T+100*D).length,nonpositiveOHLC:{normalized:normalizeKlines([nrow(zero)],5,T+100*D),engineAccepted:eZero.idx===0,error:zeroError},engineGap:{note:'Engine is not the continuity boundary; Scanner is tested above'}};
const eGap=new Engine();eGap.push(s1[0]);eGap.push(s1[2]);robust.engineGap.accepted=eGap.idx===1;
const result={schema:1,baseline:'a7de024b30f7219cda60c5ac96776b9814f8867b',config:DEFAULTS,fixturePolicy:'purpose-built synthetic geometry, no engine state seeding or threshold tuning; not market statistics or author-rule oracle',checks,scannerCases,robust,scenarios,fixtures};
console.log(JSON.stringify(result,null,2));
if(checks.some(c=>!c.pass)||scannerCases.some(c=>c.harnessError||c.pass===false))process.exitCode=1;
