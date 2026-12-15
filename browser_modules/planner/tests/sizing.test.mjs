import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../planning.mjs';
import * as S from '../sizing.mjs';

function part(endpoint,target,yieldPct,alternative='',sd=''){
  return {...P.stage('III'),design:'parallel',endpoint,sizing:{...S.blank(),target,alternative,sd,yield:yieldPct}};
}
test('cohort event observation meets the 95% rule and one fewer fails',()=>{
  for(const prob of ['0.01','1','5','50','95','99']){
    const s=part('safety',prob,'80');
    s.design='single';
    const {primary:{required:n,total}}=S.scenario(s);
    const miss=1-Number(prob)/100;
    assert.ok(miss**n<=.05+1e-15 && miss**(n-1)>.05);
    assert.ok(total*.8>=n && (total-1)*.8<n);
  }
  const result=S.scenario(part('safety','1','100','5'));
  assert.equal(result.primary.total,299);assert.equal(result.alternative.total,59);
});
test('half widths use per-arm evaluable counts. Inflate arms separately',()=>{
  for(const [s,variance,width,n,total] of [[part('continuous','2','90','','10'),200,2,193,430],
    [part('binary','5','100'),0.5,.05,769,1538]]){
    const result=S.scenario(s).primary;
    assert.equal(result.required,n);assert.equal(result.total,total);
    const at=m=>1.959963984540054*Math.sqrt(variance/m);
    assert.ok(at(n)<=width && at(n-1)>width);
  }
});
test('log-rank scenarios convert events once and preserve inputs in the actual register',async()=>{
  const {normalize}=await import('../../register/core.mjs');
  const s=part('survival','.75','60','.8');
  const {primary,alternative}=S.scenario(s);
  assert.deepEqual([primary.required,primary.total,alternative.required,alternative.total],[380,634,631,1052]);
  for(const a of [primary,alternative]){
    const standardized=d=>Math.abs(Math.log(a.value))*Math.sqrt(d)/2-1.959963984540054;
    assert.ok(standardized(a.required)>=.8416212335729143 && standardized(a.required-1)<.8416212335729143);
  }
  const output=normalize(P.register({...P.blank(),stages:[s]})).rows.find(r=>r.id==='P1-SIZE');
  assert.match(output.inputs,/Hazard ratio A \/ B = .75/);
  assert.match(output.description,/380 events total/);
  assert.match(output.description,/1052 participants/);
});
test('reject mismatches, omitted fields, implausible ranges and malformed numbers',()=>{
  const valid=part('survival','.75','60');
  for(const s of [part('binary','100','50'),part('survival','1','40'),part('safety','0','80'),
    part('continuous','4','80'),part('binary','10','101'),part('binary','1','0'),part('binary','5',''),
    part('survival','.7','40','abc'),part('safety','0.0000000001','1'),{...valid,design:'cluster'}]){
    assert.throws(()=>S.scenario(s));
    assert.match(P.register({...P.blank(),stages:[s]}).rows.find(r=>r.id==='P1-SIZE').description,/Unresolved/);
  }
  assert.equal(S.scenario(P.stage('II')),null);
});

function response(nullRate,target,alternative='',pct='100'){
  return {...P.stage('IIa'),design:'single',endpoint:'binary',
    sizing:{...S.blank(),nullRate,target,alternative,yield:pct}};
}
test('exact fixed single-arm cutoff and size agree with independent R binomial tails',async()=>{
  // For n=1:2000, k=1+qbinom(.95,n,p0). First n with
  // pbinom(k-1,n,p1,lower.tail=FALSE) >= .80. Percentages rounded to 6 places.
  const cases=[
    ['10','30',25,6,3.339994,80.651156],['20','35',56,17,4.320940,80.641550],
    ['20','30',116,31,4.867574,80.727579],['0.5','5',59,2,3.544190,80.091721],
    ['60','75',62,44,4.922755,81.211732],['80','95',30,28,4.417899,81.217881],
    ['85','99',19,19,4.559945,82.616862],['5','80',1,1,5,80]
  ];
  for(const [p0,p1,n,cutoff,alpha,power] of cases){
    const result=S.scenario(response(p0,p1)).primary;
    assert.deepEqual(result.response,{n,cutoff,alpha,power});
  }
  const s=response('10','30','40','90');
  assert.equal(S.scenario(s).primary.total,28);
  const {normalize}=await import('../../register/core.mjs');
  const row=normalize(P.register({...P.blank(),stages:[s]})).rows.find(r=>r.id==='P1-SIZE');
  assert.match(row.inputs,/Null response rate \(%\) = 10/);
  assert.match(row.description,/At least 6 responses in 25/);
  assert.match(row.description,/Alternative/);
  assert.throws(()=>S.scenario(response('20','21')),/2,000/);
  for(const s of [response('0','40'),response('10','10'),response('90','20'),response('','45'),response('80','100')]){
    assert.throws(()=>S.scenario(s));
  }
});
test('single-arm integer decisions agree with a direct sum over smaller candidate designs',()=>{
  for(const p0 of [1,5,10,20,40,60])for(const p1 of [70,80,90,99]){
    const {n,cutoff}=S.scenario(response(String(p0),String(p1))).primary.response;
    for(let size=1;size<=n;size++){
      // At the first response count meeting alpha the power is maximal among admissible cutoffs.
      const tail=(p,k)=>{
        let result=0n,choose=1n;
        for(let i=0;i<=size;i++){
          if(i>=k)result+=choose*BigInt(p)**BigInt(i)*BigInt(100-p)**BigInt(size-i);
          choose=choose*BigInt(size-i)/BigInt(i+1);
        }
        return result;
      };
      const base=100n**BigInt(size);
      let k=1;
      while(20n*tail(p0,k)>base)k++;
      assert.equal(5n*tail(p1,k)>=4n*base,size===n);
      if(size===n)assert.equal(k,cutoff);
    }
  }
});
