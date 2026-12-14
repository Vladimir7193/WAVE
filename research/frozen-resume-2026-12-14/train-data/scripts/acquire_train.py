#!/usr/bin/env python3
"""Bounded TRAIN-only acquisition; no replay. Credentials read into memory only.
Reuses pinned downloader validation/decimal normalization, not its unsafe full-window run.
No environment proxy, retries, endpoint rotation, ticker/universe or instrument request.
"""
import argparse, ast, concurrent.futures, gzip, hashlib, json, re, sys, time
from pathlib import Path
from urllib.parse import quote, urlsplit
import requests

ROOT = Path(__file__).resolve().parents[1]
START, EVAL_START, END, STEP = 1761955200000, 1764547200000, 1783468800000, 300000
BASE = 'https://api.bybit.com'
COMMON = {'category':'linear','symbol':'BTCUSDT'}
EVENT = Path('/tasklet/threads/a_y1tc9ycggfvdhqwt6ygr/blocks/b_66461s6x9a5ftmzgz1g0')

# Reuse only pure functions/imports from pinned source; replace END before default args bind.
src = ROOT/'sources/download_bybit_dataset.py'
tree = ast.parse(src.read_text())
tree.body = [n for n in tree.body if isinstance(n,(ast.Import,ast.ImportFrom,ast.FunctionDef)) and not (isinstance(n,ast.FunctionDef) and n.name=='run')]
ns = {'START':START,'EVAL_START':EVAL_START,'END':END,'STEP':STEP}
exec(compile(tree,str(src),'exec'),ns)
iso, canonical, write_gz, csv_bytes = [ns[k] for k in ['iso','canonical','write_gz','csv_bytes']]

class Stop(Exception): pass

class Client:
    def __init__(self):
        event=json.loads(EVENT.read_text())
        if event['eventId']!='evt_401c221pnv1gcnap2vyh' or event['payload']['from']!='user:u_we36ratsk9a2eey6bqnc':
            raise Stop('unverified credential source')
        text=event['payload']['body']
        urls=re.findall(r'https?://[^\s<>]+',text)
        candidates=[u for u in urls if urlsplit(u).username is not None and urlsplit(u).password is not None]
        if len(candidates)!=1: raise Stop('credential format not uniquely recognized')
        proxy=candidates[0].rstrip('.,;')
        parsed=urlsplit(proxy)
        if not parsed.hostname or not parsed.port: raise Stop('invalid credential endpoint')
        self.session=requests.Session(); self.session.trust_env=False
        self.session.proxies={'http':proxy,'https':proxy}
        self.counts={}

    def get(self,kind,path,params):
        # Guard BEFORE network; no open-ended or OOS market requests.
        if kind!='clock':
            a=params.get('start',params.get('startTime')); b=params.get('end',params.get('endTime'))
            if not (START<=a<=b<END): raise Stop('request bounds violated')
        try: r=self.session.get(BASE+path,params=params,timeout=(15,45))
        except Exception: raise Stop('network request failed; details suppressed') from None
        self.counts[kind]=self.counts.get(kind,0)+1
        if r.status_code!=200: raise Stop('HTTP_'+str(r.status_code))
        try: d=r.json()
        except Exception: raise Stop('invalid JSON') from None
        if d.get('retCode')!=0: raise Stop('BYBIT_RETCODE_'+str(d.get('retCode')))
        if kind!='clock':
            result=d.get('result',{}); rows=result.get('list',[])
            if kind in ('trade','mark'):
                if result.get('symbol')!='BTCUSDT' or result.get('category')!='linear': raise Stop('wrong response identity')
                if len(rows)!=(b-a+1)//STEP: raise Stop('truncated candle page')
                if any(not (a<=int(x[0])<=b and START<=int(x[0])<END) for x in rows): raise Stop('out-of-window response REJECTED NOT SAVED')
            else:
                if len(rows)>=200: raise Stop('saturated funding page')
                if any(not (a<=int(x['fundingRateTimestamp'])<=b and START<=int(x['fundingRateTimestamp'])<END) or x.get('symbol')!='BTCUSDT' for x in rows): raise Stop('out-of-window funding REJECTED NOT SAVED')
        # Persist only public Bybit response, never connection/request headers.
        return {'path':path,'params':params,'http_status':200,'received_at_utc':iso(int(time.time()*1000)),'response_body_utf8':r.content.decode()}

def jobs():
    for kind,path in [('trade','/v5/market/kline'),('mark','/v5/market/mark-price-kline')]:
        for a,b in ns['windows'](START,END,STEP*1000):
            yield kind,path,{**COMMON,'interval':'5','start':a,'end':b-1,'limit':1000}
    for a,b in ns['windows'](START,END,60*86400000):
        yield 'funding','/v5/market/funding/history',{**COMMON,'startTime':a,'endTime':b-1,'limit':200}

