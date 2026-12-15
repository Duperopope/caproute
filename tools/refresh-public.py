"""Refresh public deployment data, retaining the newest validated snapshot on failure."""
import argparse, datetime as dt, json, math, os, pathlib, re, shutil, subprocess, sys, tempfile, urllib.parse
ROOT=pathlib.Path(__file__).resolve().parents[1]
def stamp(value):
 d=dt.datetime.fromisoformat(value.replace('Z','+00:00'))
 if d.tzinfo is None:raise ValueError('Timestamp lacks timezone')
 return d.astimezone(dt.timezone.utc)
def validate(path,kind):
 data=json.loads(path.read_text());published=stamp(data['observedAt'] if kind=='tcl-alerts' else data['updatedAt'])
 if published>dt.datetime.now(dt.timezone.utc)+dt.timedelta(minutes=5):raise ValueError('Future timestamp')
 if kind in ('national','europe'):
  if data.get('schemaVersion')!=1 or not isinstance(data.get('events'),list):raise ValueError('Unknown national schema')
  for e in data['events']:
   if not all(isinstance(e.get(k),(float,int)) and math.isfinite(e[k]) and abs(e[k])<=limit for k,limit in [('lat',90),('lon',180)]):raise ValueError('Invalid event location')
 elif kind in ('tcl-alerts','catalog'):
  lines=data.get('lines')
  if not isinstance(lines,list) or len(lines)<(100 if kind=='catalog' else 1):raise ValueError('Incomplete official links')
  if kind=='tcl-alerts' and (data.get('kind') not in ('official-links','official-card-summaries') or data.get('alertsAvailable') is not False):raise ValueError('TCL links must not claim live alerts')
  for line in lines:
   if not isinstance(line,dict):raise ValueError('Invalid line')
   url=urllib.parse.urlsplit(line.get('trafficUrl' if kind=='tcl-alerts' else 'url',''))
   if url.scheme!='https' or url.netloc!='www.tcl.fr':raise ValueError('Invalid official link')
   if kind=='tcl-alerts' and (not isinstance(line.get('code'),str) or not line['code'] or not url.path.startswith('/se-deplacer/infos-trafic-accessibilite/trafic/')):raise ValueError('Invalid traffic link')
   if kind=='catalog' and not url.path.startswith('/lignes/'):raise ValueError('Invalid catalog link')
 else:
  if not isinstance(data.get('lines'),list) or len(data['lines'])<100:raise ValueError('Incomplete TCL network')
  for line in data['lines']:
   if not line.get('code') or not line.get('variants'):raise ValueError('Invalid TCL line')
   for v in line['variants']:
    for seg in ([v['points']] if v['continuous'] else v['segments']):
     if len(seg)<2 or not all(44<p[0]<48 and 2<p[1]<7 for p in seg):raise ValueError('Invalid TCL geometry')
 return published
def atomic(source,target):
 target.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.NamedTemporaryFile(dir=target.parent,delete=False) as out:
  tmp=pathlib.Path(out.name);out.write(source.read_bytes());out.flush();os.fsync(out.fileno())
 try:tmp.replace(target)
 finally:tmp.unlink(missing_ok=True)
def refresh(output,cache):
 output.mkdir(parents=True,exist_ok=True);cache.mkdir(parents=True,exist_ok=True)
 now=dt.datetime.now(dt.timezone.utc)
 for kind in ('national','tcl','europe','tcl-alerts','catalog'):
  target=output/(kind+'.json');saved=cache/(kind+'.json');candidates=[]
  for path in (ROOT/'public/data'/(kind+'.json'),target,saved):
   if path.exists():
    try:candidates.append((validate(path,kind),path))
    except (OSError,ValueError,KeyError,TypeError,AttributeError) as error:print(f'::warning::{kind} snapshot invalid: {error}')
  if not candidates:raise ValueError('No valid fallback for '+kind)
  _,best=max(candidates,key=lambda item:item[0]);atomic(best,target)
  refresh_needed=now-validate(target,kind)>= (dt.timedelta(hours=1) if kind in ('national','europe','tcl-alerts') else dt.timedelta(days=1))
  if refresh_needed:
   with tempfile.TemporaryDirectory() as folder:
    candidate=pathlib.Path(folder)/(kind+'.json')
    try:
     subprocess.run([sys.executable,str(ROOT/'tools'/('build-'+kind+'.py')),'--output',str(candidate)],check=True,timeout=120)
     if validate(candidate,kind)>=validate(target,kind):atomic(candidate,target)
     else:print(f'::warning::{kind} source is older than retained snapshot')
    except (subprocess.SubprocessError,OSError,ValueError,KeyError,TypeError,AttributeError) as error:
     print(f'::warning::{kind} update unavailable; retained timestamp {validate(target,kind).isoformat()} ({type(error).__name__})')
  validate(target,kind);atomic(target,saved)
  print(kind,'ready',validate(target,kind).isoformat())
