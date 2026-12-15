#!/usr/bin/env python3
"""Private, one-shot TCL adapter. See docs/flux.md before enabling."""
import argparse
import base64
import datetime as dt
import hashlib
import html
import json
import os
from pathlib import Path
import re
import tempfile
import urllib.request

SOURCE = 'https://data.grandlyon.com/fr/datapusher/ws/rdata/tcl_sytral.tclalertetrafic_2/all.json'
ROOT = Path(__file__).resolve().parents[1]
MAX_BYTES = 4 * 1024 * 1024

class RefuseRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ValueError('Redirection refusée')

def text(value, limit=4000):
    if not isinstance(value, str):
        return ''
    value = html.unescape(re.sub(r'<[^>]*>', ' ', value))
    # Free text can contain telephone numbers, email addresses or URLs.
    value = re.sub(r'https?://\S+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?<!\w)(?:\+33|0)[1-9](?:[ .-]?\d{2}){4}(?!\w)', '[coordonnée retirée]', value)
    return ' '.join(value.split())[:limit]

def date(value):
    if not isinstance(value, str):
        return None
    try:
        parsed = dt.datetime.fromisoformat(value.replace('Z', '+00:00'))
        # Never invent a timezone for provider timestamps.
        return parsed.isoformat() if parsed.tzinfo else None
    except ValueError:
        return None

def normalize_alerts(payload, lines, now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    records = payload.get('values') if isinstance(payload, dict) else None
    if not isinstance(records, list):
        raise ValueError('Schéma source non confirmé')
    alerts = []
    for row in records:
        if not isinstance(row, dict) or not all(k in row for k in ('ligne_cli', 'titre', 'message')):
            raise ValueError('Schéma source non confirmé')
        code = str(row['ligne_cli']).strip().upper()
        if code not in lines:
            continue
        title, detail = text(row['titre'], 300), text(row['message'])
        if not title:
            raise ValueError('Titre absent')
        start, end = date(row.get('debut')), date(row.get('fin'))
        if end and dt.datetime.fromisoformat(end) < now:
            continue
        identifier = hashlib.sha256(json.dumps([code,title,detail,start,end]).encode()).hexdigest()[:20]
        alerts.append(dict(id=identifier, lines=[code], title=title, detail=detail, start=start,end=end))
    return dict(status='available',updatedAt=now.isoformat(),observedAt=now.isoformat(),sourceUpdatedAt=None,
                expiresAt=(now+dt.timedelta(minutes=5)).isoformat(),source=SOURCE,producer='SYTRAL Mobilités',alerts=alerts)

def destination(directory):
    raw = Path(directory).expanduser().absolute()
    if any(p.is_symlink() for p in (raw,*raw.parents)):
        raise ValueError('Destination symbolique refusée')
    resolved = raw.resolve()
    if resolved == ROOT or ROOT in resolved.parents:
        raise ValueError('Sortie dans le dépôt refusée')
    resolved.mkdir(mode=0o700,parents=True,exist_ok=True)
    if resolved.stat().st_mode & 0o077:
        raise ValueError('Le dossier de sortie doit être privé (0700)')
    return resolved

def write_private(directory, payload):
    target=destination(directory)
    fd, name=tempfile.mkstemp(prefix='.alerts-',dir=target)
    try:
        with os.fdopen(fd,'w') as stream:
            json.dump(payload,stream,ensure_ascii=False);stream.flush();os.fsync(stream.fileno())
        os.replace(name,target/'alerts.json')
    finally:
        if Path(name).exists(): Path(name).unlink()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--enable-authorized-alerts',action='store_true',help='Activer après confirmation de la licence, des droits et du schéma')
    parser.add_argument('--lines',default='',help='Codes client exacts, séparés par des virgules')
    parser.add_argument('--output-dir',default=str(Path.home()/'.cache/caproute-private'))
    args=parser.parse_args()
    if not args.enable_authorized_alerts:
        parser.exit(0,'Source désactivée. Consulter docs/flux.md.\n')
    lines={v.strip().upper() for v in args.lines.split(',') if v.strip()}
    if not lines or any(not re.fullmatch(r'[A-Z0-9]{1,12}',v) for v in lines):
        parser.error('Préciser les codes exacts des lignes')
    user,password=os.environ.get('GL_USER'),os.environ.get('GL_PASSWORD')
    if not user or not password:
        parser.exit(2,'Identifiants techniques absents. Aucune requête effectuée.\n')
    try:
        destination(args.output_dir)
        credentials=base64.b64encode((user+':'+password).encode()).decode()
        request=urllib.request.Request(SOURCE,headers={'Accept':'application/json','Authorization':'Basic '+credentials})
        with urllib.request.build_opener(RefuseRedirect).open(request,timeout=20) as response:
            data=response.read(MAX_BYTES+1)
            if len(data)>MAX_BYTES: raise ValueError('Réponse trop volumineuse')
        payload=normalize_alerts(json.loads(data),lines)
        write_private(args.output_dir,payload)
    except Exception:
        # Never print a response body, a request or credential-bearing exception.
        parser.exit(1,'Collecte non aboutie. Vérifier accès technique, schéma et droits. Aucun contenu source journalisé.\n')
    print('Relevé réduit privé enregistré. Expiration après cinq minutes.')

if __name__=='__main__': main()
