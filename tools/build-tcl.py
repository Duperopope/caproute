#!/usr/bin/env python3
"""Retrieve official TCL WFS lines and stops. No credentials. No routing inference."""
import argparse, datetime, json, math, re, urllib.request, unicodedata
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
def join_segments(segments):
 """Assemble only an unambiguous endpoint graph. No invented gap or branch traversal."""
 if all(distance(a[-1],b[0])<=.25 for a,b in zip(segments,segments[1:])):
  pts=[p for seg in segments for p in seg]
  return pts,'closed-loop' if distance(pts[0],pts[-1])<=.25 else 'source-ordered'
 nodes=[];edges=[];adj={}
 for seg in segments:
  ends=[]
  for point in (seg[0],seg[-1]):
   # 25 cm absorbs source coordinate precision, never road-sized gaps.
   matches=[i for i,p in enumerate(nodes) if distance(point,p)<=.25]
   if len(matches)>1:return [],'ambiguous-endpoint'
   node=matches[0] if matches else len(nodes)
   if not matches:nodes.append(point)
   ends.append(node)
  a,b=ends;eid=len(edges);edges.append((a,b,seg))
  adj.setdefault(a,[]).append(eid);adj.setdefault(b,[]).append(eid)
 if any(len(e)>2 for e in adj.values()):return [],'branching-endpoints'
 leaves=[node for node,e in adj.items() if len(e)==1]
 if len(leaves) not in (0,2):return [],'disconnected-components'
 start=leaves[0] if leaves else edges[0][0];current=start;used=set();points=[]
 while len(used)<len(edges):
  options=[e for e in adj[current] if e not in used]
  if not options:break
  eid=options[0];a,b,seg=edges[eid];oriented=seg if a==current else seg[::-1]
  # Retain both endpoints if distinct; connection at most 25 cm.
  points.extend(oriented if not points or points[-1]!=oriented[0] else oriented[1:])
  used.add(eid);current=b if a==current else a
 if len(used)!=len(edges):return [],'disconnected-components'
 return points,'closed-loop' if current==start else 'connected'

def orient_points(points, origin, destination):
 if not points:return points,dict(status='discontinuous')
 if distance(points[0],points[-1])<=.25:
  return points,dict(status='closed-loop-source-direction',originDistanceM=round(distance(points[0],origin),1) if origin else None)
 if not origin and not destination:return points,dict(status='source-direction-unverified')
 def cost(a,b):return (distance(a,origin) if origin else 0)+(distance(b,destination) if destination else 0)
 reversed_=cost(points[-1],points[0])+1<cost(points[0],points[-1])
 if reversed_ and ((origin and distance(points[-1],origin)>100) or (destination and distance(points[0],destination)>100)):
  return points,dict(status='endpoint-reference-mismatch',reversed=False)
 if reversed_:points=points[::-1]
 return points,dict(status='endpoint-stop-proximity',reversed=reversed_,originDistanceM=round(distance(points[0],origin),1) if origin else None,destinationDistanceM=round(distance(points[-1],destination),1) if destination else None)

def name_tokens(name):
 text=unicodedata.normalize('NFKD',str(name or '')).encode('ascii','ignore').decode().lower()
 text=re.sub(r'\bst\b','saint',text)
 return set(re.findall(r'[a-z0-9]+',text))-{'le','la','les','de','du','des','a','au','aux','l','d','publique','public','gare'}

def matching_name(a,b):
 x,y=name_tokens(a),name_tokens(b)
 return bool(x and y and (x==y or (len(x&y)>=2 and min(len(x-y),len(y-x))==0)))

