// Translate a protocol into the existing deliverables register format.
import * as sizing from './sizing.mjs';
import * as context from './context.mjs';

// Each entry pairs a decision with the check that can change it.
const phases = {
  '0': ['Exploratory exposure', 'Specify the assay range, microdose objective and limits of extrapolation to therapeutic exposure.'],
  '1': ['Safety and exposure', 'Define evaluable participants, review windows, exposure limits and who can authorize progression.'],
  '1a': ['Initial cohorts', 'Specify sentinel timing, stagger rules and how incomplete observation windows affect escalation.'],
  '1b': ['Expansion or repeat dosing', 'Check dose and population carryover from earlier cohorts and specify accumulation and late toxicity review.'],
  '1c': ['Additional pharmacology', 'State what the protocol calls 1c and justify the population, interaction or bridging contrast.'],
  '2': ['Proof of activity', 'State the target effect, reference rate, futility rule and uncertainty tolerated before continuing.'],
  '2a': ['Signal detection', 'Separate exploratory endpoints from the continuation criterion and assess false selection under the null.'],
  '2b': ['Dose or regimen selection', 'Model the dose response and quantify wrong-selection risk, including ties and toxicity trade-offs.'],
  '2c': ['Extended evidence', 'Define the protocol-specific objective, follow-up duration and evidence still needed before confirmation.'],
  '3': ['Confirmatory evidence', 'Freeze the primary estimand, analysis sets, error control, missingness assumptions and sensitivity analyses.'],
  '3a': ['Pivotal evidence', 'Reconcile endpoints, estimands, regional consistency and multiplicity across the proposed claim family.'],
  '3b': ['Additional evidence', 'Map supportive versus confirmatory objectives, timing relative to filing and which pooled analyses may change.'],
  '3c': ['Additional protocol-defined stage', 'Confirm the intended evidence role, target population and independence from earlier analyses.'],
  '4': ['Postmarketing evidence', 'Align the safety or effectiveness question to the exposed population, comparator, risk window and follow-up.'],
  'na': ['Phase not applicable', 'Record why a drug phase does not apply, the study type, intended use and appropriate evidence standard.'],
  'extension': ['Long-term follow-up', 'Reconcile rollover eligibility, original assignment, survivorship, exposure changes and time origins.'],
  'custom': ['Protocol-defined stage', 'Document the purpose, evidence needed, population, decision threshold and link to the other stages.']
};
const designs = {
  parallel: ['Independent parallel arms', 'Verify allocation, stratification, baseline adjustment and analysis as assigned.'],
  single: ['Single arm', 'Justify the benchmark and quantify differences in eligibility, ascertainment, follow-up and background therapy.'],
  dose: ['Dose escalation or expansion', 'Define cohort sizes, dose levels, toxicity windows, evaluability, escalation, replacement and stopping rules.'],
  crossover: ['Crossover or fixed sequence', 'Map sequence, period and within-participant effects. Check washout, carryover and incomplete pairs.'],
  cluster: ['Cluster randomized', 'Specify recruitment timing, unit of inference, intracluster correlation, variable sizes and few-cluster correction.'],
  stepped: ['Stepped wedge', 'Model calendar time, transition periods, within-cluster dependence and exposure lag.'],
  factorial: ['Factorial', 'Define main and interaction contrasts, pooling assumptions and power under meaningful interactions.'],
  platform: ['Platform, basket or umbrella', 'Map cohorts, eligibility changes, shared controls, borrowing limits and calendar-time drift.'],
  observational: ['Observational cohort or registry', 'Align eligibility, exposure and follow-up at time zero. Diagnose confounding, overlap and informative loss.'],
  casecontrol: ['Case-control', 'Reconstruct risk-set sampling, index dates, exposure lookback and matching factors before choosing the model.'],
  diagnostic: ['Diagnostic accuracy', 'Define the reference standard, paired observations, indeterminate tests and verification bias.'],
  device: ['Device or performance study', 'Justify performance goals, learning curves, operator effects, device versions and failure attribution.'],
  other: ['Other design', 'Describe the sampling unit, assignment, dependence, target contrast and analysis restrictions.']
};
const endpoints = {
  binary: ['Binary response', 'Specify the event, assessment window, denominator and handling of unknown status. Compare risk contrasts with sensitivity to missing outcomes.'],
  continuous: ['Continuous measure', 'Fix units, baseline, visit window and covariates. Check residuals, outliers and baseline-adjusted versus raw change.'],
  survival: ['Time to event', 'Define origin, event hierarchy, competing risks and censoring dates. Assess nonproportional hazards and numbers at risk.'],
  rate: ['Events per person-time', 'Define distinct episodes and at-risk time, validate offsets and assess overdispersion and within-person recurrence.'],
  longitudinal: ['Repeated measures', 'Specify visit contrasts, covariance, treatment by time, missingness after withdrawal and a sensitivity model.'],
  ordinal: ['Ordered categories', 'Fix the direction, thresholds and handling of death. Evaluate proportional odds or specify alternative contrasts.'],
  count: ['Counts or recurrent events', 'Define the observation period, repeated-event process, excess zeros and follow-up after a terminal event.'],
  pk: ['PK, PD or bioequivalence', 'Specify analytes, actual times, limits of quantification, transformations, within-participant effects and acceptance criteria.'],
  safety: ['Safety or tolerability', 'Reconcile exposed participants, treatment-emergent windows, severity and repeat events by dose and exposure.'],
  vaccine: ['Immunogenicity', 'Specify assays, lower limits, baseline serostatus, paired samples and response thresholds.'],
  accuracy: ['Sensitivity and specificity', 'Trace true status, denominators and threshold selection. Quantify uncertainty including repeated measurements.'],
  pro: ['Clinical or patient-reported outcome', 'Verify instrument version, scoring direction, meaningful change, translations, incomplete items and proxy use.'],
  other: ['Other endpoint', 'Define measurement, scale, target summary, assessment window, estimator and verification example.']
};
const features = {
  adaptive: ['Adaptive', 'Prespecify permitted changes, access to interim data, simulation scenarios, estimation bias, power and false positive control.'],
  seamless: ['Seamless', 'Separate operational continuity from inferential reuse. Justify stage weights, selection adjustment and the evidence eligible for pooling.'],
  interim: ['Group sequential', 'Set information times, boundaries, overrun handling, adjusted intervals and error spending at every look.'],
  superiority: ['Superiority', 'Prespecify direction, null contrast, family of tests and the smallest effect worth detecting.'],
  ni: ['Noninferiority', 'Justify the margin from historical evidence, assay sensitivity and constancy. Contrast estimands under adherence deviations.'],
  equivalence: ['Equivalence', 'Justify both margins, the effect scale and interval decision rule. Verify the estimand against both bounds.'],
  bayes: ['Bayesian', 'Specify priors and borrowing, prior-data conflict safeguards, posterior thresholds and frequentist operating characteristics.'],
  pragmatic: ['Pragmatic or decentralized', 'Check enrollment reach, crossover, adherence, site effects, remote measurement and differential ascertainment.'],
  rwe: ['Real-world evidence', 'Specify data provenance, coding validity, target trial, time zero, negative controls and residual confounding analyses.'],
  external: ['External comparator', 'Align eligibility and time zero, justify exchangeability, inspect overlap and quantify unmeasured bias.'],
  biomarker: ['Biomarker enrichment', 'Freeze the assay, cutoff and test strategy for enriched and overall populations before outcome access.'],
  pediatric: ['Pediatric extrapolation', 'Justify source and target similarity, maturation effects, age strata and extrapolation uncertainty.'],
  regional: ['Multiregional trial', 'Prespecify region pooling and allocation, treatment by region summaries, consistency criteria and effect modifiers.'],
  sad: ['SAD or MAD', 'Review single versus multiple exposure, dose escalation, between-cohort timing, accumulation and steady-state rules.'],
  bridge: ['Bridging or biosimilarity', 'Justify reference products, population transport, assay comparability and similarity margins on the chosen scale.'],
  longterm: ['Extension or surveillance', 'Reconcile prior and new exposure, delayed events, observation gaps and differential attrition.']
};
const attributes = {
  objective: 'Decision or objective', population: 'Target population', treatment: 'Treatments or exposure contrast',
  variable: 'Endpoint, units and time point', ice: 'Intercurrent events and strategies',
  summary: 'Population-level summary', sensitivity: 'Estimator and sensitivity analysis'
};
const choices = ['0','I','Ia','Ib','Ic','II','IIa','IIb','IIc','III','IIIa','IIIb','IIIc','IV',
  '0/I','Ia/Ib','I/II','I/IIa','Ib/II','Ib/IIa','I/II/III','IIa/IIb','II/III','IIb/III','IIIb/IV',
  'Early Phase 1','Not applicable','Observational','Open-label extension'];
