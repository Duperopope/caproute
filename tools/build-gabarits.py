#!/usr/bin/env python3
"""Extract explicit OSM restrictions, without evaluating conditions or access.

Install osmium==4.4.0 in an isolated environment, then run with a local PBF path.
No network calls. Output coordinates follow the OSM way order. Plain numeric
fields expose only unqualified tags; qualified values stay in restrictions.
"""
import argparse
import datetime as dt
import hashlib
import json
import math
import re
from pathlib import Path

FIELDS = {'maxheight': 'height', 'maxwidth': 'width', 'maxlength': 'length',
          'maxweight': 'weight', 'maxaxleload': 'axle'}
SOURCE = 'https://download.bbbike.org/osm/bbbike/Lyon/Lyon.osm.pbf'
DOCS = ['https://wiki.openstreetmap.org/wiki/Key:' + k for k in FIELDS] + [
    'https://wiki.openstreetmap.org/wiki/Conditional_restrictions',
    'https://wiki.openstreetmap.org/wiki/Tag:amenity%3Dparking']


def number(value, field):
    """Strict unit parser. No guessing commas, ranges, lists, or conditions."""
    value = value.strip()
    m = re.fullmatch(r'(\d+(?:\.\d+)?)\s*(m|cm|t|kg|lbs)?', value)
    if m:
        val, unit = float(m[1]), m[2]
        factors = {None: 1, 't': 1, 'kg': .001, 'lbs': .00045359237} if field in ('weight', 'axle') else {None: 1, 'm': 1, 'cm': .01}
        if unit not in factors or not math.isfinite(val) or val <= 0:
            return None
        return round(val * factors[unit], 6)
    if field not in ('weight', 'axle'):
        m = re.fullmatch(r'(\d+)\s*\'\s*(\d+(?:\.\d+)?)\s*"', value)
        if m and float(m[2]) < 12:
            return round(int(m[1]) * .3048 + float(m[2]) * .0254, 6)
    return None


def restriction_tags(tags):
    return {k: v for k, v in tags.items() if k.split(':')[0] in FIELDS}


def restriction_record(tags):
    raw = restriction_tags(tags)
    output = {'raw': raw, 'restrictions': [], 'conditional': False,
              'direction': 'both-or-unspecified', 'oneway': tags.get('oneway', 'unspecified')}
    for key, value in sorted(raw.items()):
        parts = key.split(':')
        field = FIELDS[parts[0]]
        conditional = 'conditional' in parts
        direction = 'forward' if 'forward' in parts else 'backward' if 'backward' in parts else 'both-or-unspecified'
        entry = {'key': key, 'field': field, 'raw': value, 'conditional': conditional,
                 'direction': direction, 'qualifiers': parts[1:]}
        numeric = None if conditional else number(value, field)
        if numeric is not None:
            entry['value'] = numeric
            entry['unit'] = 't' if field in ('weight', 'axle') else 'm'
            if len(parts) == 1:
                output[field] = numeric
        output['restrictions'].append(entry)
        output['conditional'] |= conditional
    directions = {r['direction'] for r in output['restrictions']}
    if len(directions) == 1:
        output['direction'] = directions.pop()
    else:
        output['direction'] = 'mixed'
    for key in ('access', 'vehicle', 'motor_vehicle', 'hgv', 'bus', 'tunnel', 'bridge', 'barrier', 'highway', 'maxweight:reason'):
        if key in tags:
            output.setdefault('context', {})[key] = tags[key]
    return output


def explicit_parking(tags):
    return tags.get('amenity') in ('parking', 'parking_space') and (
        tags.get('hgv') in ('yes', 'designated', 'only') or
        bool(re.fullmatch(r'[1-9]\d*', tags.get('capacity:hgv', ''))))


