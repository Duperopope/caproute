import json,unittest,importlib.util
from pathlib import Path
DATA=json.loads((Path(__file__).resolve().parents[1]/'public/data/tcl.json').read_text())
spec=importlib.util.spec_from_file_location('builder',Path(__file__).resolve().parents[1]/'tools/build-tcl.py')
builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(builder)
class Joining(unittest.TestCase):
 def test_unordered_reversed(self):
  a,b,c,d=[[45.7,4.8+i*.001] for i in range(4)]
  points,status=builder.join_segments([[b,c],[d,c],[b,a]])
  self.assertEqual(status,'connected')
  self.assertIn(points,[[a,b,c,d],[d,c,b,a]])
 def test_gap(self):
  points,status=builder.join_segments([[[45.7,4.8],[45.7,4.801]],[[45.7,4.802],[45.7,4.803]]])
  self.assertEqual(points,[]);self.assertEqual(status,'disconnected-components')
 def test_branch(self):
  a,b,c,d=[[45.7,4.8+i*.001] for i in range(4)]
  self.assertEqual(builder.join_segments([[a,b],[b,c],[b,d]])[1],'branching-endpoints')
 def test_loop(self):
  a,b,c=[[45.7,4.8],[45.701,4.801],[45.7,4.802]]
  pts,status=builder.join_segments([[b,c],[a,c],[b,a]])
  self.assertEqual(status,'closed-loop');self.assertEqual(pts[0],pts[-1])
 def test_orientation(self):
  a,b=[[45.7,4.8],[45.701,4.801]]
  points,result=builder.orient_points([b,a],a,b)
  self.assertEqual(points,[a,b]);self.assertTrue(result['reversed'])
 def test_name_orientation(self):
  a,b=[[45.7,4.8],[45.71,4.81]]
  stops=[dict(name='Billy Le Vieux',lat=a[0],lon=a[1]),dict(name='Lycée Rosa Parks',lat=b[0],lon=b[1])]
  pts,result=builder.orient_from_names([b,a],'Billy Le Vieux','Lycée Rosa Parks',stops)
  self.assertEqual(pts,[a,b]);self.assertTrue(result['verified']);self.assertTrue(result['reversed'])
  pts,result=builder.orient_from_names([b,a],'Terminus absent','Lycée Rosa Parks',stops)
  self.assertEqual(pts,[b,a]);self.assertFalse(result['verified'])
class TCLData(unittest.TestCase):
 def test_source(self):
  self.assertEqual(DATA['license'],'Licence Ouverte / Open Licence 2.0')
  self.assertGreater(len(DATA['lines']),100)
 def test_geometry(self):
  for line in DATA['lines']:
   self.assertTrue(line['code'])
   self.assertEqual(len({v['id'] for v in line['variants']}),len(line['variants']))
   for v in line['variants']:
    self.assertEqual(bool(v['points']),v['continuous'])
    for seg in ([v['points']] if v['continuous'] else v['segments']):
     self.assertGreaterEqual(len(seg),2)
     for lat,lon in seg:
      self.assertTrue(44<lat<48 and 2<lon<7)
    for stop in v['stops']:self.assertLessEqual(stop['distanceFromTrace'],70)
    if v['continuous']:self.assertEqual([s['position'] for s in v['stops']],sorted(s['position'] for s in v['stops']))
 def test_coverage(self):
  variants=[v for l in DATA['lines'] for v in l['variants']]
  self.assertEqual(len(variants),DATA['counts']['sourceTraces'])
  self.assertEqual(sum(v['outsideValidity'] for v in variants),4)
  self.assertTrue({'66','BRRX'} <= {l['code'] for l in DATA['lines']})
  self.assertTrue(all(v['announcementOrderUsable'] is False for v in variants))
  self.assertEqual(sum(bool(v['stops']) for v in variants),DATA['coverage']['variantsWithStops'])
  self.assertGreater(DATA['coverage']['variantsWithStops'],1700)
 def test_c1(self):
  line=next(l for l in DATA['lines'] if l['code']=='C1')
  self.assertEqual(line['color'],'#004F9F')
  self.assertTrue({'Aller','Retour'}<={v['direction'] for v in line['variants']})
  for v in line['variants']:
   self.assertGreater(len(v['stops']),5)
if __name__=='__main__':unittest.main()
