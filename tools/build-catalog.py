#!/usr/bin/env python3
"""Extract public line identifiers and official links, without page descriptions."""
import argparse
import datetime
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import Request, urlopen

SOURCE = 'https://www.tcl.fr/lignes'
class CatalogParser(HTMLParser):
    def __init__(self):
        super().__init__(); self.lines = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag != 'a' or 'line-card' not in attrs.get('class', '').split(): return
        title, path = attrs.get('title', ''), attrs.get('href', '')
        if not title or not path.startswith('/lignes/'): return
        if title.startswith('TCL à la demande '):
            category, code, name = 'TCL à la demande', None, title[len('TCL à la demande '):]
        else:
            category, code = title.rsplit(' ', 1); name = code
        self.lines.append({'code':code, 'url':urljoin(SOURCE,path), 'category':category,
                           'name':name, 'deprecated': '(Deprecated)' in title})

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--output', type=Path, required=True)
    ap.add_argument('--html', type=Path, help='Optional previously downloaded official HTML')
    args=ap.parse_args()
    if args.html: content=args.html.read_text()
    else:
        req=Request(SOURCE, headers={'User-Agent':'Mozilla/5.0 (compatible; CapRoute public line catalog)'})
        with urlopen(req, timeout=40) as response: content=response.read().decode('utf-8')
    parser=CatalogParser(); parser.feed(content)
    if len(parser.lines)<100: raise ValueError('Official catalog incomplete or page format changed')
    urls=[r['url'] for r in parser.lines]
    if len(urls)!=len(set(urls)): raise ValueError('Duplicate official links')
    output={'updatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source':SOURCE,
            'description':'Identifiants et liens de fiches publiés dans le catalogue TCL. La présence ne garantit pas un service à une date donnée.',
            'lines':parser.lines}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
    print(len(parser.lines),'official line links')
if __name__=='__main__': main()
