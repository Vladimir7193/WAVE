// SYNTHETIC ENGINEERING TEST ONLY; no requests or market data.
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {pathToFileURL} from 'node:url';
const source=path.resolve(process.argv[2]||'waves');
const {Scanner}=await import(pathToFileURL(path.join(source,'src/scanner.mjs')));
const {Engine}=await import(pathToFileURL(path.join(source,'src/engine.mjs')));
const {loadState}=await import(pathToFileURL(path.join(source,'src/store.mjs')));
function fixture(n){let seed=12345,price=100;const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/2**32;};return {bars:Array.from({length:n},(_,i)=>{const o=price;price=Math.max(10,price+(random()-.5)*3);return {t:1700000100000+i*300000,tf:5,o,h:Math.max(o,price)+random(),l:Math.min(o,price)-random(),c:price,v:100};})};}
const bars=fixture(4000).bars,pair={symbol:'SYNTHETIC',tickSize:.01},disabled={enabled:false,eligible:()=>false};
let visible=bars.slice(0,1700),now=visible.at(-1).t+302000;
const bybit={candles:async(_s,_tf,{start=0}={})=>({serverTime:now,bars:visible.filter(b=>b.t>=start)})};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wave-audit-'));
try{
 const scanner=new Scanner({dir,bybit,telegram:disabled,now:()=>now});
 await scanner.sync(pair,5);
 const reference=new Engine();const warmEvents=visible.flatMap(b=>reference.push({...b,tickSize:.01}));
 assert(warmEvents.length>0);assert.equal(scanner.state.events.length,0);assert.deepEqual(scanner.engines.get('SYNTHETIC:5').serialize(),reference.serialize());
 console.log('PASS cold historical path reaches exact Engine state but suppresses ALL warmup journal events');
 scanner.persist();const restart=new Scanner({dir,bybit,telegram:disabled,state:loadState(dir),now:()=>now});
 visible=bars.slice(0,2500);now=visible.at(-1).t+302000;
 const expected=bars.slice(1700,2500).flatMap(b=>reference.push({...b,tickSize:.01}));
 await scanner.sync(pair,5);await restart.sync(pair,5);
 assert.deepEqual(scanner.state.events.map(({symbol,tf,revision,observedAt,id,delivery,...e})=>e),expected);
 assert.deepEqual(scanner.state.events,restart.state.events);assert.deepEqual(scanner.engines.get('SYNTHETIC:5').serialize(),reference.serialize());
 console.log('PASS warm catchup journals exact newly visible Engine events; restart equals continuous state/events');
 const frozen=JSON.stringify(scanner.state.events),n=scanner.state.events.length;
 visible=bars;now=visible.at(-1).t+302000;await scanner.sync(pair,5);
 assert.equal(JSON.stringify(scanner.state.events.slice(0,n)),frozen);assert.equal(scanner.state.outbox.length,0);
 console.log('PASS future suffix leaves previously recorded events byte-identical; Telegram disabled');
 const missing=new Scanner({dir,bybit:{candles:async()=>({serverTime:now,bars:[bars[0],bars[2]]})},telegram:disabled,now:()=>now});
 await assert.rejects(missing.sync(pair,5),/Пропуск/);assert(!missing.engines.has('SYNTHETIC:5'));
 console.log('PASS historical candle gap fails closed and deletes partial Engine');
 console.log('LIMITATION: fabricated 4000-bar fixture, NOT missing 200 market candles, NOT performance evidence');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
