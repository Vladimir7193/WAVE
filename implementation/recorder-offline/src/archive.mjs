import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
export const clone=value=>structuredClone(value);
export function canonical(value){
 const sorted=v=>{if(v===null||typeof v==='string'||typeof v==='boolean')return v;if(typeof v==='number'){if(!Number.isFinite(v))throw Error('NONFINITE_JSON');return v;}if(Array.isArray(v))return v.map(sorted);if(typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype)return Object.fromEntries(Object.keys(v).sort().map(k=>{if(v[k]===undefined)throw Error('UNDEFINED_JSON');return [k,sorted(v[k])];}));throw Error('NOT_JSON');};
 return JSON.stringify(sorted(value));
}
export const digest=value=>createHash('sha256').update(canonical(value)).digest('hex');
const bytesHash=bytes=>createHash('sha256').update(bytes).digest('hex');
const syncDir=dir=>{const fd=fs.openSync(dir,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}};
export function inspectArchive(dir){
 const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
 const raw=fs.readFileSync(path.join(dir,'ledger.jsonl'),'utf8');
 if(raw&&!raw.endsWith('\n'))throw Error('TORN_TAIL_MANUAL_RECOVERY_REQUIRED');
 let hash=null,seq=0;const records=[];
 for(const line of raw.split('\n').filter(Boolean)){
  const r=JSON.parse(line),{record_hash,...body}=r;
  if(r.seq!==++seq||r.previous_record_hash!==hash||r.run_id!==manifest.run_id||digest(body)!==record_hash)throw Error('LEDGER_INTEGRITY_FAILURE');
  hash=record_hash;records.push(r);
  for(const ref of r.blob_refs){if(!/^[a-f0-9]{64}$/.test(ref))throw Error('INVALID_BLOB_REF');const bytes=fs.readFileSync(path.join(dir,'blobs',ref));if(bytesHash(bytes)!==ref)throw Error('BLOB_INTEGRITY_FAILURE');}
 }
 return {manifest,records,seq,hash};
}
export class Archive {
 constructor({dir,identity,now=()=>Date.now(),fault=()=>{}}){
  this.dir=dir;this.now=now;this.fault=fault;this.failed=false;this.closed=false;this.fd=null;this.lock=null;
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  this.lock=fs.openSync(path.join(dir,'writer.lock'),'wx',0o600);fs.writeFileSync(this.lock,String(process.pid));fs.fsyncSync(this.lock);
  try{
   fs.mkdirSync(path.join(dir,'blobs'),{mode:0o700,recursive:true});
   const file=path.join(dir,'manifest.json');
   if(!fs.existsSync(file)){
    if(fs.readdirSync(dir).some(x=>!['writer.lock','blobs'].includes(x))||fs.readdirSync(path.join(dir,'blobs')).length)throw Error('NONEMPTY_NEW_ARCHIVE');
    const fd=fs.openSync(file,'wx',0o600);try{fs.writeFileSync(fd,canonical(identity)+'\n');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
    const ledger=fs.openSync(path.join(dir,'ledger.jsonl'),'wx',0o600);fs.fsyncSync(ledger);fs.closeSync(ledger);syncDir(dir);
   }
   const verified=inspectArchive(dir);
   if(canonical(verified.manifest)!==canonical(identity))throw Error('IDENTITY_MISMATCH');
   this.identity=clone(identity);this.records=verified.records;this.seq=verified.seq;this.hash=verified.hash;
   this.fd=fs.openSync(path.join(dir,'ledger.jsonl'),'a',0o600);
  }catch(e){this.close();throw e;}
 }
 assertOpen(){if(this.closed||this.failed)throw Error('ARCHIVE_STOPPED');}
 blob(value){
  this.assertOpen();const bytes=Buffer.from(canonical(value)),hash=bytesHash(bytes),file=path.join(this.dir,'blobs',hash);
  try{
   if(fs.existsSync(file)){if(bytesHash(fs.readFileSync(file))!==hash)throw Error('BLOB_CONFLICT');return hash;}
   const fd=fs.openSync(file,'wx',0o600);try{fs.writeFileSync(fd,bytes);this.fault('blob-before-fsync');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}syncDir(path.dirname(file));return hash;
  }catch(e){this.failed=true;throw e;}
 }
 readBlob(ref){if(!/^[a-f0-9]{64}$/.test(ref))throw Error('INVALID_BLOB_REF');const b=fs.readFileSync(path.join(this.dir,'blobs',ref));if(bytesHash(b)!==ref)throw Error('BLOB_INTEGRITY_FAILURE');return JSON.parse(b);}
 append(type,data,{blob_refs=[],context={}}={}){
  this.assertOpen();
  try{
   const body={schema_version:1,run_id:this.identity.run_id,seq:this.seq+1,previous_record_hash:this.hash,record_type:type,record_id:`${this.identity.run_id}:${this.seq+1}`,recorded_at_utc_ms:this.now(),clock_domain:'host-wall',source_revision:this.identity.source_revision,config_hash:this.identity.config_hash,context:clone(context),data:clone(data),blob_refs:[...blob_refs]};
   const r={...body,record_hash:digest(body)};const bytes=Buffer.from(canonical(r)+'\n');
   this.fault('append-before-write',r);fs.writeFileSync(this.fd,bytes);this.fault('append-after-write',r);fs.fsyncSync(this.fd);this.fault('append-after-fsync',r);
   this.records.push(r);this.seq=r.seq;this.hash=r.record_hash;return clone(r);
  }catch(e){this.failed=true;throw e;}
 }
 checkpoint(state){const ref=this.blob(state);return this.append('CHECKPOINT',{state_ref:ref,boundary_seq:this.seq,boundary_hash:this.hash},{blob_refs:[ref]});}
 close(){if(this.closed)return;this.closed=true;if(this.fd!==null)fs.closeSync(this.fd);if(this.lock!==null){fs.closeSync(this.lock);fs.unlinkSync(path.join(this.dir,'writer.lock'));this.lock=null;}}
}
