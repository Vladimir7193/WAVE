#!/usr/bin/env python3
"""Fixed-window public Bybit dataset; no scanner, signals or PnL.

Python >=3.10; requests >=2.31,<3. Optional WAVE_HTTPS_PROXY environment.
Never pass credentials as CLI arguments. All raised network errors are sanitized.
"""
import argparse
import concurrent.futures
import csv
from decimal import Decimal, InvalidOperation
from datetime import datetime, timezone
import gzip
import hashlib
import io
import json
import math
import os
from pathlib import Path
import sys
import time

BASE = 'https://api.bybit.com'
START = 1761955200000  # 2025-11-01, 30-day past warmup
EVAL_START = 1764547200000
END = 1796083200000   # exclusive 2026-12-01
STEP = 300000
COMMON = {'category': 'linear', 'symbol': 'BTCUSDT'}


def iso(ms):
    return datetime.fromtimestamp(ms / 1000, timezone.utc).isoformat().replace('+00:00', 'Z')


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode()


def write_gz(path, data):
    # Stable gzip bytes for the same source content (no filename/mtime header).
    with open(path, 'wb') as f:
        with gzip.GzipFile(fileobj=f, mode='wb', filename='', mtime=0) as g:
            g.write(data)


def csv_bytes(header, rows):
    f = io.StringIO(newline='')
    w = csv.writer(f, lineterminator='\n')
    w.writerow(header)
    w.writerows(rows)
    return f.getvalue().encode()


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def windows(start, end, span):
    return [(a, min(end, a + span)) for a in range(start, end, span)]


class Client:
    def __init__(self):
        proxy = os.environ.get('WAVE_HTTPS_PROXY')
        self.proxies = {'http': proxy, 'https': proxy} if proxy else {}

    def get(self, path, params):
        for attempt in range(4):
            try:
                # Explicitly do not inherit unrelated environment proxies.
                with __import__('requests').Session() as s:
                    s.trust_env = False
                    r = s.get(BASE + path, params=params, proxies=self.proxies, timeout=(15, 45))
                if r.status_code != 200:
                    raise RuntimeError('HTTP_' + str(r.status_code))
                raw = r.content
                body = json.loads(raw)
                if body.get('retCode') != 0:
                    raise RuntimeError('BYBIT_RETCODE_' + str(body.get('retCode')))
                return {'path': path, 'params': params, 'http_status': r.status_code,
                        'received_at_utc': iso(int(time.time() * 1000)),
                        'response_body_utf8': raw.decode('utf-8')}
            except Exception:
                if attempt == 3:
                    # Never propagate requests exception strings: proxy credentials may occur.
                    raise RuntimeError('public API request failed after 4 attempts: ' + path) from None
                time.sleep(2 ** attempt)


def body(record):
    return json.loads(record['response_body_utf8'])


def validate_candles(rows, width=7, start=START, end=END, step=STEP):
    found = {}
    duplicates = 0
    errors = []
    for row in rows:
        try:
            assert len(row) == width
            t = int(row[0])
            assert start <= t < end and t % step == 0
            v = [Decimal(x) for x in row[1:]]
            assert all(x.is_finite() for x in v)
            o, h, l, c = v[:4]
            assert min(o, h, l, c) > 0 and l <= min(o, c) <= max(o, c) <= h
            assert all(x >= 0 for x in v[4:])
            if t in found:
                duplicates += 1
                assert found[t] == row, 'conflicting duplicate'
            found[t] = row
        except (ValueError, InvalidOperation, AssertionError, TypeError):
            errors.append(str(row[0]) if row else 'empty')
    missing = [t for t in range(start, end, step) if t not in found]
    return [found[t] for t in sorted(found)], {
        'expected_count': (end-start)//step, 'count': len(found),
        'first_open_utc': iso(min(found)) if found else None,
        'last_open_utc': iso(max(found)) if found else None,
        'duplicates': duplicates, 'invalid_row_timestamps': errors,
        'missing_count': len(missing), 'missing_timestamps_ms': missing,
        'complete': not errors and not missing and duplicates == 0}


