import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../planning.mjs';
import {areas,authorities} from '../context.mjs';

const plan = seq => ({...P.blank(), stages:P.parseStages(seq).map(P.stage)});

test('ordered phases, numeric and Roman spelling, extensions and protocol-defined names', ()=>{
  const cases = [
    ['Phase 0/Ia/Ib/IIa/IIb/IIIa/IIIb/IV', ['0','1a','1b','2a','2b','3a','3b','4']],
    ['Phase 1a + Phase 1b → Phase 2/3', ['1a','1b','2','3']],
    ['Early Phase 1',['0']], ['N/A',['na']], ['III/N/A/OLE',['3','na','extension']], ['Observational',['na']],
    ['2c–3c',['2c','3c']], ['I-II-III',['1','2','3']], ['Open-label extension',['extension']],
    ['IIIb/IV/OLE',['3b','4','extension']], ['Pilot cohort/IIb/IIb/IVb',['custom','2b','2b','4']]
  ];
  for(const [s,expected] of cases) assert.deepEqual(P.parseStages(s).map(P.classify),expected);
  for(const label of [...P.choices,...Object.keys(P.precedents)]) {
    assert.ok(P.parseStages(label).every(s=>P.classify(s)!=='custom'),label);
  }
  for(const v of ['  ','I//II','II/','1/'.repeat(32)+'1']) assert.throws(()=>P.parseStages(v));
});

test('a genuine register import retains every stage, decision, transition and regional question',async()=>{
  const {parseFile,documentFor}=await import('../../register/core.mjs');
  const p=plan('Ib/IIb/III/IV');
  p.study='Trial Δ'; p.product='Biologic';
  p.stages[1].objective='Choose dose';
  Object.assign(p.stages[2],{design:'parallel',endpoint:'survival',ice:'Continue through interruption'});
  p.stages[3].design='observational';
  p.features=['seamless','adaptive','ni'];
  p.areas=[{id:'oncology',name:'Oncology',note:'Advanced disease'},{id:'custom',name:'Unlisted area',note:'Specific measure'}];
  p.authorities=[{id:'ema',name:'EMA',source:'Protocol advice rev. 2',note:'EU review'},
    {id:'custom',name:'Local board',source:'Local guide',note:'Regional language'}];
  const file=P.register(JSON.parse(JSON.stringify(p)));
  const loaded=parseFile(JSON.stringify(file),'plan.json');
  assert.equal(loaded.study,p.study);
  assert.equal(loaded.rows.length,1+4*5+3+3+2+2+1+5);
  const rows=Object.fromEntries(loaded.rows.map(r=>[r.id,r]));
  assert.match(rows['P1-DEC'].qc,/cohorts/);
  assert.match(rows['P2-DEC'].description,/Choose dose/);
  assert.match(rows['P3-DEC'].qc,/error control/);
  assert.match(rows['P3-EST'].description,/Continue through interruption/);
  assert.match(rows['P3-END'].qc,/censoring/);
  assert.match(rows['P4-DES'].qc,/confounding/);
  assert.match(rows['P4-LINK'].inputs,/Part 3 · III/);
  assert.match(rows['RA-1'].standard,/rev. 2/);
  assert.equal(rows['RA-2'].notes.startsWith('User-defined'),true);
  assert.match(rows['RA-CROSS'].inputs,/EMA · Local board/);
  assert.match(rows['TA-2'].description,/Specific measure/);
  assert.deepEqual(documentFor(loaded).rows,loaded.rows);
});

test('all area, authority, design and outcome choices reach actual register fields',async()=>{
  const {normalize}=await import('../../register/core.mjs');
  const p=plan('Not applicable');
  assert.equal(areas.length,35);assert.equal(authorities.length,24);
  for(const list of [areas,authorities]){
    for(const k of ['id','label','check']) assert.equal(new Set(list.map(a=>a[k])).size,list.length);
  }
  p.areas=areas.map(a=>({id:a.id,name:a.label,note:''}));
  p.authorities=authorities.map(a=>({id:a.id,name:a.label,source:'',note:''}));
  p.features=Object.keys(P.features);
  const rows=normalize(P.register(p)).rows;
  for(const a of areas){
    const row=rows.find(r=>r.deliverable===a.label);
    assert.ok(row.inputs.endsWith(a.endpoint));assert.equal(row.qc,a.check);
  }
  for(const a of authorities){
    const row=rows.find(r=>r.deliverable===a.label);
    assert.equal(new URL(row.notes).protocol,'https:');assert.equal(row.notes,a.url);
    assert.equal(row.qc,a.check);assert.ok(row.inputs.includes(a.region));
  }
  for(const [k,[,prompt]] of Object.entries(P.features)) assert.equal(rows.find(r=>r.id==='D-'+k).description,prompt);
  const q=plan('III');
  for(const design of Object.keys(P.designs)) for(const endpoint of Object.keys(P.endpoints)){
    Object.assign(q.stages[0],{design,endpoint});
    const data=normalize(P.register(q)).rows;
    assert.equal(data.find(r=>r.id==='P1-DES').qc,P.designs[design][1]);
    assert.equal(data.find(r=>r.id==='P1-END').qc,P.endpoints[endpoint][1]);
  }
});

test('reject stale, misleading or malformed files. Repeated stage names stay separate',()=>{
  const p=plan('II/II');
  assert.equal(P.register(p).rows.filter(r=>r.id.endsWith('-DEC')).length,2);
  const f={id:'fda',name:'FDA',source:'',note:''};
  for(const change of [{kind:'other'},{study:'\0'},{approved:true},{schema:2},{areas:[f]},
    {stages:[{...p.stages[0],design:'constructor'}]},{features:['adaptive','adaptive']},
    {authorities:[f,f]},{authorities:[{...f,name:'EMA'}]},{authorities:[{...f,url:'https://example.org'}]}]){
    assert.throws(()=>P.validate({...p,...change}));
  }
  assert.throws(()=>P.register(P.blank()));
  const unknown=P.register(plan('Local pilot'));
  assert.ok(unknown.rows.some(r=>r.id==='RA-OPEN'));
  assert.ok(!JSON.stringify(unknown).includes('FDA'));
});