const precedents = {
  '0/I':'NCT06072586','Ia/Ib':'NCT05184816','Ib/IIa':'NCT02110355','I/IIa':'NCT02421185',
  'Ib/II':'NCT00415155','I/II/III':'NCT04912843','IIa/IIb':'NCT03038243','II/III':'NCT05125809',
  'IIb/III':'NCT01002417','IIIb/IV':'NCT06585241','Ic':'NCT01358162','IIc':'NCT05766267','IIIc':'NCT02736175'
};
function classify(label) {
  const code = label.trim().toLowerCase().replace(/^phase\s*/, '');
  if (/^early\s*(?:phase\s*)?(?:1|i)$/.test(code)) return '0';
  if (/^(n\/?a|not applicable|observational|non[- ]interventional|unphased)$/.test(code)) return 'na';
  if (/^(?:ole|(?:open[- ]label )?extension|long[- ]term follow[- ]up)$/.test(code)) return 'extension';
  const m = code.match(/^(0|[1-4]|iv|iii|ii|i)([a-z]?)$/);
  if (!m) return 'custom';
  const base = ({i:'1',ii:'2',iii:'3',iv:'4'})[m[1]] || m[1];
  return Object.hasOwn(phases,base+m[2]) ? base+m[2] : base;
}
function parseStages(value) {
  // Keep the label as entered. Split only explicit separators, never on a hyphen inside a name.
  if (/^\s*(?:phase\s*)?n\/a\s*$/i.test(value)) return [value.trim()];
  // Preserve the unphased marker when it appears inside a longer sequence.
  const labels = value.replace(/\bn\/a\b/gi,'NA').split(/\s*(?:\/|\+|→|,|;|\n)\s*/).flatMap(part=>{
    const tokens=part.split(/\s*[-–]\s*/);
    return tokens.every(t=>/^(?:phase\s*)?(?:[0-4]|iv|iii|ii|i)[a-z]?$/i.test(t.trim())) ? tokens : [part];
  }).map(x=>x.trim());
  if (labels.some(x=>!x || x.length>100)) throw Error('Give each stage a name of 1 to 100 characters. Use a slash between stages.');
  if (labels.length>32) throw Error('Use up to 32 stages in one plan.');
  return labels;
}
function stage(label) {
  return {label, sizing:sizing.blank(), design: /^observational$/i.test(label) ? 'observational' : '', endpoint:'',
    ...Object.fromEntries(Object.keys(attributes).map(k=>[k,'']))};
}
function blank() {
  return {kind:'toolkit-study-plan',schema:1,study:'',product:'',stages:[],features:[],areas:[],authorities:[]};
}
const find = (list,id)=>list.find(row=>row.id===id);
function validate(p) {
  const ensure = (condition,why)=>{if(!condition) throw Error(why);};
  const shape = (x,keys)=>ensure(x && typeof x==='object' && !Array.isArray(x) &&
    Object.keys(x).length===keys.length && keys.every(k=>Object.hasOwn(x,k)), 'Unexpected or missing plan fields. Load a planner JSON file.');
  const text = (x,n=2000)=>ensure(typeof x==='string' && x.length<=n && !/[\u0000-\u0008\u000B-\u001F\u007F]/.test(x),'Invalid or oversized text in the plan.');
  shape(p,Object.keys(blank()));
  ensure(p.kind==='toolkit-study-plan' && p.schema===1,'Unsupported file. Choose a version 1 study plan.');
  text(p.study,180); text(p.product);
  ensure(!/[\t\n]/.test(p.study),'Enter a one-line study label.');
  for(const key of ['stages','areas','authorities','features']){
    ensure(Array.isArray(p[key]) && p[key].length<=(key==='stages'?32:64),'Too many or invalid '+key+'.');
  }
  for(const s of p.stages) {
    shape(s,Object.keys(stage('')));
    shape(s.sizing,Object.keys(sizing.blank()));
    Object.values(s.sizing).forEach(v=>text(v,24));
    for(const [key,value] of Object.entries(s)) if(key!=='sizing') text(value);
    ensure(s.label.trim() && s.label.length<=100 && !/[\n\t]/.test(s.label),'Each stage needs a one-line name.');
    ensure((s.design==='' || Object.hasOwn(designs,s.design)) && (s.endpoint==='' || Object.hasOwn(endpoints,s.endpoint)), 'Unknown design or endpoint.');
  }
  ensure(new Set(p.features).size===p.features.length && p.features.every(k=>typeof k==='string' && Object.hasOwn(features,k)), 'Duplicate or unknown design feature.');
  for(const key of ['areas','authorities']){
    const seen=new Set();
    for(const item of p[key]){
      shape(item,key==='areas'?['id','name','note']:['id','name','note','source']);
      Object.values(item).forEach(v=>text(v));
      const entry=find(context[key],item.id);
      ensure(item.id==='custom'?item.name.trim() && item.name.length<=120:entry && item.name===entry.label,'Unknown or mismatched '+key+' entry.');
      const norm=item.name.trim().toLowerCase();
      ensure(!seen.has(norm),'This entry is already included.'); seen.add(norm);
    }
  }
  return p;
}

