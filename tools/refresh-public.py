"""Refresh public deployment data, retaining the newest validated snapshot on failure."""
import argparse, datetime as dt, json, math, os, pathlib, subprocess, sys, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
def stamp(value):
 return dt.datetime.fromisoformat(value.replace('Z','+00:00')).astimezone(dt.timezone.utc)
def validate(path,kind):
 data=json.loads(path.read_text());published=stamp(data['updatedAt'])
 if published>dt.datetime.now(dt.timezone.utc)+dt.timedelta(minutes=5):raise ValueError('Future timestamp')
 if kind=='national':
  if data.get('schemaVersion')!=1 or not isinstance(data.get('events'),list):raise ValueError('Unknown national schema')
  for e in data['events']:
   if not all(isinstance(e.get(k),(float,int)) and math.isfinite(e[k]) and abs(e[k])<=limit for k,limit in [('lat',90),('lon',180)]):raise ValueError('Invalid event location')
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
 for kind in ('national','tcl'):
  target=output/(kind+'.json');saved=cache/(kind+'.json');candidates=[]
  for path in (ROOT/'public/data'/(kind+'.json'),target,saved):
   if path.exists():
    try:candidates.append((validate(path,kind),path))
    except (ValueError,KeyError,TypeError) as error:print(f'::warning::{kind} snapshot invalid: {error}')
  if not candidates:raise ValueError('No valid fallback for '+kind)
  _,best=max(candidates,key=lambda item:item[0]);atomic(best,target)
  refresh_needed=kind=='national' or now-validate(target,kind)>=dt.timedelta(days=1)
  if refresh_needed:
   with tempfile.TemporaryDirectory() as folder:
    candidate=pathlib.Path(folder)/(kind+'.json')
    try:
     subprocess.run([sys.executable,str(ROOT/'tools'/('build-'+kind+'.py')),'--output',str(candidate)],check=True,timeout=300)
     if validate(candidate,kind)>=validate(target,kind):atomic(candidate,target)
     else:print(f'::warning::{kind} source is older than retained snapshot')
    except (subprocess.SubprocessError,OSError,ValueError,KeyError,TypeError) as error:
     print(f'::warning::{kind} update unavailable; retained timestamp {validate(target,kind).isoformat()} ({type(error).__name__})')
  validate(target,kind);atomic(target,saved)
  print(kind,'ready',validate(target,kind).isoformat())
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--output',type=pathlib.Path,required=True);p.add_argument('--cache',type=pathlib.Path,required=True);a=p.parse_args();refresh(a.output,a.cache)
