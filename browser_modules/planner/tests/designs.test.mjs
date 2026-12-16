import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clusterPlan,clusterComparison} from '../cluster.mjs';
import {adaptive} from '../adaptive.mjs';
import {sequential} from '../sequential.mjs';
import {critical95,tail} from '../design-math.mjs';
import {compile} from '../study.mjs';

const near=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const load=name=>JSON.parse(readFileSync(new URL('../examples/'+name+'.json',import.meta.url)));
const seq=load('sequential-survival').stages[0].sequential;
const adapt=load('adaptive-response').stages[0].adaptive;
const crt=load('cluster-clinics').stages[0].cluster;

test('normal tails and t criticals include sparse and large cluster cases',()=>{
  near(tail(2),.02275013194817921,1e-14);
  near(tail(-1.959963984540054),.975,1e-14);
  near(tail(8)/6.22096057427178e-16,1,1e-12);
  near(critical95(1),Math.tan(.475*Math.PI));
  near(critical95(1.2),8.64882651075);
  near(critical95(2),4.30265272969614);
  near(critical95(6),2.44691185114497);
  assert.ok(critical95(19998)>1.95996);
});

test('cumulative spending under correlated looks, lower stops, tie rules and monotonicity',()=>{
  const {futility,observedZ,...plan}=seq;
  for(const spending of ['pocock','obf']){
    for(const looks of [[1,10],[9,10],[1,2,3,4,5,10],[5,6,7,8,9,10]]){
      for(const alpha of [.005,.1]){
        const input={...plan,spending,looks,alpha};
        const r=sequential(input,'survival');
        near(r.nullOC.power,alpha,1e-10);
        let spend=0;
        r.nullOC.looks.forEach((l,i)=>near(spend+=l.reject,r.spent[i],1e-10));
        assert.ok(r.altOC.power>alpha&&r.altOC.power<1);
        assert.ok(r.altOC.expected>=r.times[0]&&r.altOC.expected<=1);
      }
    }
  }
  const a=sequential(seq,'survival'),b=sequential(plan,'survival');
  assert.deepEqual(a.bounds,b.bounds);
  assert.ok(a.nullOC.power<b.nullOC.power&&a.altOC.power<b.altOC.power);
  assert.ok(a.altOC.expected<b.altOC.expected);
  assert.equal(a.decisions[2],'efficacy boundary reached');
  assert.equal(sequential({...seq,observedZ:[a.bounds[0]]},'survival').decisions[0],'efficacy boundary reached');
  assert.equal(sequential({...seq,observedZ:[-.5]},'survival').decisions[0],'futility boundary reached');
  const cont=sequential({looks:[50,100],difference:2,sd:5,alpha:.025,spending:'pocock'},'continuous');
  near(cont.drift,Math.sqrt(8));
  assert.ok(cont.bounds[1]>1.96);
});

test('cluster counts and analysis give one vote per clinic',()=>{
  const {scenarios,stats}=clusterPlan(crt,'binary');
  near(stats.a.mean,65);near(stats.b.mean,45);near(stats.df,6);
  near(stats.se,Math.sqrt(250/3));near(stats.diff,20);
  assert.notEqual(stats.diff,100*(43/70-35/80));
  assert.deepEqual(scenarios.map(x=>x.k),[36,54]);
  near(scenarios[0].de,20*(.05+.95*(1/10+1/20+1/30)/3));
  const p=clusterPlan({icc:0,sensitivityICC:1,halfWidth:2,sd:4,sizes:[8]},'continuous');
  near(p.scenarios[0].de,1);near(p.scenarios[1].de,8);
  const tally=(v,k)=>v.map((mean,i)=>({id:k+i,n:i+3,mean}));
  const fit=clusterComparison({A:tally([2,4],'A'),B:tally([1,1,1],'B')},false);
  near(fit.df,1);near(fit.diff,2);near(fit.se,1);
  assert.throws(()=>clusterComparison({A:tally([1,1],'A'),B:tally([2,2],'B')},false));
});

test('adaptive allocation flips at the threshold, disjoint exact tests combine by Fisher',()=>{
  const run=observed=>adaptive({...adapt,replicates:1000,observed});
  assert.equal(run({firstA:9,firstB:6}).result.nA,40);
  assert.equal(run({firstA:6,firstB:9}).result.nA,20);
  assert.equal(run({firstA:8,firstB:6}).result.nA,30);
  const tiny=adaptive({...adapt,firstPerArm:2,secondTotal:6,rateB:0,rateA:1,replicates:1000,
    observed:{firstA:2,firstB:0,second:{nA:4,nB:2,eventsA:4,eventsB:0}}});
  near(tiny.result.p1,1/6);near(tiny.result.p2,1/15);
  near(tiny.result.p,(1+Math.log(90))/90);
  assert.equal(tiny.nullOC.reject,0);assert.equal(tiny.altOC.reject,0);
  const a=adaptive(adapt);
  assert.deepEqual(a,adaptive(adapt));
  assert.ok(a.nullOC.rate<adapt.alpha&&a.altOC.rate>a.nullOC.rate&&a.altOC.favorA>a.altOC.favorB);
});

test('invalid designs and simulated inputs fail before register replacement',()=>{
  for(const extra of [{looks:[30,30,100]},{looks:[5,20,100]},{hr:1},{spending:'unknown'},
    {observedZ:[-1,2]},{futility:[1]},{futility:[0,3]},{alpha:'0.025'},{looks:null}]){
    assert.throws(()=>sequential({...seq,...extra},'survival'));
  }
  for(const extra of [{secondTotal:40},{seed:0},{rateA:55},{replicates:1e7},{observed:{firstA:11,firstB:6,second:{nA:30,nB:30,eventsA:4,eventsB:5}}}]){
    assert.throws(()=>adaptive({...adapt,...extra}));
  }
  for(const extra of [{icc:1.1},{sizes:[]},{sizes:[2.5]},{halfWidth:1e-8},{observed:{A:crt.observed.A,B:crt.observed.A}}]){
    assert.throws(()=>clusterPlan({...crt,...extra},'binary'));
  }
  for(const extra of [{design:'stepped'},{endpoint:'survival'},{sequential:seq},{comparison:{}},{sizing:{}},{cluster:null}]){
    const doc=load('cluster-clinics');
    Object.assign(doc.stages[0],extra);
    assert.throws(()=>compile(doc),/Part 1/);
  }
});
