import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {Archive,inspectArchive,canonical,digest} from '../src/archive.mjs';
import {Engine,validateConfig} from '../baseline/engine.mjs';
import {Scanner as StockScanner} from '../baseline/scanner.mjs';
import {normalizeKlines} from '../baseline/normalize.mjs';
import {OfflinePipeline,FakePublicTransport,frozenCoverage,rowAudit} from '../src/offline-pipeline.mjs';
const pair={symbol:'SYNTHUSDT',tickSize:0.01};
const state=()=>({version:1,revision:1,config:validateConfig({}),universe:[],universeAt:0,series:{},events:[],outbox:[],logs:[]});
const raw=(list,time)=>Buffer.from(' { "retCode": 0, "time": '+time+', "result": { "list": '+JSON.stringify(list)+' } }\n');
const row=(t,p=100)=>[String(t),String(p),String(p+2),String(p-2),String(p+1),'3.00000000000000001'];
function setup(fixtures,now=()=>9000000){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wave-pipeline-'));const archive=new Archive({dir:path.join(dir,'archive'),identity:{run_id:'synthetic-stage2',source_revision:'offline-fixture-scanner',config_hash:digest(validateConfig({}))},now});const pipeline=new OfflinePipeline({archive,fixtures,dir,state:state(),now});return {dir,archive,pipeline,close(){archive.close();fs.rmSync(dir,{recursive:true,force:true});}};}
function nativeView(scanner){return {state:scanner.state,engines:[...scanner.engines].map(([k,e])=>[k,e.serialize()]),health:[...scanner.health],clockOffset:scanner.clockOffset};}

test('allocation-only Scanner adapter is reproducible and normalization is byte-pinned',()=>{
 const scanner=fs.readFileSync(new URL('../baseline/scanner.mjs',import.meta.url),'utf8');let expected=scanner;
 const edits=[["from './engine.mjs'","from '../baseline/engine.mjs'"],["from './store.mjs'","from '../baseline/store.mjs'"],["now=()=>Date.now(),top=100}","now=()=>Date.now(),top=100,engineFactory=(config,state)=>new Engine(config,state)}"],["this.dir=dir;","this.engineFactory=engineFactory;this.dir=dir;"],["new Engine(this.state.config,s)","this.engineFactory(this.state.config,s,k)"],["eng=new Engine(this.state.config);","eng=this.engineFactory(this.state.config,undefined,key);"]];
 for(const [old,value] of edits){assert.equal(expected.split(old).length,2);expected=expected.replace(old,value);}
 assert.equal(fs.readFileSync(new URL('../src/scanner-offline.mjs',import.meta.url),'utf8'),'// GENERATED allocation-only adapter; see tools/generate-scanner-offline.py. Offline harness only.\n'+expected);
 assert.equal(createHash('sha256').update(scanner).digest('hex'),'e7b6216bc262cf04f0667fb2f227bf483956ec13e3b43242eff962ed26c0f956');
 assert.match(normalizeKlines.toString(),/map.set\(t,\{t,o,h,l,c,v,tf\}\)/);
});

test('raw exact bytes precede parse; last eligible duplicate wins without OHLC tightening',async()=>{
 const step=300000,time=20*step+2000;
 const rows=[row(2*step),row(step),row(step),row(step,105),row(3*step),['900001','1','2','0','1','1'],['1200000','bad','2','0','1','1'],row(20*step)];
 const s=setup([{bytes:raw(rows,time)}],()=>time);try{
  const got=await s.pipeline.transport.candles(pair.symbol,5);assert.deepEqual(got,{serverTime:time,bars:normalizeKlines(rows,5,time)});
  const records=s.archive.records,rr=records.find(r=>r.record_type==='OFFLINE_RAW_RESPONSE'),nr=records.find(r=>r.record_type==='OFFLINE_NORMALIZED');
  assert.ok(rr.seq<nr.seq);assert.deepEqual(Buffer.from(s.archive.readBlob(rr.data.raw_ref).bytes,'base64'),raw(rows,time));
  const audit=nr.data.rows;assert.equal(audit.length,rows.length);assert.equal(audit[2].duplicate_of,1);assert.equal(audit[2].conflict,false);assert.equal(audit[3].conflict,true);assert.equal(audit[3].selected,true);assert.equal(audit[1].selected,false);assert.ok(audit[5].reasons.includes('NOT_ALIGNED'));assert.ok(audit[6].reasons.includes('NONFINITE'));assert.ok(audit[7].reasons.includes('NOT_CLOSED_ELIGIBLE'));
  const odd=[['0','10','2','0','1','1']];assert.equal(normalizeKlines(odd,5,time).length,1);assert.equal(rowAudit(odd,5,time)[0].eligible,true);
 }finally{s.close();}
});

test('real Scanner cold/catchup/scheduler skip match stock state/events/health at both TFs',async()=>{
 for(const tf of [5,15])for(let seed=1;seed<=4;seed++){
  const step=tf*60000;let now=401*step+2000;
  const rows=Array.from({length:400},(_,i)=>row(i*step,100+Math.sin((i+seed)/8)*20+Math.sin(i/31)*40));
  const more=Array.from({length:25},(_,i)=>row((400+i)*step,100+Math.sin((400+i+seed)/8)*20+Math.sin((400+i)/31)*40));
  const fixtures=[{bytes:raw([...rows].reverse(),now)},{bytes:raw([...more].reverse(),425*step+2000)}];
  const s=setup(fixtures,()=>now);let cursor=0;const stock=new StockScanner({dir:s.dir,state:state(),now:()=>now,telegram:{enabled:false,eligible:()=>false},bybit:{async candles(){const j=JSON.parse(fixtures[cursor++].bytes);return {serverTime:Number(j.time),bars:normalizeKlines(j.result.list,tf,Number(j.time))};}}});
  try{
   await stock.sync(pair,tf);await s.pipeline.sync(pair,tf);assert.deepEqual(nativeView(s.pipeline.scanner),nativeView(stock));
   const commits=s.archive.records.filter(r=>r.record_type==='OFFLINE_SCANNER_PUSH_COMMIT');assert.equal(commits.length,400);assert.ok(commits.every(r=>r.data.cold));assert.equal(s.archive.records.filter(r=>r.record_type==='OFFLINE_SCANNER_RECORD_BEGIN').length,0);
   // Same fixed causal tape through direct Engine gives full per-push states/events.
   const oracle=new Engine(validateConfig({}));let index=0;
   for(const b of normalizeKlines(rows,tf,now)){const events=oracle.push({...b,tickSize:pair.tickSize});assert.deepEqual(events,commits[index].data.events);assert.equal(digest(oracle.serialize()),commits[index++].data.post_hash);}
   await stock.sync(pair,tf);await s.pipeline.sync(pair,tf);assert.equal(cursor,1);assert.equal(s.pipeline.transport.cursor,1);assert.deepEqual(nativeView(s.pipeline.scanner),nativeView(stock));
   now=425*step+2000;await stock.sync(pair,tf);await s.pipeline.sync(pair,tf);assert.deepEqual(nativeView(s.pipeline.scanner),nativeView(stock));
   const coverage=frozenCoverage(s.archive.records,{key:pair.symbol+':'+tf,tf,start:0,end:424*step,watermark:now,universeKnown:true});assert.equal(coverage.status,'COMPLETE_WINDOW');assert.equal(coverage.committed,425);
   const missing=frozenCoverage(s.archive.records,{key:pair.symbol+':'+tf,tf,start:0,end:425*step,watermark:now+step,universeKnown:true});assert.equal(missing.status,'INCOMPLETE_WINDOW');assert.equal(missing.cells.at(-1).status,'MISSING');
   assert.equal(frozenCoverage(s.archive.records,{key:pair.symbol+':'+tf,tf,start:0,end:425*step,watermark:now}).status,'UNKNOWN');
   assert.equal(inspectArchive(path.join(s.dir,'archive')).seq,s.archive.seq);
  }finally{s.close();}
 }
});

test('actual Scanner.record freshness boundaries and duplicate return are archived',()=>{
 const time=1000000,s=setup([],()=>time);try{
  for(const [i,age] of [0,120000,120001,-1].entries()){
   const event={type:'ENTRY',setup:'S1',time:time-age,pivotTime:i,dir:1};s.pipeline.scanner.record(event,pair.symbol,5,time);s.pipeline.scanner.record(event,pair.symbol,5,time);
  }
  const results=s.archive.records.filter(r=>r.record_type==='OFFLINE_SCANNER_RECORD_RESULT').map(r=>r.data);
  assert.deepEqual(results.map(r=>r.outcome),['RECORDED','DUPLICATE_SUPPRESSED','RECORDED','DUPLICATE_SUPPRESSED','RECORDED','DUPLICATE_SUPPRESSED','RECORDED','DUPLICATE_SUPPRESSED']);
  assert.deepEqual(results.filter(r=>r.native_event).map(r=>r.native_event.delivery),['live','live','catchup-no-notification','catchup-no-notification']);assert.equal(s.pipeline.scanner.state.outbox.length,0);
 }finally{s.close();}
});

test('malformed JSON captured before failure; no subsequent pipeline processing',async()=>{
 const s=setup([{bytes:Buffer.from('{not json\n')},{bytes:raw([row(0)],9000000)}]);try{
  await assert.rejects(s.pipeline.sync(pair,5),/OFFLINE_NOT_JSON/);assert.equal(s.archive.records.filter(r=>r.record_type==='OFFLINE_RAW_RESPONSE').length,1);assert.equal(s.archive.records.filter(r=>r.record_type==='OFFLINE_PARSE_FAILURE').length,1);await assert.rejects(s.pipeline.sync(pair,5),/STOPPED/);assert.equal(s.pipeline.transport.cursor,1);
  assert.equal(frozenCoverage(s.archive.records,{key:'SYNTHUSDT:5',tf:5,start:0,end:0,watermark:9000000,universeKnown:true}).status,'UNKNOWN');
 }finally{s.close();}
});

test('Scanner gap deletes native series exactly as stock; coverage fails UNKNOWN and stops',async()=>{
 const step=300000;let now=3*step+2000;const fixtures=[{bytes:raw([row(0),row(step)],now)},{bytes:raw([row(3*step)],6*step+2000)}];const s=setup(fixtures,()=>now);try{
  await s.pipeline.sync(pair,5);now=6*step+2000;await assert.rejects(s.pipeline.sync(pair,5),/Пропуск/);assert.equal(s.pipeline.scanner.engines.has('SYNTHUSDT:5'),false);assert.equal(s.pipeline.failed,true);assert.equal(frozenCoverage(s.archive.records,{key:'SYNTHUSDT:5',tf:5,start:0,end:step,watermark:now,universeKnown:true}).status,'UNKNOWN');
 }finally{s.close();}
});

test('frozen eligibility boundary is inclusive +2000 and missing universe cannot report complete',()=>{
 const s=setup([]);try{
  const args={key:'SYNTHUSDT:5',tf:5,start:0,end:0,watermark:301999,universeKnown:true};assert.equal(frozenCoverage(s.archive.records,args).cells[0].status,'NOT_YET_ELIGIBLE');assert.equal(frozenCoverage(s.archive.records,{...args,watermark:302000}).cells[0].status,'UNKNOWN');assert.throws(()=>frozenCoverage([],{...args,end:300000*10001}),/INVALID/);
 }finally{s.close();}
});
