#!/usr/bin/env python3
"""Collect only official line-link metadata from one public TCL page."""
import argparse
import datetime as dt
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import urllib.parse
import urllib.request
SOURCE='https://www.tcl.fr/'
TRAFFIC='https://www.tcl.fr/se-deplacer/info-trafic'
class Links(HTMLParser):
 def __init__(self):
  super().__init__();self.cards=[];self.card=None;self.stack=[]
 def handle_starttag(self,tag,attrs):
  attrs=dict(attrs);classes=set(attrs.get('class','').split())
  if tag=='a' and {'teaser-card','trafic-line'} <= classes:
   self.card={'href':attrs.get('href',''),'label':[],'severity':[],'statement':[]};self.stack=[]
  if self.card is None:return
  field=next((v for k,v in [('tcl-line-pictogram_label','label'),('trafic-line_severity','severity'),('trafic-line_statement','statement')] if k in classes),None)
  if tag not in {'img','br','hr','input','meta','link','source','wbr'}:self.stack.append((tag,field))
 def handle_data(self,data):
  if self.card is not None:
   field=next((f for _,f in reversed(self.stack) if f),None)
   if field:self.card[field].append(data)
 def handle_endtag(self,tag):
  if self.card is None:return
  if tag=='a':
   self.cards.append(self.card);self.card=None;self.stack=[];return
  for i in range(len(self.stack)-1,-1,-1):
   if self.stack[i][0]==tag:self.stack=self.stack[:i];break

def build(html,now=None):
 from zoneinfo import ZoneInfo
 now=now or dt.datetime.now(dt.timezone.utc)
 today=now.astimezone(ZoneInfo('Europe/Paris')).date()
 parser=Links();parser.feed(html);links={};excluded=0
 for card in parser.cards:
  u=urllib.parse.urlsplit(urllib.parse.urljoin(SOURCE,card['href']))
  prefix='/se-deplacer/infos-trafic-accessibilite/trafic/'
  path=urllib.parse.unquote(u.path)
  if u.scheme!='https' or u.netloc!='www.tcl.fr' or not path.startswith(prefix):continue
  ref=path[len(prefix):]
  if not re.fullmatch(r'line:SYTNEX:[A-Za-z0-9]{1,14}',ref):continue
  query=urllib.parse.parse_qs(u.query).get('date',[])
  # The leading two digits are opaque. The trailing ddMMyyyy matches the page day.
  if len(query)!=1 or not re.fullmatch(r'\d{10}',query[0]) or query[0][2:]!=today.strftime('%d%m%Y'):
   excluded+=1;continue
  fields={key:' '.join(''.join(card[key]).split()) for key in ['label','severity','statement']}
  if not fields['label']:raise ValueError('Libellé absent')
  entry=dict(code=ref.split(':')[-1],lineRef=ref,trafficUrl=urllib.parse.urlunsplit((u.scheme,u.netloc,u.path,'','')),**fields)
  code=entry['code']
  if code in links and links[code]!=entry:raise ValueError('Cartes contradictoires pour une même ligne')
  links[code]=entry
 if not links:raise ValueError('Aucune carte datée du jour, ancien fichier conservé')
 return dict(kind='official-card-summaries',observedAt=now.astimezone(dt.timezone.utc).isoformat(),serviceDate=today.isoformat(),source=SOURCE,trafficUrl=TRAFFIC,alertsAvailable=False,attribution='contenu extrait du site TCL.fr – date de mise à jour '+today.isoformat(),excludedUndatedOrOtherDays=excluded,lines=sorted(links.values(),key=lambda x:x['code']))
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
 request=urllib.request.Request(SOURCE,headers={'Accept':'text/html','User-Agent':'CapRoute official-link-index/1.1'})
 with urllib.request.urlopen(request,timeout=25) as r:
  if urllib.parse.urlsplit(r.url).netloc!='www.tcl.fr':raise ValueError('Source inattendue')
  raw=r.read(3_000_001)
  if len(raw)>3_000_000:raise ValueError('Page trop volumineuse')
 data=build(raw.decode('utf-8'));a.output.parent.mkdir(parents=True,exist_ok=True)
 temp=a.output.with_suffix('.tmp');temp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');temp.replace(a.output)
 print(len(data['lines']),'résumés officiels datés du jour, aucune fiche téléchargée')
if __name__=='__main__':main()
