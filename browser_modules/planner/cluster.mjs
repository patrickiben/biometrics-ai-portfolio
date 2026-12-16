import {fields,number,requireThat,critical95,fmt} from './design-math.mjs';

function summaries(rows,binary,ids){
  requireThat(Array.isArray(rows)&&rows.length>=2&&rows.length<=500,'Supply 2 to 500 independent clusters per arm.');
  let mean=0,ss=0,total=0;
  rows.forEach((row,i)=>{
    fields(row,['id','n',binary?'events':'mean']);
    requireThat(typeof row.id==='string' && /^[A-Za-z0-9_.-]{1,32}$/.test(row.id) && !ids.has(row.id),
      'Use unique non-identifying cluster codes across both arms.');
    ids.add(row.id);
    total+=number(row.n,'Cluster size',1,1000000,true);
    const value=binary?100*number(row.events,'Events',0,row.n,true)/row.n:
      number(row.mean,'Cluster mean',-1e10,1e10);
    const delta=value-mean;
    mean+=delta/(i+1);
    ss+=delta*(value-mean);
  });
  const variance=ss/(rows.length-1);
  return {mean,variance,count:rows.length,total};
}

export function clusterComparison(input,binary){
  fields(input,['A','B']);
  const ids=new Set();
  const a=summaries(input.A,binary,ids),b=summaries(input.B,binary,ids);
  const u=a.variance/a.count,v=b.variance/b.count;
  const se=Math.sqrt(u+v);
  requireThat(se>0 && Number.isFinite(se),'Cluster means have insufficient variation for a Welch interval.');
  const df=1/((u/(u+v))**2/(a.count-1)+(v/(u+v))**2/(b.count-1));
  const diff=a.mean-b.mean,margin=critical95(df)*se;
  return {a,b,diff,se,df,lower:diff-margin,upper:diff+margin};
}

// Each arm repeats the same planned size profile. A cluster of size m
// contributes marginal variance times rho + (1-rho)/m to an unweighted mean.
export function clusterPlan(input,endpoint){
  requireThat(['binary','continuous'].includes(endpoint),'Cluster analysis supports binary or continuous outcomes.');
  const binary=endpoint==='binary',units=binary?'percentage points':'outcome units';
  fields(input,['sizes','icc','halfWidth',...(binary?[]:['sd'])],['sensitivityICC','observed']);
  const {sizes,icc,halfWidth,sensitivityICC,observed}=input;
  requireThat(Array.isArray(sizes)&&sizes.length>0&&sizes.length<=100,'Supply a profile of 1 to 100 cluster sizes.');
  const total=sizes.reduce((s,m)=>s+number(m,'Cluster size',1,1000000,true),0);
  const reciprocal=sizes.reduce((s,m)=>s+1/m,0)/sizes.length;
  const sd=binary?50:number(input.sd,'Marginal SD',1e-8,1e8);
  number(halfWidth,'Half-width',1e-8,binary?100:1e8);
  function scenario(rho){
    number(rho,'ICC',0,1);
    const factor=rho+(1-rho)*reciprocal;
    const de=total/sizes.length*factor;
    const width=k=>critical95(2*k-2)*sd*Math.sqrt(2*factor/k);
    let lo=Math.ceil(2/sizes.length),hi=Math.floor(10000/sizes.length);
    requireThat(width(hi*sizes.length)<=halfWidth,'Precision requires more than the supported 10,000 clusters per arm or an incomplete size profile.');
    while(lo<hi){
      const mid=Math.floor((lo+hi)/2);
      if(width(mid*sizes.length)<=halfWidth)hi=mid;else lo=mid+1;
    }
    const k=lo*sizes.length;
    return {rho,de,k,people:lo*total,halfWidth:width(k)};
  }
  const scenarios=[scenario(icc)];
  if(sensitivityICC!==undefined)scenarios.push(scenario(sensitivityICC));
  const report=scenarios.map(s=>'ICC '+fmt(s.rho)+' gives design effect '+fmt(s.de)+', '+s.k+' clusters and '+s.people+
    ' evaluable participants per arm. Planned 95% half-width '+fmt(s.halfWidth)+' '+units+'.');
  let stats;
  if(observed!==undefined){
    stats=clusterComparison(observed,binary);
    const {a,b,diff,se,df,lower,upper}=stats;
    for(const [label,arm] of [['A',a],['B',b]]) report.push('Arm '+label+' has '+arm.count+' clusters, '+arm.total+
      ' participants and an equal-weight mean of '+fmt(arm.mean)+(binary?'%':'')+'.');
    report.push('A minus B = '+fmt(diff)+' '+units+'. SE '+fmt(se)+', Welch df '+fmt(df)+
      ', approximate 95% interval ['+fmt(lower)+', '+fmt(upper)+'].');
    if(Math.min(a.count,b.count)<10)report.push('Few clusters. Check the randomization distribution and sensitivity to influential clusters.');
  }
  return {scenarios,stats,title:'Cluster-randomized precision and analysis',report:report.join('\n'),
    notes:'Independent parallel clusters, one outcome per participant. Each cluster gets equal weight. Repeat the size profile in each arm. Planning uses a t critical value with 2k − 2 df and '+(binary?'maximum binary variance.':'a common marginal SD.')+
      ' Check cluster loss, size informativeness and the cluster-average estimand. No matching, repeated measures or stepped-wedge adjustment.'};
}
