#!/usr/bin/env python3
"""Independent offline data gate. Does not import acquisition or legacy downloader.
Reads only the new TRAIN dataset; no signals, execution evaluator or network.
"""
import csv, gzip, hashlib, io, json, platform
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
D=ROOT/'dataset'
ms=lambda s:int(datetime.fromisoformat(s.replace('Z','+00:00')).timestamp()*1000)
A,T,Z=map(ms,['2025-11-01T00:00:00Z','2025-12-01T00:00:00Z','2026-07-08T00:00:00Z'])
STEP=5*60*1000
digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
loadcsv=lambda name:list(csv.reader(io.StringIO(gzip.decompress((D/name).read_bytes()).decode())))[1:]
def raw(kind,folder=D):
    return [json.loads(s) for s in gzip.decompress((folder/(kind+'-raw.jsonl.gz')).read_bytes()).decode().splitlines()]

def main():
    m=json.loads((D/'manifest.json').read_text())
    assert m['window']=={'start_ms':A,'evaluation_start_ms':T,'end_exclusive_ms':Z}
    assert m['signal_close_exclusive_ms']==ms('2026-07-07T03:00:00Z')
    assert m['source']=='https://api.bybit.com' and m['category']=='linear' and m['symbol']=='BTCUSDT'
    assert set(m['files'])=={'clock-raw.jsonl.gz','trade-raw.jsonl.gz','mark-raw.jsonl.gz','funding-raw.jsonl.gz','trade-5m.csv.gz','mark-5m.csv.gz','trade-15m.csv.gz','funding.csv.gz'}
    for name,info in m['files'].items():
        p=D/name;assert digest(p)==info['sha256'] and p.stat().st_size==info['bytes']
    for line in (D/'SHA256SUMS').read_text().splitlines():
        h,name=line.split('  ');assert digest(D/name)==h
    assert digest(ROOT/'scripts/acquire_train.py')==m['scripts']['acquire_sha256']
    assert digest(ROOT/'sources/download_bybit_dataset.py')==m['scripts']['reused_downloader_sha256']
    candle={}; kinds={}; intervals={}; public_clock=raw('clock')
    assert len(public_clock)==1
    assert int(json.loads(public_clock[0]['response_body_utf8'])['result']['timeSecond'])*1000>=Z+2000
    for kind,width in [('trade',7),('mark',5)]:
        records=raw(kind); received=[]; pages=[]
        for rec in records:
            p=rec['params'];a,b=p['start'],p['end'];assert A<=a<=b<Z
            assert p=={'category':'linear','symbol':'BTCUSDT','interval':'5','start':a,'end':b,'limit':1000}
            assert rec['path']==('/v5/market/kline' if kind=='trade' else '/v5/market/mark-price-kline')
            assert rec['http_status']==200
            body=json.loads(rec['response_body_utf8']);assert body['retCode']==0
            assert body['result']['symbol']=='BTCUSDT' and body['result']['category']=='linear'
            rows=body['result']['list'];assert len(rows)==(b-a+1)//STEP<=1000
            assert [int(r[0]) for r in rows]==list(reversed(range(a,b+1,STEP)))
            pages.append((a,b+1));received.extend(rows)
        assert pages[0][0]==A and pages[-1][1]==Z
        assert all(x[1]==y[0] for x,y in zip(pages,pages[1:]))
        assert len(records)==72
        received.sort(key=lambda r:int(r[0]));assert len(received)==71712
        assert [int(r[0]) for r in received]==list(range(A,Z,STEP))
        assert received==loadcsv(kind+'-5m.csv.gz') # exact decimal string correspondence
        for r in received:
            assert len(r)==width
            v=list(map(Decimal,r[1:]));assert all(x.is_finite() for x in v)
            o,h,l,c=v[:4];assert 0<l<=min(o,c)<=max(o,c)<=h
            assert all(x>=0 for x in v[4:])
        candle[kind]=received;kinds[kind]={'count':len(received),'pages':len(records),'duplicates':0,'gaps':0,'raw_normalized_exact':True,'start_ms':int(received[0][0]),'last_open_ms':int(received[-1][0])}
    # Independently reconstruct decimal UTC 15m, including known-at (not guessed availability).
    trade=candle['trade'];derived=loadcsv('trade-15m.csv.gz');assert len(derived)==23904
    for i,row in enumerate(derived):
        g=trade[i*3:i*3+3];t=int(g[0][0]);assert t%900000==0
        assert [int(x[0]) for x in g]==[t,t+STEP,t+2*STEP]
        exp=[str(t),g[0][1],str(max(Decimal(x[2]) for x in g)),str(min(Decimal(x[3]) for x in g)),g[2][4],str(sum(Decimal(x[5]) for x in g)),str(sum(Decimal(x[6]) for x in g)),str(t+900000+2000)]
        assert row==exp
        assert t+900000<=Z and int(row[-1])==t+900000+2000
    assert sum(int(x[0])<T for x in trade)==8640 and sum(int(x[0])>=T for x in trade)==63072
    # Funding raw/normalized and disjoint fixed pages. Grid is a diagnostic, not proof of exchange history.
    records=raw('funding');fund=[];pages=[]
    for rec in records:
        p=rec['params'];a,b=p['startTime'],p['endTime'];assert A<=a<=b<Z
        assert rec['path']=='/v5/market/funding/history' and rec['http_status']==200
        assert p=={'category':'linear','symbol':'BTCUSDT','startTime':a,'endTime':b,'limit':200}
        body=json.loads(rec['response_body_utf8']);assert body['retCode']==0
        rows=body['result']['list'];assert len(rows)<200
        for r in rows:
            t=int(r['fundingRateTimestamp']);assert a<=t<=b and r['symbol']=='BTCUSDT'
            assert Decimal(r['fundingRate']).is_finite();fund.append([str(t),r['fundingRate']])
        pages.append((a,b+1))
    assert pages[0][0]==A and pages[-1][1]==Z and all(x[1]==y[0] for x,y in zip(pages,pages[1:]))
    fund.sort(key=lambda x:int(x[0]));assert fund==loadcsv('funding.csv.gz')
    assert [int(x[0]) for x in fund]==list(range(A,Z,8*3600000))
    mark_open={int(x[0]):x[1] for x in candle['mark']}
    assert all(int(x[0]) in mark_open for x in fund)
    # Independent comparison of repeated boundary queries to full normalized acquisition.
    probes=raw('probes',ROOT/'evidence')
    normalized={'trade':{int(r[0]):r for r in candle['trade']},'mark':{int(r[0]):r for r in candle['mark']}}
    funding=dict((int(t),rate) for t,rate in fund)
    for rec in probes:
        if rec['path']=='/v5/market/time':continue
        rr=json.loads(rec['response_body_utf8'])['result']['list']
        if rec['path']=='/v5/market/funding/history':
            assert all(funding[int(r['fundingRateTimestamp'])]==r['fundingRate'] for r in rr)
        else:
            kind='trade' if rec['path']=='/v5/market/kline' else 'mark'
            assert all(normalized[kind][int(r[0])]==r for r in rr)
    result={'status':'PASS_STRUCTURAL_TRAIN_DATA_GATE','dataset_id':m['dataset_id'],'manifest_sha256':digest(D/'manifest.json'),'verifier_sha256':digest(Path(__file__)),'python':platform.python_version(),'checks':{'compressed_hash_inventory':True,'raw_to_normalized_exact':True,'unique_contiguous_utc_5m':True,'ohlc_positive_decimal':True,'closed_before_acquisition':True,'derived15m_exact':23904,'warmup_5m':8640,'train_5m':63072,'funding_8h_diagnostic_count':len(fund),'funding_mark_open_coverage':True,'funding_pages':len(records),'repeated_boundary_response_consistency':True,'all_market_request_and_response_bounds_pre_OOS':True},'candles':kinds,'limitations':['Independent verifier is a separate implementation, not an independent exchange data source','Historical funding schedule remains uncertified; 8h grid is diagnostic','Funding sampled mark open approximation/entry-exit ordering uncertainty remains for B/C','No acquisition or outcome evaluation of validation/final; no B/C run']}
    (ROOT/'evidence/independent-gate.json').write_text(json.dumps(result,sort_keys=True,indent=2)+'\n')
    print(json.dumps(result,indent=2))

if __name__=='__main__':
    try:main()
    except Exception as e:
        (ROOT/'evidence/independent-gate.json').write_text(json.dumps({'status':'FAIL','reason':type(e).__name__})+'\n')
        raise
