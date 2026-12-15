import { english, t } from './i18n.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { locate, pointAt, segmentAt } from './navigation.js';

const initial = () => ({ mode:'idle', paused:false, progress:null, speed:null, message:'', finished:false, signalLost:false });
export function useGuidance({ route, steps = [], transit = false, voice = true, language = 'fr-FR' }) {
  const [state, setState] = useState(initial);
  const config = useRef({ route, steps, transit, voice, language });
  config.current = { route, steps, transit, voice, language };
  const live = useRef(initial());
  const resources = useRef({ watch:null, timer:null, stale:null, wake:null, generation:0, lastFix:0, spoken:new Set() });
  const [voices, setVoices] = useState(() => globalThis.speechSynthesis?.getVoices() || []);
  const voiceAvailable = typeof globalThis.SpeechSynthesisUtterance === 'function' && voices.some(v => v.localService && v.lang.toLowerCase() === language.toLowerCase());
  useEffect(() => {
    const synth=globalThis.speechSynthesis;
    const refresh=()=>setVoices(synth?.getVoices() || []);
    refresh(); synth?.addEventListener('voiceschanged',refresh);
    return ()=>synth?.removeEventListener('voiceschanged',refresh);
  }, []);
  const update = useCallback(patch => { live.current = { ...live.current, ...patch }; setState(live.current); }, []);
  const silence = useCallback(() => { globalThis.speechSynthesis?.cancel(); }, []);
  const clear = useCallback(() => {
    const r = resources.current;
    r.generation++;
    if (r.watch !== null) globalThis.navigator?.geolocation?.clearWatch(r.watch);
    clearInterval(r.timer); clearInterval(r.stale);
    r.watch = r.timer = r.stale = null;
    if (r.wake) { r.wake.release().catch(() => {}); r.wake = null; }
    silence();
  }, [silence]);
  const stop = useCallback(() => { clear(); resources.current.spoken.clear(); update(initial()); }, [clear, update]);
  const nextAt = useCallback(progress => config.current.steps.find(s => Number.isFinite(s.at) && s.at >= (progress?.distance ?? 0) - 2) || null, []);
  const speak = useCallback(text => {
    if (!config.current.voice || !voiceAvailable || !text) return;
    silence();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = config.current.language;
    // Use an installed local voice only: remote synthesis would send text off-device.
    const local = speechSynthesis.getVoices().find(v => v.localService && v.lang.toLowerCase() === config.current.language.toLowerCase());
    if (!local) return;
    utterance.voice = local;
    speechSynthesis.speak(utterance);
  }, [silence, voiceAvailable]);
  const advance = useCallback((progress, speed) => {
    const safe = !progress.uncertain;
    const finished = safe && progress.atEnd;
    const message = progress.wrongWay ? t('Déplacement à contresens du tracé. Vérifiez le sens choisi à l’arrêt.', 'Moving against the selected route. Check the direction when stopped.') : progress.offRoute ? t('Position hors du trajet. Aucun recalcul automatique.', "Position is off route. No automatic recalculation.") : progress.poorAccuracy ? t('Position GPS trop imprécise. Les annonces sont suspendues.', "GPS position is too inaccurate. Announcements are suspended.") : progress.ambiguous ? t('Position ambiguë sur le trajet. Les annonces sont suspendues.', "Position on the route is ambiguous. Announcements are suspended.") : finished ? t('Fin du trajet.', "End of route.") : '';
    update({ progress, speed, finished, message, signalLost:false });
    if (!safe) silence();
    else if (!finished) {
      const next = nextAt(progress);
      if (next && next.at - progress.distance <= Math.max(50, (speed || 0) / 3.6 * 12) && !resources.current.spoken.has(next)) {
        resources.current.spoken.add(next);
        speak(next.verbal || next.instruction || next.name);
      }
    }
    if (finished) { clear(); update({paused:live.current.mode === 'preview'}); }
  }, [clear, nextAt, silence, speak, update]);
  const previewAt = useCallback(metres => {
    const current = config.current.route;
    const point = pointAt(current, metres);
    const segment = segmentAt(current,metres);
    // A simulation knows its exact position along a loop, unlike a GPS fix.
    return { route:current, distance:metres, remaining:Math.max(0,current.length-metres), index:segment.index, bearing:segment.bearing, snapped:point, raw:point, offset:0, ambiguous:false, uncertain:false, poorAccuracy:false, offRoute:false, atEnd:metres >= current.length };
  }, []);
  const requestWake = useCallback(() => {
    const r=resources.current, generation=r.generation;
    if(live.current.mode!=='gps' || live.current.finished || globalThis.document?.visibilityState==='hidden' || r.wake || r.wakePending===generation || !globalThis.navigator?.wakeLock?.request)return;
    r.wakePending=generation;
    navigator.wakeLock.request('screen').then(lock=>{
      if(generation!==r.generation || live.current.mode!=='gps' || live.current.finished)lock.release().catch(()=>{});
      else {
        r.wake=lock;
        lock.addEventListener('release',()=>{if(r.wake===lock)r.wake=null;},{once:true});
      }
    }).catch(()=>{}).finally(()=>{if(r.wakePending===generation)r.wakePending=null;});
  }, []);
  useEffect(()=>{
    const visible=()=>{if(globalThis.document?.visibilityState==='visible')requestWake();};
    globalThis.document?.addEventListener('visibilitychange',visible);
    return ()=>globalThis.document?.removeEventListener('visibilitychange',visible);
  }, [requestWake]);
  const start = useCallback(mode => {
    if (!['gps','preview'].includes(mode) || !config.current.route) return;
    if (mode === 'preview' && live.current.mode === mode && live.current.paused && !live.current.finished) { update({paused:false}); return; }
    clear(); resources.current.spoken.clear();
    update({ ...initial(), mode, signalLost:mode === 'gps' });
    const r = resources.current, generation = r.generation;
    if (mode === 'preview') {
      advance(previewAt(0), null);
      let previousTime = Date.now();
      r.timer = setInterval(() => {
        const now = Date.now(), elapsed = Math.min(1, (now-previousTime)/1000); previousTime = now;
        if (live.current.paused || generation !== r.generation) return;
        const current = config.current.route;
        advance(previewAt(Math.min(current.length,(live.current.progress?.distance || 0)+current.length/75*elapsed)), null);
      }, 200);
      return;
    }
    if (!globalThis.navigator?.geolocation) { update({mode:'idle',message:t('La géolocalisation est indisponible sur cet appareil.', "Geolocation is unavailable on this device.")}); return; }
    r.lastFix = Date.now();
    r.stale = setInterval(() => {
      if (Date.now()-r.lastFix > 15000) { silence(); update({speed:null,signalLost:true,message:t('Signal GPS perdu. Les annonces sont suspendues.', "GPS signal lost. Announcements are suspended.")}); }
    }, 1000);
    r.watch = navigator.geolocation.watchPosition(position => {
      if (generation !== r.generation) return;
      if (!Number.isFinite(position.timestamp) || Date.now()-position.timestamp > 15000) { silence(); update({speed:null,signalLost:true,message:t('Position GPS périmée. En attente d’un signal récent.', "GPS position is outdated. Waiting for a recent signal.")}); return; }
      try {
        const {latitude,longitude,accuracy,speed} = position.coords;
        const previous=live.current.signalLost?null:live.current.progress;
        const progress = locate(config.current.route,[latitude,longitude],previous,accuracy);
        // Accumulate small backwards steps so a slow vehicle cannot slip past
        // the per-fix tolerance. Release after reliable forward motion.
        if(!progress.uncertain){
          const ref=previous?.trackReference??progress.distance;
          const threshold=Math.max(24,accuracy*2);
          const wrongWay=previous?.wrongWay?progress.distance<ref+threshold:progress.distance<ref-threshold;
          progress.wrongWay=!!wrongWay;
          progress.trackReference=wrongWay?Math.min(ref,progress.distance):previous?.wrongWay?progress.distance:Math.max(ref,progress.distance);
          if(wrongWay){progress.uncertain=true;progress.atEnd=false;}
        }
        r.lastFix = Date.now();
        advance(progress,Number.isFinite(speed) && speed >= 0 ? speed*3.6 : null);
      } catch { silence(); update({speed:null,signalLost:true,message:t('Position GPS inexploitable. Les annonces sont suspendues.', "GPS position is unusable. Announcements are suspended.")}); }
    }, error => {
      if (generation !== r.generation) return;
      silence();
      if (error.code === 1) clear();
      update({ speed:null, signalLost:true, ...(error.code === 1 ? {mode:'idle'} : {}), message:error.code === 1 ? t('Accès à la position refusé. Vous pouvez utiliser l’aperçu.', "Location access denied. You can use the preview.") : t('Signal GPS indisponible. Les annonces sont suspendues.', "GPS signal unavailable. Announcements are suspended.") });
    }, {enableHighAccuracy:true,maximumAge:0,timeout:15000});
    requestWake();
  }, [advance, clear, previewAt, requestWake, silence, update]);
  const pause = useCallback(() => { if (live.current.mode === 'preview' && !live.current.finished) { silence(); update({paused:!live.current.paused}); } }, [silence, update]);
  const seek = useCallback(fraction => {
    if (live.current.mode !== 'preview' || !Number.isFinite(fraction) || !config.current.route) return;
    const wasFinished = live.current.finished;
    silence(); resources.current.spoken.clear();
    if (wasFinished) { start('preview'); update({paused:true}); }
    update({progress:previewAt(config.current.route.length*Math.max(0,Math.min(1,fraction))), finished:false,message:'',speed:null});
    if (fraction >= 1) { clear(); update({finished:true,paused:true,message:t('Fin du trajet.', "End of route.")}); }
  }, [clear, previewAt, silence, start, update]);
  const repeat = useCallback(() => {
    if (live.current.mode === 'idle' || live.current.finished || !live.current.progress || live.current.progress.uncertain || (live.current.mode === 'gps' && (live.current.message || Date.now()-resources.current.lastFix > 15000))) return;
    const next = nextAt(live.current.progress);
    if (next) speak(next.verbal || next.instruction || next.name);
  }, [nextAt, speak]);
  useEffect(() => { stop(); return clear; }, [route, stop, clear]);
  useEffect(() => { if (!voice) silence(); }, [voice, silence]);
  const next = state.finished || (state.mode === 'gps' && (state.signalLost || !state.progress || state.progress.uncertain)) ? null : nextAt(state.progress);
  return { ...state, start, stop, pause, seek, repeat, next, metres:next && state.progress ? Math.max(0,next.at-state.progress.distance) : null, voiceAvailable };
}
