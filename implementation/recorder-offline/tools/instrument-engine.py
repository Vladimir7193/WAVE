from pathlib import Path
p=Path(__file__).resolve().parents[1]
s=(p/'baseline/engine.mjs').read_text()
s="""// Generated from pinned baseline by tools/instrument-engine.py; predicates unchanged.
const traces=new WeakMap();
function trace(engine,type,data){const target=traces.get(engine);if(target)target.push({type,data:structuredClone(data)});}
export function capturePush(engine,bar){if(traces.has(engine))throw Error('REENTRANT_TRACE');const entries=[];traces.set(engine,entries);try{return {events:engine.push(bar),trace:entries};}finally{traces.delete(engine);}}
"""+s
pairs=[
("events.push(e);this.lastEvent=e;", "trace(this,'EMIT',{event:e,idea:s,ordinal:events.length});events.push(e);this.lastEvent=e;"),
("let changed=false;", "trace(this,'ACTIVE_BRANCH',{active:this.active,terminal,idx:i});let changed=false;const pivotsBefore=structuredClone(this.pivots);"),
("if(b.tf===5&&changed&&!this.active&&!terminal){", "trace(this,'PIVOT_RESULT',{before:pivotsBefore,after:this.pivots,changed});trace(this,'SETUP_GATE',{tf:b.tf,changed,active:!!this.active,terminal,seenS1:this.seenS1,seenS2:this.seenS2});if(b.tf===5&&changed&&!this.active&&!terminal){"),
("p=this.pivots.slice(-6);", "trace(this,'S2_RESULT',{selected:next,seenS2:this.seenS2,s1Evaluation:next?'NOT_EVALUATED_S2_PRIORITY':'ELIGIBLE_FOR_NATIVE_CHECK'});p=this.pivots.slice(-6);"),
("if(next&&this.allowed(next.dir)){this.candidate=next;", "trace(this,'SIDE_GATE',{next,side:c.side});if(next&&this.allowed(next.dir)){trace(this,'CANDIDATE_SET',{previous:this.candidate,next});this.candidate=next;"),
("if(violated||i-s.armedIdx>=c.expireBars){", "trace(this,'CANDIDATE_GATE',{candidate:s,violated,age:i-s.armedIdx,expireBars:c.expireBars,trigger:t,previousTrigger:pt,atr:this.atr,prevATR,previousClose:prev?.c??null,close:b.c});if(violated||i-s.armedIdx>=c.expireBars){"),
("if(risk>(b.tickSize??0)&&reward>0&&rr>=c.minRR&&budgetOK){", "trace(this,'ENTRY_GATE',{risk,reward,rr,minRR:c.minRR,tickSize:b.tickSize??0,budgetOK,day:this.day,dayEntries:this.dayEntries,dayRiskUsed:this.dayRiskUsed});if(risk>(b.tickSize??0)&&reward>0&&rr>=c.minRR&&budgetOK){"),
("else if(s.hits[0]&&c.breakEven)s.sl=s.entry;", "else if(s.hits[0]&&c.breakEven){trace(this,'BE_MOVE',{originalCurrentSL:s.sl,newSL:s.entry});s.sl=s.entry;}"),
("if(changed){const p=this.pivots.slice(-3);this.early=null;", "if(changed){const p=this.pivots.slice(-3);trace(this,'EARLY_CLEAR',{previous:this.early,reason:'PIVOT_CHANGE'});this.early=null;"),
("this.status='15m: 0–1–2, ожидание пробоя 1';", "trace(this,'EARLY_SET',{idea:this.early});this.status='15m: 0–1–2, ожидание пробоя 1';"),
("if(invalid||i-s.armedIdx>=c.expireBars){this.early=null;", "if(invalid||i-s.armedIdx>=c.expireBars){trace(this,'EARLY_CLEAR',{previous:this.early,reason:invalid?'INVALIDATED':'EXPIRED'});this.early=null;"),
("this.status='15m: пробой 1 после 2 (гипотеза 3)';this.early=null;", "this.status='15m: пробой 1 после 2 (гипотеза 3)';trace(this,'EARLY_CLEAR',{previous:this.early,reason:'BREAKOUT'});this.early=null;"),
]
for a,b in pairs:
 if s.count(a)!=1: raise Exception((a,s.count(a)))
 s=s.replace(a,b)
(p/'src/engine.mjs').write_text(s)