function register(p) {
  validate(p);
  if(!p.stages.length) throw Error('Add at least one stage before building deliverables.');
  const rows=[];
  function add(id,stage,deliverable,description,qc,inputs,outputs,owner='Lead biostatistician',standard='Study protocol and analysis plan',notes=''){
    rows.push({id,stage,deliverable,type:'Planning specification',description,owner,inputs,outputs,standard,qc,notes,status:'Not started'});
  }
  const title = (s,i)=>'Part '+(i+1)+' · '+s.label;
  const sequence=p.stages.map(title).join(' → ');
  add('SCOPE','Design','Protocol and decision map',sequence,
    'Confirm the phase wording, objectives, product classification, stage boundaries and applicable evidence routes. Phase suffixes are protocol-specific. Treat suggested objectives as prompts.',
    p.product || 'Product or intervention to define','Protocol synopsis and decision schedule');
  const precedent=precedents[p.stages.map(s=>s.label.trim().replace(/^phase\s*/i,'')).join('/')];
  if(typeof precedent==='string')rows[0].notes='Example of protocol terminology only · https://clinicaltrials.gov/study/'+precedent;
  p.stages.forEach((s,i)=>{
    const part=title(s,i), id='P'+(i+1)+'-', phase=phases[classify(s.label)];
    const design=designs[s.design] || ['Design to specify','Resolve the unit of assignment, sampling frame and dependence before analysis.'];
    const endpoint=endpoints[s.endpoint] || ['Endpoint to specify','Choose a variable, assessment time, units and contrast before choosing the method.'];
    const spec=Object.entries(attributes).map(([key,name])=>name+' · '+(s[key].trim() || 'To define')).join('\n');
    add(id+'DEC',part,phase[0],s.objective || 'Define the decision and the evidence needed to make it.',phase[1],sequence,'Decision criteria and review schedule');
    add(id+'DES',part,design[0],s.treatment || 'Document comparison groups, sampling and assignment.',design[1],part+' decision criteria','Design and allocation specification');
    add(id+'EST',part,'Estimand and sensitivity plan',spec,'Check that the estimator targets the specified question. Separate missing data from events affecting interpretation.',
      'Protocol objectives and follow-up schedule','Estimand table and statistical analysis plan','Study statistician','ICH E9(R1) where applicable');
    add(id+'END',part,endpoint[0],s.variable || 'Operationalize the endpoint and timing before programming.',endpoint[1],
      'Source data, visit schedule and estimand','Endpoint derivation, analysis population and table shell','Statistical programmer');
    let calculation,assumptions;
    try {const result=sizing.scenario(s);calculation=result?.report;assumptions=result?.inputs;} catch(error) {calculation='Unresolved sizing inputs. '+error.message;}
    add(id+'SIZE',part,'Sample size or precision rationale',calculation || 'Link the target precision or operating characteristics to the decision in '+part+'.',
      'Vary event rates, variance, attrition, accrual and information assumptions as relevant. Independently reproduce the justification.',
      assumptions || [design[0]+' · '+endpoint[0],...Object.entries(s.sizing).filter(([,v])=>v).map(([k,v])=>k+' = '+v)].join('\n'),'Assumption grid and sensitivity results');
    if (i) add(id+'LINK',part,'Transition from '+title(p.stages[i-1],i-1),'Identify the decision maker, data cut, carryover participants and access to earlier results.',
      'Check selection effects and repeated participants. Do not pool stages without a justified analysis strategy.',
      title(p.stages[i-1],i-1)+' decision and current protocol','Transition rule and data reuse plan');
  });
  p.features.forEach(k=>add('D-'+k,'Design',features[k][0],features[k][1],
    'Reconcile the prespecified rule with every affected stage and test edge cases.',sequence,'Design-specific SAP section and QC plan'));
  p.areas.forEach((a,i)=>{
    const ref=find(context.areas,a.id);
    add('TA-'+(i+1),'Clinical context',a.name,a.note || 'Confirm the indication, target population and measurement schedule.',
      ref?.check || 'Verify the indication-specific definition, assessment timing, validation evidence and meaningful change.',
      ref?'Endpoint example for review · '+ref.endpoint:'Clinical measurement specification','Indication-specific endpoint and adjudication rules','Clinical lead and statistician');
  });
  if(!p.areas.length) add('TA-OPEN','Clinical context','Define the indication','No therapeutic area specified.','Confirm endpoint relevance and measurement validity.','Target population','Clinical context');
  p.authorities.forEach((a,i)=>{
    const ref=find(context.authorities,a.id);
    add('RA-'+(i+1),'Regulatory review',a.name,a.note || 'Document the product, procedure, local advice and unresolved questions.',
      ref?.check || 'Confirm remit, applicable local rules, current version, timing, data standards, language and advice with a local expert.',
      [p.product,ref?.region,sequence].filter(Boolean).join(' · '),'Local applicability assessment, evidence gaps and action owner',
      'Regulatory lead and statistician',a.source || 'Current primary source and version to verify',ref?.url || 'User-defined authority. Verify the official source.');
  });
  if(!p.authorities.length) add('RA-OPEN','Regulatory review','Identify relevant authorities','No authority specified.','Determine if a regulatory route applies and justify any exclusions.','Sites, product and intended use','Jurisdiction assessment','Regulatory lead');
  if(p.authorities.length>1) add('RA-CROSS','Regulatory review','Reconcile differences across authorities',
    'Compare advice on endpoints, comparators, estimands, regional representation, interim access and data formats.',
    'Document conflicts individually. Resolve with local leads before freezing a common analysis.',p.authorities.map(x=>x.name).join(' · '),'Regional differences and resolution plan','Regulatory lead and statistician');
  for(const row of [
    ['DATA','Conduct','Data collection and review','Map endpoints to source fields, visit windows, units, analysis sets and data cuts.','Trace example records through derivations. Reconcile exclusions, duplicate keys and missing assessments.','Protocol and collection forms','Analysis data specification','Data manager and programmer'],
    ['SAF','Conduct','Safety and oversight','Specify risk windows, monitoring cadence, access and escalation responsibilities appropriate to the study.','Reconcile exposures, event dates, denominators and delayed reporting. Protect masking where applicable.','Safety plan and data transfers','Monitoring outputs and review responsibilities','Safety lead and statistician'],
    ['SAP','Analysis','Analysis plan and shells','Specify exclusions, missing data, subgroup claims, multiplicity, models, estimators and uncertainty.','Review versions and changes against timing of outcome access. Reconcile tables with each estimand.','Stage decisions and data specification','Final SAP and table shells'],
    ['QC','Analysis','Reproduction and QC','Rebuild each analysis from the frozen inputs, definitions and software environment.','Independently verify denominators, contrasts, interval limits and missingness. Investigate every discrepancy.','Analysis data and programs','Reconciled tables, listings and figures','Independent statistical reviewer'],
    ['REP','Reporting','Results and disclosure','Map findings to objectives, uncertainty, deviations and limitations. Identify applicable disclosure routes and timelines.','Reconcile text, tables, registry results and redactions. Review every planned analysis, including null findings.','Reconciled outputs and deviations','Report, disclosure plan and archive','Statistician and medical writer']
  ]) add(...row);
  return {schema:1,kind:'toolkit-pipeline-register',study:p.study,rows,notice:'Planning prompts only. Confirm scientific and local regulatory applicability independently.'};
}

export { phases, designs, endpoints, features, attributes, choices, precedents, classify, parseStages, stage, blank, validate, register };
