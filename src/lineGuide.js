import {distance,locate,prepareRoute,pointAt} from './navigation.js';

export function segmentChoices(variant){
  return (variant?.segments||[]).map((points,index)=>{
    const length=points.slice(1).reduce((sum,p,i)=>sum+distance(points[i],p),0);
    return {index,length};
  }).filter(part=>part.length>=1);
}

// Never join disconnected ways, even when their ends look close on the map.
// Re-project only actual stops of the selected variant onto the chosen part.
export function lineView(variant,part=null,reverse=false){
  if(!variant)return null;
  const partial=!variant.continuous && Number.isInteger(part) && !!variant.segments[part];
  const points=partial?variant.segments[part]:variant.points;
  if(!points.length||(!partial&&!reverse))return variant;
  let path;
  try{path=prepareRoute(reverse?[...points].reverse():points);}catch{return variant;}
  const stops=variant.stops.flatMap(s=>{
    const fix=locate(path,[s.lat,s.lon],null,5);
    return fix.offset>70?[]:[{...s,position:fix.distance,distanceFromTrace:Math.round(fix.offset)}];
  }).sort((a,b)=>a.position-b.position);
  return {...variant,points:path.points,segments:[],continuous:true,stops,partial,reverse,
    from:partial?null:variant.from,to:partial?null:variant.to,stopOrder:'geometric-projection'};
}

export function endpointNames(variant){
  if(!variant?.continuous)return [variant?.from,variant?.to];
  const [start,end]=[variant.points[0],variant.points.at(-1)];
  const near=point=>variant.stops.map(s=>({name:s.name,d:distance(point,[s.lat,s.lon])})).sort((a,b)=>a.d-b.d)[0];
  return [start,end].map((p,i)=>{
    const label=i?variant.to:variant.from;
    if(variant.orientation?.verified&&label&&!variant.partial)return label;
    const stop=near(p);
    if(stop?.d<90)return 'Près de '+stop.name;
    return i?'Fin du tracé':'Début du tracé';
  });
}

// A shape shows a change of heading, not a lane or an authorised turn.
// Inspect a 50 m window and merge adjacent samples of a single bend.
function angle(a,b){
  return Math.atan2((b[1]-a[1])*Math.cos(a[0]*Math.PI/180),b[0]-a[0])*180/Math.PI;
}
export function lineBends(route){
  const bends=[];
  for(const s of route.segments){
    const at=s.start;
    if(at<20||route.length-at<20)continue;
    const a=pointAt(route,at-25),b=s.a,c=pointAt(route,at+25);
    if(distance(a,b)<12||distance(b,c)<12)continue;
    const delta=(angle(b,c)-angle(a,b)+540)%360-180;
    if(Math.abs(delta)<42||Math.abs(delta)>145)continue;
    const last=bends.at(-1);
    if(last&&at-last.at<55){
      if(Math.abs(delta)>Math.abs(last.delta))bends[bends.length-1]={at,delta};
    }else bends.push({at,delta});
  }
  return bends;
}
export function selectVariant(line,id){
  return line?.variants.find(v=>v.id===id)??line?.variants.find(v=>v.continuous&&!v.outsideValidity)??line?.variants[0];
}

// A reused public number can refer to an unrelated geometry in the WFS.
// Do not display endpoints or start guidance if none of its stops match.
export function mismatched(variant){
  return variant?.stopDiagnostics?.candidateCount>0&&variant.stopDiagnostics.matchedCount===0;
}
export function displayVariant(variant,part,reverse){
  if(mismatched(variant))return {...variant,from:null,to:null,continuous:false,segments:[],points:[],stops:[],conflict:true};
  return lineView(variant,part,reverse);
}
