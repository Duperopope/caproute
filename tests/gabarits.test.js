import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const data=JSON.parse(readFileSync(new URL('../public/data/gabarits.json',import.meta.url)));
const fields={maxheight:'height',maxwidth:'width',maxlength:'length',maxweight:'weight',maxaxleload:'axle'};
test('restrictions are attributed, dated and linked to exact OSM objects',()=>{
 assert.equal(data.license,'ODbL-1.0');assert.match(data.sourceSha256,/^[a-f0-9]{64}$/);
 assert(Number.isFinite(Date.parse(data.updatedAt)));assert(data.limits.length>0);
 const ids=new Set();for(const row of data.limits){assert(!ids.has(row.id));ids.add(row.id);assert.match(row.id,/^(node|way)\/\d+$/);assert.equal(row.url,'https://www.openstreetmap.org/'+row.id);assert(row.points.length>0);for(const [lat,lon] of row.points){assert(lat>=-90&&lat<=90);assert(lon>=-180&&lon<=180);}assert(row.points.some(p=>p[0]===row.lat&&p[1]===row.lon));}
});
test('only exact unconditional tags populate the numeric shortcut fields',()=>{
 for(const row of data.limits){for(const [key,field] of Object.entries(fields)){if(field in row){assert(Number.isFinite(row[field])&&row[field]>0);const r=row.restrictions.find(r=>r.key===key);assert(r);assert.equal(r.conditional,false);assert.equal(r.value,row[field]);assert.equal(r.qualifiers.length,0);}}
 for(const r of row.restrictions){assert.equal(r.raw,row.raw[r.key]);assert.equal(r.conditional,r.qualifiers.includes('conditional'));if(r.conditional)assert(!('value' in r));}
 assert.equal(row.conditional,row.restrictions.some(r=>r.conditional));}
});
test('parking records contain explicit truck evidence and access context',()=>{
 for(const row of data.parking){assert(['parking','parking_space'].includes(row.raw.amenity));assert(['yes','designated','only'].includes(row.raw.hgv)||/^[1-9]\d*$/.test(row.raw['capacity:hgv']||''));assert(row.points.length>0);assert.equal(row.url,'https://www.openstreetmap.org/'+row.id);}
});
test('parser preserves unknown, qualified and conditional restrictions without guessed numbers',()=>{
 const script=new URL('../tools/build-gabarits.py',import.meta.url).pathname;
 const result=spawnSync('python',['-c',`import importlib.util\ns=importlib.util.spec_from_file_location('extract',${JSON.stringify(script)})\nm=importlib.util.module_from_spec(s);s.loader.exec_module(m)\nassert m.number('3.8','height')==3.8\nassert m.number('380 cm','height')==3.8\nassert m.number('3500 kg','weight')==3.5\nassert m.number('6\\'7"','height')==2.0066\nfor v in ['none','default','3,8','3.8;4.0','3.8 @ wet','-1','0','nan','3 t']:\n assert m.number(v,'height') is None,v\nr=m.restriction_record({'maxheight:forward':'3.8','maxweight:conditional':'7.5 @ (Mo-Fr)','maxwidth:physical':'2.2'})\nassert 'height' not in r and 'weight' not in r and 'width' not in r\nassert r['conditional'] and r['direction']=='mixed'\nassert not m.explicit_parking({'amenity':'parking','hgv':'no'})\nassert m.explicit_parking({'amenity':'parking','hgv':'designated'})\nassert not m.explicit_parking({'highway':'rest_area'})\n`],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);
});
