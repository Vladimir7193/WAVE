import https from 'node:https';
import {HttpsProxyAgent} from 'https-proxy-agent';
import {SocksProxyAgent} from 'socks-proxy-agent';
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function proxyAgent(value){if(!value)return undefined;let u;try{u=new URL(value);}catch{throw Error('Некорректный URL прокси');}if(['socks:','socks4:','socks4a:','socks5:','socks5h:'].includes(u.protocol))return new SocksProxyAgent(u);if(['http:','https:'].includes(u.protocol))return new HttpsProxyAgent(u);throw Error('Поддерживаются HTTP(S) и SOCKS прокси');}
export function jsonRequest(url,{agent,method='GET',body,timeout=15000}={}){
 return new Promise((resolve,reject)=>{let settled=false,timer;const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve(value);};
 const data=body?JSON.stringify(body):null;const req=https.request(url,{method,agent,headers:{'User-Agent':'BybitWaveScanner/1.0','Accept':'application/json',...(data?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(data)}:{})}},res=>{
 let chunks=[],size=0;res.on('error',()=>finish(Error('Сеть: ответ API оборван')));res.on('aborted',()=>finish(Error('Сеть: ответ API оборван')));res.on('close',()=>{if(!res.complete)finish(Error('Сеть: неполный ответ API'));});
 res.on('data',c=>{size+=c.length;if(size>12*1024*1024){finish(Error('Слишком большой ответ'));res.destroy();req.destroy();}else chunks.push(c);});res.on('end',()=>{
 if(settled)return;let j;try{j=JSON.parse(Buffer.concat(chunks));}catch{finish(Object.assign(Error('API HTTP '+res.statusCode+' (не JSON)'),{status:res.statusCode}));return;}
 if(res.statusCode>=400){finish(Object.assign(Error('API HTTP '+res.statusCode),{status:res.statusCode,retryAfter:Number(j.parameters?.retry_after)||0}));return;}finish(null,j);});});
 timer=setTimeout(()=>{finish(Error('Сеть: timeout API'));req.destroy();},timeout);req.on('error',()=>finish(Error('Сеть: запрос не выполнен (DNS/TLS/timeout/прокси)')));if(data)req.write(data);req.end();});
}
export class Bybit {
 constructor({base='https://api.bybit.com',proxy,pace=120}={}){const u=new URL(base);if(u.protocol!=='https:'||!['api.bybit.com','api.bytick.com','api.bybit.eu','api.bybit.nl','api.bybit-tr.com','api.bybit.kz','api.bybit.ae'].includes(u.hostname)||u.port||u.pathname!=='/'||u.username||u.password)throw Error('Недопустимый BYBIT_BASE');this.base=u.origin;this.agent=proxyAgent(proxy);this.pace=pace;this.tail=Promise.resolve();this.pauseUntil=0;}
 async get(path,params){const work=async()=>{await sleep(Math.max(this.pace,this.pauseUntil-Date.now()));try{const j=await jsonRequest(this.base+path+'?'+new URLSearchParams(params),{agent:this.agent});if(j.retCode!==0){if(j.retCode===10006)this.pauseUntil=Date.now()+60000;throw Error('Bybit retCode '+j.retCode);}if(!Number.isFinite(Number(j.time)))throw Error('Нет времени Bybit');return j;}catch(e){if(e.status===403)this.pauseUntil=Date.now()+600000;else if(e.status===429)this.pauseUntil=Date.now()+60000;throw e;}};const r=this.tail.then(work);this.tail=r.catch(()=>{});return r;}
 async universe(top=100){let cursor='',instruments=[];const seen=new Set();do{const j=await this.get('/v5/market/instruments-info',{category:'linear',status:'Trading',limit:'1000',...(cursor?{cursor}:{})});instruments.push(...j.result.list);cursor=j.result.nextPageCursor||'';if(seen.has(cursor)&&cursor)throw Error('Повтор курсора Bybit');seen.add(cursor);}while(cursor);const tick=await this.get('/v5/market/tickers',{category:'linear'}),map=new Map(instruments.filter(x=>x.status==='Trading'&&x.contractType==='LinearPerpetual'&&x.quoteCoin==='USDT'&&x.settleCoin==='USDT'&&!x.isPreListing).map(x=>[x.symbol,x]));return tick.result.list.filter(x=>map.has(x.symbol)&&Number(x.turnover24h)>0).sort((a,b)=>Number(b.turnover24h)-Number(a.turnover24h)||a.symbol.localeCompare(b.symbol)).slice(0,top).map((x,i)=>({symbol:x.symbol,rank:i+1,turnover:Number(x.turnover24h),tickSize:Number(map.get(x.symbol).priceFilter.tickSize)}));}
 async candles(symbol,tf,{start,end,limit=1000,asOf}={}){const j=await this.get('/v5/market/kline',{category:'linear',symbol,interval:String(tf),limit:String(limit),...(start?{start:String(start)}:{}),...(end?{end:String(end)}:{})});return {serverTime:Number(j.time),bars:normalizeKlines(j.result.list,tf,asOf===undefined?Number(j.time):Math.min(Number(j.time),asOf))};}
}
export function normalizeKlines(list,tf,serverTime){
 if(![5,15].includes(tf)||!Number.isFinite(serverTime)||!Array.isArray(list))throw Error('Некорректный ответ свечей / таймфрейм');
 const step=tf*60000,map=new Map();
 for(const x of list){
  if(!Array.isArray(x)||x.length<6||x.slice(0,6).some(v=>v===null||v===''||typeof v==='boolean'))throw Error('Некорректная строка свечи');
  const [t,o,h,l,c,v]=x.map(Number);
  if(![t,o,h,l,c,v].every(Number.isFinite)||!Number.isSafeInteger(t)||t<0||t%step!==0||l<=0||l>h||o<l||o>h||c<l||c>h||v<0)throw Error('Некорректная OHLCV / время свечи');
  if(t+step+2000>serverTime)continue;
  const b={t,o,h,l,c,v,tf},old=map.get(t);
  if(old&&['o','h','l','c','v'].some(k=>old[k]!==b[k]))throw Error('Конфликтующие дубли свечи');
  map.set(t,b);
 }
 return [...map.values()].sort((a,b)=>a.t-b.t);
}
