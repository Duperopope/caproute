#!/usr/bin/env python3
"""Build a separate Licence Mobilités database; never stores access URLs."""
import argparse
import bisect
import collections
import csv
import datetime as dt
import hashlib
import html
import io
import json
import math
from pathlib import Path
import re
import tempfile
import urllib.request
import urllib.parse
import zipfile
from zoneinfo import ZoneInfo

PAN = 'https://transport.data.gouv.fr/datasets/horaires-theoriques-du-reseau-transports-en-commun-lyonnais'
LICENSE = 'https://data.grandlyon.com/portail/fr/assets/licences/Licence_mobilit%C3%A9s_V_02_2021.pdf'
META = dict(source='TCL / SYTRAL Mobilités — GTFS modifié par Google', sourceUrl=PAN,
            producer='SYTRAL Mobilités / Google LLC', producerUrls=['https://www.sytral.fr/', 'https://www.google.com/'],
            license='Licence Mobilités (3 février 2021)', licenseUrl=LICENSE,
            attribution='Données TCL / SYTRAL Mobilités, GTFS modifié par Google ; base dérivée LignePilote sous Licence Mobilités.',
            sourceNoticesUrl='https://www.google.com/help/legalnotices_maps/')

def service_masks(calendar, exceptions, dates):
    masks = collections.defaultdict(int)
    weekdays = ['monday','tuesday','wednesday','thursday','friday','saturday','sunday']
    for r in calendar:
        for i, day in enumerate(dates):
            if r['start_date'] <= day.strftime('%Y%m%d') <= r['end_date'] and r[weekdays[day.weekday()]] == '1':
                masks[r['service_id']] |= 1 << i
    lookup = {d.strftime('%Y%m%d'):i for i,d in enumerate(dates)}
    for r in exceptions:
        if r['date'] in lookup:
            bit = 1 << lookup[r['date']]
            if r['exception_type'] == '1': masks[r['service_id']] |= bit
            elif r['exception_type'] == '2': masks[r['service_id']] &= ~bit
    return masks

def time_value(value):
    if not re.fullmatch(r'\d{1,3}:[0-5]\d:[0-5]\d', value): raise ValueError('invalid GTFS time')
    h,m,s=map(int,value.split(':'))
    return h*3600+m*60+s

def display_time(value):
    time_value(value)
    h,m,s=map(int,value.split(':'))
    return f'{h:02}:{m:02}' + (f':{s:02}' if s else '')

def shape_indices(points, distances, stop_rows, stops):
    """Use only GTFS distance references; no nearest-segment guessing."""
    if len(distances)!=len(points) or any(d is None for d in distances): return [None]*len(stop_rows)
    if any(b<a for a,b in zip(distances,distances[1:])): return [None]*len(stop_rows)
    values=[number(s[5]) for s in stop_rows]
    known=[v for v in values if v is not None]
    if any(b<a for a,b in zip(known,known[1:])): return [None]*len(stop_rows)
    result=[]
    for row,value in zip(stop_rows,values):
        idx=None
        if value is not None and distances[0]<=value<=distances[-1]:
            left=bisect.bisect_left(distances,value)
            right=bisect.bisect_right(distances,value)
            if left<right:
                if right-left==1: idx=float(left)
            elif 0<left<len(distances) and distances[left]>distances[left-1]:
                idx=left-1+(value-distances[left-1])/(distances[left]-distances[left-1])
        if idx is not None:
            low=int(idx);high=min(low+1,len(points)-1);fraction=idx-low
            lat=points[low][0]+fraction*(points[high][0]-points[low][0])
            lon=points[low][1]+fraction*(points[high][1]-points[low][1])
            stop=stops[row[1]]
            metres=math.hypot((lat-stop['lat'])*111320,(lon-stop['lon'])*111320*math.cos(math.radians(lat)))
            # Refuse inconsistent references or stops too far from the referenced shape.
            if metres>150: idx=None
        result.append(idx)
    valid=[i for i in result if i is not None]
    if any(b<a for a,b in zip(valid,valid[1:])):return [None]*len(stop_rows)
    return result

def number(value):
    if value is None or str(value).strip()=='':return None
    try: result=float(value)
    except (ValueError,TypeError):return None
    return result if math.isfinite(result) and result>=0 else None

