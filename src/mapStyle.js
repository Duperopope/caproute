import {setWorkerUrl} from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import {maplibreGL} from '@maplibre/maplibre-gl-leaflet';
import 'maplibre-gl/dist/maplibre-gl.css';

setWorkerUrl(workerUrl);
// Preserve source metadata, attribution, shields, multilingual labels and zoom filters.
export async function vectorLayer(map,signal,onFailure) {
  const request = await fetch('https://tiles.openfreemap.org/styles/positron',{signal});
  if (!request.ok) throw new Error('style');
  const style = await request.json();
  const colors = {
    background:'#edf1f5', park:'#bfe7ce', water:'#93cef2', landuse_residential:'#e9eef3',
    landcover_wood:'#b1debf',waterway:'#8ecaf3',building:'#dce3eb',
    highway_minor:'#ffffff',highway_major_casing:'#d3dae2',highway_major_inner:'#fff',
    highway_motorway_casing:'#e2ba81',highway_motorway_inner:'#ffe5ac',highway_motorway_subtle:'#f8d399',
    highway_motorway_bridge_inner:'#ffe5ac',highway_motorway_bridge_casing:'#e0ba85'
  };
  for (const layer of style.layers) {
    // Some transport features have no route reference.
    if (layer.id.includes('shield') && layer.filter?.[1]?.[1]?.[1]==='ref_length') {
      layer.filter[1][1]=['coalesce',['get','ref_length'],999];
    }
    if (colors[layer.id]) (layer.paint??={})[layer.type+'-color'] = colors[layer.id];
    if (layer.type==='symbol' && layer.id.startsWith('label_')) {
      Object.assign(layer.paint??={}, {'text-color':'#425370','text-halo-color':'#ffffff','text-halo-width':1.5});
    }
  }
  signal.throwIfAborted();
  const layer = maplibreGL({style,attributionControl:false,interactive:false,fadeDuration:0});
  try {
    layer.addTo(map);
    const gl = layer.getMaplibreMap();
    let errors=0;
    gl.on('error',()=>{if (++errors>=3 && !signal.aborted) onFailure();});
    gl.getCanvas().setAttribute('aria-hidden','true');
    gl.getCanvas().addEventListener('webglcontextlost',onFailure,{signal});
    return layer;
  } catch(e) { if(map.hasLayer(layer)) layer.remove(); throw e; }
}
