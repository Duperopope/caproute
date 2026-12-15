"""Provider failure and cache fallback checks with no network calls."""
import datetime as dt
from contextlib import redirect_stdout
from io import StringIO
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('refresh',ROOT/'tools/refresh-public.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class Refresh(unittest.TestCase):
 def test_all_checked_in_snapshots_validate(self):
  for kind in ('national','tcl','europe','tcl-alerts','catalog'):
   m.validate(ROOT/'public/data'/(kind+'.json'),kind)
 def test_provider_failure_preserves_newest_observation(self):
  with tempfile.TemporaryDirectory() as folder:
   out=Path(folder)/'out';cache=Path(folder)/'cache';cache.mkdir()
   source=json.loads((ROOT/'public/data/tcl-alerts.json').read_text())
   source['observedAt']=(dt.datetime.now(dt.timezone.utc)-dt.timedelta(hours=2)).isoformat()
   baseline=Path(folder)/'base';(baseline/'public/data').mkdir(parents=True)
   for kind in ('national','tcl','europe','tcl-alerts','catalog'):
    data=json.loads((ROOT/'public/data'/(kind+'.json')).read_text())
    data['observedAt' if kind=='tcl-alerts' else 'updatedAt']='2020-01-01T00:00:00+00:00'
    (baseline/'public/data'/(kind+'.json')).write_text(json.dumps(data))
   snapshot=json.dumps(source);(cache/'tcl-alerts.json').write_text(snapshot)
   with patch.object(m,'ROOT',baseline),patch.object(m.subprocess,'run',side_effect=OSError('provider down')) as request,redirect_stdout(StringIO()) as events:
    m.refresh(out,cache)
   self.assertEqual(events.getvalue().count('::warning::'),5)
   self.assertNotIn('provider down',events.getvalue())
   self.assertEqual((out/'tcl-alerts.json').read_text(),snapshot)
   self.assertEqual((cache/'tcl-alerts.json').read_text(),snapshot)
   self.assertEqual(request.call_count,5)
 def test_fresh_snapshots_skip_provider(self):
  with tempfile.TemporaryDirectory() as folder:
   out=Path(folder)/'out';out.mkdir();cache=Path(folder)/'cache'
   for kind in ('national','tcl','europe','tcl-alerts','catalog'):
    data=json.loads((ROOT/'public/data'/(kind+'.json')).read_text())
    data['observedAt' if kind=='tcl-alerts' else 'updatedAt']=dt.datetime.now(dt.timezone.utc).isoformat()
    (out/(kind+'.json')).write_text(json.dumps(data))
   with patch.object(m.subprocess,'run') as request:m.refresh(out,cache)
   request.assert_not_called()
 def test_corrupt_provider_output_keeps_valid_cache(self):
  with tempfile.TemporaryDirectory() as folder:
   root=Path(folder);baseline=root/'base';(baseline/'public/data').mkdir(parents=True)
   expected={}
   for kind in ('national','tcl','europe','tcl-alerts','catalog'):
    data=json.loads((ROOT/'public/data'/(kind+'.json')).read_text())
    data['observedAt' if kind=='tcl-alerts' else 'updatedAt']='2020-01-01T00:00:00+00:00'
    expected[kind]=json.dumps(data)
    (baseline/'public/data'/(kind+'.json')).write_text(expected[kind])
   def corrupt(args,**kwargs):Path(args[-1]).write_text('{"updatedAt":"2099-01-01T00:00:00Z"}')
   with patch.object(m,'ROOT',baseline),patch.object(m.subprocess,'run',side_effect=corrupt),redirect_stdout(StringIO()) as events:
    m.refresh(root/'out',root/'cache')
   self.assertEqual(events.getvalue().count('::warning::'),5)
   for kind,value in expected.items():
    self.assertEqual((root/'out'/(kind+'.json')).read_text(),value)
    self.assertEqual((root/'cache'/(kind+'.json')).read_text(),value)
 def test_bad_official_links_rejected(self):
  with tempfile.TemporaryDirectory() as folder:
   target=Path(folder)/'tcl-alerts.json'
   data=json.loads((ROOT/'public/data/tcl-alerts.json').read_text())
   data['lines'][0]['trafficUrl']='https://evil.example/traffic'
   target.write_text(json.dumps(data))
   with self.assertRaises(ValueError):m.validate(target,'tcl-alerts')
class Services(unittest.TestCase):
 def snapshot(self,path,age=0):
  path.mkdir(parents=True)
  timestamp=(dt.datetime.now(dt.timezone.utc)-dt.timedelta(days=age)).isoformat()
  days=[(dt.date.today()+dt.timedelta(days=i)).isoformat() for i in range(8)]
  (path/'index.json').write_text(json.dumps({'updatedAt':timestamp,'days':days,'codes':['C1']}))
  (path/'C1.json').write_text(json.dumps({'updatedAt':timestamp,'days':days,'code':'C1','patterns':[{'id':'one','points':[[45.7,4.8],[45.8,4.9]],'stops':[],'departures':[['07:45',255]]}]}))
 def test_partial_snapshot_rejected(self):
  with tempfile.TemporaryDirectory() as folder:
   p=Path(folder)/'services';self.snapshot(p);(p/'C1.json').unlink()
   with self.assertRaises(OSError):m.validate_services(p)
 def test_failed_or_partial_provider_keeps_entire_snapshot(self):
  for failure in ('network','partial'):
   with self.subTest(failure=failure),tempfile.TemporaryDirectory() as folder:
    root=Path(folder);source=root/'public/data/services';self.snapshot(source,2)
    expected={p.name:p.read_bytes() for p in source.iterdir()}
    def provider(args,**kwargs):
     self.assertEqual(kwargs['stdout'],m.subprocess.DEVNULL)
     self.assertEqual(kwargs['stderr'],m.subprocess.DEVNULL)
     if failure=='network':raise OSError('private URL must not be logged')
     p=Path(args[-1]);self.snapshot(p);(p/'C1.json').unlink()
    with patch.object(m,'ROOT',root),patch.object(m.subprocess,'run',side_effect=provider),redirect_stdout(StringIO()) as events:
     m.refresh_services(root/'out',root/'cache')
    self.assertIn('::warning::services update unavailable',events.getvalue())
    self.assertNotIn('private URL',events.getvalue())
    for dest in ('out','cache'):
     self.assertEqual({p.name:p.read_bytes() for p in (root/dest/'services').iterdir()},expected)
 def test_daily_refresh_skips_fresh_snapshot(self):
  with tempfile.TemporaryDirectory() as folder:
   root=Path(folder);self.snapshot(root/'public/data/services')
   with patch.object(m,'ROOT',root),patch.object(m.subprocess,'run') as request:m.refresh_services(root/'out',root/'cache')
   request.assert_not_called()
 def test_unsafe_code_rejected(self):
  with tempfile.TemporaryDirectory() as folder:
   p=Path(folder)/'services';self.snapshot(p)
   index=json.loads((p/'index.json').read_text());index['codes']=['../escape'];(p/'index.json').write_text(json.dumps(index))
   with self.assertRaises(ValueError):m.validate_services(p)

if __name__=='__main__':unittest.main()
