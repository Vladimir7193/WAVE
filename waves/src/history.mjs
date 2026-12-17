import {normalizeKlines} from './network.mjs';
export const HISTORY_POLICY='finite-seed-v1';
export const RETRY_MS=60000;
export const requiredBars=(c,tf)=>c.atrLen+c.left+c.right+c.maxPatternBars+c.expireBars+c.tradeTimeout+Math.ceil(1440/tf);
async function within(promise,ms){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('История: превышен лимит времени')),ms);})]);}finally{clearTimeout(timer);}}
// This is a finite reset-seed contract, NOT full-history equivalence.
export async function loadHistory(bybit,symbol,tf,config,{maxPages=12,maxMs=180000,now=()=>Date.now()}={}){
 const required=requiredBars(config,tf),step=tf*60000,started=now(),map=new Map();let asOf,end,earliest=Infinity;
 for(let page=1;page<=maxPages;page++){
  if(now()-started>=maxMs)throw Error('История: превышен лимит времени');
  const result=await within(bybit.candles(symbol,tf,{limit:1000,...(end===undefined?{}:{end,asOf})}),Math.max(1,maxMs-(now()-started)));
  if(now()-started>=maxMs)throw Error('История: превышен лимит времени');
  if(!result||!Number.isFinite(result.serverTime)||!Array.isArray(result.bars)||result.bars.length>1000)throw Error('История: некорректная страница');
  asOf??=result.serverTime;
  if(result.serverTime<asOf)throw Error('История: время сервера пошло назад');
  const bars=normalizeKlines(result.bars.map(b=>{if(!b||b.tf!==tf)throw Error('История: неверный tf');return [b.t,b.o,b.h,b.l,b.c,b.v];}),tf,asOf);
  if(!bars.length)throw Error('История: недостаточно закрытых свечей');
  for(const b of bars){const old=map.get(b.t);if(old&&['o','h','l','c','v'].some(k=>old[k]!==b[k]))throw Error('История: конфликтующие дубли');map.set(b.t,b);}
  const first=bars[0].t;if(first>=earliest)throw Error('История: нет progress');earliest=first;end=first-1;
  const all=[...map.values()].sort((a,b)=>a.t-b.t);
  for(let i=1;i<all.length;i++)if(all[i].t!==all[i-1].t+step)throw Error('История: пропуск свечей');
  const latest=Math.floor((asOf-2000)/step)*step-step;
  if(all.at(-1).t!==latest)throw Error('История: устаревшая последняя свеча');
  if(all.length>=required){const selected=all.slice(-required);return {bars:selected,serverTime:asOf,coverage:{policy:HISTORY_POLICY,status:'ready-limited',fullHistoryEquivalent:false,required,received:required,seed:selected[0].t,last:selected.at(-1).t,asOf,pages:page}};}
 }
 throw Error('История: превышен page cap / недостаточно истории');
}
