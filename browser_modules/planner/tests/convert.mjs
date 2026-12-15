// Build in fresh directories. Optionally test against a preserved prior register reader.
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {mkdirSync,readdirSync,readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const [output,baseline]=process.argv.slice(2);
const core=await import(baseline?pathToFileURL(resolve(baseline)):'../../register/core.mjs');
const examples=fileURLToPath(new URL('../examples/',import.meta.url));
const converter=fileURLToPath(new URL('../build.mjs',import.meta.url));
mkdirSync(output,{mode:0o700});
const read=file=>readFileSync(file,'utf8');
const run=(source,dir)=>spawnSync(process.execPath,[converter,source,dir],{cwd:output,encoding:'utf8'});
for(const filename of readdirSync(examples).filter(n=>n.endsWith('.json'))){
  const source=join(examples,filename),dest=resolve(output,filename.slice(0,-5));
  const attempt=run(source,dest);
  assert.equal(attempt.status,0,attempt.stderr);
  assert.equal(read(join(dest,'study.json')),read(source));
  const json=read(join(dest,'register.json')),state=core.parseFile(json,'register.json');
  assert.deepEqual(core.parseFile(read(join(dest,'register.csv')),'register.csv'),state);
  assert.ok(state.rows.every(r=>read(join(dest,'brief.txt')).includes(r.id+' · '+r.stage)));
  assert.notEqual(run(source,dest).status,0);
  assert.equal(read(join(dest,'register.json')),json);
  const denied=dest+'-denied';
  assert.notEqual(run(join(dest,'register.json'),denied).status,0);
  assert.equal(existsSync(denied),false);
  console.log(filename,state.rows.length,'passed JSON, CSV, brief, wrong kind and overwrite controls');
}
