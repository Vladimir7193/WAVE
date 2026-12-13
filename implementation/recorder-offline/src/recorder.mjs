import {Engine,capturePush,validateConfig} from './engine.mjs';
import {canonical,clone,digest} from './archive.mjs';

export const BASELINE_ENGINE_SHA256='6db2b12c6a9d1a3ff7bb91f5685449ae0ff13857f8c7d2025cd373046f56ecd5';
// Offline-only prototype. No transport, server, timers, env/config loaders or delivery.
export class Recorder {
 constructor({archive,config={},now=()=>Date.now()}){
  this.archive=archive;this.config=validateConfig(config);this.now=now;this.series=new Map();this.stopped=false;
  if(archive.identity.source_revision!==BASELINE_ENGINE_SHA256)throw Error('SOURCE_PIN_MISMATCH');
  if(digest(this.config)!==archive.identity.config_hash)throw Error('CONFIG_HASH_MISMATCH');
  this.restore();
 }
 state(){return {config:clone(this.config),series:Object.fromEntries([...this.series].map(([key,s])=>[key,{epoch:s.epoch,next:s.next,state:clone(s.engine.serialize()),sidecar:clone(s.sidecar)}]))};}
 install(state){
  if(canonical(state.config)!==canonical(this.config))throw Error('CHECKPOINT_CONFIG_MISMATCH');
  this.series=new Map(Object.entries(state.series).map(([key,s])=>[key,{epoch:s.epoch,next:s.next,engine:new Engine(this.config,s.state),sidecar:clone(s.sidecar)}]));
 }
 restore(){
  let start=0;const rs=this.archive.records;
  for(let i=rs.length-1;i>=0;i--)if(rs[i].record_type==='CHECKPOINT'){this.install(this.archive.readBlob(rs[i].data.state_ref));start=i+1;break;}
  const pending=new Map();
  for(const r of rs.slice(start)){
   if(r.record_type==='SERIES_START'){if(this.series.has(r.data.key))throw Error('DUPLICATE_SERIES_START');this.series.set(r.data.key,this.unpack(r.data));}
   else if(r.record_type==='SERIES_RESET'){this.series.set(r.data.key,this.unpack(r.data));}
   else if(r.record_type==='TRANSITION_BEGIN'){if(pending.has(r.data.transition_id))throw Error('DUPLICATE_BEGIN');pending.set(r.data.transition_id,r);}
   else if(r.record_type==='TRANSITION_COMMIT'){
    const begin=pending.get(r.data.transition_id);if(!begin)throw Error('COMMIT_WITHOUT_BEGIN');
    const calculated=this.calculate(begin.data);
    if(canonical(calculated)!==canonical(r.data.result))throw Error('RECOVERY_DIFFERENTIAL_MISMATCH');
    pending.delete(r.data.transition_id);
   }
  }
  if(pending.size>1)throw Error('MULTIPLE_UNRESOLVED_TRANSITIONS');
  for(const begin of pending.values()){
   const result=this.calculate(begin.data);
   this.archive.append('TRANSITION_COMMIT',{transition_id:begin.data.transition_id,result,recovery:{status:'NOT_LIVE_RECOVERED',original_processing_time:null,recovery_at:this.now()}},{context:begin.context});
  }
 }
 unpack(data){return {epoch:data.epoch,next:0,engine:new Engine(this.config,clone(data.state)),sidecar:clone(data.sidecar)};}
 startSeries(key,{epoch=1,state=null}={}){
  this.assertReady();if(this.series.has(key))throw Error('SERIES_EXISTS');
  if(!/^[A-Z0-9]+:(5|15)$/.test(key)||!Number.isSafeInteger(epoch)||epoch<1)throw Error('INVALID_SERIES');
  const engine=new Engine(this.config,state??undefined);const base=`${this.archive.identity.run_id}:${key}:${epoch}:bootstrap`;const data={key,epoch,state:clone(engine.serialize()),sidecar:{candidate:engine.candidate?base+':candidate':null,active:engine.active?base+':active':null,early:engine.early?base+':early':null,pivots:engine.pivots.map((_,i)=>base+':pivot:'+i)}};
  this.archive.append('SERIES_START',data);this.series.set(key,this.unpack(data));
 }
 resetSeries(key,reason){
  this.assertReady();const prior=this.series.get(key);if(!prior)throw Error('UNKNOWN_SERIES');
  if(!['GAP','UNIVERSE_REMOVAL','MANUAL_OFFLINE_RESET'].includes(reason))throw Error('INVALID_RESET_REASON');
  const data={key,epoch:prior.epoch+1,state:clone(new Engine(this.config).serialize()),sidecar:{candidate:null,active:null,early:null,pivots:[]},reason,censored:clone(prior.sidecar),prior_state_hash:digest(prior.engine.serialize())};
  this.archive.append('SERIES_RESET',data);this.series.set(key,this.unpack(data));
 }
 assertReady(){if(this.stopped)throw Error('RECORDER_STOPPED');this.archive.assertOpen();}
 calculate(begin){
  const s=this.series.get(begin.key);if(!s||s.epoch!==begin.epoch||s.next!==begin.index||digest(s.engine.serialize())!==begin.pre_hash||canonical(s.sidecar)!==canonical(begin.pre_sidecar))throw Error('PRESTATE_MISMATCH');
  const {events,trace}=capturePush(s.engine,clone(begin.bar));const links=[],base=begin.transition_id;
  for(const t of trace){
   if(t.type==='EARLY_SET')s.sidecar.early=base+':early';
   if(t.type==='EARLY_CLEAR'){if(s.sidecar.early)links.push({type:'EARLY_TERMINAL',namespace:'EARLY15',idea_id:s.sidecar.early,reason:t.data.reason});s.sidecar.early=null;}
   if(t.type==='CANDIDATE_SET'){
    const old=s.sidecar.candidate;s.sidecar.candidate=base+':candidate';
    if(old)links.push({type:'REPLACED',candidate_id:old,replaced_by:s.sidecar.candidate});
   }
   if(t.type==='EMIT'){
    const e=t.data.event;
    const candidate=s.sidecar.candidate;
    if(e.type==='ENTRY')s.sidecar.active=candidate;
    const idea_id=e.type==='CANDIDATE'||e.type==='ENTRY'||e.type==='INVALIDATED'||e.type==='EXPIRED'?candidate:e.setup==='EARLY15'?s.sidecar.early:s.sidecar.active;
    links.push({type:'EVENT_LINK',event_id:base+':emit:'+t.data.ordinal,payload_hash:digest(e),idea_id,namespace:e.setup==='EARLY15'?'EARLY15':'S1_S2'});
    if(['ENTRY','INVALIDATED','EXPIRED'].includes(e.type))s.sidecar.candidate=null;
   }
   if(t.type==='PIVOT_RESULT'){
    const old=s.sidecar.pivots;const known=new Map(t.data.before.map((p,i)=>[canonical(p),old[i]]));s.sidecar.pivots=t.data.after.map((p,i)=>known.get(canonical(p))??base+':pivot:'+i);
   }
  }
  if(!s.engine.active)s.sidecar.active=null;
  s.next++;
  return {events,trace,links,post_hash:digest(s.engine.serialize()),sidecar:clone(s.sidecar),routing:events.map((event,i)=>({event_id:base+':emit:'+i,native_record_called:!begin.cold,classification:begin.cold?'WARMUP_SUPPRESSED':(begin.serverTime-event.time<=120000&&begin.serverTime>=event.time?'live':'catchup-no-notification'),scanner_observed_at:null,reason:'OFFLINE_ROUTING_MODEL_NOT_SCANNER_INTEGRATION'}))};
 }
 push(key,bar,{cold=false,serverTime,availableAt}={}){
  this.assertReady();const s=this.series.get(key);if(!s)throw Error('UNKNOWN_SERIES');
  if(!Number.isFinite(serverTime)||!Number.isFinite(availableAt)||typeof cold!=='boolean')throw Error('MISSING_INPUT_TIMES');
  // Same OHLC rejection predicate as the pinned native Engine, before durable BEGIN.
  if(![bar.t,bar.o,bar.h,bar.l,bar.c].every(Number.isFinite)||bar.l>bar.h||bar.o>bar.h||bar.o<bar.l||bar.c>bar.h||bar.c<bar.l)throw Error('Некорректная OHLC');
  // Native push also requires a representable UTC date; reject before WAL/state mutation.
  if(s.engine.idx<0||bar.t>s.engine.last)new Date(bar.t).toISOString();
  if(bar.tf!==Number(key.split(':')[1]))throw Error('TF_MISMATCH');
  const begin={key,epoch:s.epoch,index:s.next,transition_id:`${this.archive.identity.run_id}:${key}:${s.epoch}:${s.next}`,bar:clone(bar),cold,serverTime,availableAt,pre_hash:digest(s.engine.serialize()),pre_sidecar:clone(s.sidecar)};
  try{
   this.archive.append('TRANSITION_BEGIN',begin);
   const result=this.calculate(begin);
   this.archive.fault('after-native-push');
   this.archive.append('TRANSITION_COMMIT',{transition_id:begin.transition_id,result,recovery:null});
   return clone(result);
  }catch(e){this.stopped=true;throw e;}
 }
 checkpoint(){this.assertReady();return this.archive.checkpoint(this.state());}
}
