#!/usr/bin/env python3
"""Standard-library tests: python tests/services.py [--data DIRECTORY]."""
import argparse
import datetime as dt
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('services',ROOT/'tools/build-services.py')
builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(builder)
DATA=ROOT/'public/data/services'

class Services(unittest.TestCase):
    def test_calendar_exceptions_override_weekdays(self):
        dates=[dt.date(2026,12,15)+dt.timedelta(days=i) for i in range(8)]
        row=dict(service_id='s',start_date='20261201',end_date='20261231',**{k:'1' for k in ['monday','tuesday','wednesday','thursday','friday','saturday','sunday']})
        masks=builder.service_masks([row],[dict(service_id='s',date='20261215',exception_type='2'),dict(service_id='extra',date='20261216',exception_type='1')],dates)
        self.assertEqual(masks['s'],254);self.assertEqual(masks['extra'],2)

    def test_gtfs_midnight(self):
        self.assertEqual(builder.display_time('25:04:00'),'25:04')
        self.assertEqual(builder.display_time('25:04:30'),'25:04:30')
        with self.assertRaises(ValueError):builder.display_time('24:66:00')

    def test_distance_references_are_not_guessed(self):
        pts=[[45,4],[45,4.001],[45,4.002]]
        stops={'a':{'lat':45,'lon':4.0005},'b':{'lat':45,'lon':4.002}}
        rows=[(1,'a','','0','0','0.5'),(2,'b','','0','0','2')]
        self.assertEqual(builder.shape_indices(pts,[0,1,2],rows,stops),[0.5,2.0])
        self.assertEqual(builder.shape_indices(pts,[0,1,2],[(1,'a','','0','0',''),rows[1]],stops),[None,2.0])
        self.assertEqual(builder.shape_indices(pts,[0,1,2],list(reversed(rows)),stops),[None,None])
        self.assertEqual(builder.shape_indices(pts,[0,None,2],rows,stops),[None,None])
        self.assertEqual(builder.shape_indices(pts,[0,1,2],[(1,'a','','0','0','3')],stops),[None])
        self.assertEqual(builder.shape_indices(pts,[0,1,2],[(1,'a','','0','0','0')],{'a':{'lat':46,'lon':4}}),[None])
        self.assertEqual(builder.shape_indices(pts,[0,1,1],[(1,'a','','0','0','1')],stops),[None])
        self.assertIsNone(builder.number(''));self.assertEqual(builder.number('0'),0)

    def test_real_snapshot(self):
        index=json.loads((DATA/'index.json').read_text())
        days=[dt.date.fromisoformat(d) for d in index['days']]
        self.assertEqual(len(days),8)
        self.assertEqual(days[-1]-days[0],dt.timedelta(days=7))
        self.assertEqual(set(index['codes']),{p.stem for p in DATA.glob('*.json') if p.stem!='index'})
        self.assertTrue(index['codes']);total=0;patterns=0
        for code in index['codes']:
            raw=(DATA/f'{code}.json').read_text();data=json.loads(raw);total+=len(raw.encode())
            self.assertNotIn('apikey',raw.lower());self.assertNotIn('apigee.net',raw.lower())
            for k in ('days','updatedAt','licenseUrl','sourceUrl','producerUrls'):self.assertEqual(data[k],index[k])
            self.assertEqual(data['code'],code)
            self.assertEqual(index['stopNames'][code],builder.stop_index(data['patterns']))
            ids=set()
            for pattern in data['patterns']:
                patterns+=1;self.assertNotIn(pattern['id'],ids);ids.add(pattern['id'])
                self.assertTrue(len(pattern['points'])==0 or len(pattern['points'])>=2)
                self.assertEqual(pattern['hasShape'],bool(pattern['points']))
                self.assertEqual(pattern['consultationOnly'],not bool(pattern['points']))
                self.assertGreaterEqual(len(pattern['stops']),2)
                self.assertEqual(pattern['from'],pattern['stops'][0]['name']);self.assertEqual(pattern['to'],pattern['stops'][-1]['name'])
                self.assertEqual(pattern['stopOrder'],'gtfs-stop_sequence')
                references=[stop['shapeIndex'] for stop in pattern['stops'] if 'shapeIndex' in stop]
                self.assertEqual(references,sorted(references))
                self.assertTrue(all(0<=idx<=len(pattern['points'])-1 for idx in references))
                previous=-1
                for hour,mask in pattern['departures']:
                    seconds=builder.time_value(hour+':00' if len(hour.split(':'))==2 else hour)
                    self.assertGreater(seconds,previous);previous=seconds
                    self.assertIsInstance(mask,int);self.assertTrue(1<=mask<=255)
        self.assertEqual(total,index['totalBytes']);self.assertEqual(patterns,index['patternCount'])
        self.assertLess(total,40_000_000)
        self.assertTrue(set(index['trolleybusCodes'])<=set(index['codes']))
        self.assertEqual(index['diagnostics']['activeTrips'],index['diagnostics']['includedTrips']+sum(v for k,v in index['diagnostics'].items() if k.startswith('excluded')))

    def test_shape_and_stop_sequence_and_exclusion(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);zpath=root/'fixture.zip'
            tables={
              'routes.txt':'route_id,route_short_name,route_type\nr,C1,11\n',
              'calendar_dates.txt':'service_id,date,exception_type\ns,20261215,1\ns,20261216,1\n',
              'trips.txt':'route_id,service_id,trip_id,shape_id,direction_id\nr,s,t,shape,0\nr,s,missing,absent,0\n',
              'stops.txt':'stop_id,stop_name,stop_lat,stop_lon\na,Alpha,45.1,4.1\nb,Beta,45.2,4.2\n',
              'stop_times.txt':'trip_id,stop_id,stop_sequence,departure_time\nt,b,2,25:10:00\nt,a,1,25:00:00\nmissing,a,1,10:00:00\nmissing,b,2,10:10:00\n',
              'shapes.txt':'shape_id,shape_pt_sequence,shape_pt_lat,shape_pt_lon\nshape,2,45.2,4.2\nshape,1,45.1,4.1\n'}
            with zipfile.ZipFile(zpath,'w') as z:
                for name,content in tables.items():z.writestr(name,content)
            builder.build(zpath,root/'out',dt.date(2026,12,15))
            data=json.loads((root/'out/C1.json').read_text());pattern=next(p for p in data['patterns'] if p['hasShape'])
            missing=next(p for p in data['patterns'] if not p['hasShape'])
            self.assertEqual(missing['points'],[])
            self.assertTrue(missing['consultationOnly'])
            self.assertEqual(pattern['departures'],[['25:00',3]])
            self.assertEqual([s['id'] for s in pattern['stops']],['a','b'])
            self.assertEqual(pattern['points'],[[45.1,4.1],[45.2,4.2]])
            self.assertEqual(json.loads((root/'out/index.json').read_text())['diagnostics']['consultationOnlyMissingShapeTrips'],1)

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--data',type=Path,default=DATA);args=parser.parse_args();DATA=args.data
    unittest.main(argv=['services.py'])
