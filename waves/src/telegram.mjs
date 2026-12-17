import {NOTIFICATION_MAX_AGE_MS} from './policy.mjs';
import {jsonRequest,proxyAgent} from './network.mjs';
export class Telegram {
 constructor(env=process.env){this.enabled=env.TG_ENABLED==='true';this.token=env.TG_BOT_TOKEN||'';this.chat=env.TG_CHAT_ID||'';this.types=new Set((env.TG_EVENTS||'ENTRY,BREAKOUT_15').split(',').map(x=>x.trim()));this.agent=proxyAgent(env.TG_PROXY);if(this.enabled&&(!/^\d+:[\w-]+$/.test(this.token)||!/^(-?\d+|@[\w_]+)$/.test(this.chat)))throw Error('Заполните TG_BOT_TOKEN / TG_CHAT_ID в .env или отключите TG_ENABLED');this.busy=false;this.lastError=null;}
 eligible(e){return this.enabled&&this.types.has(e.type);}
 async deliver(item){const e=item.event;const text=[`Bybit · ${e.symbol} · ${e.tf}m`,`${e.setup} ${e.dir===1?'LONG':'SHORT'} · ${e.type}`,`Закрытие UTC: ${new Date(e.time).toISOString()}`,`Цена закрытия: ${e.price}`,e.sl?`SL-ориентир: ${e.sl}`:'',e.targets?`TP-ориентиры: ${e.targets.join(' / ')}`:'',e.rr?`R/R до TP1: ${e.rr.toFixed(2)}`:'',e.type==='BREAKOUT_15'?'Гипотеза развития 3-й, не подтверждённая третья волна.':'Геометрический сетап, не рекомендация и не исполненная сделка.',`https://www.bybit.com/trade/usdt/${e.symbol}`,`ID: ${e.id}`].filter(Boolean).join('\n');let j;try{j=await jsonRequest(`https://api.telegram.org/bot${this.token}/sendMessage`,{agent:this.agent,method:'POST',body:{chat_id:this.chat,text,link_preview_options:{is_disabled:true}}});}catch(e){throw Object.assign(Error(e.status?'Telegram HTTP '+e.status:'Telegram: сеть/прокси недоступны'),{retryAfter:e.retryAfter,status:e.status});}if(!j.ok)throw Error('Telegram API отклонил сообщение');return j.result.message_id;}
 async drain(state,persist,now=Date.now(),signalNow=now){
  if(this.busy||!this.enabled)return;this.busy=true;try{const item=state.outbox.find(x=>x.status==='pending'&&x.nextAt<=now);if(!item)return;
   const age=signalNow-item.event?.time;if(!Number.isFinite(age)||age<0||age>NOTIFICATION_MAX_AGE_MS){item.status='expired';persist();return;}
   try{const id=await this.deliver(item);item.status='sent';item.messageId=id;item.sentAt=now;this.lastError=null;}catch(e){item.attempts++;item.nextAt=now+Math.max((e.retryAfter||0)*1000,Math.min(300000,2000*2**Math.min(item.attempts,7)));item.error=e.message;this.lastError=e.message;if(e.status===400||e.status===401||e.status===403||item.attempts>=10)item.status='failed';}persist();
  }finally{this.busy=false;}
 }
}
