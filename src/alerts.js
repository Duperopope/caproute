// Official links observed on tcl.fr on 2026-12-15. No incident text is copied.
export const ALERTS_SOURCE = 'https://data.grandlyon.com/fr/datapusher/ws/rdata/tcl_sytral.tclalertetrafic_2/all.json';
export const TRAFFIC_URL = 'https://www.tcl.fr/se-deplacer/info-trafic';
const verifiedCodes = new Set(["104B", "107", "109", "115", "117", "119", "127", "130", "132", "133", "148", "2031", "2083", "2085", "2089", "2109", "2110", "2135", "3082", "3083", "3085", "3087", "3093", "3099", "31", "3100", "3104", "3111", "3112", "3113", "3114", "3129", "3139", "3142", "34", "35", "36", "37", "40", "41", "4131", "4134", "4136", "4163", "4164", "4166", "4167", "4168", "4169", "4170", "4179", "4200", "4202", "4214", "4218", "4220", "4222", "4229", "4238", "4244", "4245", "4248", "4249", "4250", "4255", "43", "44", "46", "49", "5005", "5008", "5032", "5034", "5049", "5060", "5071", "5110", "5115", "5116", "5120", "5123", "5126", "5133", "5136", "5137", "52", "55", "59", "60", "6025", "6031", "6034", "6035", "6044", "6045", "63", "64", "67", "68", "72", "7601", "80", "85", "86", "93", "941", "963", "964", "971", "972", "973", "974", "980", "982", "A", "A32", "A71", "B", "BR60", "C", "C12", "C15", "C16", "C17", "C2", "C20", "C20EX", "C21", "C23", "C25", "C27", "C5", "C8", "D", "F1", "F2", "J697", "J818", "J842", "J878", "JD767", "JD801", "JD802", "JD803", "JD805", "JD806", "JD809", "JD810", "JD812", "JD860", "JD867", "JD921", "JD922", "JD952", "JD958", "JD959", "JD990", "JD997", "PL1", "T7", "TB11"]);

export function lineUrl(code) {
  const value = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
  if (value === 'C1') return 'https://www.tcl.fr/lignes/bus-chrono-c1';
  return verifiedCodes.has(value)
    ? 'https://www.tcl.fr/se-deplacer/infos-trafic-accessibilite/trafic/line%3ASYTNEX%3A' + encodeURIComponent(value)
    : TRAFFIC_URL;
}

function unavailable(reason) {
  return { status: 'unavailable', updatedAt: null, fetchedAt: null,
    source: ALERTS_SOURCE, url: TRAFFIC_URL, alerts: [], reason,
    message: 'Consultez les perturbations sur TCL. Le flux en direct nécessite un accès Data Grand Lyon.' };
}

/** An authenticated gateway may supply normalized alerts. Never put source credentials in this client. */
export async function loadAlerts(signal, { endpoint, fetchImpl = globalThis.fetch } = {}) {
  if (signal?.aborted) throw signal.reason || new DOMException('Aborted', 'AbortError');
  // The documented public source returns HTTP 401 without a producer account.
  if (!endpoint) return unavailable('authentication-required');
  try {
    const response = await fetchImpl(endpoint, { signal, headers: { Accept: 'application/json' } });
    if (!response.ok) return unavailable(response.status === 401 || response.status === 403 ? 'authentication-required' : 'service-unavailable');
    const data = await response.json();
    if (!Array.isArray(data.alerts) || !Number.isFinite(Date.parse(data.updatedAt))) return unavailable('invalid-response');
    const alerts = data.alerts.map(item => {
      if (!item || typeof item.id !== 'string' || typeof item.title !== 'string' || !Array.isArray(item.lines) || !item.lines.every(line => typeof line === 'string')) throw new Error('Invalid alert');
      return { id: item.id, lines: item.lines, title: item.title, detail: typeof item.detail === 'string' ? item.detail : '',
        start: Number.isFinite(Date.parse(item.start)) ? item.start : null,
        end: Number.isFinite(Date.parse(item.end)) ? item.end : null,
        url: lineUrl(item.lines[0]) };
    });
    const age = Date.now() - Date.parse(data.updatedAt);
    if (age < -60000) return unavailable('invalid-response');
    return { status: age > 15 * 60 * 1000 ? 'stale' : 'live', updatedAt: data.updatedAt,
      fetchedAt: new Date().toISOString(), source: ALERTS_SOURCE, url: TRAFFIC_URL, alerts,
      message: age > 15 * 60 * 1000 ? 'Dernier relevé ancien. Consultez TCL pour la situation actuelle.' : 'Dernier relevé des perturbations TCL.' };
  } catch (error) {
    if (signal?.aborted || error.name === 'AbortError') throw error;
    return unavailable('service-unavailable');
  }
}

export function isOfficialUrl(url){
  try{
    const u=new URL(url);
    return u.origin==='https://www.tcl.fr'&&!u.username&&!u.password;
  }catch{return false;}
}
const parisDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'});
export function isFreshBulletin(data,now=Date.now()){
  const age=now-Date.parse(data?.observedAt);
  return age>=-60000&&age<=7200000&&data?.serviceDate===parisDay.format(now);
}
export function bulletinFor(data,line){
  if(!line||data?.kind!=='official-card-summaries')return null;
  const ids=new Set([line.code,...line.variants.map(v=>v.internalCode)]);
  return data.lines.find(card=>ids.has(card.code)&&isOfficialUrl(card.trafficUrl)
    &&typeof card.label==='string'&&typeof card.statement==='string'&&typeof card.severity==='string')||null;
}