def aggregate15(rows):
    result = []
    for i in range(0, len(rows), 3):
        a = rows[i:i+3]
        if len(a) != 3 or int(a[0][0]) % 900000 or [int(x[0]) for x in a] != [int(a[0][0])+j*STEP for j in range(3)]:
            raise ValueError('incomplete/misaligned 15m constituent group')
        result.append([a[0][0], a[0][1], str(max(Decimal(x[2]) for x in a)),
                       str(min(Decimal(x[3]) for x in a)), a[-1][4],
                       str(sum(Decimal(x[5]) for x in a)),
                       str(sum(Decimal(x[6]) for x in a)),
                       int(a[0][0])+900000+2000])
    return result


def funding_check(rows):
    found = {}
    duplicates = 0
    errors = []
    for row in rows:
        try:
            t = int(row['fundingRateTimestamp'])
            assert START <= t < END and row['symbol'] == 'BTCUSDT'
            assert Decimal(row['fundingRate']).is_finite()
            if t in found:
                duplicates += 1
                assert found[t] == row
            found[t] = row
        except (KeyError, ValueError, AssertionError, InvalidOperation):
            errors.append('invalid funding record')
    expected = set(range(START, END, 28800000))
    missing = sorted(expected - set(found))
    extra = sorted(set(found) - expected)
    return [[t, found[t]['fundingRate']] for t in sorted(found)], {
        'count': len(found), 'duplicates': duplicates, 'errors': errors,
        'first_utc': iso(min(found)) if found else None,
        'last_utc': iso(max(found)) if found else None,
        'expected_8h_grid_count': len(expected), 'missing_8h_grid_ms': missing,
        'off_8h_grid_ms': extra,
        'observed_interval_ms_counts': {str(d): sum(b-a == d for a,b in zip(sorted(found),sorted(found)[1:])) for d in sorted({b-a for a,b in zip(sorted(found),sorted(found)[1:])})},
        'complete_against_8h_diagnostic': not missing and not extra and not errors and duplicates == 0,
        'historical_schedule_independently_verified': False}


