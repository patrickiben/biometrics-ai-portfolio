import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {compile} from '../study.mjs';
import {normalize,importFile,documentFor,csvFor,parseCSV} from '../../register/core.mjs';

const examples=new URL('../examples/',import.meta.url);
const load=name=>readFile(new URL(name+'.json',examples),'utf8');
const oncology=JSON.parse(await load('oncology-ib-iia-iii-iv'));
const rowsFor=study=>Object.fromEntries(compile(study).rows.map(r=>[r.id,r]));

test('every supplied study survives the actual register import, JSON and CSV export',async()=>{
  const names=(await readdir(examples)).filter(n=>n.endsWith('.json'));
  assert.ok(names.length>=6);
  for(const name of names){
    const text=await readFile(new URL(name,examples),'utf8');
    const state=await importFile(text,name);
    assert.deepEqual(state,normalize(compile(JSON.parse(text))));
    const ready=await readFile(new URL('../ready/'+name,import.meta.url),'utf8');
    assert.deepEqual(state,normalize(JSON.parse(ready)));
    assert.deepEqual(await importFile(JSON.stringify(documentFor(state)),'saved.json'),state);
    assert.deepEqual(parseCSV(csvFor(state)),state);
    assert.ok(state.rows.every(r=>r.status==='Not started'));
  }
});
test('four-part study preserves estimand, transition, scenario, caution and regional tasks',()=>{
  const rows=rowsFor(oncology);
  assert.equal(Object.keys(rows).length,38);
  assert.match(rows['P2-SIZE'].description,/At least 6 responses in 25/);
  assert.match(rows['P3-SIZE'].description,/380 events total · 634 participants/);
  assert.match(rows['P3-EST'].description,/switching/);
  assert.match(rows['P3-COMPARE'].description,/37.5 %/);
  assert.match(rows['P3-COMPARE'].notes,/censoring/);
  assert.match(rows['P4-LINK'].deliverable,/Part 3 · III/);
  assert.match(rows['RA-CROSS'].inputs,/FDA · EMA/);
  assert.ok(!rows['P4-COMPARE']);
});
test('all methods use the supplied values and do not recycle prior calculations',async()=>{
  const resp=JSON.parse(await load('respiratory-iib-iii'));
  assert.match(rowsFor(resp)['P1-COMPARE'].description,/reverse/);
  assert.match(rowsFor(resp)['P2-COMPARE'].description,/− B -2 events/);
  resp.stages[0].comparison.inputs.eventsA=0;
  assert.doesNotMatch(rowsFor(resp)['P1-COMPARE'].description,/reverse/);
  const met=rowsFor(JSON.parse(await load('phase-iii-metabolic')));
  assert.match(met['P1-SIZE'].description,/193 evaluable per arm · 430 participants/);
  assert.match(met['P1-COMPARE'].description,/Standard error of the difference 0\.1/);
});
test('invalid assumptions or unmatched data prevent replacement instead of returning partial rows',async()=>{
  for(const diff of [
    {design:'cluster'}, {endpoint:'other'}, {comparison:{independent:false,inputs:{}}},
    {sizing:{target:1,yield:20}}, {sizing:{target:.8}}, {sizing:{target:.75,yield:100,garbage:0}},
    {comparison:{independent:true,inputs:{...oncology.stages[2].comparison.inputs,horizon:4}}},
    {approved:true}
  ]){
    const study=structuredClone(oncology);
    Object.assign(study.stages[2],diff);
    await assert.rejects(importFile(JSON.stringify(study),'new.json'));
  }
  for(const diff of [{phases:'II/III'},{kind:'bogus'},{areas:['unk']},{stages:[]},{authorities:['ema','ema']},{signed:true}]){
    await assert.rejects(importFile(JSON.stringify({...oncology,...diff}),'new.json'));
  }
});
