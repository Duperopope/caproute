import { distance, prepareRoute } from './navigation.js';

const valid = p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;
const delta = (a,b) => ((b-a+540)%360)-180;
const wrap = n => ((n+540)%360)-180;
const maximumOffset = 70;
function projections(route, stop) {
  const point=[stop.lat,stop.lon];
  if(!valid(point))return [];
  const candidates=[];
  for(const segment of route.segments){
    const scale=Math.max(1e-8,Math.cos((segment.a[0]+segment.b[0])/2*Math.PI/180));
    const dx=delta(segment.a[1],segment.b[1])*scale,dy=segment.b[0]-segment.a[0];
    const px=delta(segment.a[1],point[1])*scale,py=point[0]-segment.a[0];
    const fraction=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy)));
    const snapped=[segment.a[0]+fraction*dy,wrap(segment.a[1]+fraction*delta(segment.a[1],segment.b[1]))];
    const offset=distance(point,snapped),position=segment.start+fraction*segment.length;
    if(offset<=maximumOffset){
      const previous=candidates.at(-1);
      if(previous && Math.abs(previous.position-position)<.01){if(offset<previous.offset)candidates[candidates.length-1]={position,offset};}
      else candidates.push({position,offset});
    }
  }
  return candidates;
}
// Global sequence alignment: forward/backward dynamic programs preserve GTFS order.
// Prefix/suffix minima keep each transition linear in the candidate count.
function align(rows) {
  const forward=rows.map(row=>row.map(()=>Infinity)),backward=rows.map(row=>row.map(()=>Infinity)),parent=rows.map(row=>row.map(()=>-1));
  rows[0].forEach((c,j)=>forward[0][j]=c.offset);
  for(let i=1;i<rows.length;i++){
    let k=0,best=Infinity,bestIndex=-1;
    rows[i].forEach((c,j)=>{
      while(k<rows[i-1].length && rows[i-1][k].position<=c.position+.001){
        if(forward[i-1][k]<best){best=forward[i-1][k];bestIndex=k;}k++;
      }
      forward[i][j]=best+c.offset;parent[i][j]=bestIndex;
    });
  }
  let last=-1,total=Infinity;
  forward.at(-1).forEach((cost,j)=>{if(cost<total){total=cost;last=j;}});
  if(last<0)return null;
  const chosen=Array(rows.length);
  for(let i=rows.length-1;i>=0;i--){chosen[i]=rows[i][last];last=parent[i][last];}
  rows.at(-1).forEach((c,j)=>backward.at(-1)[j]=c.offset);
  for(let i=rows.length-2;i>=0;i--){
    let k=rows[i+1].length-1,best=Infinity;
    for(let j=rows[i].length-1;j>=0;j--){
      while(k>=0 && rows[i+1][k].position>=rows[i][j].position-.001){best=Math.min(best,backward[i+1][k]);k--;}
      backward[i][j]=best+rows[i][j].offset;
    }
  }
  // An almost equally good complete sequence, but >40 m away along the route,
  // cannot safely establish an announcement order on repeated geometry.
  const budget=Math.max(5,rows.length*.5);
  const ambiguous=rows.some((row,i)=>row.some((c,j)=>Math.abs(c.position-chosen[i].position)>40 && forward[i][j]+backward[i][j]-c.offset<=total+budget));
  return {chosen,ambiguous};
}
function sourcePositions(points, stops) {
  // shapeIndex is interpolated from the two GTFS shape_dist_traveled columns.
  // Presence of a corrupt source reference must fail closed, not be guessed away.
  const cumulative=[0];
  for(let i=1;i<points.length;i++){const size=distance(points[i-1],points[i]);cumulative.push(cumulative[i-1]+(size>.001?size:0));}
  const chosen=[];
  let previous=-Infinity;
  for(const stop of stops){
    const index=stop?.shapeIndex;
    if(!Number.isFinite(index)||index<0||index>points.length-1||index<previous)return {error:'Les repères de distance GTFS sont invalides ou ne respectent pas l’ordre des arrêts. Guidage indisponible.'};
    if(!valid([stop.lat,stop.lon]))return {error:'Un arrêt GTFS contient des coordonnées invalides. Guidage indisponible.'};
    const start=Math.floor(index),end=Math.min(start+1,points.length-1),fraction=index-start;
    const a=points[start],b=points[end];
    const point=[a[0]+fraction*(b[0]-a[0]),wrap(a[1]+fraction*delta(a[1],b[1]))];
    const offset=distance(point,[stop.lat,stop.lon]);
    if(offset>maximumOffset)return {error:'Un repère de distance GTFS situe un arrêt à plus de 70 mètres du tracé. Guidage indisponible.'};
    chosen.push({position:cumulative[start]+fraction*(cumulative[end]-cumulative[start]),offset});
    previous=index;
  }
  return {chosen,ambiguous:false};
}
export function serviceView(pattern) {
  const source=pattern && typeof pattern==='object'?pattern:{};
  const points=Array.isArray(source.points)?source.points:[];
  const usable=points.length>=2 && points.every(valid);
  const stops=Array.isArray(source.stops)?source.stops:[];
  const base={...source,continuous:false,points:[],segments:usable?[points]:[],orientation:{verified:false,source:'GTFS stop_sequence'},announcementOrderUsable:false,
    stops:stops.map(stop=>({...stop,position:null,distanceFromTrace:null}))};
  const fail=guidanceIssue=>({...base,guidanceIssue});
  if(!usable)return fail('Le tracé GTFS est absent ou invalide. Consultation des arrêts uniquement.');
  if(stops.length<2)return fail('La séquence GTFS ne contient pas assez d’arrêts pour vérifier le tracé.');
  let route;
  try {route=prepareRoute(points);}catch{return fail('Le tracé GTFS ne contient pas de parcours exploitable.');}
  const hasSourceReferences=stops.every(stop=>stop?.shapeIndex!==undefined && stop?.shapeIndex!==null);
  let result;
  if(hasSourceReferences){
    result=sourcePositions(points,stops);
    if(result.error)return fail(result.error);
  }else{
    const rows=stops.map(stop=>projections(route,stop||{}));
    // Partial references still constrain the global alignment where available.
    for(let i=0;i<stops.length;i++)if(stops[i]?.shapeIndex!==undefined && stops[i]?.shapeIndex!==null){
      const reference=sourcePositions(points,[stops[i]]);
      if(reference.error)return fail(reference.error);
      rows[i]=reference.chosen;
    }
    if(rows.some(row=>!row.length))return fail('Au moins un arrêt GTFS est invalide ou situé à plus de 70 mètres du tracé. Guidage indisponible.');
    result=align(rows);
  }
  if(!result)return fail('Le tracé ne permet pas de respecter l’ordre des arrêts GTFS. Guidage indisponible.');
  if(result.ambiguous)return fail('Plusieurs positions sur le tracé correspondent à la séquence d’arrêts GTFS. Guidage indisponible en raison de cette ambiguïté.');
  // Distinct stops that all collapse onto one point cannot establish direction.
  if(result.chosen.at(-1).position-result.chosen[0].position<1)return fail('La séquence d’arrêts ne permet pas de vérifier le sens du tracé.');
  return {...base,continuous:true,points,segments:[],orientation:{verified:true,source:hasSourceReferences?'GTFS shape_dist_traveled':'GTFS stop_sequence'},announcementOrderUsable:true,guidanceIssue:'',
    stops:stops.map((stop,i)=>({...stop,position:result.chosen[i].position,distanceFromTrace:result.chosen[i].offset}))};
}
