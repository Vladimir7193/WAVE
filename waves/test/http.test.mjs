// Offline HTTP smoke test: exchange worker and Telegram are disabled.
import test from 'node:test';import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';import net from 'node:net';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {fileURLToPath} from 'node:url';
test('HTTP export revisions/configure, rejected Host, offline startup/shutdown',async()=>{
 const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wave-http-')),root=fileURLToPath(new URL('..',import.meta.url)),base=`http://127.0.0.1:${port}`;
 const child=spawn(process.execPath,['server.mjs'],{cwd:root,env:{...process.env,HOST:'127.0.0.1',PORT:String(port),DATA_DIR:dir,WORKER_DISABLED:'true',TG_ENABLED:'false',TG_PROXY:'',BYBIT_PROXY:'',UI_USER:'',UI_PASSWORD:'',UI_ALLOWED_HOSTS:`127.0.0.1:${port}`},stdio:['ignore','pipe','pipe']});let logs='';child.stdout.on('data',b=>logs+=b);child.stderr.on('data',b=>logs+=b);
 try{
  let ready=false;for(let i=0;i<100;i++){try{const r=await fetch(base+'/api/health');if(r.ok){ready=true;break;}}catch{}if(child.exitCode!==null)break;await new Promise(r=>setTimeout(r,20));}assert(ready,logs);
  let data=await (await fetch(base+'/api/export')).json();assert.equal(data.version,2);assert.equal(data.configHistory['1'].config.right,3);
  const denied=await fetch(base+'/api/config',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(denied.status,403);
  const update=await fetch(base+'/api/config',{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify({right:2})});assert.equal(update.status,200);
  data=await (await fetch(base+'/api/export')).json();assert.equal(data.revision,2);assert.equal(data.configHistory['1'].config.right,3);assert.equal(data.configHistory['2'].config.right,2);assert.deepEqual(data.missingConfigRevisions,[]);
  const status=await new Promise((resolve,reject)=>{import('node:http').then(({get})=>get(base+'/api/state',{headers:{Host:'evil.example'}},r=>{r.resume();resolve(r.statusCode);}).on('error',reject));});assert.equal(status,403);
 }finally{child.kill('SIGTERM');await new Promise(resolve=>{if(child.exitCode!==null)return resolve();const timer=setTimeout(()=>child.kill('SIGKILL'),3000);child.once('exit',()=>{clearTimeout(timer);resolve();});});fs.rmSync(dir,{recursive:true,force:true});}
});
