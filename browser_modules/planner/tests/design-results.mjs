// Machine-readable results for native/test-designs.R. Never read expected values here.
import {readFileSync} from 'node:fs';
import {adaptive} from '../adaptive.mjs';
import {sequential} from '../sequential.mjs';
import {clusterPlan} from '../cluster.mjs';
import {critical95,tail} from '../design-math.mjs';
const part=name=>JSON.parse(readFileSync(new URL('../examples/'+name+'.json',import.meta.url))).stages[0];
const cluster=part('cluster-clinics').cluster;
const survival=part('sequential-survival').sequential;
const binary=part('adaptive-response').adaptive;
const options=['obf','pocock'].flatMap(spending=>[.1,.5,.9].map(time=>({
  spending,looks:[100*time,100],alpha:.025,difference:.4,sd:1
})));
console.log(JSON.stringify({
  response:adaptive(binary),clinic:clusterPlan(cluster,'binary'),
  monitor:sequential(survival,'survival'),
  two:options.map(input=>({input,result:sequential(input,'continuous')})),
  t:[1,1.2,2,3,5.5,20,100,1000,19998].map(df=>[df,critical95(df)]),
  normal:Array.from({length:101},(_,i)=>[i/10,tail(i/10)])
}));
