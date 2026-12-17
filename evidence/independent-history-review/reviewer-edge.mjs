import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {loadHistory,requiredBars} from './src/history.mjs';
import {Bybit} from './src/network.mjs';import {validateConfig} from './src/engine.mjs';import {Scanner} from './src/scanner.mjs';
const step=300000,base=Date.UTC(2026,10,1),cfg=validateConfig({}),N=requiredBars(cfg,5);
const all=Array.from({length:N+3},(_,i)=>({t:base+i*step,o:100,h:101,l:99,c:100,v:1,tf:5}));
for(const offset of [1999,2000,2001]){
 const raw=all.concat({...all.at(-1),t:all.at(-1).t+step});const asOf=all.at(-1).t+step+offset;
 const api=new Bybit();let calls=[];api.get=async(_,o)=>{calls.push(o);return {time:asOf,result:{list:raw.filter(b=>!o.end||b.t<=Number(o.end)).slice(-Number(o.limit)).reverse().map(b=>[b.t,b.o,b.h,b.l,b.c,b.v])}}};
 const r=await loadHistory(api,'X',5,cfg);assert.equal(r.bars.at(-1).t,all.at(offset<2000?-2:-1).t);assert.equal(r.bars.length,N);assert.equal(calls.length,2);assert.equal(Number(calls[1].end),raw.at(-1000).t-1);console.log('PASS inclusive end + raw open-bar filtering at close+'+offset);
}
let calls=0;const api={candles:async(s,tf,o={})=>{calls++;return {serverTime:all.at(-1).t+step+3000,bars:all.filter(b=>o.end===undefined||b.t<=o.end).slice(-(calls===1?4:1000))}}};const r=await loadHistory(api,'X',5,cfg);assert.equal(r.bars.length,N);assert(calls>=3);console.log('PASS short page continues instead of listing inference');
