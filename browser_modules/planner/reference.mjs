// Rebuild the human-readable lookup tables from the same choices as the importer.
import {readFileSync,writeFileSync} from 'node:fs';
import {phases,designs,endpoints,features,precedents} from './planning.mjs';
import {areas,authorities} from './context.mjs';

const lines=[
  '# Study planning reference',
  '',
  'Use these codes in a [study specification](README.md). The prompts are starting points for a review. The protocol defines the scientific question, and each authority determines its own remit.',
  '',
  '## Protocol phase labels',
  '',
  'Keep the exact protocol terminology. Early Phase 1 includes exploratory work historically called Phase 0 in the [ClinicalTrials.gov glossary](https://clinicaltrials.gov/study-basics/glossary). The letters a, b and c can have different meanings across protocols. The suggestions below need review even when a label matches.',
  '',
  'For example, the [3b/4 study](https://clinicaltrials.gov/study/NCT06585241) describes both parts in its title and carries a Phase 4 registry classification. The [1/2/3 study](https://clinicaltrials.gov/study/NCT04912843) carries structured Phase 2 and Phase 3 classifications. Keep an independent field for registry or submission classification in the study records.',
  ''
];
const table=(head,rows)=>{
  const line=row=>'| '+row.map(x=>String(x).replaceAll('|','&#124;')).join(' | ')+' |';
  lines.push(line(head),line(head.map(()=> '---')),...rows.map(line),'');
};
const code=x=>'`'+x+'`';
table(['Label','Suggested focus','Planning question'],Object.entries(phases).map(([k,v])=>[k,...v]));
lines.push('### Examples of terminology in protocol titles','','These examples illustrate documented labels. The planner accepts other sequences, including repeated parts and extension studies. A combined label does not authorize statistical pooling.','');
table(['Label','Study record'],Object.entries(precedents).map(([k,v])=>[k,'['+v+'](https://clinicaltrials.gov/study/'+v+')']));
for(const [title,choices] of [['Designs',designs],['Endpoints',endpoints],['Study features',features]]){
  lines.push('## '+title,'');
  table(['Code','Meaning','Review task'],Object.entries(choices).map(([k,v])=>[code(k),...v]));
}
lines.push('## Therapeutic areas and populations','','Choose all that apply. For an additional area use '+code('{"id":"custom","name":"Specialty","note":"Measurement question"}')+'.','');
table(['Code','Area','Endpoint example','Independent check'],areas.map(a=>[code(a.id),a.label,a.endpoint,a.check]));
lines.push('## Regulatory authorities','','The links below were checked on 15 December 2026. Check the effective version, product, pathway, country, local advice and language for the intended use. These are independent review prompts. Agency applicability and compliance remain open until the study team resolves them.','','Use '+code('{"id":"custom","name":"Authority","source":"Document, version and date","note":"Open question"}')+' for any additional authority.','');
table(['Code','Official source','Region','Question for the local team'],authorities.map(a=>[code(a.id),'['+a.label+']('+a.url+')',a.region,a.check]));
const file=new URL('REFERENCE.md',import.meta.url);
const result=lines.join('\n');
if(process.argv[2]==='--check'){
  if(readFileSync(file,'utf8')!==result)throw Error('Run node browser_modules/planner/reference.mjs to refresh the reference.');
}else writeFileSync(file,result);
console.log(areas.length+' areas, '+authorities.length+' authorities, '+Object.keys(precedents).length+' study records');
