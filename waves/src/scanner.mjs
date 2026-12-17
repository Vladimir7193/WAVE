import {RULESET_VERSION,NOTIFICATION_MAX_AGE_MS} from './policy.mjs';
import {Engine,validateConfig} from './engine.mjs';
import {saveState} from './store.mjs';
import {createHash} from 'node:crypto';
export class Scanner {
 constructor({dir,bybit,telegram,state,now=()=>Date.now(),top=100}){this.dir=dir;this.bybit=bybit;this.telegram=telegram;this.now=now;this.top=top;this.state=state||{version:1,revision:1,config:validateConfig({}),universe:[],universeAt:0,series:{},events:[],outbox:[],logs:[]};this.state.config=validateConfig(this.state.config);
 this.state.configHistory??={};
 if(!this.state.configHistory[this.state.revision])this.archiveConfig(state?'legacy-current':'initial');
 if(state&&this.state.rulesetVersion!==RULESET_VERSION){this.state.series={};this.state.outbox.forEach(x=>{if(x.status==='pending')x.status='cancelled-upgrade';});this.state.revision++;this.archiveConfig('upgrade');this.log('Обновлены правила движка: принудительный прогрев; старые ожидающие уведомления отменены.');}
 this.state.rulesetVersion=RULESET_VERSION;
 this.engines=new Map(Object.entries(this.state.series).map(([k,s])=>[k,new Engine(this.state.config,s)]));this.health=new Map();this.busy=false;this.stopping=false;this.lastCycle=null;this.error=null;this.clockOffset=0;this.refreshWarning=null;}
 archiveConfig(origin){const config=structuredClone(this.state.config);const hash=createHash('sha256').update(JSON.stringify(config)).digest('hex');this.state.configHistory[this.state.revision]={config,hash,recordedAt:this.now(),origin,rulesetVersion:origin==='legacy-current'?null:RULESET_VERSION};}
 exportData(){return {version:2,exportedAt:this.now(),rulesetVersion:RULESET_VERSION,revision:this.state.revision,config:structuredClone(this.state.config),configHistory:structuredClone(this.state.configHistory),missingConfigRevisions:[...new Set(this.state.events.map(e=>e.revision).filter(r=>!this.state.configHistory[r]))],events:structuredClone(this.state.events),limitations:['Журнал ограничен 5000 событиями; не полный backtest','Нет полного OHLCV, исполнения, комиссий и портфельного PnL','Неизвестные старые ревизии не восстанавливаются из текущей конфигурации']};}
 log(message){this.state.logs.push({time:this.now(),message});this.state.logs=this.state.logs.slice(-300);}
 persist(){this.state.series=Object.fromEntries([...this.engines].map(([k,e])=>[k,e.serialize()]));saveState(this.dir,this.state);}
 configure(config){if(this.busy)throw Error('Сканирование выполняется: повторите сохранение через несколько секунд');const c=validateConfig(config);this.state.config=c;this.state.revision++;this.archiveConfig('configure');this.engines.clear();this.health.clear();this.state.outbox.forEach(x=>{if(x.status==='pending')x.status='cancelled-config';});this.log('Правила изменены. Новый прогрев без исторических уведомлений.');this.persist();}
 record(event,symbol,tf,serverTime){const e={...event,symbol,tf,revision:this.state.revision,rulesetVersion:RULESET_VERSION,configHash:this.state.configHistory[this.state.revision].hash,observedAt:this.now()};e.id=createHash('sha256').update([e.revision,symbol,tf,e.type,e.setup,e.time,e.pivotTime].join('|')).digest('hex').slice(0,24);if(this.state.events.some(x=>x.id===e.id))return;
 const fresh=serverTime-e.time<=NOTIFICATION_MAX_AGE_MS&&serverTime>=e.time;e.delivery=fresh?'live':'catchup-no-notification';this.state.events.push(e);this.state.events=this.state.events.slice(-5000);
 if(fresh&&this.telegram.eligible(e)){this.state.outbox.push({id:e.id,event:e,status:'pending',attempts:0,createdAt:this.now(),nextAt:this.now()});}
 this.state.outbox=this.state.outbox.filter(x=>x.status==='pending'||this.now()-(x.sentAt??x.createdAt)<7*86400000).slice(-5000);
 }
 async sync(pair,tf){const key=pair.symbol+':'+tf,step=tf*60000;let eng=this.engines.get(key);const cold=!eng;let result;
 if(cold){result=await this.bybit.candles(pair.symbol,tf);eng=new Engine(this.state.config);this.engines.set(key,eng);}
 else {if(eng.last+2*step+3000>this.now()+this.clockOffset)return;result=await this.bybit.candles(pair.symbol,tf,{start:eng.last+step,end:Math.min(eng.last+1000*step,this.now()+this.clockOffset)});}
 this.clockOffset=result.serverTime-this.now();if(Math.abs(this.clockOffset)>60000)this.log('Часы хоста отличаются от Bybit >60с; используется время сервера биржи');
 // Bounded forward pagination. A very long outage is intentionally re-warmed, not replay-alerted.
 let pages=0,seenTime=eng.last;
 while(true){for(const bar of result.bars){if(eng.idx>=0&&bar.t<=eng.last)continue;if(eng.idx>=0&&bar.t!==eng.last+step){this.engines.delete(key);throw Error('Пропуск свечей: безопасный повторный прогрев на следующем цикле');}const events=eng.push({...bar,tickSize:pair.tickSize});if(!cold)events.forEach(e=>this.record(e,pair.symbol,tf,result.serverTime));}
  if(cold||eng.last+2*step+2000>result.serverTime||result.bars.length===0)break;
  if(++pages>=10){this.engines.delete(key);throw Error('Простой >10000 свечей: следующий цикл выполнит прогрев');}
  if(eng.last===seenTime)throw Error('Bybit не вернул следующую свечу');seenTime=eng.last;result=await this.bybit.candles(pair.symbol,tf,{start:eng.last+step,end:Math.min(eng.last+1000*step,result.serverTime)});
 }
 if(!eng.bars.length)throw Error('Нет закрытых свечей');
 const lag=result.serverTime-(eng.last+step);this.health.set(key,{updatedAt:this.now(),lag,error:lag>step+30000?'Устаревшие данные биржи':null,warmup:cold});
 }
 async tick(){if(this.busy||this.stopping)return;this.busy=true;try{
  if(!this.state.universe.length||this.now()-this.state.universeAt>=3600000){try{const pairs=await this.bybit.universe(this.top);if(!pairs.length)throw Error('Пустой список активных инструментов');this.state.universe=pairs;this.state.universeAt=this.now();const valid=new Set(pairs.flatMap(p=>[p.symbol+':5',p.symbol+':15']));for(const k of this.engines.keys())if(!valid.has(k))this.engines.delete(k);this.log('Обновлён список: '+pairs.length+' USDT perpetual по turnover24h');this.refreshWarning=null;}catch(e){this.refreshWarning='Список рынка не обновлён: '+e.message;if(!this.state.universe.length)throw e;this.log(this.refreshWarning+'; продолжаю с последним сохранённым списком');}}
  for(const p of this.state.universe){if(this.stopping)break;for(const tf of [5,15]){if(this.stopping)break;if(this.bybit.pauseUntil>this.now()){this.error='Bybit: пауза после HTTP403/429 или retCode10006';break;}try{await this.sync(p,tf);}catch(e){this.health.set(p.symbol+':'+tf,{error:e.message,updatedAt:this.now()});this.log(p.symbol+' '+tf+'m: '+e.message);}}if(this.bybit.pauseUntil>this.now())break;}
  this.lastCycle=this.now();if(!(this.bybit.pauseUntil>this.now())){const bad=this.overview().rows.filter(r=>r.stale||r.error).length;this.error=bad?('Проблемные / устаревшие ряды: '+bad+' из '+this.state.universe.length*2):this.refreshWarning;}this.persist();
 }catch(e){this.error=e.message;this.log('Ошибка цикла: '+e.message);this.persist();}finally{this.busy=false;}}
 overview(){const time=this.now()+this.clockOffset;return {now:this.now(),busy:this.busy,error:this.error,lastCycle:this.lastCycle,universeAt:this.state.universeAt,revision:this.state.revision,config:this.state.config,telegram:{enabled:this.telegram.enabled,configured:!!this.telegram.token&&!!this.telegram.chat,error:this.telegram.lastError,pending:this.state.outbox.filter(x=>x.status==='pending').length,failed:this.state.outbox.filter(x=>x.status==='failed').length},rows:this.state.universe.flatMap(p=>[5,15].map(tf=>{const k=p.symbol+':'+tf,e=this.engines.get(k),h=this.health.get(k)||{},s=e?.snapshot(),lag=s?time-(s.last+tf*60000):null;return {...p,tf,status:s?.status||'Прогрев ещё не выполнен',last:s?.last??null,stale:lag===null||lag>tf*60000+30000,error:h.error||null,pivots:s?.pivots.length??0,phase:s?.active?'active':s?.candidate?'candidate':s?.early?'early':'idle',dir:s?.active?.dir??s?.candidate?.dir??s?.early?.dir??null,setup:s?.active?.setup??s?.candidate?.setup??s?.early?.setup??null,lastEvent:s?.lastEvent??null,levels:s?.active??s?.candidate??s?.early??null};})),events:this.state.events.slice(-500).reverse().map(e=>({...e,telegramStatus:this.state.outbox.find(x=>x.id===e.id)?.status||(e.delivery==='live'?(this.telegram.enabled?'filtered':'disabled'):'catchup')})),logs:this.state.logs.slice(-100).reverse()};}
}
