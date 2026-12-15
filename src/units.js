// International foot, pound avoirdupois and international mile, exact SI definitions.
export const imperialFactors = {height:.3048,width:.3048,length:.3048,weight:.00045359237,axle:.00045359237,speed:1.609344};
export function displayValue(si,key,system) {
  return system === 'imperial' && imperialFactors[key] ? si / imperialFactors[key] : si;
}
export function siValue(value,key,system) {
  if (value === '') return '';
  const n = Number(value);
  if (!Number.isFinite(n)) return NaN;
  if (system !== 'imperial' || !imperialFactors[key]) return n;
  const converted = n * imperialFactors[key];
  return key === 'speed' ? Math.floor(converted) : converted;
}
export function unitLabel(key,system,metric) {
  if (system !== 'imperial') return metric;
  return ({height:'ft',width:'ft',length:'ft',weight:'lb',axle:'lb',speed:'mph'})[key] || metric;
}
