// PARTIAL B only: verified-input boundary and closed-bar scheduler, NOT six-variant replay.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
export const START=Date.parse('2025-11-01T00:00:00Z');
export const TRAIN=Date.parse('2025-12-01T00:00:00Z');
export const END=Date.parse('2026-07-08T00:00:00Z');
export const SIGNAL_END=Date.parse('2026-07-07T03:00:00Z');
export const ENGINE_BLOB='4e1c5c8a7a598b11f8aab1918c0fc82fb26c574b';
const hash=(bytes,alg='sha256')=>createHash(alg).update(bytes).digest('hex');
export function verifyEngine(path){
 const b=readFileSync(path),blob=hash(Buffer.concat([Buffer.from(`blob ${b.length}\0`),b]),'sha1');
 if(blob!==ENGINE_BLOB)throw Error('pinned Engine mismatch');
 return {blob,sha256:hash(b)};
}
export async function pinnedEngine(path){verifyEngine(path);return import(pathToFileURL(path).href);}
export function verifyDataGate(root){
 const bytes=readFileSync(root+'/dataset/manifest.json'),m=JSON.parse(bytes),g=JSON.parse(readFileSync(root+'/evidence/independent-gate.json'));
 if(g.status!=='PASS_STRUCTURAL_TRAIN_DATA_GATE'||g.manifest_sha256!==hash(bytes))throw Error('independent gate mismatch');
 if(m.window.start_ms!==START||m.window.evaluation_start_ms!==TRAIN||m.window.end_exclusive_ms!==END||m.signal_close_exclusive_ms!==SIGNAL_END)throw Error('frozen dataset bounds mismatch');
 for(const [name,v]of Object.entries(m.files)){
  if(!/^[a-z0-9.-]+$/.test(name))throw Error('unsafe dataset name');
  const b=readFileSync(root+'/dataset/'+name);
  if(b.length!==v.bytes||hash(b)!==v.sha256)throw Error('dataset hash mismatch');
 }
 return Object.freeze({datasetId:m.dataset_id,manifestSha256:hash(bytes),fundingScheduleCertified:false});
}
export function readNumericCSV(path){
 const lines=gunzipSync(readFileSync(path)).toString('utf8').trimEnd().split('\n'),header=lines.shift().split(',');
 const rows=lines.map(line=>line.split(','));
 for(const row of rows)if(row.length!==header.length||row.some(x=>!/^[-+]?\d+(?:\.\d+)?$/.test(x)||!Number.isFinite(Number(x))))throw Error('noncanonical numeric CSV');
 return {header,rows}; // Keep original decimal strings; conversion occurs only at Engine boundary.
}
export function engineBar(row,tf){
 if(![5,15].includes(tf)||row.length!==(tf===5?7:8))throw Error('row width or timeframe');
 const [t,o,h,l,c]=row.slice(0,5).map(Number),duration=tf*60000;
 if(![t,o,h,l,c].every(Number.isFinite)||!Number.isSafeInteger(t)||t<START||t>=END||t%duration||t+duration>END)throw Error('bar outside frozen closed grid');
 if(!(0<l&&l<=Math.min(o,c)&&Math.max(o,c)<=h))throw Error('invalid OHLC');
 if(tf===15&&Number(row[7])!==t+duration+2000)throw Error('15m knownAt mismatch');
 return Object.freeze({t,o,h,l,c,tf}); // No invented historical instrument/tick constraints.
}
export function schedule(rows5,rows15){
 const result=[];
 for(const [rows,tf]of [[rows5,5],[rows15,15]]){
  let previous=null;
  for(const row of rows){const bar=engineBar(row,tf);
   if(previous!==null&&bar.t!==previous+tf*60000)throw Error('gap/duplicate/reversal');
   previous=bar.t;result.push(Object.freeze({bar,signalClose:bar.t+tf*60000,availableAt:bar.t+tf*60000+2000,decisionAt:bar.t+tf*60000+2100}));
  }
 }
 const five=new Map(result.filter(x=>x.bar.tf===5).map(x=>[x.bar.t,x.bar]));
 for(const item of result.filter(x=>x.bar.tf===15))for(let k=0;k<3;k++)if(!five.has(item.bar.t+k*300000))throw Error('missing 15m constituent');
 return result.sort((a,b)=>a.signalClose-b.signalClose||a.bar.tf-b.bar.tf);
}
export function evaluableSignal(close){return Number.isSafeInteger(close)&&TRAIN<=close&&close<SIGNAL_END;}
export function strictFillIndex(close,bars){
 if(!Number.isSafeInteger(close))throw Error('invalid signal close');
 const decision=close+2100;
 return bars.findIndex(bar=>bar.t>decision&&bar.t<END);
}
export function runSynthetic(scheduleItems,engines){
 // No state resets on TRAIN boundary. Caller must never use this as a completed C/report runner.
 const out=[];
 for(const item of scheduleItems){
  if(item.bar.t>=END||item.signalClose>END)throw Error('hard TRAIN engine guard');
  const events=engines[item.bar.tf].push(item.bar);
  for(const event of events)out.push({event,evaluationEligible:item.bar.tf===5&&evaluableSignal(event.time)});
 }
 return out;
}
