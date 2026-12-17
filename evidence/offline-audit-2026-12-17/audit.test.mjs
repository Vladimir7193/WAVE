import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {Engine,makeCandidate} from '../../waves/src/engine.mjs';
import {Scanner} from '../../waves/src/scanner.mjs';
const step=300000,base=Date.UTC(2026,10,1),bar=(i,c,tf=5)=>({t:base+i*tf*60000,o:c,h:c+.1,l:c-.1,c,v:1,tf,tickSize:.01});
const points=values=>values.map((price,i)=>({price,idx:i*10,t:base+i*10*step,kind:i%2?1:-1}));
const disabled={enabled:false,eligible:()=>false};
function entryEngine(){const e=new Engine({left:40,right:40,atrLen:2,breakoutATR:0,minRR:0});e.push(bar(0,121));e.atr=1;e.bars.at(-1).atr=1;const s=makeCandidate(points([100,110,105,122,114,130]),'S1',1,0);s.a={idx:0,price:120};s.b={idx:1,price:120};e.candidate=s;return e;}
test('prefix causality: future suffixes cannot alter emitted historical events; confirmedAt is available by current close',()=>{
 const config={left:2,right:3,atrLen:5,swingATR:0,maxPatternBars:1500,minRR:0};
 const bars=Array.from({length:2200},(_,i)=>bar(i,100+5*Math.sin(i/11)+2*Math.sin(i/31)));
 const e=new Engine(config),history=[];for(const b of bars){const r=e.push(b);history.push(...structuredClone(r));for(const p of e.pivots)assert(p.confirmedAt<=b.t+step);for(const x of r){assert.equal(x.time,b.t+step);assert(!x.pivotTime||x.pivotTime<=x.time);}}
 const prefix=new Engine(config),events=[];bars.slice(0,1300).forEach(b=>events.push(...prefix.push(b)));assert.deepEqual(events,history.filter(x=>x.time<=bars[1299].t+step));
 const restored=new Engine(config,JSON.parse(JSON.stringify(prefix.serialize())));for(const b of bars.slice(1300))assert.deepEqual(prefix.push(b),restored.push(b));assert.deepEqual(prefix.serialize(),restored.serialize());
});
test('S1 lifecycle: invalidation beats entry, expiry beats entry, daily budget blocks virtual entries',()=>{
 const a=entryEngine();assert.deepEqual(a.push({...bar(1,119),h:131,l:118}).map(x=>x.type),['INVALIDATED']);assert.equal(a.active,null);
 const b=entryEngine();b.c.expireBars=2;b.idx=1;assert.deepEqual(b.push(bar(2,119)).map(x=>x.type),['EXPIRED']);assert.equal(b.active,null);
 const c=entryEngine();c.dayEntries=3;assert.equal(c.push(bar(1,119)).length,0);assert.equal(c.active,null);assert(c.candidate);
});
test('S2 entry is a virtual close marker, not a same-bar executed trade',()=>{
 const e=new Engine({left:40,right:40,atrLen:2,minRR:0,breakoutATR:0});e.push(bar(0,119));e.atr=1;e.bars.at(-1).atr=1;
 const s=makeCandidate(points([100,110,105,122,114,130,120,125,115]),'S2',1,0);s.a={idx:0,price:120};s.b={idx:1,price:120};e.candidate=s;
 const out=e.push({...bar(1,121),h:150,l:116});assert.deepEqual(out.map(x=>x.type),['ENTRY']);assert.equal(e.active.entry,121);assert.deepEqual(e.active.hits,[false,false,false]);
});
test('EARLY15 remains separate: no daily risk charge, active SL/TP or ENTRY event',()=>{
 const e=new Engine({left:40,right:40,atrLen:2,breakoutATR:0});e.push(bar(0,109,15));e.atr=1;e.bars.at(-1).atr=1;e.dayEntries=3;e.dayRiskUsed=1.5;
 e.early={setup:'EARLY15',dir:1,points:points([100,110,105]),level:110,invalid:100,armedIdx:0};const r=e.push(bar(1,111,15));assert.deepEqual(r.map(x=>x.type),['BREAKOUT_15']);assert.equal(e.active,null);assert.equal(e.dayRiskUsed,1.5);assert.equal(r[0].sl,undefined);assert.equal(r[0].targets,undefined);
});
function longBars(){const knots=[[0,110],[100,100],[350,110],[600,105],[850,122],[1100,114],[1350,130],[1499,125]];return Array.from({length:1500},(_,i)=>{let k=0;while(knots[k+1][0]<i)k++;const [a,x]=knots[k],[b,y]=knots[k+1];return bar(i,x+(y-x)*(i-a)/(b-a));});}
test('cold-start history limitation reproduced: one 1000-bar page misses a permitted 1250-bar S1 pattern',async()=>{
 const bars=longBars(),config={left:2,right:3,atrLen:5,swingATR:0,maxPatternBars:1500,expireBars:300};const full=new Engine(config);bars.forEach(b=>full.push(b));assert(full.candidate);assert.equal(full.candidate.setup,'S1');assert.equal(full.candidate.points.at(-1).idx-full.candidate.points[0].idx,1250);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wave-audit-'));try{const calls=[];const s=new Scanner({dir,telegram:disabled,now:()=>bars.at(-1).t+step+3000,bybit:{candles:async(...args)=>{calls.push(args);return {serverTime:bars.at(-1).t+step+3000,bars:bars.slice(-1000)};}}});s.state.config={...s.state.config,...config};await s.sync({symbol:'XUSDT',tickSize:.01},5);assert.equal(calls.length,1);assert.equal(s.engines.get('XUSDT:5').idx,999);assert.equal(s.engines.get('XUSDT:5').candidate,null);assert.equal(s.state.events.length,0);console.log('DIAG: full1500 candidate=S1; cold1000 candidate=null; candles calls=1; full pattern span=1250');}finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('frozen candidate references are not rewritten by later same-kind pivot replacement',()=>{
 const p=points([100,110,105,122,114,130]),s=makeCandidate(p,'S1',1,55);const e=new Engine();e.pivots=p;e.candidate=s;
 const before=structuredClone(s.points);e.pivots[5]={...p[5],price:140,idx:60};assert.deepEqual(e.candidate.points,before);assert.equal(e.candidate.sl,130.1);
});
