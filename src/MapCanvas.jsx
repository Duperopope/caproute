import {t as tr} from './i18n.js';
import {useEffect,useRef,useState} from 'react';
import {Layers,LocateFixed,Plus,Minus,Maximize,Navigation,Info,X} from 'lucide-react';
import L from 'leaflet';
import {pointAt} from './navigation';
import 'leaflet/dist/leaflet.css';
import './map.css';

const EMPTY=[];
const icon=(html,cls,size=26)=>L.divIcon({html,className:'pin '+cls,iconSize:[size,size],iconAnchor:[size/2,size/2]});
const coord=p=>[p.lat,p.lon];
const node=(tag,text,cls='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;};
function details(p) {
  const el=node('div','');
  el.append(node('b',p.title||p.name));
  if (p.detail || p.address) el.append(node('p',p.detail||p.address));
  if (p.url?.startsWith('https://www.openstreetmap.org/')) {
    const link=node('a',tr("Voir sur OpenStreetMap","View on OpenStreetMap")); link.href=p.url;link.target='_blank';link.rel='noreferrer';el.append(link);
  }
  return el;
}
function pad(map) {
  const target=map.getContainer();
  const sidebar=document.querySelector('.sheet');
  const left=innerWidth>800 && sidebar ? Math.ceil(sidebar.getBoundingClientRect().right)+12 : 0;
  const compact=target.clientHeight<400;
  return {paddingTopLeft:[left+(left?50:34),compact?51:83],paddingBottomRight:[left?106:63,compact?36:68],maxZoom:16,animate:false};
}
function centered(map,latlng,zoom=16) {
  const p=pad(map);
  const a=L.point(p.paddingTopLeft), b=L.point(p.paddingBottomRight);
  map.setView(map.unproject(map.project(latlng,zoom).subtract(a.subtract(b).divideBy(2)),zoom),zoom,{animate:false});
}
function baseRaster(map,onFailure) {
  const layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,updateWhenIdle:true}).addTo(map);
  let errs=0;
  layer.on('tileerror',()=>{ if(++errs>3) onFailure(); });
  layer.on('tileload',()=>{errs=0;});
  return layer;
}
function standardGL() {
  try {
    const ctx=document.createElement('canvas').getContext('webgl2',{failIfMajorPerformanceCaveat:true});
    ctx?.getExtension('WEBGL_lose_context')?.loseContext();return !!ctx;
  }catch{return false;}
}
export function MapCanvas({points,segments=EMPTY,places=EMPTY,stops=EMPTY,transit=false,
  events=EMPTY,badge,focus,onPick,progress,openLayers,locate,tiles,fitId,route,preview,onRasterChange}) {
  const host=useRef(),mapRef=useRef(),fit=useRef(),follow=useRef(true);
  const [unavailable,setUnavailable]=useState(false),[raster,setRaster]=useState(!navigator.onLine);
  const [force,setForce]=useState(0);
  const [capable]=useState(standardGL);
  const tileOSM=tiles==='osm'||!capable||raster;
  useEffect(()=>{onRasterChange(tileOSM);},[tileOSM,onRasterChange]);
  useEffect(()=>{if(tiles==='plan'&&navigator.onLine)setRaster(false);},[tiles]);
  useEffect(()=>{
    const map=L.map(host.current,{attributionControl:false,zoomControl:false,zoomSnap:.25,zoomDelta:1,
      minZoom:2,maxZoom:19,preferCanvas:true,worldCopyJump:true,zoomAnimation:false,fadeAnimation:false,
      markerZoomAnimation:false}).setView([45.755,4.865],12);
    mapRef.current=map;
    const move=()=>{follow.current=false;};
    map.on('dragstart',move);
    const resize=new ResizeObserver(()=>{
      map.invalidateSize({pan:false});
      if(driver.current && follow.current) centered(map,driver.current.getLatLng(),map.getZoom());
      else if(!driver.current) fit.current?.();
    });
    resize.observe(host.current);
    const online=()=>{setRaster(false);setForce(n=>n+1);};
    window.addEventListener('online',online);
    return ()=>{window.removeEventListener('online',online);resize.disconnect();map.remove();};
  },[]);
  useEffect(()=>{
    const map=mapRef.current; let layer;
    const abort=new AbortController();
    setUnavailable(!navigator.onLine);
    const fallback=()=>{if(!abort.signal.aborted)setRaster(true);};
    let timer;
    if(tileOSM) layer=baseRaster(map,()=>{if(!abort.signal.aborted)setUnavailable(true);});
    else {
      timer=setTimeout(fallback,13000);
      import('./mapStyle.js').then(m=>m.vectorLayer(map,abort.signal,fallback)).then(result=>{
        if(abort.signal.aborted){result.remove();return;}
        layer=result;
        const gl=layer.getMaplibreMap();
        if(gl.loaded())clearTimeout(timer);
        gl.once('load',()=>clearTimeout(timer));
      }).catch(fallback);
    }
    return ()=>{abort.abort();clearTimeout(timer);layer?.remove();};
  },[tileOSM,force]);
  useEffect(()=>{
    if(!onPick)return;
    const map=mapRef.current;
    const choose=e=>{const p=e.latlng.wrap(); if(Math.abs(p.lat)<=90) onPick({name:p.lat.toFixed(5)+', '+p.lng.toFixed(5),lat:p.lat,lon:p.lng});};
    map.on('click',choose);return ()=>{map.off('click',choose);};
  },[onPick]);
  useEffect(()=>{
    const map=mapRef.current, group=L.layerGroup().addTo(map);
    const color=transit?'#d21d50':'#215fff';
    const paths=segments.length?segments:points.length?[points]:[];
    const targets=places.filter(Boolean);
    for(const path of paths){
      for(const [weight,stroke] of [[12,'#fff'],[9,transit?'#961638':'#123fbe'],[5.5,color]]) {
        L.polyline(path,{weight,color:stroke,opacity:1,interactive:false,smoothFactor:.45}).addTo(group);
      }
    }
    if(transit&&route){
      const travelled=L.polyline([],{weight:7,color:'#8494a9',opacity:1,interactive:false}).addTo(group);
      passed.current=travelled;
    }
    for(const p of stops) {
      L.circleMarker(coord(p),{radius:5,color:'#8d1437',weight:2,fillColor:'#fff',fillOpacity:1})
        .bindPopup(details(p)).addTo(group);
    }
    for(const [idx,p] of places.entries()) {
      if(!p)continue;
      const end=idx===places.length-1,letter=end?'B':idx===0?'A':String(idx);
      const label=node('div',letter,'pin-disc');
      const name=!p.name||/^-?\d+\.\d+,/.test(p.name) ? (end?tr('Arrivée','Arrival'):idx===0?tr('Départ','Start'):tr('Étape ','Stop ')+idx) : p.name.split(',')[0];
      label.append(node('span',name,'pin-tag'));
      L.marker(coord(p),{icon:icon(label,'endpoint '+(end?'end':'start'),34),
        title:p.name,keyboard:false,zIndexOffset:1000}).bindPopup(details(p)).addTo(group);
    }
    if(route && badge){
      const label=node('span',badge,'trip-label');
      const p=pointAt(route,route.length/2);
      L.marker(p,{icon:icon(label,'metric',1),interactive:false,keyboard:false,zIndexOffset:500}).addTo(group);
    }
    const bounds=L.latLngBounds(paths.length?paths.flat():(targets.length?targets:stops).map(coord));
    fit.current=()=>{
      if(bounds.isValid()) map.fitBounds(bounds,pad(map));
      else centered(map,[45.755,4.865],12);
      follow.current=true;
    };
    fit.current();
    return ()=>{passed.current=null;group.remove();};
  },[points,segments,places,stops,badge,transit,fitId,route]);
  useEffect(()=>{
    const map=mapRef.current, group=L.layerGroup().addTo(map);
    const render=()=>{
      group.clearLayers();
      const bounds=map.getBounds(),cells=new Set();
      for(const p of events){
        if(!bounds.contains(coord(p))) continue;
        const {x,y}=map.latLngToContainerPoint(coord(p));
        if(places.some(q=>q&&map.latLngToContainerPoint(coord(q)).distanceTo(L.point(x,y))<33)) continue;
        const cell=Math.floor(x/48)+'-'+Math.floor(y/48);
        if(cells.has(cell))continue;
        cells.add(cell);
        const kind=p.category, text=kind==='parking'?'P':kind==='limit'?'↕':kind==='depot'?'D':'!';
        const marker=L.marker(coord(p),{icon:icon(node('span',text),'event '+kind),title:p.title||p.name,keyboard:false});
        marker.bindPopup(details(p)).addTo(group);
        if(cells.size>=80)break;
      }
    };
    render();map.on('moveend',render);
    return ()=>{map.off('moveend',render);group.remove();};
  },[events,places]);
  useEffect(()=>{
    if(!focus)return;
    const map=mapRef.current;
    centered(map,coord(focus),16);
    const marker=L.marker(coord(focus),{icon:icon(node('span','+'),'highlight',30),keyboard:false,zIndexOffset:1500})
      .addTo(map).bindPopup(details(focus),{autoPan:false,maxWidth:225}).openPopup();
    return ()=>marker.remove();
  },[focus]);
  const driver=useRef();
  const passed=useRef();
  useEffect(()=>{
    if(!passed.current)return;
    passed.current.setLatLngs(progress&&!progress.uncertain?[...points.slice(0,progress.index+1),progress.snapped]:[]);
  },[progress,points,fitId,stops,places,badge,segments]);
  useEffect(()=>{
    const map=mapRef.current;
    if(!progress){if(driver.current){driver.current.remove();driver.current=null;fit.current?.();}return;}
    const p=progress.uncertain?progress.raw:progress.snapped;
    if(!driver.current){
      driver.current=L.marker(p,{icon:icon(node('i',''),'pointer',42),keyboard:false,zIndexOffset:2000}).addTo(map);
      if(preview){fit.current?.();follow.current=false;}else{follow.current=true;centered(map,p,16);}
    }
    const marker=driver.current.setLatLng(p).getElement();
    marker.classList.toggle('uncertain',progress.uncertain);
    const arrow=marker.firstChild;
    arrow.style.transform='rotate('+progress.bearing+'deg)';
    if(follow.current&&!preview) centered(map,p,map.getZoom());
  },[progress,preview]);
  const btn=(name,Icon,fn)=><button type="button" className="icon" title={name} aria-label={name} onClick={fn}><Icon size={21}/></button>;
  return <section className={'map-area'+(onPick?' pick':'')} aria-label={tr("Carte interactive","Interactive map")}>
    <div className="map-host" ref={host} aria-label={tr("Carte, utilisez les flèches pour vous déplacer","Map, use arrow keys to pan")} role="region"/>
    <div className="map-tools">
      <div>{btn(tr("Fond et calques de carte","Map style and layers"),Layers,()=>{openLayers();})}</div>
      <div className="zoom-tools">{btn(tr("Zoom avant","Zoom in"),Plus,()=>mapRef.current.zoomIn())}{btn(tr("Zoom arrière","Zoom out"),Minus,()=>mapRef.current.zoomOut())}</div>
      <div>{btn(tr("Cadrer le parcours","Fit route"),Maximize,()=>{mapRef.current.closePopup();fit.current?.();follow.current=false;})}
      {btn(progress?tr("Suivre le véhicule","Follow vehicle"):tr("Me localiser","My location"),progress?Navigation:LocateFixed,()=>{if(progress){follow.current=!preview;centered(mapRef.current,progress.raw);}else locate();})}</div>
    </div>
    {unavailable&&<button className="map-retry" onClick={()=>{setUnavailable(false);setForce(v=>v+1);}}>{tr("Carte indisponible · Réessayer","Map unavailable · Retry")}</button>}
    <MapCredits classic={tileOSM} compact/>
  </section>;
}

// Keep the data licence visible even when the raster fallback is active.
// The wider map fits all links directly in its floating route panel.
export function MapCredits({classic=false,compact=false}){
  const [expanded,setExpanded]=useState(false);
  const control=useRef();
  const label=tr('Sources de la carte','Map credits');
  return <div className={'credits '+(compact?'map-credits':'sheet-credits')+(expanded?' expanded':'')}
    role="group" aria-label={label}
    onKeyDown={e=>{if(e.key==='Escape'&&expanded){e.preventDefault();e.stopPropagation();setExpanded(false);control.current?.focus();}}}
    onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setExpanded(false);}}>
    {compact&&!classic&&<button type="button" ref={control} aria-expanded={expanded} aria-label={label} title={label}
      onClick={()=>setExpanded(value=>!value)}>{expanded?<X size={17}/>:<Info size={17}/>}</button>}
    <div className="map-sources">
      {!classic&&<>
        <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a>
        <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a>
      </>}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
    </div>
  </div>;
}
