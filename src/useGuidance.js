import { english, t } from './i18n.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { locate, pointAt } from './navigation.js';

const initial = () => ({ mode:'idle', paused:false, progress:null, speed:null, message:'', finished:false });
export function useGuidance({ route, steps = [], transit = false, voice = true, language = 'fr-FR' }) {
  const [state, setState] = useState(initial);
  const config = useRef({ route, steps, transit, voice, language });
  config.current = { route, steps, transit, voice, language };
  const live = useRef(initial());
  const resources = useRef({ watch:null, timer:null, stale:null, wake:null, generation:0, lastFix:0, spoken:new Set() });
  const voiceAvailable = typeof globalThis.speechSynthesis !== 'undefined' && typeof globalThis.SpeechSynthesisUtterance === 'function';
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
    const message = progress.offRoute ? t('Position hors du trajet. Aucun recalcul automatique.', "Position is off route. No automatic recalculation.") : progress.poorAccuracy ? t('Position GPS trop imprécise. Les annonces sont suspendues.', "GPS position is too inaccurate. Announcements are suspended.") : progress.ambiguous ? t('Position ambiguë sur le trajet. Les annonces sont suspendues.', "Position on the route is ambiguous. Announcements are suspended.") : finished ? t('Fin du trajet.', "End of route.") : '';
    update({ progress, speed, finished, message });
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
    const segment = current.segments.find(s => s.start + s.length >= metres) || current.segments.at(-1);
    // A simulation knows its exact position along a loop, unlike a GPS fix.
    return { ...locate(current, point), distance:metres, remaining:Math.max(0,current.length-metres), index:segment.index, bearing:segment.bearing, snapped:point, raw:point, offset:0, ambiguous:false, uncertain:false, poorAccuracy:false, offRoute:false, atEnd:metres >= current.length };
  }, []);
  const start = useCallback(mode => {
    if (!['gps','preview'].includes(mode) || !config.current.route) return;
    if (mode === 'preview' && live.current.mode === mode && live.current.paused && !live.current.finished) { update({paused:false}); return; }
    clear(); resources.current.spoken.clear();
    update({ ...initial(), mode });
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
      if (Date.now()-r.lastFix > 15000) { silence(); update({speed:null,message:t('Signal GPS perdu. Les annonces sont suspendues.', "GPS signal lost. Announcements are suspended.")}); }
    }, 1000);
    r.watch = navigator.geolocation.watchPosition(position => {
      if (generation !== r.generation) return;
      if (!Number.isFinite(position.timestamp) || Date.now()-position.timestamp > 15000) { silence(); update({speed:null,message:t('Position GPS périmée. En attente d’un signal récent.', "GPS position is outdated. Waiting for a recent signal.")}); return; }
      try {
        const {latitude,longitude,accuracy,speed} = position.coords;
        const progress = locate(config.current.route,[latitude,longitude],live.current.progress,accuracy);
        r.lastFix = Date.now();
        advance(progress,Number.isFinite(speed) && speed >= 0 ? speed*3.6 : null);
      } catch { silence(); update({speed:null,message:t('Position GPS inexploitable. Les annonces sont suspendues.', "GPS position is unusable. Announcements are suspended.")}); }
    }, error => {
      if (generation !== r.generation) return;
      silence();
      if (error.code === 1) clear();
      update({ speed:null, ...(error.code === 1 ? {mode:'idle'} : {}), message:error.code === 1 ? t('Accès à la position refusé. Vous pouvez utiliser l’aperçu.', "Location access denied. You can use the preview.") : t('Signal GPS indisponible. Les annonces sont suspendues.', "GPS signal unavailable. Announcements are suspended.") });
    }, {enableHighAccuracy:true,maximumAge:0,timeout:15000});
    if (navigator.wakeLock?.request) navigator.wakeLock.request('screen').then(lock => {
      if (generation !== r.generation) lock.release().catch(() => {}); else r.wake = lock;
    }).catch(() => {});
  }, [advance, clear, previewAt, silence, update]);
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
  const next = state.finished ? null : nextAt(state.progress);
  return { ...state, start, stop, pause, seek, repeat, next, metres:next && state.progress ? Math.max(0,next.at-state.progress.distance) : null, voiceAvailable };
}
