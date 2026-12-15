#!/usr/bin/env python3
"""Retrieve official TCL WFS lines and stops. No credentials. No routing inference."""
import argparse, datetime, json, math, re, urllib.request
from pathlib import Path
BASE='https://data.grandlyon.com/geoserver/sytral/ows?SERVICE=WFS&VERSION=2.0.0&request=GetFeature&typename=sytral:tcl_sytral.'
SOURCES={k:BASE+v+'&outputFormat=application/json&SRSNAME=EPSG:4326' for k,v in [('lines','tcllignebus_2_0_0'),('stops','tclarret')]}
def distance(a,b):
 return math.hypot((a[1]-b[1])*78000,(a[0]-b[0])*111195)
def projection(stop, pts):
 best=(float('inf'),0);offset=0
 for a,b in zip(pts,pts[1:]):
  dx=(b[1]-a[1])*78000;dy=(b[0]-a[0])*111195
  x=(stop[1]-a[1])*78000;y=(stop[0]-a[0])*111195
  l=math.hypot(dx,dy);t=max(0,min(1,(x*dx+y*dy)/(l*l))) if l else 0
  d=math.hypot(x-t*dx,y-t*dy)
  if d<best[0]:best=(d,offset+t*l)
  offset+=l
 return best
def simplify(pts, tolerance=2):
 if len(pts)<3:return pts
 a,b=pts[0],pts[-1]
 distances=[projection(p,[a,b])[0] for p in pts[1:-1]]
 d=max(distances,default=0)
 if d<=tolerance:return [a,b]
 i=distances.index(d)+1
 return simplify(pts[:i+1],tolerance)[:-1]+simplify(pts[i:],tolerance)
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--cache',type=Path);ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'public/data/tcl.json');args=ap.parse_args()
 data={}
 for key,url in SOURCES.items():
  file=args.cache/(('tcllignebus_2_0_0' if key=='lines' else 'tclarret')+'.json') if args.cache else None
  obj=json.loads(file.read_bytes() if file and file.exists() else urllib.request.urlopen(url,timeout=90).read())
  assert len(obj['features'])==obj['totalFeatures'],'Partial WFS response'
  data[key]=obj['features']
 stops=[];by_service={}
 for f in data['stops']:
  p=f['properties'];lon,lat=f['geometry']['coordinates']
  stop=dict(id=str(p['id']),name=p['nom'],lat=round(lat,6),lon=round(lon,6),accessible=p['pmr'])
  stops.append(stop)
  for service in (p['desserte'] or '').split(','):by_service.setdefault(service,[]).append(stop)
 today=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d');lines={};excluded=0
 for f in data['lines']:
  p=f['properties']
  if (p['date_debut'] and p['date_debut']>today) or (p['date_fin'] and p['date_fin']<today):excluded+=1;continue
  code=p['ligne'];segments=[[[round(lat,6),round(lon,6)] for lon,lat,*_ in seg] for seg in f['geometry']['coordinates'] if len(seg)>1]
  if not code or not segments:continue
  # Preserve original segments. Only expose a single continuous geometry when endpoints touch.
  segments=[simplify(seg) for seg in segments]
  connected=segments[0][:]
  remaining=segments[1:]
  while remaining:
   found=False
   for i,seg in enumerate(remaining):
    if distance(connected[-1],seg[0])<2:connected+=seg[1:];remaining.pop(i);found=True;break
    if distance(connected[-1],seg[-1])<2:connected+=list(reversed(seg))[1:];remaining.pop(i);found=True;break
   if not found:break
  continuous=not remaining
  candidates=by_service.get(code+':'+('A' if p['sens']=='Aller' else 'R'),[]) if p['sens'] in ('Aller','Retour') else []
  included=[]
  for stop in candidates:
   d,pos=min((projection([stop['lat'],stop['lon']],seg) for seg in ([connected] if continuous else segments)),default=(float('inf'),0))
   if d<=70:included.append({**stop,'distanceFromTrace':round(d),'position':round(pos)})
  if continuous:included.sort(key=lambda s:s['position'])
  else:included.sort(key=lambda s:s['name'])
  line=lines.setdefault(code,dict(id=code,code=code,name=p['nom_trace'] or code,color=p['couleur_hex'] or '#1655CF',variants=[]))
  line['variants'].append(dict(id=str(p['gid']),traceCode=p['code_trace'],name=p['nom_trace'],from_=p['nom_origine'],to=p['nom_destination'],direction=p['sens'],type=p['type_trace'],validFrom=p['date_debut'],validTo=p['date_fin'],updatedAt=p['last_update'],points=connected if continuous else [],segments=[] if continuous else segments,continuous=continuous,stops=included,stopOrder='geometric-projection' if continuous else 'alphabetical',stopCoverage='Stops matching published line/direction within 70 m of trace; not an official stop sequence.'))
  line['variants'][-1]['from']=line['variants'][-1].pop('from_')
 for line in lines.values():line['variants'].sort(key=lambda v:(v['type']!='NOM',v['direction']!='Aller',v['id']))
 output=dict(updatedAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),source='SYTRAL Mobilités / Data Grand Lyon',sourceUrls=SOURCES,license='Licence Ouverte / Open Licence 2.0',licenseUrl='https://www.etalab.gouv.fr/licence-ouverte-open-licence/',catalogUrl='https://www.data.gouv.fr/datasets/lignes-de-bus-du-reseau-transports-en-commun-lyonnais',sourceUpdatedAt=max(f['properties']['last_update'] for f in data['lines']),counts=dict(sourceTraces=len(data['lines']),sourceStops=len(stops),excludedOutsideValidity=excluded),limitations=['Tracés publiés, sans garantie de déviation opérationnelle ni d’affectation du véhicule.','Ordre des arrêts déduit du tracé, à confirmer avec la feuille de service.','Les géométries disjointes restent séparées.'],lines=sorted(lines.values(),key=lambda l:[int(x) if x.isdigit() else x for x in re.split('(\\d+)',l['code'])]))
 args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_text(json.dumps(output,ensure_ascii=False,separators=(',',':'))+'\n')
 print(len(lines),'lines',sum(len(l['variants']) for l in lines.values()),'variants',args.output.stat().st_size,'bytes')
if __name__=='__main__':main()