def extract(path):
    import osmium
    class Extract(osmium.SimpleHandler):
        def __init__(self):
            super().__init__()
            self.limits, self.parking, self.nodes = [], [], {}
            self.road_nodes = set()
            self.missing_geometry = 0

        def record(self, obj, kind, tags, points):
            if not points:
                return None
            point = points[len(points) // 2]
            return {'id': f'{kind}/{obj.id}', 'name': tags.get('name') or tags.get('ref') or ('Stationnement poids lourds' if explicit_parking(tags) else 'Restriction cartographiée'),
                    'lat': point[0], 'lon': point[1], 'points': points,
                    'url': f'https://www.openstreetmap.org/{kind}/{obj.id}',
                    'osmUpdatedAt': obj.timestamp.isoformat(), 'osmVersion': obj.version}

        def node(self, obj):
            tags = dict(obj.tags)
            if not restriction_tags(tags) and not explicit_parking(tags):
                return
            if not obj.location.valid():
                self.missing_geometry += 1
                return
            points = [[round(obj.lat, 7), round(obj.lon, 7)]]
            record = self.record(obj, 'node', tags, points)
            if restriction_tags(tags):
                self.nodes[obj.id] = {**record, **restriction_record(tags)}
            if explicit_parking(tags):
                keep = ('amenity','hgv','capacity:hgv','access','fee','parking','opening_hours','name','operator')
                self.parking.append({**record, 'raw': {k: tags[k] for k in keep if k in tags}})

        def way(self, obj):
            tags = dict(obj.tags)
            road = 'highway' in tags and tags.get('area') != 'yes'
            if road:
                self.road_nodes.update(n.ref for n in obj.nodes)
            if not (road and restriction_tags(tags)) and not explicit_parking(tags):
                return
            try:
                points = [[round(n.lat, 7), round(n.lon, 7)] for n in obj.nodes]
            except osmium.InvalidLocationError:
                self.missing_geometry += 1
                return
            record = self.record(obj, 'way', tags, points)
            if not record:
                return
            if road and restriction_tags(tags):
                self.limits.append({**record, **restriction_record(tags)})
            if explicit_parking(tags):
                keep = ('amenity','hgv','capacity:hgv','access','fee','parking','opening_hours','name','operator')
                self.parking.append({**record, 'raw': {k: tags[k] for k in keep if k in tags}})
    handler = Extract()
    handler.apply_file(str(path), locations=True, idx='flex_mem')
    handler.limits.extend(record for key, record in handler.nodes.items() if key in handler.road_nodes)
    reader = osmium.io.Reader(str(path))
    header = reader.header()
    source_date = header.get('osmosis_replication_timestamp') or None
    bounds = [[b.bottom_left.lon, b.bottom_left.lat, b.top_right.lon, b.top_right.lat] for b in [header.box()]]
    reader.close()
    return {'updatedAt': dt.datetime.now(dt.timezone.utc).isoformat(), 'sourceUpdatedAt': source_date,
            'source': SOURCE, 'license': 'ODbL-1.0', 'licenseUrl': 'https://opendatacommons.org/licenses/odbl/1-0/',
            'attribution': '© les contributeurs OpenStreetMap · extrait BBBike',
            'sourceSha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'sourceBytes': path.stat().st_size,
            'documentation': DOCS, 'bounds': bounds, 'units': {'height':'m','width':'m','length':'m','weight':'t','axle':'t'},
            'coverage': 'Extrait BBBike Lyon. Ways routiers et nœuds appartenant à une voie routière. Relations non interprétées. Géométries conservées dans le sens OSM. Les points des surfaces de stationnement sont leurs contours.',
            'notice': 'Repères déclarés dans OpenStreetMap, incomplets et susceptibles d’être périmés. Conditions non évaluées. Aucune conclusion de passage sûr ou d’accès autorisé.',
            'missingGeometry': handler.missing_geometry,
            'limits': sorted(handler.limits, key=lambda row: row['id']),
            'parking': sorted(handler.parking, key=lambda row: row['id'])}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf', type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'public/data/gabarits.json')
    args = parser.parse_args()
    result = extract(args.pbf)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(json.dumps({key: result[key] for key in ('sourceUpdatedAt','bounds','missingGeometry')}))
    print(len(result['limits']), 'restrictions', len(result['parking']), 'parkings')
