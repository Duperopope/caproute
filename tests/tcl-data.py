import json,unittest
from pathlib import Path
DATA=json.loads((Path(__file__).resolve().parents[1]/'public/data/tcl.json').read_text())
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
 def test_c1(self):
  line=next(l for l in DATA['lines'] if l['code']=='C1')
  self.assertEqual(line['color'],'#004F9F')
  self.assertTrue({'Aller','Retour'}<={v['direction'] for v in line['variants']})
  for v in line['variants']:
   self.assertGreater(len(v['stops']),5)
if __name__=='__main__':unittest.main()
