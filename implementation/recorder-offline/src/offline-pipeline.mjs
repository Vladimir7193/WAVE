// Synthetic fixture harness ONLY. No HTTP, proxy, timer, server or delivery imports.
import {Engine} from '../baseline/engine.mjs';
import {normalizeKlines} from '../baseline/normalize.mjs';
import {Scanner} from './scanner-offline.mjs';
import {canonical,clone,digest} from './archive.mjs';

export function rowAudit(list,tf,serverTime){
 const step=tf*60000,last=new Map(),rows=[];
 for(let i=0;i<list.length;i++){
  const x=list[i],numbers=x.map(Number),[t,o,h,l,c,v]=numbers;
  const reasons=[];
  if(![t,o,h,l,c,v].every(Number.isFinite))reasons.push('NONFINITE');
  if(!(t+step+2000<=serverTime))reasons.push('NOT_CLOSED_ELIGIBLE');
  if(t%step!==0)reasons.push('NOT_ALIGNED');
  const prior=!reasons.length?last.get(t):undefined;
  rows.push({index:i,reasons,eligible:!reasons.length,duplicate_of:prior??null,conflict:prior!==undefined&&canonical(list[prior])!==canonical(x),selected:false});
  if(!reasons.length)last.set(t,i);
 }
 for(const i of last.values())rows[i].selected=true;
 return rows;
}

export class FakePublicTransport {
 constructor({archive,fixtures,now=()=>Date.now(),guard=()=>{}}){this.archive=archive;this.fixtures=fixtures.map(f=>({...f,bytes:Buffer.from(f.bytes)}));this.now=now;this.guard=guard;this.cursor=0;this.pauseUntil=0;}
 async candles(symbol,tf,{start,end,limit=1000}={}){
  this.guard();if(!/^[A-Z0-9]+$/.test(symbol)||![5,15].includes(tf))throw Error('OFFLINE_REQUEST_INVALID');
  const params={category:'linear',symbol,interval:String(tf),limit:String(limit),...(start?{start:String(start)}:{}),...(end?{end:String(end)}:{})};
  const fixture=this.fixtures[this.cursor++];if(!fixture)throw Error('OFFLINE_FIXTURE_EXHAUSTED');
  if(fixture.params&&canonical(params)!==canonical(fixture.params))throw Error('OFFLINE_REQUEST_MISMATCH');
  // Exact bytes are losslessly base64-encoded inside the existing JSON blob format.
  const ref=this.archive.blob({encoding:'base64',bytes:fixture.bytes.toString('base64')});
  const response=this.archive.append('OFFLINE_RAW_RESPONSE',{request:{path:'/v5/market/kline',params},fixture_index:this.cursor-1,raw_ref:ref,raw_length:fixture.bytes.length,complete:true,available_at:this.now(),source:'SYNTHETIC_FIXTURE_NOT_HTTP'},{blob_refs:[ref]});
  let j;try{j=JSON.parse(fixture.bytes);}catch{this.archive.append('OFFLINE_PARSE_FAILURE',{response_id:response.record_id,reason:'NOT_JSON'});throw Error('OFFLINE_NOT_JSON');}
  if(j.retCode!==0||!Number.isFinite(Number(j.time))||!Array.isArray(j.result?.list)||!j.result.list.every(Array.isArray)){
   this.archive.append('OFFLINE_PARSE_FAILURE',{response_id:response.record_id,reason:'UNSUPPORTED_FIXTURE_SCHEMA'});throw Error('OFFLINE_UNSUPPORTED_FIXTURE_SCHEMA');
  }
  const serverTime=Number(j.time),bars=normalizeKlines(j.result.list,tf,serverTime),rows=rowAudit(j.result.list,tf,serverTime);
  this.archive.append('OFFLINE_NORMALIZED',{response_id:response.record_id,serverTime,rows,bars});return {serverTime,bars};
 }
 // Universe selection/control reconciliation is intentionally not implemented in this stage.
 async universe(){throw Error('OFFLINE_UNIVERSE_NOT_IMPLEMENTED');}
}