def download(cache):
    cache.mkdir(parents=True, exist_ok=True)
    target=cache / (dt.datetime.now(ZoneInfo('Europe/Paris')).date().isoformat()+'.zip')
    if target.exists() and zipfile.is_zipfile(target): return target
    req=urllib.request.Request(PAN,headers={'User-Agent':'LignePilote-data-builder/1.0'})
    with urllib.request.urlopen(req,timeout=60) as response: page=response.read().decode()
    urls=[html.unescape(u) for u in re.findall(r'href=["\']([^"\']+)["\']',page) if urllib.parse.urlsplit(u).scheme=='https' and urllib.parse.urlsplit(u).netloc=='gtech-transit-prod.apigee.net']
    if not urls: raise RuntimeError('Lien GTFS Google absent de la page publique PAN')
    # Access parameters remain in memory; no URL, response header or exception is logged.
    try:
        with urllib.request.urlopen(urls[0],timeout=180) as response: payload=response.read()
    except Exception: raise RuntimeError('Téléchargement GTFS indisponible') from None
    if not zipfile.is_zipfile(io.BytesIO(payload)): raise RuntimeError('Réponse GTFS non ZIP')
    tmp=target.with_suffix('.tmp');tmp.write_bytes(payload);tmp.replace(target)
    return target

def stop_index(patterns):
    return sorted({stop['name'] for p in patterns for stop in p['stops'] if stop.get('name')})

