import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {timingSafeEqual} from 'node:crypto';
import {Bybit} from './src/network.mjs';
import {Telegram} from './src/telegram.mjs';
import {loadState,acquireLock} from './src/store.mjs';
import {Scanner} from './src/scanner.mjs';
const ROOT=path.dirname(fileURLToPath(import.meta.url));
const HOST=process.env.HOST||'127.0.0.1',PORT=Number(process.env.PORT||8787),DIR=path.resolve(process.env.DATA_DIR||path.join(ROOT,'data'));
const USER=process.env.UI_USER||'',PASS=process.env.UI_PASSWORD||'';
if(!['127.0.0.1','::1','localhost'].includes(HOST)&&(!USER||PASS.length<16))throw Error('Внешний HOST требует UI_USER и UI_PASSWORD длиной от 16 символов. Используйте HTTPS reverse proxy.');
if((USER&&!PASS)||(!USER&&PASS))throw Error('Нужны оба UI_USER и UI_PASSWORD');
const release=acquireLock(DIR);let scanner,server,cycle,tg;
try{
 const state=loadState(DIR),bybit=new Bybit({base:process.env.BYBIT_BASE||'https://api.bybit.com',proxy:process.env.BYBIT_PROXY});
 const telegram=new Telegram();scanner=new Scanner({dir:DIR,bybit,telegram,state});
 const allowedHosts=new Set((process.env.UI_ALLOWED_HOSTS||`127.0.0.1:${PORT},localhost:${PORT},[::1]:${PORT}`).split(',').map(x=>x.trim()));
 const files={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8']};
 const equal=(a,b)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};
 server=http.createServer(async(req,res)=>{const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};for(const [k,v]of Object.entries(headers))res.setHeader(k,v);
  const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
  try{
   if(!allowedHosts.has(req.headers.host))return json(403,{error:'Host не разрешён'});
   if(USER){let auth='';try{auth=Buffer.from((req.headers.authorization||'').replace(/^Basic /,''),'base64').toString();}catch{}if(!equal(auth,USER+':'+PASS)){res.setHeader('WWW-Authenticate','Basic realm="Wave Scanner", charset="UTF-8"');return json(401,{error:'Требуется вход'});}}
   const url=new URL(req.url,'http://localhost');
   if(req.method==='POST'&&url.pathname==='/api/config'){
    const origin=req.headers.origin;let host='';try{host=new URL(origin).host;}catch{}if(host!==req.headers.host||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return json(403,{error:'Требуется JSON-запрос из этого интерфейса'});
    let body='';for await(const chunk of req){body+=chunk;if(body.length>10000)return json(413,{error:'Слишком большой запрос'});}try{scanner.configure(JSON.parse(body));return json(200,{ok:true});}catch(e){return json(400,{error:e.message});}
   }
   if(req.method!=='GET')return json(405,{error:'Метод запрещён'});
   if(url.pathname==='/api/state')return json(200,scanner.overview());
   if(url.pathname==='/api/chart'){const key=(url.searchParams.get('symbol')||'')+':'+url.searchParams.get('tf'),e=scanner.engines.get(key);return e?json(200,e.snapshot()):json(404,{error:'История ещё не загружена'});}
   if(url.pathname==='/api/export'){res.setHeader('Content-Disposition','attachment; filename="wave-events.json"');return json(200,{version:2,exportedAt:Date.now(),config:scanner.state.config,configHistory:scanner.state.configHistory,events:scanner.state.events});}
   if(url.pathname==='/api/health')return json(scanner.error?503:200,{ok:!scanner.error,lastCycle:scanner.lastCycle,error:scanner.error});
   const f=files[url.pathname];if(!f)return json(404,{error:'Не найдено'});res.writeHead(200,{'Content-Type':f[1]});res.end(fs.readFileSync(path.join(ROOT,'public',f[0])));
  }catch{if(!res.headersSent)json(500,{error:'Внутренняя ошибка'});else res.end();}
 });server.requestTimeout=15000;server.headersTimeout=10000;server.on('error',()=>{console.error('Не удалось открыть локальный сервер: проверьте HOST/PORT');release();process.exit(1);});
 server.listen(PORT,HOST,()=>{console.log(`Wave Scanner: http://${HOST}:${PORT} · Telegram ${telegram.enabled?'включён':'выключен'}`);if(process.env.WORKER_DISABLED!=='true')scanner.tick();});
 cycle=setInterval(()=>{if(process.env.WORKER_DISABLED!=='true')scanner.tick();},30000);
 tg=setInterval(()=>telegram.drain(scanner.state,()=>scanner.persist()).catch(()=>{console.error('Ошибка записи Telegram-очереди');}),1500);
}catch(e){release();console.error(e.message);process.exit(1);}
async function shutdown(){clearInterval(cycle);clearInterval(tg);scanner.stopping=true;server.close();let waited=0;while((scanner.busy||scanner.telegram.busy)&&waited<20000){await new Promise(r=>setTimeout(r,100));waited+=100;}try{scanner.persist();}finally{release();process.exit(0);}}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
process.on('uncaughtException',()=>{console.error('Критическая ошибка: worker остановлен; данные последнего checkpoint сохранены');release();process.exit(1);});