export class OfflinePipeline {
 constructor({archive,fixtures,dir,state,now=()=>Date.now()}){
  this.archive=archive;this.failed=false;this.now=now;this.epochs=new Map();this.current=null;
  const guard=()=>{if(this.failed)throw Error('OFFLINE_PIPELINE_STOPPED');archive.assertOpen();};this.guard=guard;
  this.transport=new FakePublicTransport({archive,fixtures,now,guard});
  const engineFactory=(config,state,key)=>{
   guard();const engine=new Engine(config,state),push=engine.push.bind(engine),epoch=(this.epochs.get(key)??0)+1;this.epochs.set(key,epoch);
   archive.append('OFFLINE_ENGINE_CREATED',{key,epoch,adopted:!!state,state_hash:digest(engine.serialize())});
   Object.defineProperty(engine,'push',{enumerable:false,value:bar=>{
    guard();const begin=archive.append('OFFLINE_SCANNER_PUSH_BEGIN',{key,epoch,bar:clone(bar),cold:this.current?.cold??null,pre_hash:digest(engine.serialize())});
    try{const events=push(bar);archive.append('OFFLINE_SCANNER_PUSH_COMMIT',{begin_id:begin.record_id,key,epoch,bar_t:bar.t,cold:this.current?.cold??null,post_hash:digest(engine.serialize()),events:clone(events)});return events;}catch(error){this.failed=true;throw error;}
   }});return engine;
  };
  // Disabled object, no sender/drain/token; eligible is only a deterministic local predicate.
  const telegram={enabled:false,eligible:()=>false};
  this.scanner=new Scanner({dir,bybit:this.transport,telegram,state:clone(state),now,engineFactory});
  const nativeRecord=this.scanner.record.bind(this.scanner);
  this.scanner.record=(event,symbol,tf,serverTime)=>{
   guard();const begin=archive.append('OFFLINE_SCANNER_RECORD_BEGIN',{event:clone(event),symbol,tf,serverTime,observed_at:now()});
   try{
    const before=this.scanner.state.events.map(e=>e.id);nativeRecord(event,symbol,tf,serverTime);
    const emitted=this.scanner.state.events.find(e=>!before.includes(e.id));
    archive.append('OFFLINE_SCANNER_RECORD_RESULT',{begin_id:begin.record_id,outcome:emitted?'RECORDED':'DUPLICATE_SUPPRESSED',native_event:emitted?clone(emitted):null});
   }catch(error){this.failed=true;throw error;}
  };
 }
 async sync(pair,tf){
  this.guard();if(this.current)throw Error('OFFLINE_CONCURRENT_SYNC');const key=pair.symbol+':'+tf;this.current={key,cold:!this.scanner.engines.has(key)};
  try{
   this.archive.append('OFFLINE_SYNC_BEGIN',clone(this.current));await this.scanner.sync(pair,tf);
   this.archive.append('OFFLINE_SYNC_END',{key,status:'COMPLETE',state_hash:digest(this.scanner.engines.get(key)?.serialize()??null)});
  }catch(error){this.failed=true;try{this.archive.append('OFFLINE_SYNC_END',{key,status:'FAILED_UNKNOWN'});}catch{}throw error;}finally{this.current=null;}
 }
}

export function frozenCoverage(records,{key,tf,start,end,watermark,universeKnown=false}){
 if(![5,15].includes(tf)||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||!Number.isSafeInteger(watermark)||start>end||start%(tf*60000)||end%(tf*60000)||(end-start)/(tf*60000)>10000)throw Error('INVALID_FROZEN_WINDOW');
 const relevant=records.filter(r=>r.data.key===key),created=relevant.filter(r=>r.record_type==='OFFLINE_ENGINE_CREATED');
 // Deliberately conservative: adopted state, reset/recreation, failed/unfinished sync => UNKNOWN.
 const begins=relevant.filter(r=>r.record_type==='OFFLINE_SYNC_BEGIN').length,ends=relevant.filter(r=>r.record_type==='OFFLINE_SYNC_END');
 const unknown=!universeKnown||created.length!==1||created.some(r=>r.data.adopted)||ends.length!==begins||ends.some(r=>r.data.status!=='COMPLETE');
 const commits=relevant.filter(r=>r.record_type==='OFFLINE_SCANNER_PUSH_COMMIT'),byTime=new Map(commits.map(r=>[r.data.bar_t,r.data]));
 const cells=[];for(let t=start;t<=end;t+=tf*60000){const hit=byTime.get(t);cells.push({t,status:t+tf*60000+2000>watermark?'NOT_YET_ELIGIBLE':unknown?'UNKNOWN':hit?(hit.cold?'WARMUP_COMMITTED':'FORWARD_COMMITTED'):'MISSING'});}
 const eligible=cells.filter(c=>c.status!=='NOT_YET_ELIGIBLE'),committed=eligible.filter(c=>c.status.endsWith('_COMMITTED')).length;
 return {scope:'SYNTHETIC_SCANNER_PUSH_LAYER_ONLY',key,watermark,universeKnown,status:unknown?'UNKNOWN':eligible.length===0?'NO_ELIGIBLE_CELLS':committed===eligible.length?'COMPLETE_WINDOW':'INCOMPLETE_WINDOW',eligible:eligible.length,committed,cells};
}
