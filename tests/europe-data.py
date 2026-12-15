import datetime as dt,importlib.util,pathlib,unittest
spec=importlib.util.spec_from_file_location('eu',pathlib.Path(__file__).resolve().parents[1]/'tools/build-europe.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
NOW=dt.datetime(2026,12,15,tzinfo=dt.timezone.utc)
BASE={'identifier':'x','coordinate':{'lat':48,'long':8},'title':'A5','description':['<b>Sperrung</b>'],'startTimestamp':'2026-12-01T10:00:00+01:00','isBlocked':'false','display_type':'CLOSURE_ENTRY_EXIT'}
class Europe(unittest.TestCase):
 def test_valid(self):
  e=m.normalize({'closure':[BASE]},'A5',NOW)[0];self.assertEqual(e['lat'],48);self.assertEqual(e['detail'],'Sperrung');self.assertFalse(e['isBlocked']);self.assertEqual(e['displayType'],'CLOSURE_ENTRY_EXIT');self.assertEqual(e['start'],'2026-12-01T09:00:00+00:00')
 def test_expired_unknown_commercial(self):
  rows=[dict(BASE,endTimestamp='2026-01-01T00:00:00Z'),dict(BASE,source='inrix'),dict(BASE,coordinate={'lat':999,'long':8})]
  self.assertEqual(m.normalize({'closure':rows},'A5',NOW),[])
  with self.assertRaises(ValueError):m.normalize({'warning':[]},'A5',NOW)
 def test_timezone_and_future(self):
  self.assertIsNone(m.stamp('2026-01-01T12:00:00'));e=m.normalize({'closure':[dict(BASE,future=True)]},'A5',NOW)[0];self.assertEqual(e['phase'],'planned');self.assertIsNone(e['end'])
 def test_unknown_period(self):
  e=m.normalize({'closure':[dict(BASE,startTimestamp=None)]},'A5',NOW)[0];self.assertEqual(e['phase'],'unknown')
if __name__=='__main__':unittest.main()
