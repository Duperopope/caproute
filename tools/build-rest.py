#!/usr/bin/env python3
"""Import the official Bison Futé truck-parking workbook using Python stdlib only."""
import argparse
import datetime as dt
import hashlib
import io
import json
import math
from pathlib import Path
import re
import urllib.request
import xml.etree.ElementTree as ET
import zipfile

SOURCE = "https://www.bison-fute.gouv.fr/action-e.html"
WORKBOOK = "https://www.bison-fute.gouv.fr/IMG/xlsx/Donnees_statiques_aire_PL_2025_SCA.xlsx"
LICENSE = "https://www.bison-fute.gouv.fr/IMG/pdf/ETALAB-Licence-Ouverte-v2-0.pdf"
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
ROOT = Path(__file__).resolve().parents[1]


def rows(content):
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        strings = ["".join(node.itertext()) for node in ET.fromstring(
            archive.read("xl/sharedStrings.xml")).findall("m:si", NS)]
        for row in ET.fromstring(archive.read("xl/worksheets/sheet1.xml")).findall(".//m:row", NS):
            fields = {}
            for cell in row.findall("m:c", NS):
                column = re.sub(r"\d", "", cell.attrib["r"])
                # Only extract public location and truck-capacity columns.
                if column not in {"A", "B", "C", "D", "F"}:
                    continue
                value = cell.find("m:v", NS)
                if value is not None:
                    fields[column] = (strings[int(value.text)] if cell.get("t") == "s" else value.text).strip()
            if fields.get("A"):
                yield int(row.attrib["r"]), fields


def capacity(value):
    if value is None or value == "":
        return None
    try:
        n = float(value)
        return int(n) if math.isfinite(n) and n.is_integer() and 0 <= n < 10000 else None
    except (ValueError, TypeError):
        return None


def location(value):
    # Reject ambiguous degree notation rather than silently reinterpret it.
    if not isinstance(value, str) or not re.fullmatch(r"\s*[+-]?\d+(?:\.\d+)?\s*,\s*[+-]?\d+(?:\.\d+)?\s*", value):
        return None
    lat, lon = map(float, value.split(","))
    return (lat, lon) if 41 <= lat <= 52 and -6 <= lon <= 10 else None


def build(content, updated_at):
    records = list(rows(content))
    first = records[0][1].get("A", "")
    match = re.search(r"(\d{2})/(\d{2})/(\d{4})", first)
    if not match or "camions" not in records[0][1].get("D", ""):
        raise ValueError("Workbook heading changed. Review source schema.")
    source_date = dt.date(int(match[3]), int(match[2]), int(match[1])).isoformat()
    second = records[1][1]
    if second.get("A") != "Name, City" or "free parking places for trucks" not in second.get("D", ""):
        raise ValueError("Truck capacity columns changed.")
    parking, exclusions = [], {"noTruckCapacity": 0, "invalidCoordinates": 0}
    for number, record in records[2:]:
        free, paid = capacity(record.get("D")), capacity(record.get("F"))
        total = (free or 0) + (paid or 0)
        if total <= 0:
            exclusions["noTruckCapacity"] += 1
            continue
        coords = location(record.get("B"))
        if coords is None:
            exclusions["invalidCoordinates"] += 1
            continue
        parts = [part.strip() for part in record["A"].split("::")]
        name = parts[0]
        city = parts[-1] if len(parts) >= 3 else ""
        parking.append({
            "id": "bison-sca-" + str(number), "lat": coords[0], "lon": coords[1],
            "name": name, "road": record.get("C", ""), "city": city,
            "capacity": total, "freeCapacity": free, "paidCapacity": paid,
            "detail": "Capacité PL déclarée, sans indication d’occupation ni garantie d’accès actuel.",
            "url": SOURCE, "sourceUpdatedAt": source_date,
        })
    if len(parking) < 500:
        raise ValueError("Unexpectedly small national extract. Review source before replacing published data.")
    return {
        "source": SOURCE, "sourceLabel": "Bison Futé — aires PL du réseau autoroutier concédé",
        "license": "Licence Ouverte / Open Licence Etalab 2.0", "licenseUrl": LICENSE,
        "coverage": "France métropolitaine — réseau autoroutier concédé uniquement. Inventaire non exhaustif.",
        "updatedAt": updated_at, "sourceUpdatedAt": source_date,
        "sourceFile": WORKBOOK, "sourceSha256": hashlib.sha256(content).hexdigest(),
        "sourceRecords": len(records) - 2, "excluded": exclusions, "parking": parking,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, help="Local copy of the official XLSX, avoiding a network request.")
    parser.add_argument("--output", type=Path, default=ROOT / "public/data/rest.json")
    parser.add_argument("--updated-at", default=dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"))
    args = parser.parse_args()
    dt.datetime.fromisoformat(args.updated_at.replace("Z", "+00:00"))
    if args.input:
        content = args.input.read_bytes()
    else:
        request = urllib.request.Request(WORKBOOK, headers={"User-Agent": "CapRoute open-data import"})
        with urllib.request.urlopen(request, timeout=60) as response:
            content = response.read(10_000_001)
        if len(content) > 10_000_000:
            raise ValueError("Unexpected source size.")
    data = build(content, args.updated_at)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    temporary = args.output.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(args.output)
    print(json.dumps({"parking": len(data["parking"]), "sourceRecords": data["sourceRecords"],
                      "excluded": data["excluded"], "sourceUpdatedAt": data["sourceUpdatedAt"]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
