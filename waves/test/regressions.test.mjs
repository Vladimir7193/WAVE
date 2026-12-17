import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {Engine} from '../src/engine.mjs';
import {Scanner} from '../src/scanner.mjs';
import {Telegram} from '../src/telegram.mjs';
import {normalizeKlines} from '../src/network.mjs';
const bar=(t,c=10,tf=5)=>({t,o:c,h:c+1,l:c-1,c,tf});
const temp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'wave-regression-'));
const disabled={enabled:false,eligible:()=>false};
const tg=()=>new Telegram({TG_ENABLED:'true',TG_BOT_TOKEN:'123:fake_token',TG_CHAT_ID:'-100123'});
test('daily counters use ENTRY close date at UTC midnight',()=>{
 const e=new Engine();e.push(bar(Date.UTC(2026,11,16,23,50)));e.dayEntries=3;e.dayRiskUsed=1.5;
 e.push(bar(Date.UTC(2026,11,16,23,55)));
 assert.equal(e.day,'2026-12-17');assert.equal(e.dayEntries,0);assert.equal(e.dayRiskUsed,0);
});
test('invalid timeframe rejected before mutating engine',()=>{
 for(const tf of [undefined,0,1,NaN]){const e=new Engine(),before=JSON.stringify(e.serialize());assert.throws(()=>e.push({...bar(300000),tf}));assert.equal(JSON.stringify(e.serialize()),before);}
});
test('no zero-ATR fallback pivots during ATR seed',()=>{
 const e=new Engine({left:1,right:1,atrLen:14,swingATR:.6});
 [bar(0),{...bar(300000),h:15},bar(600000)].forEach(b=>e.push(b));assert.equal(e.atr,null);assert.equal(e.pivots.length,0);
});
test('EARLY15 cannot break out before ATR ready',()=>{
 const e=new Engine({left:40,right:40,atrLen:14,breakoutATR:0});e.push(bar(0,109,15));
 e.early={setup:'EARLY15',dir:1,points:[],armedIdx:0,level:110,invalid:100};
 assert.deepEqual(e.push(bar(900000,112,15)),[]);
});
test('normalization rejects malformed OHLC/negative volume/conflicting duplicates',()=>{
 const valid=['300000','10','11','9','10','1'];
 for(const x of [[...valid.slice(0,2),'8',...valid.slice(3)],[...valid.slice(0,5),'-1']])assert.throws(()=>normalizeKlines([x],5,902000));
 assert.throws(()=>normalizeKlines([valid,[...valid.slice(0,4),'10.5','1']],5,902000));
 assert.throws(()=>normalizeKlines([valid],1,902000));
});
test('configuration revisions survive edits/restart and exports identify missing legacy revisions',()=>{
 const dir=temp();try{const s=new Scanner({dir,bybit:{},telegram:disabled,now:()=>100});
 const first=structuredClone(s.state.config);s.configure({right:2});
 assert.deepEqual(s.state.configHistory['1'].config,first);assert.equal(s.state.configHistory['2'].config.right,2);
 s.state.events.push({revision:0});const data=s.exportData();assert.deepEqual(data.missingConfigRevisions,[0]);assert.equal(data.configHistory['1'].config.right,3);
 const restored=new Scanner({dir,bybit:{},telegram:disabled,state:JSON.parse(fs.readFileSync(path.join(dir,'state.json')))});assert.deepEqual(restored.state.configHistory,s.state.configHistory);
 }finally{fs.rmSync(dir,{recursive:true});}
});
test('legacy ruleset resets series and pending queue but preserves events',()=>{
 const dir=temp();try{const state={version:1,revision:7,config:{},series:{},events:[{revision:6}],outbox:[{status:'pending'}],logs:[],universe:[],universeAt:0};
 const s=new Scanner({dir,bybit:{},telegram:disabled,state});assert.equal(s.state.outbox[0].status,'cancelled-upgrade');assert.equal(s.state.events.length,1);assert.equal(s.state.configHistory['7'].origin,'legacy-current');assert.deepEqual(s.exportData().missingConfigRevisions,[6]);
 }finally{fs.rmSync(dir,{recursive:true});}
});
test('Telegram expiry is based on signal age, not queue creation',async()=>{
 const t=tg(),now=1800000000000;let calls=0;t.deliver=async()=>{calls++;return 1;};
 const item={event:{time:now-120001},createdAt:now,status:'pending',nextAt:now,attempts:0};await t.drain({outbox:[item]},()=>{},now);assert.equal(calls,0);assert.equal(item.status,'expired');
});
test('Telegram missing/future signal time fails closed; exactly 120s is allowed',async()=>{
 for(const [time,expected]of [[undefined,'expired'],[1800000000001,'expired'],[1800000000000-120000,'sent']]){const t=tg(),now=1800000000000;t.deliver=async()=>1;const item={event:{time},createdAt:now,status:'pending',nextAt:now,attempts:0};await t.drain({outbox:[item]},()=>{},now);assert.equal(item.status,expected);}
});
test('Telegram signal age uses exchange-adjusted clock without shifting retry scheduling',async()=>{
 const t=tg(),now=1800000000000,signalNow=now+180000;t.deliver=async()=>1;
 const item={event:{time:signalNow-10000},createdAt:now,status:'pending',nextAt:now,attempts:0};await t.drain({outbox:[item]},()=>{},now,signalNow);assert.equal(item.status,'sent');assert.equal(item.sentAt,now);
});
