// Pick a language once per page load so speech, validation and the interface agree.
export function uiLanguage(path,preferred,locale) {
  if(/\/tcl(?:\/|$)/.test(path))return 'fr';
  if(preferred==='en'||preferred==='fr')return preferred;
  return !locale||/^fr(?:-|$)/i.test(locale)?'fr':'en';
}
let preferred;
try{preferred=localStorage.getItem('caproute-ui');}catch{}
export const english=uiLanguage(globalThis.location?.pathname||'',preferred,typeof document!=='undefined'?navigator.language:'')==='en';
export const t=(fr,en)=>english?en:fr;
export const locale=t('fr-FR','en-GB');
if(typeof document!=='undefined'){
  document.documentElement.lang=t('fr','en');
  if(english)document.title='CapRoute – Route planner for trucks, buses, coaches and cars';
}
