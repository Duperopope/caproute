import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareRoute} from '../src/navigation.js';
import {lineBends,lineView,endpointNames,segmentChoices} from '../src/lineGuide.js';
import {departuresFor,nearestDeparture,parisDate} from '../src/serviceTimes.js';
import {isFreshBulletin,bulletinFor,isOfficialUrl} from '../src/alerts.js';
const get=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const lines=get('tcl').lines;
test('toutes les lignes routières du catalogue sont recherchables, sans modes ferrés ni fluviaux',()=>{
  const catalog=get('catalog').lines;
  const other=new Set('A B C D F1 F2 T1 T2 T3 T4 T5 T6 T7 TS RX NAVI1'.split(' '));
  const codes=new Set(lines.map(l=>l.code));
  assert.deepEqual(catalog.filter(l=>l.code&&!other.has(l.code)&&!codes.has(l.code)).map(l=>l.code),[]);
  assert.equal(codes.size,lines.length);
  for(const code of ['C1','66','BRRX','JD501','JD661','TB11','TB12'])assert(codes.has(code));
});
test('tous les tracés, même sans terminus ou en tronçons, restent consultables',()=>{
  for(const line of lines)for(const v of line.variants){
    if(v.continuous){
      assert(endpointNames(v).every(Boolean));
      const b=lineBends(prepareRoute(v.points));assert(b.every((p,i)=>!i||p.at>b[i-1].at));
    }else{
      assert(!lineView(v).continuous);
      for(const p of segmentChoices(v)){
        const part=lineView(v,p.index);
        assert(part.continuous&&endpointNames(part).every(Boolean));
        assert.deepEqual(part.points,v.segments[p.index]);
        assert(part.stops.every((stop,i,all)=>stop.distanceFromTrace<=70&&(!i||all[i-1].position<=stop.position)));
        assert.deepEqual(lineView(v,p.index,true).points,[...part.points].reverse());
      }
    }
  }
});
test('les virages suivent la géométrie sans inventer des carrefours',()=>{
  const pts=[[45,4],[45.001,4],[45.001,4.002],[45.002,4.002]];
  const bends=lineBends(prepareRoute(pts));assert.equal(bends.length,2);
  assert(bends[0].delta>0&&bends[1].delta<0);
  assert.equal(lineBends(prepareRoute([[45,4],[45.001,4],[45.002,4]])).length,0);
});
test('les fiches trafic valent pour le jour de Lyon, avec péremption, sans supposer la fluidité',()=>{
  const snapshot=get('tcl-alerts'),t=Date.parse(snapshot.observedAt);
  assert(isFreshBulletin(snapshot,t));assert(!isFreshBulletin(snapshot,t+7200001));
  assert(!isFreshBulletin({...snapshot,serviceDate:'2000-01-01'},t));
  assert(!isOfficialUrl('https://www.tcl.fr.example.com/'));
  assert.equal(bulletinFor(snapshot,{code:'inconnu',variants:[]}),null);
  const school=lines.find(l=>l.code==='JD408');
  const card={code:'2031',label:'Junior Direct JD408',severity:'Perturbation',statement:'Voir 1 info trafic',trafficUrl:'https://www.tcl.fr/'};
  assert.equal(bulletinFor({...snapshot,lines:[card]},school),card);
});
test('jour de service à Lyon, masque, courses partielles et passages après minuit',()=>{
  const days=['2026-12-15','2026-12-16'];
  const data={days,patterns:[{to:'B',departures:[['25:30',1],['06:45',2],['22:01',3]]}]};
  const runs=departuresFor(data,days[0]);
  assert.deepEqual(runs.map(r=>r.label),['22:01','01:30 (J+1)']);assert.equal(nearestDeparture(runs,'23:00'),1);
  assert.deepEqual(departuresFor(data,days[1]).map(r=>r.label),['06:45','22:01']);
  assert.deepEqual(departuresFor(data,'2026-12-17'),[]);
  assert.equal(parisDate(Date.parse('2026-12-14T23:35:00Z')),days[0]);
});
