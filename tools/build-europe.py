"""Bounded Autobahn closure snapshot. Six official road endpoints, no credentials."""
import argparse,datetime as dt,json,math,os,pathlib,re,tempfile,time,urllib.request
ROADS=('A5','A6','A8','A61','A81','A98')
BASE='https://verkehr.autobahn.de/o/autobahn/'
SOURCE='https://www.govdata.de/suche/daten/die-autobahn-appa6b1c'
def stamp(value):
 try:
  d=dt.datetime.fromisoformat(value.replace('Z','+00:00'))
  return d.astimezone(dt.timezone.utc).isoformat() if d.tzinfo else None
 except (ValueError,TypeError,AttributeError):return None
def clean(value):
 return re.sub(r'\s+',' ',re.sub(r'<[^>]*>',' ',value)).strip() if isinstance(value,str) else ''
def normalize(data,road,now):
 if not isinstance(data,dict) or not isinstance(data.get('closure'),list):raise ValueError('Unknown closure schema')
 events=[]
 for row in data['closure']:
  # The warning endpoint includes commercial third-party feeds. This importer only reads closures.
  if row.get('source') not in (None,'','eva','autobahn'):continue
  point=row.get('coordinate') or {}
  try:lat=float(point['lat']);lon=float(point['long'])
  except (KeyError,ValueError,TypeError):continue
  if not (math.isfinite(lat) and math.isfinite(lon) and 47<=lat<=56 and 5<=lon<=16):continue
  identity=clean(row.get('identifier'))
  if not identity:continue
  start=stamp(row.get('startTimestamp'));end=stamp(row.get('endTimestamp'))
  if end and dt.datetime.fromisoformat(end)<now:continue
  description=row.get('description',[])
  if not isinstance(description,list):raise ValueError('Unknown description schema')
  events.append(dict(id='de:'+road+':'+identity,lat=lat,lon=lon,title=clean(row.get('title')) or road+' · Sperrung',detail=' · '.join(clean(v) for v in description if clean(v)),road=road,city='',start=start,end=end,category='closure',country='DE',language='de',phase='planned' if row.get('future') is True or (start and dt.datetime.fromisoformat(start)>now) else ('current' if start else 'unknown'),direction=clean(row.get('subtitle')),displayType=clean(row.get('display_type')),isBlocked=row.get('isBlocked') in (True,'true'),sourceUrl=BASE+road+'/services/closure',geometry=None))
 return events
def collect():
 now=dt.datetime.now(dt.timezone.utc);events={}
 for road in ROADS:
  with urllib.request.urlopen(urllib.request.Request(BASE+road+'/services/closure',headers={'User-Agent':'CapRoute public-data importer','Accept':'application/json'}),timeout=30) as response:
   raw=response.read(5_000_001)
  if len(raw)>5_000_000:raise ValueError('Unexpected response size')
  for item in normalize(json.loads(raw),road,now):events[item['id']]=item
  time.sleep(.2)
 return dict(schemaVersion=1,source=SOURCE,sourceLabel='Die Autobahn GmbH des Bundes',license='GeoNutzV',licenseUrl='https://www.gesetze-im-internet.de/geonutzv/',attribution='© Die Autobahn GmbH des Bundes. Données de fermeture extraites et normalisées par CapRoute.',coverage='Germany · A5, A6, A8, A61, A81, A98 · closures only',countries=['DE'],roads=list(ROADS),updatedAt=now.isoformat(),observedAt=now.isoformat(),sourceUpdatedAt=None,timestampMeaning='retrieval-start',frequency='snapshot; source interval unspecified',events=list(events.values()),limitations=['Six corridors only, not nationwide coverage.','Road, carriageway, lane and ramp closures have different meanings. Read the original German description.','Retrieval timestamp, not a source publication timestamp. No guaranteed update interval.','No live congestion, travel-time adjustments or automatic route exclusion.'])
def main():
 p=argparse.ArgumentParser();p.add_argument('--output',type=pathlib.Path,default=pathlib.Path(__file__).resolve().parents[1]/'public/data/europe.json');a=p.parse_args();data=collect();a.output.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.NamedTemporaryFile(mode='w',encoding='utf-8',dir=a.output.parent,delete=False) as f:
  tmp=pathlib.Path(f.name);json.dump(data,f,ensure_ascii=False,separators=(',',':'));f.flush();os.fsync(f.fileno())
 try:tmp.replace(a.output)
 finally:tmp.unlink(missing_ok=True)
 print(len(data['events']),'closures across',len(ROADS),'roads; observed',data['observedAt'])
if __name__=='__main__':main()