def orient_from_names(points, origin_name, destination_name, candidates):
 """Require both endpoint names independently corroborated by published stop positions."""
 if not points:return points,dict(status='discontinuous')
 if distance(points[0],points[-1])<=.25:return points,dict(status='closed-loop-source-direction',verified=False)
 def nearest(name,point):
  matches=[distance(point,[s['lat'],s['lon']]) for s in candidates if matching_name(name,s['name'])]
  return min(matches,default=float('inf'))
 of,ol=nearest(origin_name,points[0]),nearest(origin_name,points[-1])
 df,dl=nearest(destination_name,points[0]),nearest(destination_name,points[-1])
 forward=of<=100 and dl<=100
 reverse=ol<=100 and df<=100
 if forward != reverse:
  oriented=points[::-1] if reverse else points
  return oriented,dict(status='published-stop-names-verified',verified=True,reversed=reverse,
   originDistanceM=round(ol if reverse else of,1),destinationDistanceM=round(df if reverse else dl,1))
 return points,dict(status='source-direction-unverified',verified=False,
  reason='ambiguous-endpoints' if forward and reverse else 'endpoint-names-or-positions-unconfirmed')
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
  for service in (p['desserte'] or '').split(','):
   if service.strip():by_service.setdefault(service.strip(),[]).append(stop)
 stop_positions={s['id']:[s['lat'],s['lon']] for s in stops}
 today=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d');lines={};excluded=0
 for f in data['lines']:
  p=f['properties']
  outside=bool((p['date_debut'] and p['date_debut']>today) or (p['date_fin'] and p['date_fin']<today))
  if outside:excluded+=1
  code=p['ligne'];segments=[[[round(lat,6),round(lon,6)] for lon,lat,*_ in seg] for seg in f['geometry']['coordinates'] if len(seg)>1]
  if not code or not segments:continue
  # Preserve original segments. Only expose a single continuous geometry when endpoints touch.
  segments=[simplify(seg) for seg in segments]
  connected,geometry_status=join_segments(segments)
  continuous=bool(connected)
  service_keys=[code+':'+('A' if p['sens']=='Aller' else 'R')] if p['sens'] in ('Aller','Retour') else [code+':A',code+':R']
  candidates=list({s['id']:s for key in service_keys for s in by_service.get(key,[])}.values())
  source_name=p['nom_trace'] or ''
  named_ends=source_name.split(' > ',1)
  from_name=p['nom_origine'] or (re.sub(r'^\d+\s+', '', named_ends[0]) if len(named_ends)==2 else None)
  to_name=p['nom_destination'] or (named_ends[1] if len(named_ends)==2 else None)
  connected,orientation=orient_from_names(connected,from_name,to_name,candidates)
  included=[]
  for stop in candidates:
   d,pos=min((projection([stop['lat'],stop['lon']],seg) for seg in ([connected] if continuous else segments)),default=(float('inf'),0))
   if d<=70:included.append({**stop,'distanceFromTrace':round(d),'position':round(pos)})
  if continuous:included.sort(key=lambda s:s['position'])
  else:included.sort(key=lambda s:s['name'])
  line=lines.setdefault(code,dict(id=code,code=code,name=p['nom_trace'] or code,color=p['couleur_hex'] or '#1655CF',variants=[]))
  line['variants'].append(dict(id=str(p['gid']),traceCode=p['code_trace'],internalCode=p['code_ligne'],outsideValidity=outside,announcementOrderUsable=False,endpointNamesSource='published-fields' if p['nom_origine'] and p['nom_destination'] else 'trace-label' if len(named_ends)==2 else 'unavailable',name=p['nom_trace'],from_=from_name,to=to_name,direction=p['sens'],type=p['type_trace'],validFrom=p['date_debut'],validTo=p['date_fin'],updatedAt=p['last_update'],points=connected if continuous else [],segments=[] if continuous else segments,continuous=continuous,geometryStatus=geometry_status,orientation=orientation,stopDiagnostics=dict(serviceKeys=service_keys,directionKnown=p['sens'] in ('Aller','Retour'),candidateCount=len(candidates),matchedCount=len(included),outsideTraceCount=len(candidates)-len(included),emptyReason=None if included else ('no-published-service' if not candidates else 'all-stops-outside-70m')),stops=included,stopOrder='geometric-projection' if continuous else 'alphabetical',stopCoverage='Published line stops within 70 m; both directions considered when source direction is missing. Order is geometric, not an official stop sequence.'))
  line['variants'][-1]['from']=line['variants'][-1].pop('from_')
 all_variants=[v for line in lines.values() for v in line['variants']]
 from collections import Counter
 coverage=dict(lines=len(lines),variants=len(all_variants),continuous=sum(v['continuous'] for v in all_variants),variantsWithStops=sum(bool(v['stops']) for v in all_variants),linesWithStops=sum(any(v['stops'] for v in l['variants']) for l in lines.values()),unknownDirections=sum(not v['stopDiagnostics']['directionKnown'] for v in all_variants),geometryReasons=dict(Counter(v['geometryStatus'] for v in all_variants)),emptyStopReasons=dict(Counter(v['stopDiagnostics']['emptyReason'] for v in all_variants if not v['stops'])),publishedServices=len(by_service),linesWithoutPublishedServices=[code for code in lines if not any(key.startswith(code+':') for key in by_service)],variantsWithoutEndpointNames=sum(not v['from'] or not v['to'] for v in all_variants),orientationChecks=dict(Counter(v['orientation']['status'] for v in all_variants)),outsideValidity=sum(v['outsideValidity'] for v in all_variants))
 for line in lines.values():line['variants'].sort(key=lambda v:(v['type']!='NOM',v['direction']!='Aller',v['id']))
 output=dict(updatedAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),source='SYTRAL Mobilités / Data Grand Lyon',sourceUrls=SOURCES,license='Licence Ouverte / Open Licence 2.0',licenseUrl='https://www.etalab.gouv.fr/licence-ouverte-open-licence/',catalogUrl='https://www.data.gouv.fr/datasets/lignes-de-bus-du-reseau-transports-en-commun-lyonnais',sourceUpdatedAt=max(f['properties']['last_update'] for f in data['lines']),coverage=coverage,counts=dict(sourceTraces=len(data['lines']),sourceStops=len(stops),outsideValidity=excluded,excludedOutsideValidity=0),limitations=['Tracés publiés, sans garantie de déviation opérationnelle ni d’affectation du véhicule.','Ordre des arrêts déduit du tracé, à confirmer avec la feuille de service.','Les géométries disjointes restent séparées.'],lines=sorted(lines.values(),key=lambda l:[int(x) if x.isdigit() else x for x in re.split(r'(\d+)',l['code'])]))
 args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_text(json.dumps(output,ensure_ascii=False,separators=(',',':'))+'\n')
 print(len(lines),'lines',sum(len(l['variants']) for l in lines.values()),'variants',args.output.stat().st_size,'bytes')
if __name__=='__main__':main()