def main(phase):
    api=Client()
    if int(time.time()*1000)<END+2000: raise Stop('runtime before candle closure')
    started=iso(int(time.time()*1000))
    clock=api.get('clock','/v5/market/time',{})
    if int(json.loads(clock['response_body_utf8'])['result']['timeSecond'])*1000<END+2000: raise Stop('server before candle closure')
    if phase=='probes':
        records=[clock]; summary=[]
        for label,a in [('warmup_start',START),('train_start',EVAL_START),('train_end',END-28800000)]:
            for kind,path in [('trade','/v5/market/kline'),('mark','/v5/market/mark-price-kline'),('funding','/v5/market/funding/history')]:
                params={**COMMON,**({'startTime':a,'endTime':a+28800000-1,'limit':200} if kind=='funding' else {'interval':'5','start':a if label!='train_end' else END-STEP,'end':(a+STEP-1) if label!='train_end' else END-1,'limit':1})}
                rec=api.get(kind,path,params); rr=json.loads(rec['response_body_utf8'])['result']['list']
                if not rr: raise Stop('empty boundary probe')
                records.append(rec); summary.append({'boundary':label,'kind':kind,'http':200,'retCode':0,'rows':len(rr),'params':params})
        write_gz(ROOT/'evidence/probes-raw.jsonl.gz',b'\n'.join(canonical(r) for r in records)+b'\n')
        (ROOT/'evidence/probes.json').write_text(json.dumps({'status':'PASS','checks':summary,'counts':api.counts},indent=2)+'\n')
        print('Boundary probes PASS',api.counts);return
    if not json.loads((ROOT/'evidence/probes.json').read_text())['status']=='PASS': raise Stop('probes gate missing')
    out=ROOT/'dataset'
    if any(out.iterdir()): raise Stop('nonempty dataset output')
    grouped={'clock':[clock],'trade':[],'mark':[],'funding':[]}
    # Sequential requests: fail immediately on refusal, no in-flight follow-on acquisition.
    staging=ROOT/'raw-staging';staging.mkdir(exist_ok=True)
    for i,(kind,path,params) in enumerate(jobs(),1):
        page=staging/(str(i).zfill(3)+'-'+kind+'.json')
        if page.exists():
            rec=json.loads(page.read_text())
            if rec['path']!=path or rec['params']!=params:raise Stop('staged page provenance mismatch')
        else:
            rec=api.get(kind,path,params)
            page.write_bytes(canonical(rec)+b'\n')
        grouped[kind].append(rec)
        if i%30==0: print('completed bounded pages',i,flush=True)
    reports={}
    for kind,recs in grouped.items():
        write_gz(out/(kind+'-raw.jsonl.gz'),b'\n'.join(canonical(r) for r in recs)+b'\n')
        if kind=='clock':continue
        rows=[r for rec in recs for r in json.loads(rec['response_body_utf8'])['result']['list']]
        if kind=='funding':
            normalized,report=ns['funding_check'](rows)
            if not report['complete_against_8h_diagnostic']:raise Stop('funding diagnostic mismatch; no substitution')
            header=['settlement_ms','funding_rate']; name='funding.csv.gz'
        else:
            normalized,report=ns['validate_candles'](rows,width=7 if kind=='trade' else 5)
            if not report['complete']:raise Stop('candle structural gate failed')
            header=['start_ms','open','high','low','close']+(['volume_btc','turnover_usdt'] if kind=='trade' else [])
            name=kind+'-5m.csv.gz'
            if kind=='trade':
                derived=ns['aggregate15'](normalized)
                write_gz(out/'trade-15m.csv.gz',csv_bytes(header+['known_at_ms'],derived))
                reports['derived15m']={'count':len(derived),'complete':True,'known_at_lag_ms':2000,'processing_lag_ms':100}
        write_gz(out/name,csv_bytes(header,normalized));reports[kind]=report
    files={p.name:{'bytes':p.stat().st_size,'sha256':ns['sha'](p)} for p in sorted(out.iterdir())}
    manifest={'schema_version':2,'dataset_id':'bybit-linear-BTCUSDT-warmup-TRAIN-20251101-20260708-retrieved-20261214','source':BASE,'category':'linear','symbol':'BTCUSDT','window':{'start_ms':START,'evaluation_start_ms':EVAL_START,'end_exclusive_ms':END},'signal_close_exclusive_ms':END-21*3600000,'acquisition_started_utc':started,'acquisition_finished_utc':iso(int(time.time()*1000)),'request_counts':api.counts,'validation':reports,'files':files,'scripts':{'acquire_sha256':ns['sha'](Path(__file__)),'reused_downloader_sha256':ns['sha'](src)},'provenance':'NEW TRAIN-only dataset, not recovered original; old full-archive hashes remain historical only','limitations':['8h funding grid diagnostic only; historical schedule not independently certified','Sampled mark 5m open is approximate funding valuation; ordering remains sensitivity','No historical instrument constraints; no current snapshot/universe/ticker requested','No signals, replay, B tests, TRAIN metrics or OOS results computed']}
    (out/'manifest.json').write_text(json.dumps(manifest,sort_keys=True,indent=2)+'\n')
    (out/'SHA256SUMS').write_text(''.join(f'{ns["sha"](p)}  {p.name}\n' for p in sorted(out.iterdir()) if p.is_file() and p.name!='SHA256SUMS'))
    print('Acquisition structural PASS', {k:v['count'] for k,v in reports.items()},api.counts)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--phase',choices=['probes','acquire'],required=True);args=p.parse_args()
    try:main(args.phase)
    except Stop as e:
        # Only hardcoded sanitized Stop messages; arbitrary exception text never printed.
        result={'status':'STOP','reason':str(e)};(ROOT/'evidence/STOP.json').write_text(json.dumps(result)+'\n');print(json.dumps(result));sys.exit(2)
    except Exception as e:
        result={'status':'STOP','reason':'unexpected '+type(e).__name__+'; details suppressed'};(ROOT/'evidence/STOP.json').write_text(json.dumps(result)+'\n');print(json.dumps(result));sys.exit(3)
