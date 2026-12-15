// Local conversion to the established register schema, usable even with an older register.
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {importFile,csvFor} from '../register/core.mjs';

async function main(){
  const [file,destination,...extra]=process.argv.slice(2);
  if(!file||!destination||extra.length)throw Error('Usage: node build.mjs STUDY.json NEW_DIRECTORY');
  const text=await readFile(file,'utf8');
  const study=JSON.parse(text);
  if(study.kind!=='toolkit-study-plan')throw Error('Choose a study specification.');
  const plan=await importFile(text,file);
  const json={schema:1,kind:'toolkit-pipeline-register',...plan,
    notice:'Planning prompts and descriptive calculations. Confirm all scientific and local regulatory assumptions.'};
  const brief=[plan.study||'Study brief',json.notice,...plan.rows.map(r=>
    [r.id+' · '+r.stage+' · '+r.deliverable,r.description,'Owner · '+r.owner,'Inputs · '+r.inputs,
      'Output · '+r.outputs,'Review · '+r.qc,'Reference · '+r.standard,r.notes].filter(Boolean).join('\n'))].join('\n\n');
  await mkdir(destination,{mode:0o700});
  const emit=(name,body)=>writeFile(join(destination,name),body,{flag:'wx',mode:0o600});
  await emit('study.json',text);
  await emit('register.json',JSON.stringify(json,null,2)+'\n');
  await emit('register.csv',csvFor(plan));
  await emit('brief.txt',brief+'\n');
  console.log('Created '+plan.rows.length+' records in '+destination);
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