def build(input_path, output, start):
    dates=[start+dt.timedelta(days=i) for i in range(8)]
    days=[d.isoformat() for d in dates]
    updated=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z')
    metadata={**META,'updatedAt':updated,'days':days,'timezone':'Europe/Paris', 'feedSha256':hashlib.sha256(input_path.read_bytes()).hexdigest()}
    diag=collections.Counter()
    exclusions=collections.Counter()
    with zipfile.ZipFile(input_path) as z:
        def rows(name):
            if name not in z.namelist(): return iter(())
            return csv.DictReader(io.TextIOWrapper(z.open(name),encoding='utf-8-sig'))
        masks=service_masks(rows('calendar.txt'),rows('calendar_dates.txt'),dates)
        routes={r['route_id']:r for r in rows('routes.txt') if r['route_type'] in ('3','11') or 700<=int(r['route_type'])<800}
        trips={r['trip_id']:r for r in rows('trips.txt') if r['route_id'] in routes and masks.get(r['service_id'],0)}
        diag['activeTrips']=len(trips)
        frequency_ids={r['trip_id'] for r in rows('frequencies.txt')}
        stops={}
        for r in rows('stops.txt'):
            try:
                lat,lon=float(r['stop_lat']),float(r['stop_lon'])
                if not math.isfinite(lat+lon) or not -90<=lat<=90 or not -180<=lon<=180: continue
                stops[r['stop_id']]={'id':r['stop_id'],'name':r['stop_name'],'lat':lat,'lon':lon}
            except (ValueError,KeyError): pass
        times=collections.defaultdict(list)
        for r in rows('stop_times.txt'):
            if r['trip_id'] in trips:
                times[r['trip_id']].append((int(r['stop_sequence']),r['stop_id'],r['departure_time'],r.get('pickup_type','0'),r.get('drop_off_type','0'),r.get('shape_dist_traveled','')))
        needed={t['shape_id'] for t in trips.values()}
        shapes=collections.defaultdict(list)
        for r in rows('shapes.txt'):
            if r['shape_id'] in needed:
                shapes[r['shape_id']].append((int(r['shape_pt_sequence']),float(r['shape_pt_lat']),float(r['shape_pt_lon']),number(r.get('shape_dist_traveled'))))
        valid_shapes={}
        shape_distances={}
        for sid,pts in shapes.items():
            pts.sort()
            if len(pts)<2 or len({p[0] for p in pts})!=len(pts) or any(not math.isfinite(a+b) or not -90<=a<=90 or not -180<=b<=180 for _,a,b,_distance in pts):continue
            # Retain exact source vertices, ordering, loops and separate stop coordinates.
            valid_shapes[sid]=[[a,b] for _,a,b,_distance in pts]
            shape_distances[sid]=[distance for _,a,b,distance in pts]
        grouped={}
        for tid,t in trips.items():
            seq=sorted(times.get(tid,[]))
            if tid in frequency_ids: diag['excludedFrequencyTrips']+=1;continue
            if t['shape_id'] not in valid_shapes:
                diag['consultationOnlyMissingShapeTrips']+=1
                exclusions[routes[t['route_id']]['route_short_name']]+=1
            if len(seq)<2 or len({s[0] for s in seq})!=len(seq) or any(s[1] not in stops for s in seq):diag['excludedInvalidStopsTrips']+=1;continue
            try: departure=display_time(seq[0][2])
            except ValueError:diag['excludedMissingDepartureTrips']+=1;continue
            route=routes[t['route_id']];code=route['route_short_name'].strip()
            if not re.fullmatch(r'[A-Za-z0-9_-]+',code):raise RuntimeError('Code ligne incompatible avec un nom de fichier sûr')
            key=(code,t['route_id'],t.get('direction_id',''),t['shape_id'],tuple((s[1],s[3],s[4],number(s[5])) for s in seq))
            if key not in grouped:
                ordered=[{**stops[s[1]],'pickupType':s[3] or '0','dropOffType':s[4] or '0'} for s in seq]
                references=shape_indices(valid_shapes.get(t['shape_id'],[]),shape_distances.get(t['shape_id'],[]),seq,stops) if t['shape_id'] in valid_shapes else [None]*len(seq)
                for stop,reference in zip(ordered,references):
                    if reference is not None:stop['shapeIndex']=round(reference,8)
                grouped[key]={'id':hashlib.sha256(repr(key).encode()).hexdigest()[:20], 'from':ordered[0]['name'],'to':ordered[-1]['name'], 'direction':t.get('direction_id',''),'shapeId':t['shape_id'],'routeId':t['route_id'],'points':valid_shapes.get(t['shape_id'],[]),'hasShape':t['shape_id'] in valid_shapes,'consultationOnly':t['shape_id'] not in valid_shapes,'stops':ordered,'stopOrder':'gtfs-stop_sequence','departures':{}}
            departures=grouped[key]['departures'];departures[departure]=departures.get(departure,0)|masks[t['service_id']]
            diag['includedTrips']+=1
        lines=collections.defaultdict(list)
        for key,p in grouped.items():
            p['departures']=sorted(p['departures'].items(),key=lambda x:time_value(x[0] if len(x[0].split(':'))==3 else x[0]+':00'))
            lines[key[0]].append(p)
        metadata['feedInfo']=[{k:r[k] for k in ('feed_publisher_name','feed_start_date','feed_end_date','feed_lang') if k in r} for r in rows('feed_info.txt')]
        metadata['includedRouteTypes']=[3,11,'700–799']
        diag['activeCodes']=len({routes[t['route_id']]['route_short_name'] for t in trips.values()})
        trolleyCodes=sorted({routes[t['route_id']]['route_short_name'] for t in trips.values() if routes[t['route_id']]['route_type']=='11'})
    if not lines: raise RuntimeError('Aucun service exploitable dans les dates demandées ; sortie conservée')
    output.mkdir(parents=True,exist_ok=True)
    sizes={}
    # Stage every file before replacing. The caller publishes this complete directory as a snapshot.
    with tempfile.TemporaryDirectory(prefix='.services-',dir=output.parent) as tmp:
        staging=Path(tmp)
        for code,patterns in sorted(lines.items()):
            data={**metadata,'code':code,'patterns':sorted(patterns,key=lambda p:p['id'])}
            payload=json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
            (staging/f'{code}.json').write_bytes(payload);sizes[code]=len(payload)
        index={**metadata,'codes':sorted(lines),'diagnostics':dict(diag),'missingShapeTripsByCode':dict(sorted(exclusions.items())),'trolleybusCodes':trolleyCodes,'patternCount':len(grouped),'totalBytes':sum(sizes.values()),'largestFileBytes':max(sizes.values(),default=0),'fileBytes':sizes,'coverage':'Courses bus et cars actives dans les huit dates ; horaires théoriques, sans temps réel. Les courses sans tracé restent consultables sans guidage ; les courses sans données exploitables sont exclues et comptées.'}
        index['stopNames']={code:stop_index(lines[code]) for code in sorted(lines)}
        (staging/'index.json').write_text(json.dumps(index,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
        for p in staging.glob('*.json'):
            if p.name!='index.json':p.replace(output/p.name)
        (staging/'index.json').replace(output/'index.json')
        for p in output.glob('*.json'):
            if p.name!='index.json' and p.stem not in lines:p.unlink()
    print(json.dumps({'codes':len(lines),'patterns':len(grouped),'bytes':sum(sizes.values()),'largest':max(sizes.values(),default=0),'diagnostics':dict(diag)}))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input',type=Path)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--cache',type=Path,default=Path(tempfile.gettempdir())/'lignepilote-gtfs-cache')
    parser.add_argument('--start-date',type=dt.date.fromisoformat,default=dt.datetime.now(ZoneInfo('Europe/Paris')).date())
    args=parser.parse_args()
    build(args.input or download(args.cache),args.output,args.start_date)
if __name__=='__main__':main()
