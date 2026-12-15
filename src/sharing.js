// Send only user-approved coordinates. The URL fragment is not part of the HTTP request.
export function routeFragment(places){
  return '#trajet='+places.map(p=>p.lat.toFixed(6)+','+p.lon.toFixed(6)).join('|');
}
export function readFragment(hash){
  if(!hash.startsWith('#trajet=')||hash.length>280)return null;
  let raw;
  try{raw=decodeURIComponent(hash.slice(8)).split('|');}catch{return null;}
  if(raw.length<2||raw.length>5)return null;
  const places=[];
  for(const name of raw){
    if(!/^-?\d{1,3}(?:\.\d{1,8})?,-?\d{1,3}(?:\.\d{1,8})?$/.test(name))return null;
    const [lat,lon]=name.split(',').map(Number);
    if(Math.abs(lat)>90||Math.abs(lon)>180)return null;
    places.push({lat,lon,name:lat.toFixed(5)+', '+lon.toFixed(5)});
  }
  return places;
}

// External map only, never ask Google Maps to calculate a passenger car route for a truck.
export function trafficMap(point){
  if(!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1]) || Math.abs(point[0])>90 || Math.abs(point[1])>180)return null;
  const query=new URLSearchParams({api:'1',map_action:'map',center:point[0].toFixed(2)+','+point[1].toFixed(2),zoom:'12',layer:'traffic'});
  return 'https://www.google.com/maps/@?'+query;
}
