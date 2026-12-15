"""Convert the official hourly Bison Futé snapshot. Python standard library only."""
import argparse, datetime as dt, json, math, pathlib, urllib.request, xml.etree.ElementTree as ET
URL='https://tipi.bison-fute.gouv.fr/bison-fute-ouvert/publicationsDIR/Evenementiel-DIR/grt/RRN/content.xml'
SOURCE='https://transport.data.gouv.fr/datasets/evenements-routiers-sur-le-reseau-routier-national-non-concede'
LABELS={'Accident':'Accident','AbnormalTraffic':'Circulation perturbée','Roadworks':'Travaux','MaintenanceWorks':'Entretien routier','ConstructionWorks':'Travaux','GeneralObstruction':'Obstacle','VehicleObstruction':'Véhicule gênant','EnvironmentalObstruction':'Obstacle naturel','PoorEnvironmentConditions':'Conditions météo difficiles','RoadOrCarriagewayOrLaneManagement':'Restriction de circulation','SpeedManagement':'Restriction de vitesse'}
DETAILS={'roadClosed':'Route fermée','carriagewayClosures':'Chaussée fermée','laneClosures':'Voie fermée','weightRestrictionInOperation':'Restriction de poids','heightRestrictionInOperation':'Restriction de hauteur','widthRestrictionInOperation':'Restriction de largeur','alternatingTrafficFlow':'Circulation alternée','closedPermanentlyForTheWinter':'Fermeture hivernale'}
def get(node,tag):
 return node.findtext('.//{*}'+tag)
def timestamp(s):
 try:return dt.datetime.fromisoformat(s.replace('Z','+00:00')).astimezone(dt.timezone.utc)
 except (ValueError,TypeError,AttributeError):return None
def convert(raw,now=None):
 now=now or dt.datetime.now(dt.timezone.utc)
 root=ET.fromstring(raw);published=get(root,'publicationTime')
 if not timestamp(published):raise ValueError('Missing publication timestamp')
 events=[];skipped=0
 for sit in root.findall('.//{*}situation'):
  if get(sit,'informationStatus') not in ('real',None):continue
  for r in sit.findall('{*}situationRecord'):
   start=get(r,'overallStartTime');end=get(r,'overallEndTime')
   if get(r,'validityStatus')=='suspended' or (timestamp(end) and timestamp(end)<now):continue
   points=[]
   for p in r.findall('.//{*}pointCoordinates'):
    try:
     lat=float(get(p,'latitude'));lon=float(get(p,'longitude'))
     if math.isfinite(lat) and math.isfinite(lon) and abs(lat)<=90 and abs(lon)<=180:points.append([lat,lon])
    except (ValueError,TypeError):pass
   if not points:skipped+=1;continue
   kind=r.get('{http://www.w3.org/2001/XMLSchema-instance}type','').split(':')[-1]
   subtype=get(r,'roadOrCarriagewayOrLaneManagementType')
   comments=[' '.join(v.text.split()) for c in r.findall('.//{*}generalPublicComment') for v in c.findall('.//{*}value') if v.text and v.get('lang','fr')=='fr']
   events.append(dict(id=r.get('id') or sit.get('id'),lat=points[0][0],lon=points[0][1],title=DETAILS.get(subtype,LABELS.get(kind,'Événement routier')),detail=' · '.join(dict.fromkeys(comments)),category=kind,start=start,end=end,phase='planned' if timestamp(start) and timestamp(start)>now else 'current',road=get(r,'roadNumber') or '',city='',severity=get(sit,'overallSeverity'),updatedAt=get(r,'situationRecordVersionTime'),direction=get(r,'tpegDirection'),locationPoints=points,geometry=None))
 return dict(schemaVersion=1,source=SOURCE,sourceLabel='Bison Futé / DIR',license='Licence Ouverte 2.0',coverage='Réseau routier national non concédé',frequency='hourly',updatedAt=published,observedAt=now.isoformat(),events=events,unlocatedRecords=skipped)
def main():
 p=argparse.ArgumentParser();p.add_argument('--input',type=pathlib.Path);p.add_argument('--output',type=pathlib.Path,default=pathlib.Path(__file__).resolve().parents[1]/'public/data/national.json');a=p.parse_args()
 if a.input:raw=a.input.read_bytes()
 else:
  with urllib.request.urlopen(urllib.request.Request(URL,headers={'User-Agent':'CapRoute open-data importer'}),timeout=45) as r:raw=r.read(15_000_001)
 if len(raw)>15_000_000:raise ValueError('Unexpected feed size')
 data=convert(raw);a.output.parent.mkdir(parents=True,exist_ok=True);temp=a.output.with_suffix('.tmp');temp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')));temp.replace(a.output)
 print(len(data['events']),'events; published',data['updatedAt'])
if __name__=='__main__':main()
