const parisDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'});
const parisTime=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const parisDate=now=>parisDay.format(now);
export const parisClock=now=>parisTime.format(now);
export const dayLabel=day=>new Date(day+'T12:00:00Z').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short',timeZone:'Europe/Paris'});
function minutes(value){
  const found=/^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/.exec(value);
  return found?Number(found[1])*60+Number(found[2]):NaN;
}
export function departuresFor(data,day){
  const i=data?.days?.indexOf(day)??-1;
  if(i<0||i>7)return [];
  return data.patterns.flatMap(pattern=>pattern.departures.flatMap(([value,mask])=>{
    const time=minutes(value);
    if(!(mask&(1<<i))||!Number.isFinite(time))return [];
    const clock=String(Math.floor(time/60)%24).padStart(2,'0')+':'+String(time%60).padStart(2,'0');
    return [{day,pattern,time,clock,label:clock+(time>=1440?' (J+'+Math.floor(time/1440)+')':'')}];
  })).sort((a,b)=>a.time-b.time||a.pattern.to.localeCompare(b.pattern.to,'fr'));
}
export function nearestDeparture(departures,threshold){
  const target=minutes(threshold);
  const index=departures.findIndex(d=>d.time>=target);
  return index<0?Math.max(0,departures.length-1):index;
}