def validate_services(folder):
 data=json.loads((folder/'index.json').read_text());published=stamp(data['updatedAt'])
 if published>dt.datetime.now(dt.timezone.utc)+dt.timedelta(minutes=5):raise ValueError('Future services timestamp')
 days=data['days'];codes=data['codes']
 if not isinstance(days,list) or len(days)!=8 or days!=[(dt.date.fromisoformat(days[0])+dt.timedelta(days=i)).isoformat() for i in range(8)]:raise ValueError('Invalid service dates')
 if not isinstance(codes,list) or not codes or any(not isinstance(code,str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,32}',code) for code in codes) or len(set(codes))!=len(codes):raise ValueError('Invalid service codes')
 for code in codes:
  line=json.loads((folder/(code+'.json')).read_text())
  if line.get('code')!=code or line.get('days')!=days or line.get('updatedAt')!=data['updatedAt'] or not isinstance(line.get('patterns'),list):raise ValueError('Inconsistent services snapshot')
  for pattern in line['patterns']:
   if not isinstance(pattern,dict) or not pattern.get('id') or not isinstance(pattern.get('points'),list) or not isinstance(pattern.get('stops'),list) or not isinstance(pattern.get('departures'),list):raise ValueError('Invalid service pattern')
   if len(pattern['points'])==1 or (not pattern['points'] and not pattern.get('consultationOnly')):raise ValueError('Missing service geometry')
   for point in pattern['points']:
    if len(point)!=2 or not all(isinstance(v,(int,float)) and not isinstance(v,bool) and math.isfinite(v) and abs(v)<=limit for v,limit in zip(point,(90,180))):raise ValueError('Invalid service coordinates')
   for departure in pattern['departures']:
    if len(departure)!=2 or not isinstance(departure[0],str) or not re.fullmatch(r'[0-4][0-9]:[0-5][0-9](?::[0-5][0-9])?',departure[0]) or type(departure[1]) is not int or not 1<=departure[1]<256:raise ValueError('Invalid departure')
 return published

def copy_services(source,target):
 """Stage and validate the entire directory before replacing a prior snapshot."""
 target.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(dir=target.parent,prefix='.services-') as folder:
  stage=pathlib.Path(folder)/'new';stage.mkdir();validate_services(source)
  codes=json.loads((source/'index.json').read_text())['codes']
  for name in ['index.json']+[code+'.json' for code in codes]:shutil.copy2(source/name,stage/name)
  validate_services(stage)
  previous=pathlib.Path(folder)/'previous'
  if target.exists():target.rename(previous)
  try:stage.rename(target)
  except OSError:
   if previous.exists():previous.rename(target)
   raise

def refresh_services(output,cache):
 target=output/'services';saved=cache/'services';candidates=[]
 for path in (ROOT/'public/data/services',target,saved):
  if path.exists():
   try:candidates.append((validate_services(path),path))
   except (OSError,ValueError,KeyError,TypeError,AttributeError):print('::warning::services snapshot invalid')
 if not candidates:raise ValueError('No valid fallback for services')
 _,best=max(candidates,key=lambda item:item[0]);copy_services(best,target)
 if dt.datetime.now(dt.timezone.utc)-validate_services(target)>=dt.timedelta(days=1):
  with tempfile.TemporaryDirectory() as folder:
   candidate=pathlib.Path(folder)/'services'
   try:
    # Provider output may contain authenticated source URLs: never forward it to CI logs.
    subprocess.run([sys.executable,str(ROOT/'tools/build-services.py'),'--output',str(candidate)],check=True,timeout=240,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    if validate_services(candidate)>=validate_services(target):copy_services(candidate,target)
    else:print('::warning::services source older than retained snapshot')
   except (subprocess.SubprocessError,OSError,ValueError,KeyError,TypeError,AttributeError) as error:
    print(f'::warning::services update unavailable; retained timestamp {validate_services(target).isoformat()} ({type(error).__name__})')
 copy_services(target,saved)
 print('services ready',validate_services(target).isoformat())

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--output',type=pathlib.Path,required=True);p.add_argument('--cache',type=pathlib.Path,required=True);a=p.parse_args();refresh(a.output,a.cache);refresh_services(a.output,a.cache)
