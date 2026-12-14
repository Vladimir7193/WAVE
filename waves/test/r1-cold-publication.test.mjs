// Same expectations before/after. Synthetic S1 geometry from saved PR12 replay.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Scanner} from '../src/scanner.mjs';
const T=Date.UTC(2026,0,1),D=300000,pair={symbol:'SYNTHETICUSDT',tickSize:.001},key=pair.symbol+':5';
const points=[[0,106],[10,100],[20,110],[30,105],[40,123],[50,116],[60,130],[75,121],[90,110]];
const bars=[];for(let k=0;k<points.length-1;k++){const [a,x]=points[k],[b,y]=points[k+1];for(let i=a;i<b;i++){const c=x+(y-x)*(i-a)/(b-a);bars.push({t:T+i*D,o:c,h:c+.1,l:c-.1,c,tf:5});}}
const response=bs=>({bars:structuredClone(bs),serverTime:bs.at(-1).t+D+2000});
function mock(responses,now){const calls=[];const s=new Scanner({dir:'/not-writable',now:()=>now,bybit:{candles:async(...args)=>{calls.push(structuredClone(args));const r=responses.shift();if(r instanceof Error)throw r;assert.ok(r,'unexpected API call');return structuredClone(r);}},telegram:{eligible:()=>true,enabled:true}});return {s,calls,advance:()=>{now+=5000;}};}
for(const failure of ['empty','malformed','gap','fetch']){
 test(`${failure} cold failure is transactional and retry stays cold`,async t=>{
  const bad=structuredClone(bars.slice(0,68));bad[67].h=bad[67].c-1;
  const first=failure==='empty'?{bars:[],serverTime:T+68*D+2000}:failure==='malformed'?response(bad):failure==='gap'?response([bars[0],bars[2]]):new Error('mock fetch failed');
  const m=mock([first,response(bars.slice(0,69))],T+69*D+2000);
  await assert.rejects(m.s.sync(pair,5));
  const published=m.s.engines.has(key);m.advance();await m.s.sync(pair,5);
  t.diagnostic(JSON.stringify({failure,publishedAfterFailure:published,calls:m.calls,events:m.s.state.events,outbox:m.s.state.outbox}));
  await t.test('failed engine never published',()=>assert.equal(published,false));
  await t.test('retry uses cold request without start/end',()=>assert.equal(m.calls[1].length,2));
  await t.test('retry suppresses all historical events and outbox',()=>{assert.equal(m.s.state.events.length,0);assert.equal(m.s.state.outbox.length,0);assert.equal(m.s.engines.get(key).idx,68);});
 });
}
test('healthy cold suppresses history, real incremental ENTRY stays live',async()=>{
 let now=T+68*D+2000;const m=mock([response(bars.slice(0,68)),response([bars[68]])],now);m.s.now=()=>now;
 await m.s.sync(pair,5);assert.equal(m.s.engines.get(key).idx,67);assert.equal(m.s.state.events.length,0);assert.equal(m.s.state.outbox.length,0);
 now=T+69*D+4000;await m.s.sync(pair,5);assert.equal(m.calls[1][2].start,bars[68].t);assert.equal(m.s.state.events.filter(e=>e.type==='ENTRY'&&e.delivery==='live').length,1);assert.equal(m.s.state.outbox.length,1);
});
test('healthy cold full history with ENTRY publishes only completed engine',async()=>{
 const m=mock([response(bars.slice(0,69))],T+69*D+2000);await m.s.sync(pair,5);assert.equal(m.s.engines.get(key).idx,68);assert.equal(m.s.health.get(key).error,null);assert.equal(m.s.state.events.length,0);assert.equal(m.s.state.outbox.length,0);
});
test('unhealthy stale cold history is not published and retries cold',async()=>{
 const stale=response(bars.slice(0,68));stale.serverTime+=3*D;
 const m=mock([stale,response(bars.slice(0,69))],stale.serverTime);await m.s.sync(pair,5);
 const published=m.s.engines.has(key);assert.equal(m.s.health.get(key).error,'Устаревшие данные биржи');
 m.advance();await m.s.sync(pair,5);
 assert.equal(published,false);assert.equal(m.calls[1].length,2);assert.equal(m.s.state.events.length,0);assert.equal(m.s.state.outbox.length,0);
});
