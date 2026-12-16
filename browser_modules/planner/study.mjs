// Data-only study specifications. No file-provided expressions or remote lookups.
import * as P from './planning.mjs';
import * as C from './context.mjs';
import * as S from './sizing.mjs';
import {compute,methods} from './outcomes.mjs';
import {sequential} from './sequential.mjs';
import {adaptive} from './adaptive.mjs';
import {clusterPlan} from './cluster.mjs';

function record(value,where) {
  if(!value || typeof value!=='object' || Array.isArray(value))throw Error('Expected an object for '+where+'.');
  return value;
}
function list(value,name,max=64) {
  if(!Array.isArray(value)||value.length>max)throw Error('Supply up to '+max+' entries for '+name+'.');
  return value;
}
function values(input,name) {
  return Object.fromEntries(Object.entries(record(input,name)).map(([key,value])=>{
    if(typeof value==='string')return [key,value];
    if(typeof value==='number'&&Number.isFinite(value))return [key,String(value)];
    throw Error('Use numbers or decimal text for '+name+' field '+key+'.');
  }));
}
function context(key,input) {
  const item=typeof input==='string'?{id:input}:record(input,key);
  const match=C[key].find(x=>x.id===item.id);
  if(!match&&item.id!=='custom')throw Error('Unknown '+key+' code. Use an id from the guide or a custom entry with a name.');
  const base={name:match?.label||'',note:''};
  if(key==='authorities')base.source='';
  return {...base,...item};
}

function stage(input) {
  if(typeof input==='string')return P.stage(input);
  const {label,comparison,sizing={},cluster,sequential,adaptive,...spec}=record(input,'study part');
  if(typeof label!=='string')throw Error('Give each part a protocol label.');
  return {...P.stage(label),...spec,sizing:{...S.blank(),...values(sizing,'sizing')}};
}

function specialized(part,s) {
  const keys=['cluster','sequential','adaptive'].filter(k=>Object.hasOwn(part,k));
  if(!keys.length)return;
  if(keys.length!==1 || Object.hasOwn(part,'comparison') || Object.hasOwn(part,'sizing'))
    throw Error('Choose one specialized method per part without fixed-design sizing or comparison.');
  const key=keys[0],input=record(part[key],key);
  if(s.design!==(key==='cluster'?'cluster':'parallel') || (key==='adaptive'&&s.endpoint!=='binary'))
    throw Error('The specialized calculation does not match the design or endpoint.');
  const inputs=JSON.stringify(input);
  if(inputs.length>80000)throw Error('Use the local workflow for larger analysis inputs.');
  const result={cluster:clusterPlan,sequential,adaptive}[key](input,s.endpoint);
  return {...result,inputs:key+' = '+inputs};
}

function compare(s,comparison,i) {
  record(comparison,'comparison');
  if(s.design!=='parallel'||!Object.hasOwn(methods,s.endpoint)||
     comparison.independent!==true||Object.keys(comparison).length!==2)
    throw Error('Use only two independent parallel groups with compatible summary data and a supported endpoint.');
  const inputs=values(comparison.inputs,'comparison');
  const result=compute(s.endpoint,inputs);
  const show=value=>typeof value==='number'?Number(value.toPrecision(12)):value;
  const lines=result.rows.map(r=>[r.label,show(r.value),r.unit].filter(x=>x!=='').join(' '));
  const fields=methods[s.endpoint].fields.map(f=>f.label+' = '+inputs[f.id]);
  if(s.endpoint==='binary'){
    const [lo,hi]=result.rows.slice(3).map(r=>r.value);
    if(lo<0&&hi>0)lines.push('Missing outcomes could reverse the direction of the difference.');
  }
  return {
    id:'P'+(i+1)+'-COMPARE',stage:'Part '+(i+1)+' · '+s.label,
    deliverable:methods[s.endpoint].label+' comparison',type:'Unadjusted descriptive calculation',
    description:lines.join('\n'),inputs:fields.join('\n'),notes:result.notes.join('\n'),
    outputs:'Unadjusted estimates for one study part. Recalculate from the input specification after changes.',
    standard:'Confirm the analysis population, independent groups, units, time origin and endpoint definitions.',
    owner:'Study statistician',qc:'Check denominators, missing outcomes and uncertainty independently. No adjustment, formal decision or regulatory conclusion.',
    status:'Not started'
  };
}

export function compile(document) {
  const {phases,stages,areas=[],authorities=[],...metadata}=record(document,'study');
  if(document.kind!=='toolkit-study-plan'||document.schema!==1)throw Error('Expected a version 1 study plan.');
  if((stages===undefined)===(phases===undefined))throw Error('Provide either phases or stages.');
  if(phases!==undefined&&typeof phases!=='string')throw Error('Enter phases as a string.');
  const parts=phases===undefined?list(stages,'stages',32):P.parseStages(phases);
  const plan=P.validate({...P.blank(),...metadata,stages:parts.map(stage),
    areas:list(areas,'areas').map(x=>context('areas',x)),
    authorities:list(authorities,'authorities').map(x=>context('authorities',x))});
  const calculations=[];
  const designs=new Map();
  for(const [i,s] of plan.stages.entries()){
    try {
      S.scenario(s); // Reject incomplete or mismatched numeric specifications before replacement.
      const model=specialized(parts[i],s);
      if(model)designs.set('P'+(i+1)+'-SIZE',model);
      if(Object.hasOwn(parts[i],'comparison'))calculations.push(compare(s,parts[i].comparison,i));
    } catch(e){throw Error('Part '+(i+1)+' · '+e.message);}
  }
  const result=P.register(plan);
  for(const row of result.rows){
    const model=designs.get(row.id);
    if(model)Object.assign(row,{
      type:'Design-specific calculation',deliverable:model.title,description:model.report,
      inputs:model.inputs,notes:model.notes,outputs:'Reproducible design and analysis summary',
      qc:'Verify assumptions, stopping or allocation rules, uncertainty and operating characteristics against the protocol before use.'
    });
  }
  result.rows.push(...calculations);
  return result;
}
