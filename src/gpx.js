import { english, t } from './i18n.js';
// GPX 1.1 contains the planned track only, never live guidance or vehicle data.
const description = t('Trajet préparé avec CapRoute. Calcul : Valhalla lorsque applicable. Données cartographiques : © OpenStreetMap contributors (ODbL), https://www.openstreetmap.org/copyright. Ce fichier ne garantit ni le respect du gabarit du véhicule ni les restrictions et conditions réelles de circulation.', "Route prepared with CapRoute. Routing: Valhalla where applicable. Map data: © OpenStreetMap contributors (ODbL), https://www.openstreetmap.org/copyright. This file does not guarantee vehicle clearance or compliance with actual restrictions and traffic conditions.");
function escapeXML(value) {
  return String(value).replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
function coordinate(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new TypeError(t('Le trajet contient des coordonnées invalides.', "The route contains invalid coordinates."));
  return `lat="${lat}" lon="${lon}"`;
}
export function toGPX(route, places = []) {
  if (!route || !Array.isArray(route.points) || route.points.length < 2) throw new TypeError(t('Aucun tracé exploitable à exporter.', "No usable route geometry to export."));
  if (!Array.isArray(places)) throw new TypeError(t('Les étapes du trajet sont invalides.', "The route waypoints are invalid."));
  const track = route.points.map(point => {
    if (!Array.isArray(point)) throw new TypeError(t('Le trajet contient un point invalide.', "The route contains an invalid point."));
    return `      <trkpt ${coordinate(point[0], point[1])}/>`;
  }).join('\n');
  const waypoints = places.map((place, index) => {
    if (!place || typeof place !== 'object') throw new TypeError(t('Une étape du trajet est invalide.', "A route waypoint is invalid."));
    const name = typeof place.name === 'string' && place.name.trim() ? place.name : `${t('Étape', 'Waypoint')} ${index + 1}`;
    return `  <wpt ${coordinate(place.lat, place.lon)}><name>${escapeXML(name)}</name></wpt>`;
  });
  return ['<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="CapRoute" xmlns="http://www.topografix.com/GPX/1/1">',
    `  <metadata><name>${t('Trajet CapRoute', 'CapRoute route')}</name><desc>${escapeXML(description)}</desc><link href="https://www.openstreetmap.org/copyright"><text>© OpenStreetMap contributors — ODbL</text></link></metadata>`,
    ...waypoints,
    `  <trk><name>${t('Trajet CapRoute', 'CapRoute route')}</name>`,
    `    <desc>${escapeXML(description)}</desc>`,
    '    <trkseg>', track, '    </trkseg>', '  </trk>', '</gpx>', ''].join('\n');
}
export function downloadGPX(route, places = []) {
  const xml = toGPX(route, places);
  const url = URL.createObjectURL(new Blob([xml], { type:'application/gpx+xml;charset=utf-8' }));
  const link = document.createElement('a');
  try {
    link.href = url;
    link.download = english ? 'caproute-route.gpx' : 'caproute-trajet.gpx';
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    // Let the browser consume the download before releasing its local object URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