def run(out):
    if out.exists() and any(out.iterdir()):
        raise ValueError('output must be absent or empty; preserve prior datasets')
    out.mkdir(parents=True, exist_ok=True)
    if int(time.time()*1000) < END+2000:
        raise ValueError('runtime earlier than fully closed requested window')
    started = iso(int(time.time()*1000))
    api = Client()
    clock = api.get('/v5/market/time', {})
    if int(body(clock)['result']['timeSecond'])*1000 < END+2000:
        raise ValueError('Bybit server earlier than fully closed requested window')
    jobs = []
    # Fixed disjoint <=1000-bar pages; incomplete pages are visible in manifest.
    for kind,path in [('trade','/v5/market/kline'),('mark','/v5/market/mark-price-kline')]:
        for a,b in windows(START, END, STEP*1000):
            jobs.append((kind,path,{**COMMON,'interval':'5','start':a,'end':b-1,'limit':1000},(b-a)//STEP))
    for a,b in windows(START, END, 60*86400000):
        jobs.append(('funding','/v5/market/funding/history',{**COMMON,'startTime':a,'endTime':b-1,'limit':200},None))
    jobs.append(('instrument','/v5/market/instruments-info',COMMON.copy(),1))
    def fetch(job):
        kind,path,params,expected = job
        rec = api.get(path,params)
        rec['expected_page_count'] = expected
        return kind,rec
    grouped = {'clock':[clock], 'trade':[], 'mark':[], 'funding':[], 'instrument':[]}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for i,(kind,rec) in enumerate(pool.map(fetch,jobs),1):
            grouped[kind].append(rec)
            if i % 40 == 0:
                print('completed public requests',i,'/',len(jobs),flush=True)
    reports = {}
    for kind,records in grouped.items():
        write_gz(out/(kind+'-raw.jsonl.gz'), b'\n'.join(canonical(r) for r in records)+b'\n')
        if kind in ('trade','mark'):
            page_errors = []
            allrows = []
            for rec in records:
                b = body(rec)
                assert b['result']['symbol'] == 'BTCUSDT' and b['result']['category'] == 'linear'
                rr = b['result']['list']
                if len(rr) != rec['expected_page_count']:
                    page_errors.append({'params':rec['params'],'count':len(rr),'expected':rec['expected_page_count']})
                assert all(rec['params']['start'] <= int(x[0]) <= rec['params']['end'] for x in rr)
                allrows.extend(rr)
            rows,report = validate_candles(allrows,7 if kind=='trade' else 5)
            report['page_count_errors'] = page_errors
            report['complete'] &= not page_errors
            reports[kind] = report
            header = ['start_ms','open','high','low','close']+(['volume_btc','turnover_usdt'] if kind=='trade' else [])
            write_gz(out/(kind+'-5m.csv.gz'), csv_bytes(header, rows))
            if kind=='trade' and report['complete']:
                write_gz(out/'trade-15m.csv.gz',csv_bytes(header+['known_at_ms'],aggregate15(rows)))
                reports['derived_15m'] = {'count':len(rows)//3,'complete':True,'known_at_lag_ms':2000,'processing_lag_ms':100}
        if kind=='funding':
            rr = [r for rec in records for r in body(rec)['result']['list']]
            rows,report = funding_check(rr)
            report['saturated_pages'] = sum(len(body(rec)['result']['list'])>=200 for rec in records)
            reports[kind] = report
            write_gz(out/'funding.csv.gz',csv_bytes(['settlement_ms','funding_rate'],rows))
    instrument = body(grouped['instrument'][0])
    assert len(instrument['result']['list'])==1
    spec = instrument['result']['list'][0]
    assert spec['symbol']=='BTCUSDT' and spec['contractType']=='LinearPerpetual' and spec['settleCoin']=='USDT'
    (out/'instrument-current.json').write_bytes(canonical(instrument)+b'\n')
    reports['instrument'] = {'retrieved_at_utc':grouped['instrument'][0]['received_at_utc'],
        'historical_asof_available':False,'funding_interval_minutes_current':spec['fundingInterval']}
    files = {p.name:{'bytes':p.stat().st_size,'sha256':sha(p)} for p in sorted(out.iterdir()) if p.is_file()}
    manifest = {'schema_version':1,'dataset_id':'bybit-linear-BTCUSDT-20251101-20261201',
        'acquisition_started_utc':started,'acquisition_finished_utc':iso(int(time.time()*1000)),
        'source':BASE,'source_category':'linear','symbol':'BTCUSDT','interval':'5',
        'window':{'start_inclusive_utc':iso(START),'evaluation_start_utc':iso(EVAL_START),'end_exclusive_utc':iso(END)},
        'source_docs':['https://bybit-exchange.github.io/docs/v5/market/'+x for x in ['kline','mark-kline','history-fund-rate','instrument']],
        'request_counts':{k:len(v) for k,v in grouped.items()},
        'bybit_server_time_response':body(clock),'validation':reports,'files':files,
        'downloader_sha256':sha(Path(__file__)),
        'limitations':['Current instrument snapshot only, no verified historical filters.',
        'Funding rates/timestamps are historical; mark 5m open is only sampled settlement valuation proxy.',
        '8h funding completeness check assumes fixed historical grid, not independently certified schedule.',
        'No account fees, ticks/orderbook, exact funding charge records, signals, replay or PnL.']}
    (out/'manifest.json').write_text(json.dumps(manifest,indent=2,sort_keys=True)+'\n')
    (out/'SHA256SUMS').write_text(''.join(f"{sha(p)}  {p.name}\n" for p in sorted(out.iterdir()) if p.is_file() and p.name!='SHA256SUMS'))
    ok = reports['trade']['complete'] and reports['mark']['complete'] and reports['funding']['complete_against_8h_diagnostic'] and not reports['funding']['saturated_pages']
    print(json.dumps({'dataset_structurally_complete':ok,'counts':{k:v.get('count') for k,v in reports.items()},'out':str(out)},indent=2))
    return 0 if ok else 2


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,required=True)
    args = parser.parse_args()
    try:
        sys.exit(run(args.out))
    except Exception as exc:
        # Do not print arbitrary exceptions or tracebacks with proxy secrets.
        print('Downloader stopped safely:',type(exc).__name__,file=sys.stderr)
        sys.exit(1)
