// Generated from pinned baseline by tools/instrument-engine.py; predicates unchanged.
const traces=new WeakMap();
function trace(engine,type,data){const target=traces.get(engine);if(target)target.push({type,data:structuredClone(data)});}
export function capturePush(engine,bar){if(traces.has(engine))throw Error('REENTRANT_TRACE');const entries=[];traces.set(engine,entries);try{return {events:engine.push(bar),trace:entries};}finally{traces.delete(engine);}}
// Deterministic closed-bar geometry. No exchange, clock or Telegram dependencies.
export const DEFAULTS = Object.freeze({left:4,right:3,atrLen:14,swingATR:0.6,strictOverlap:true,allowTruncation:false,maxPatternBars:600,useS1:true,useS2:true,s1Trigger:'line',minRetrace:0.236,maxRetrace:0.886,breakoutATR:0.05,stopATR:0.1,minRR:1,expireBars:80,tradeTimeout:250,breakEven:true,early15:true,earlyTrigger:'close',side:'both',dailyLimit:true,maxDayEntries:3,riskPct:0.5,dayRiskBudget:1.5});
export function validateConfig(input) {
  const c={...DEFAULTS,...input};
  for(const k of Object.keys(input)) if(!(k in DEFAULTS)) throw Error('Неизвестный параметр: '+k);
  const ranges={left:[1,40],right:[1,40],atrLen:[2,100],swingATR:[0,10],maxPatternBars:[30,1500],minRetrace:[.01,.95],maxRetrace:[.02,.99],breakoutATR:[0,5],stopATR:[0,5],minRR:[0,20],expireBars:[2,1000],tradeTimeout:[5,1500],maxDayEntries:[1,100],riskPct:[.01,10],dayRiskBudget:[.01,100]};
  const ints=['left','right','atrLen','maxPatternBars','expireBars','tradeTimeout','maxDayEntries'];
  for(const [k,[lo,hi]] of Object.entries(ranges)) if(typeof c[k]!=='number'||!Number.isFinite(c[k])||c[k]<lo||c[k]>hi||(ints.includes(k)&&!Number.isInteger(c[k])))throw Error('Недопустимый параметр: '+k);
  for(const k of ['strictOverlap','allowTruncation','useS1','useS2','breakEven','early15','dailyLimit'])if(typeof c[k]!=='boolean')throw Error('Нужен boolean: '+k);
  if(c.minRetrace>=c.maxRetrace)throw Error('Минимальный откат должен быть меньше максимального');
  for(const [k,values] of Object.entries({s1Trigger:['line','level4','both'],earlyTrigger:['close','wick'],side:['both','long','short']}))if(!values.includes(c[k]))throw Error('Недопустимый выбор: '+k);
  return c;
}
export function impulse(p,c=DEFAULTS){
 if(p.length!==6)return 0;
 const [a,b,z,d,e,f]=p.map(x=>x.price),dir=p[1].kind,w1=dir*(b-a),w3=dir*(d-z),w5=dir*(f-e);
 return w1>0&&dir*(z-a)>0&&dir*(b-z)>0&&dir*(d-b)>0&&dir*(d-e)>0&&dir*(e-z)>0&&w5>0&&(c.allowTruncation||dir*(f-d)>0)&&(!c.strictOverlap||dir*(e-b)>0)&&w3>=Math.min(w1,w5)&&p[5].idx-p[0].idx<=c.maxPatternBars?dir:0;
}
export function abc(p,c=DEFAULTS){
 if(p.length!==9)return 0;
 const d=impulse(p.slice(0,6),c);if(!d)return 0;
 const [p0,p5,a,b,z]=[p[0],p[5],p[6],p[7],p[8]].map(x=>x.price),len=Math.abs(p5-p0),r=d*(p5-z)/len;
 return d*(b-a)>0&&d*(p5-b)>0&&d*(a-z)>0&&r>=c.minRetrace&&r<=c.maxRetrace&&p[8].idx-p[0].idx<=c.maxPatternBars?d:0;
}
export const lineAt=(a,b,x)=>a.price+(b.price-a.price)*(x-a.idx)/Math.max(b.idx-a.idx,1);
export function makeCandidate(p,setup,atr,idx,c=DEFAULTS){
 const d=setup==='S1'?-impulse(p,c):abc(p,c);if(!d)return null;
 const end=p.at(-1),len=Math.abs(p[5].price-p[0].price);
 return {setup,dir:d,armedIdx:idx,points:structuredClone(p),a:p[setup==='S1'?2:5],b:p[setup==='S1'?4:7],level4:p[4].price,sl:end.price-d*atr*c.stopATR,targets:setup==='S1'?[.382,.5,.618].map(r=>p[5].price+d*len*r):[p[5].price,end.price+d*len,end.price+d*len*1.618]};
}
export function triggerAt(s,idx,c){const raw=lineAt(s.a,s.b,idx);return s.setup!=='S1'||c.s1Trigger==='line'?raw:c.s1Trigger==='level4'?s.level4:s.dir*Math.max(s.dir*raw,s.dir*s.level4);}
export function addPivot(piv,p,threshold){
 const last=piv.at(-1);if(!last){piv.push(p);return true;}
 if(p.idx<=last.idx)return false;
 if(p.kind===last.kind){if(p.kind*(p.price-last.price)>0){piv[piv.length-1]=p;return true;}return false;}
 if(p.kind*(p.price-last.price)>0&&Math.abs(p.price-last.price)>=threshold){piv.push(p);if(piv.length>20)piv.shift();return true;}return false;
}
export class Engine {
 constructor(config={},state){this.c=validateConfig(config);Object.assign(this,{bars:[],pivots:[],idx:-1,last:0,atr:null,trSum:0,trCount:0,candidate:null,active:null,early:null,seenS1:null,seenS2:null,seenEarly:null,lastEvent:null,day:null,dayEntries:0,dayRiskUsed:0,status:'Накопление экстремумов'},state||{});this.c=validateConfig(config);}
 serialize(){const {c,...s}=this;return s;}
 allowed(d){return this.c.side==='both'||this.c.side===(d===1?'long':'short');}
 push(bar){
 const c=this.c,b={...bar};if(![b.t,b.o,b.h,b.l,b.c].every(Number.isFinite)||b.l>b.h||b.o>b.h||b.o<b.l||b.c>b.h||b.c<b.l)throw Error('Некорректная OHLC');
 if(this.idx>=0&&b.t<=this.last)return [];
 const prev=this.bars.at(-1),prevATR=this.atr??0;this.idx++;const i=this.idx;
 const tr=prev?Math.max(b.h-b.l,Math.abs(b.h-prev.c),Math.abs(b.l-prev.c)):b.h-b.l;
 if(this.atr===null){this.trSum+=tr;this.trCount++;if(this.trCount===c.atrLen)this.atr=this.trSum/c.atrLen;}else this.atr=(this.atr*(c.atrLen-1)+tr)/c.atrLen;
 b.idx=i;b.atr=this.atr;this.bars.push(b);if(this.bars.length>220)this.bars.shift();this.last=b.t;
 const day=new Date(b.t).toISOString().slice(0,10);if(this.day!==day){this.day=day;this.dayEntries=0;this.dayRiskUsed=0;}
 const events=[];const emit=(type,s,extra={})=>{const e={type,setup:s.setup,dir:s.dir,time:b.t+b.tf*60000,candleTime:b.t,pivotTime:s.points?.at(-1)?.t??null,price:b.c,...extra};trace(this,'EMIT',{event:e,idea:s,ordinal:events.length});events.push(e);this.lastEvent=e;};
 let terminal=false;
 if(this.active&&i>this.active.entryIdx){
  const s=this.active,d=s.dir,stop=d===1?b.l<=s.sl:b.h>=s.sl,touches=s.targets.map((x,k)=>!s.hits[k]&&(d===1?b.h>=x:b.l<=x));
  if(stop){emit(touches.some(Boolean)?'AMBIGUOUS_SL_TP':'STOP',s,{sl:s.sl});this.active=null;terminal=true;this.status='Идея завершена по SL';}
  else{touches.forEach((yes,k)=>{if(yes&&!s.hits[k]){s.hits[k]=true;emit('TP'+(k+1),s,{target:s.targets[k]});}});if(s.hits[2]){this.active=null;terminal=true;this.status='TP3 достигнута';}else if(i-s.entryIdx>=c.tradeTimeout){emit('TIMEOUT',s);this.active=null;terminal=true;this.status='Истёк срок идеи';}else if(s.hits[0]&&c.breakEven){trace(this,'BE_MOVE',{originalCurrentSL:s.sl,newSL:s.entry});s.sl=s.entry;}}
 }
 trace(this,'ACTIVE_BRANCH',{active:this.active,terminal,idx:i});let changed=false;const pivotsBefore=structuredClone(this.pivots);
 if(this.bars.length>=c.left+c.right+1){
  const n=this.bars.length-1-c.right,p=this.bars[n],left=this.bars.slice(n-c.left,n),right=this.bars.slice(n+1);
  // Rightmost equal extreme wins. Exact TradingView tie equivalence not certified.
  const hi=left.every(x=>p.h>=x.h)&&right.every(x=>p.h>x.h),lo=left.every(x=>p.l<=x.l)&&right.every(x=>p.l<x.l);
  if(hi!==lo)changed=addPivot(this.pivots,{price:hi?p.h:p.l,kind:hi?1:-1,idx:p.idx,t:p.t,confirmedAt:b.t+b.tf*60000},(p.atr??0)*c.swingATR);
 }
 trace(this,'PIVOT_RESULT',{before:pivotsBefore,after:this.pivots,changed});trace(this,'SETUP_GATE',{tf:b.tf,changed,active:!!this.active,terminal,seenS1:this.seenS1,seenS2:this.seenS2});if(b.tf===5&&changed&&!this.active&&!terminal){
  let next=null,p=this.pivots.slice(-9);
  if(c.useS2&&p.length===9&&p.at(-1).idx!==this.seenS2&&abc(p,c)){this.seenS2=p.at(-1).idx;next=makeCandidate(p,'S2',this.atr??0,i,c);}
  trace(this,'S2_RESULT',{selected:next,seenS2:this.seenS2,s1Evaluation:next?'NOT_EVALUATED_S2_PRIORITY':'ELIGIBLE_FOR_NATIVE_CHECK'});p=this.pivots.slice(-6);
  if(!next&&c.useS1&&p.length===6&&p.at(-1).idx!==this.seenS1&&impulse(p,c)){this.seenS1=p.at(-1).idx;next=makeCandidate(p,'S1',this.atr??0,i,c);}
  trace(this,'SIDE_GATE',{next,side:c.side});if(next&&this.allowed(next.dir)){trace(this,'CANDIDATE_SET',{previous:this.candidate,next});this.candidate=next;emit('CANDIDATE',next,{sl:next.sl,targets:next.targets});this.status='Ожидание пробоя '+next.setup;}
 }
 if(b.tf===5&&this.candidate&&!this.active){
  const s=this.candidate,d=s.dir,t=triggerAt(s,i,c),pt=triggerAt(s,i-1,c);s.trigger=t+d*(this.atr??0)*c.breakoutATR;
  const violated=d===1?b.l<=s.sl:b.h>=s.sl;
  trace(this,'CANDIDATE_GATE',{candidate:s,violated,age:i-s.armedIdx,expireBars:c.expireBars,trigger:t,previousTrigger:pt,atr:this.atr,prevATR,previousClose:prev?.c??null,close:b.c});if(violated||i-s.armedIdx>=c.expireBars){emit(violated?'INVALIDATED':'EXPIRED',s);this.candidate=null;this.status='Кандидат отменён';}
  else if(prev&&d*(b.c-t)>(this.atr??0)*c.breakoutATR&&d*(prev.c-pt)<=prevATR*c.breakoutATR){
   const risk=d*(b.c-s.sl),reward=d*(s.targets[0]-b.c),rr=risk>0?reward/risk:-1;
   const budgetOK=!c.dailyLimit||(this.dayEntries<c.maxDayEntries&&this.dayRiskUsed+c.riskPct<=c.dayRiskBudget+.000001);
   trace(this,'ENTRY_GATE',{risk,reward,rr,minRR:c.minRR,tickSize:b.tickSize??0,budgetOK,day:this.day,dayEntries:this.dayEntries,dayRiskUsed:this.dayRiskUsed});if(risk>(b.tickSize??0)&&reward>0&&rr>=c.minRR&&budgetOK){this.dayEntries++;this.dayRiskUsed+=c.riskPct;s.entry=b.c;s.entryIdx=i;s.rr=rr;s.hits=[false,false,false];this.active=s;this.candidate=null;emit('ENTRY',s,{sl:s.sl,targets:s.targets,rr});this.status='Активная виртуальная идея '+s.setup;}
   else this.status=budgetOK?'Пробой без допустимого R/R':'Дневной лимит идей / условного начального риска';
  }
 }
 // Independent 15m hypothesis; not an Elliott third-wave completion signal.
 if(b.tf===15&&c.early15){
  if(changed){const p=this.pivots.slice(-3);trace(this,'EARLY_CLEAR',{previous:this.early,reason:'PIVOT_CHANGE'});this.early=null;if(p.length===3){const d=p[1].kind;const valid=d*(p[1].price-p[0].price)>0&&d*(p[2].price-p[0].price)>0&&d*(p[1].price-p[2].price)>0;
   if(valid&&p[2].idx-p[0].idx<=c.maxPatternBars&&this.allowed(d)){this.early={setup:'EARLY15',dir:d,points:structuredClone(p),armedIdx:i,level:p[1].price,invalid:p[0].price};trace(this,'EARLY_SET',{idea:this.early});this.status='15m: 0–1–2, ожидание пробоя 1';}}}
  const s=this.early;if(s){const d=s.dir,invalid=d===1?b.l<=s.invalid:b.h>=s.invalid;
   if(invalid||i-s.armedIdx>=c.expireBars){trace(this,'EARLY_CLEAR',{previous:this.early,reason:invalid?'INVALIDATED':'EXPIRED'});this.early=null;this.status='15m: гипотеза отменена';}
   else{const value=c.earlyTrigger==='wick'?(d===1?b.h:b.l):b.c,old=prev?(c.earlyTrigger==='wick'?(d===1?prev.h:prev.l):prev.c):value,key=s.points.map(x=>x.t).join(':');
    if(d*(value-s.level)>(this.atr??0)*c.breakoutATR&&d*(old-s.level)<=prevATR*c.breakoutATR&&this.seenEarly!==key){this.seenEarly=key;emit('BREAKOUT_15',s,{level:s.level,rule:c.earlyTrigger});this.status='15m: пробой 1 после 2 (гипотеза 3)';trace(this,'EARLY_CLEAR',{previous:this.early,reason:'BREAKOUT'});this.early=null;}
   }}
 }
 return events;
 }
 snapshot(){return {last:this.last,status:this.status,atr:this.atr,pivots:this.pivots,candidate:this.candidate,active:this.active,early:this.early,lastEvent:this.lastEvent,bars:this.bars.slice(-180)};}
}
