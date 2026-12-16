import {fields,number,requireThat,fmt,percent} from './design-math.mjs';

// Two independent cohorts. Conditional on cohort one, the second cohort
// has fixed counts. A positive difference favors A. Equal rates break ties.
function allocation(a,b,n,second,threshold){
  const lead=(a-b)/n;
  return Math.abs(lead)<threshold?second/2:lead>0?2*second/3:second/3;
}

// Conditional upper hypergeometric tail given total responses. With these
// sample-size caps binomial coefficients and their products fit in doubles.
function chooseRow(n){
  const row=[1];
  for(let i=1;i<=n;i++)row.push(row[i-1]*(n-i+1)/i);
  return row;
}
function testFor(a,b){
  const A=chooseRow(a),B=chooseRow(b),total=chooseRow(a+b);
  const cache=new Float64Array((a+1)*(b+1));
  return (x,y)=>{
    const key=x*(b+1)+y;
    if(cache[key])return cache[key];
    let sum=0;
    for(let k=x;k<=Math.min(a,x+y);k++) sum+=A[k]*B[x+y-k];
    return cache[key]=Math.min(1,sum/total[x+y]);
  };
}
function combine(p1,p2){
  const product=p1*p2;
  return product*(1-Math.log(product)); // chi-square(4) upper tail
}

// Mulberry32. The seed is local to one study part, independent of import order.
function uniform(seed){
  return ()=>{
    seed=(seed+0x6D2B79F5)>>>0;
    let x=Math.imul(seed^(seed>>>15),1|seed);
    x^=x+Math.imul(x^(x>>>7),61|x);
    return ((x^(x>>>14))>>>0)/4294967296;
  };
}

export function adaptive(input){
  fields(input,['firstPerArm','secondTotal','threshold','rateA','rateB','alpha','seed','replicates'],['observed']);
  const {firstPerArm:n,secondTotal:m,threshold,rateA,rateB,alpha,seed,replicates,observed}=input;
  number(n,'First cohort per arm',2,100,true);
  number(m,'Second cohort total',6,198,true);
  requireThat(m%6===0,'Second cohort total must be a multiple of six.');
  number(threshold,'Allocation threshold',.001,1);
  number(rateA,'Rate A',0,1);number(rateB,'Rate B',0,1);
  requireThat(rateA>rateB,'Supply a higher response probability for A.');
  number(alpha,'One-sided alpha',.005,.1);
  number(seed,'Seed',1,4294967295,true);
  number(replicates,'Replicates per scenario',1000,30000,true);
  const first=testFor(n,n);
  const second=new Map([m/3,m/2,2*m/3].map(a=>[a,testFor(a,m-a)]));
  const draw=uniform(seed);
  function responses(size,p){
    let count=0;
    for(let i=0;i<size;i++)if(draw()<p)count++;
    return count;
  }
  function simulate(pA,pB){
    let reject=0,totalA=0,favorA=0,favorB=0;
    for(let i=0;i<replicates;i++){
      const a=responses(n,pA),b=responses(n,pB);
      const k=allocation(a,b,n,m,threshold);
      totalA+=n+k;
      favorA+=k>m/2;favorB+=k<m/2;
      const x=responses(k,pA),y=responses(m-k,pB);
      if(combine(first(a,b),second.get(k)(x,y))<=alpha)reject++;
    }
    const rate=reject/replicates;
    return {reject,rate,mcse:Math.sqrt(rate*(1-rate)/replicates),meanA:totalA/replicates,
      favorA:favorA/replicates,favorB:favorB/replicates};
  }
  const nullOC=simulate(rateB,rateB),altOC=simulate(rateA,rateB);
  const report=['First cohort '+n+' per arm. In cohort two allocate '+2*m/3+' of '+m+
    ' to the leading arm if its response advantage is at least '+percent(threshold)+'. Otherwise use '+m/2+' per arm. Total N = '+(2*n+m)+'.'];
  for(const [label,s] of [['Null at B rate',nullOC],['Alternative',altOC]]){
    report.push(label+' · '+s.reject+'/'+replicates+' rejections ('+percent(s.rate)+', estimated Monte Carlo SE '+percent(s.mcse)+
      '). Mean A count '+fmt(s.meanA)+'. Allocation favors A '+percent(s.favorA)+', B '+percent(s.favorB)+'.');
  }
  let result;
  if(observed!==undefined){
    fields(observed,['firstA','firstB'],['second']);
    const a=number(observed.firstA,'First A responses',0,n,true);
    const b=number(observed.firstB,'First B responses',0,n,true);
    const k=allocation(a,b,n,m,threshold);
    result={nA:k,nB:m-k,p1:first(a,b)};
    report.push('Observed first cohort gives second cohort counts A = '+k+', B = '+(m-k)+'.');
    if(observed.second!==undefined){
      const s=observed.second;
      fields(s,['nA','nB','eventsA','eventsB']);
      requireThat(s.nA===k&&s.nB===m-k,'Second cohort denominators disagree with the prespecified allocation.');
      const p2=second.get(k)(number(s.eventsA,'Second A responses',0,k,true),number(s.eventsB,'Second B responses',0,m-k,true));
      const p=combine(result.p1,p2);
      result={...result,p2,p,reject:p<=alpha};
      report.push('One-sided Fisher exact p values '+fmt(result.p1)+' and '+fmt(p2)+
        '. Fisher combination p = '+fmt(p)+'. '+(p<=alpha?'Meets':'Does not meet')+' the prespecified one-sided threshold.');
    }
  }
  return {nullOC,altOC,result,report:report.join('\n'),title:'Two-stage response-adaptive randomization',
    notes:'Independent binary responses, higher is better. Randomize within the specified totals. Complete cohort one before allocation changes. No early stop, delayed outcomes, drift or pooling. Equal-rate null at the stated B rate only. Simulation error is estimated, and zero simulated rejections do not establish zero risk. The combination test uses disjoint cohorts.'};
}
