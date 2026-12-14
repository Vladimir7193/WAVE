// Research-only stateful ablations. No network or market runner.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {END} from './input-adapter.mjs';
export const hash=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
export const VARIANTS=Object.freeze(['B0','B+L','B+ATR+L','B+NET+L','B+ATR+NET+L','N0']);
const dir=new URL('.',import.meta.url),copy=x=>structuredClone(x);
export function sources(){
 const b0=readFileSync(new URL('b0-engine.mjs',dir),'utf8'),n0=readFileSync(new URL('pr7-engine.mjs',dir),'utf8');
 if(hash(b0)!=='6db2b12c6a9d1a3ff7bb91f5685449ae0ff13857f8c7d2025cd373046f56ecd5')throw Error('B0 pin mismatch');
 const blob=createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${Buffer.byteLength(n0)}\0`),Buffer.from(n0)])).digest('hex');
 if(blob!=='4e1c5c8a7a598b11f8aab1918c0fc82fb26c574b')throw Error('PR7 pin mismatch');
 // Preserve actual PR7 NET gate semantics; remove only ATR readiness for NET-only.
 const noATR=n0.replaceAll('this.atr!==null&&b.tf===','b.tf===');
 if((n0.match(/this\.atr!==null&&b\.tf===/g)||[]).length!==3)throw Error('readiness patch drift');
 let atr=b0.replaceAll('if(b.tf===5&&','if(this.atr!==null&&b.tf===5&&').replace('if(b.tf===15&&','if(this.atr!==null&&b.tf===15&&');
 if((atr.match(/this\.atr!==null&&b\.tf===/g)||[]).length!==3)throw Error('ATR patch drift');
 return {'B0':b0,'B+L':b0,'B+ATR+L':atr,'B+NET+L':noATR,'B+ATR+NET+L':n0,'N0':n0};
}
export async function loadVariants(){
 const source=sources(),modules={};
 for(const name of VARIANTS){const path=new URL('generated-'+name.replaceAll('+','-')+'.mjs',dir);writeFileSync(path,source[name]);modules[name]=await import(pathToFileURL(path.pathname).href+'?sha='+hash(source[name]));}
 return {source,modules};
}
export const configFor=name=>name.includes('NET')?{feeBps:6,slippageBps:3,minNetRR:1}:{};
export class Trajectory {
 constructor(name,module,{config={},state,symbol='BTCUSDT',tf=5,syntheticOverrides=false}={}){
  if(!VARIANTS.includes(name)||![5,15].includes(tf))throw Error('variant/timeframe');
  if(Object.keys(config).length&&!syntheticOverrides)throw Error('Frozen defaults; test overrides need explicit synthetic flag');
  this.name=name;this.module=module;this.symbol=symbol;this.tf=tf;
  this.config={...configFor(name),...config};this.engine=new module.Engine(this.config,state?.engine);
  // Persist unknown provenance through every roundtrip. Older checkpoints did
  // not save this list; infer only unknown structures absent from known origins.
  const restored=[this.engine.active,this.engine.candidate,this.engine.early].filter(Boolean);
  this.legacyUnknown=state?.legacyUnknown?copy(state.legacyUnknown):restored.filter(s=>
   !state?.metadata?.origins || !Object.hasOwn(state.metadata.origins,
    hash({symbol:this.symbol,tf:this.tf,setup:s.setup,dir:s.dir,points:s.points})))
   .map(s=>hash({setup:s.setup,dir:s.dir,points:s.points}));
  this.meta=state?.metadata?copy(state.metadata):{revision:0,configHistory:[{revision:0,config:copy(this.engine.c),origin:'KNOWN_CURRENT_CONFIGURATION'}],origins:{},setups:{},journal:[]};
 }
 id(s){if(!s||this.legacyUnknown.includes(hash({setup:s.setup,dir:s.dir,points:s.points})))return null;const key=hash({symbol:this.symbol,tf:this.tf,setup:s.setup,dir:s.dir,points:s.points});if(!(key in this.meta.origins))this.meta.origins[key]=this.meta.revision;return hash({key,revision:this.meta.origins[key]}).slice(0,32);}
 record(type,s,extra={}){const setupId=this.id(s);if(setupId&&!this.meta.setups[setupId])this.meta.setups[setupId]={setupId,revision:this.meta.revision,structure:copy(s),initialEntry:null,initialSL:null,initialRisk:null};const item={type,setupId,revision:this.meta.revision,...copy(extra)};this.meta.journal.push(item);return item;}
 push(bar){
  if(bar.tf!==this.tf||bar.t>=END||bar.t+bar.tf*60000>END)throw Error('hard TRAIN engine guard');
  const e=this.engine,before=copy({candidate:e.candidate,active:e.active,early:e.early,pivots:e.pivots}),prev=e.bars.at(-1),oldATR=e.atr??0;
  const native=copy(e.push(bar));let candidate=null;
  for(const event of native){
   let s;
   if(event.type==='CANDIDATE'){candidate=this.module.makeCandidate(e.pivots.slice(event.setup==='S2'?-9:-6),event.setup,e.atr??0,e.idx,e.c);s=candidate;}
   else if(event.type==='ENTRY')s=e.active;
   else if(event.type==='INVALIDATED'||event.type==='EXPIRED')s=candidate??before.candidate;
   else if(event.type==='BREAKOUT_15')s=before.early??{setup:'EARLY15',dir:event.dir,points:copy(e.pivots.slice(-3)),armedIdx:e.idx};
   else s=before.active??candidate??before.candidate??before.early;
   const row=this.record(event.type,s,{at:event.time,event});
   if(event.type==='ENTRY'&&row.setupId){
    const m=this.meta.setups[row.setupId];if(m.initialEntry===null){m.initialEntry=s.entry;m.initialSL=s.sl;m.initialRisk=Math.abs(s.entry-s.sl);}
   }
   if(event.type==='CANDIDATE'&&before.candidate&&this.id(before.candidate)!==row.setupId)this.record('SUPERSEDED',before.candidate,{replacementId:row.setupId,at:event.time});
  }
  if(e.candidate&&!e.active&&prev&&!native.some(x=>x.type==='ENTRY')){
   const s=e.candidate,d=s.dir,t=this.module.triggerAt(s,e.idx,e.c),pt=this.module.triggerAt(s,e.idx-1,e.c);
   if(d*(bar.c-t)>(e.atr??0)*e.c.breakoutATR&&d*(prev.c-pt)<=oldATR*e.c.breakoutATR){
    const risk=d*(bar.c-s.sl),reward=d*(s.targets[0]-bar.c),rr=risk>0?reward/risk:-1,rate=((e.c.feeBps??0)+(e.c.slippageBps??0))/10000,netRR=(reward-rate*(bar.c+s.targets[0]))/(risk+rate*(bar.c+s.sl));
    const budgetOK=!e.c.dailyLimit||(e.dayEntries<e.c.maxDayEntries&&e.dayRiskUsed+e.c.riskPct<=e.c.dayRiskBudget+.000001);
    this.record('CROSS_REJECTED',s,{at:bar.t+bar.tf*60000,reasons:[...(!(risk>(bar.tickSize??0))?['RISK_TOO_SMALL']:[]),...(reward<=0?['NO_REWARD']:[]),...(rr<e.c.minRR?['MIN_RR']:[]),...(netRR<(e.c.minNetRR??-Infinity)?['MIN_NET_RR']:[]),...(!budgetOK?['DAILY_BUDGET']:[]),...(e.atr===null&&['B+ATR+L','B+ATR+NET+L','N0'].includes(this.name)?['ATR_NOT_READY']:[])],risk,reward,rr,netRR});
   }
  }
  return native; // Added metadata never changes native events/state.
 }
 revise(config){
  // Synthetic restore/revision fixture only; market experiment has no revisions.
  this.engine.c=this.module.validateConfig(config);this.config=copy(config);this.meta.revision++;this.meta.configHistory.push({revision:this.meta.revision,config:copy(this.engine.c),origin:'EXPLICIT_REVISION'});
 }
 serialize(){return copy({engine:this.engine.serialize(),metadata:this.meta,legacyUnknown:this.legacyUnknown});}
}
export async function sixTrajectories({tf=5,...options}={}){const {modules}=await loadVariants();return Object.fromEntries(VARIANTS.map(n=>[n,new Trajectory(n,modules[n],{tf,...options})]));}
