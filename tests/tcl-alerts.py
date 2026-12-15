import importlib.util
from pathlib import Path
import unittest
import datetime as dt
s=importlib.util.spec_from_file_location('links',Path(__file__).resolve().parents[1]/'tools/build-tcl-alerts.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
NOW=dt.datetime(2026,12,15,12,tzinfo=dt.timezone.utc)
def card(code='C2',day='0715122026',severity='Perturbation'):
 return f'<a class="teaser-card trafic-line" href="/se-deplacer/infos-trafic-accessibilite/trafic/line%3ASYTNEX%3A{code}?date={day}"><p class="tcl-line-pictogram_label">Bus Chrono {code}</p><div class="trafic-line_severity">{severity}</div><div class="trafic-line_statement">Voir 2 infos trafic</div><div>UNRELATED</div></a>'
class Links(unittest.TestCase):
 def test_valid(self):
  data=m.build(card(),NOW);row=data['lines'][0]
  self.assertEqual(row['severity'],'Perturbation');self.assertEqual(row['statement'],'Voir 2 infos trafic');self.assertNotIn('UNRELATED',str(data));self.assertNotIn('?date',str(data))
 def test_external(self):
  with self.assertRaises(ValueError):m.build(card().replace('href="/','href="https://evil.org/'),NOW)
 def test_absence(self):
  with self.assertRaises(ValueError):m.build('<html>Maintenance</html>',NOW)
 def test_dedup(self):self.assertEqual(len(m.build(card()*2,NOW)['lines']),1)
 def test_other_day(self):
  with self.assertRaises(ValueError):m.build(card(day='0716122026'),NOW)
 def test_mixed_days(self):
  data=m.build(card()+card('C3','0716122026'),NOW)
  self.assertEqual(len(data['lines']),1);self.assertEqual(data['excludedUndatedOrOtherDays'],1)
 def test_conflict(self):
  with self.assertRaises(ValueError):m.build(card()+card(severity='Trafic normal'),NOW)
 def test_paris_day(self):
  now=dt.datetime(2026,12,14,23,30,tzinfo=dt.timezone.utc)
  self.assertEqual(m.build(card(),now)['serviceDate'],'2026-12-15')
if __name__=='__main__':unittest.main()
