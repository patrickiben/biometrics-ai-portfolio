import {fields,number,requireThat,fmt,percent,density,tail,inverseTail,quadrature} from './design-math.mjs';

// Previous weights represent surviving null or alternative paths at the prior
// look. Integrate the next independent increment conditional on that state.
function transition(previous,t0,t,drift){
  const r=Math.sqrt(t0/t),sd=Math.sqrt(1-t0/t);
  const shift=drift*(t-t0)/Math.sqrt(t);
  const prior=previous.map(([x,w])=>[r*x+shift,w]);
  function integrate(z,f){
    let value=0;
    for(const [mean,weight] of prior)value+=weight*f((z-mean)/sd);
    return value;
  }
  return {
    above:z=>integrate(z,tail),
    below:z=>integrate(z,x=>tail(-x)),
    keep:(low,high)=>quadrature(low,high).map(([z,w])=>[z,w*integrate(z,density)/sd])
  };
}

function evaluate(times,drift,bounds,lower){
  let previous=[[0,1]],t0=0,power=0,expected=0,stopped=0;
  const looks=times.map((t,i)=>{
    const next=transition(previous,t0,t,drift);
    const reach=previous.reduce((s,[,w])=>s+w,0);
    const reject=next.above(bounds[i]);
    const last=i===times.length-1;
    const futile=!last&&lower?next.below(lower[i]):0;
    expected+=reach*(t-t0);
    power+=reject;
    stopped+=reject+futile;
    if(last)requireThat(Math.abs(1-stopped+reject-reach)<1e-8,'Sequential probability integration failed.');
    else previous=next.keep(lower?lower[i]:-10,bounds[i]);
    t0=t;
    return {reach,reject,futile};
  });
  return {looks,power,expected};
}

export function sequential(input,endpoint){
  const continuous=endpoint==='continuous';
  requireThat(continuous||endpoint==='survival','Use continuous means or a proportional-hazards endpoint for sequential monitoring.');
  fields(input,['looks','alpha','spending',...(continuous?['difference','sd']:['hr'])],['futility','observedZ']);
  const {looks,alpha,spending,futility,observedZ}=input;
  requireThat(Array.isArray(looks)&&looks.length>=2&&looks.length<=6,'Supply two to six increasing cumulative looks.');
  number(alpha,'One-sided alpha',0.005,0.1);
  requireThat(['obf','pocock'].includes(spending),'Choose obf or pocock spending.');
  const max=looks.at(-1);
  const times=looks.map((n,i)=>{
    number(n,'Cumulative information count',1,1e8,true);
    requireThat(10*(n-(looks[i-1]??0))>=max,'Each increment must provide at least 10% of the final information.');
    return n/max;
  });
  const drift=continuous?number(input.difference,'A minus B',1e-8,1e8)/number(input.sd,'Known common SD',1e-8,1e8)*Math.sqrt(max/2):
    -Math.log(number(input.hr,'Hazard ratio A/B',.001,.999999))*Math.sqrt(max/4);
  number(drift,'Final standardized alternative',0,8);
  if(futility!==undefined)requireThat(Array.isArray(futility)&&futility.length===looks.length-1,'Supply a lower Z bound for each interim look only.');
  const spent=times.map(t=>spending==='obf'?2*tail(inverseTail(alpha/2)/Math.sqrt(t)):alpha*Math.log1p((Math.E-1)*t));
  // Calibrate upper boundaries without lower stops. Following nonbinding
  // futility can decrease, never increase, the null crossing probability.
  let previous=[[0,1]],t0=0;
  const bounds=times.map((t,i)=>{
    const next=transition(previous,t0,t,0);
    const b=inverseTail(spent[i]-(spent[i-1]??0),next.above);
    if(i<times.length-1){
      if(futility)requireThat(number(futility[i],'Lower Z',-5,3)<b,'Futility must lie below the efficacy bound.');
      previous=next.keep(-10,b);
    }
    t0=t;
    return b;
  });
  const nullOC=evaluate(times,0,bounds,futility);
  const altOC=evaluate(times,drift,bounds,futility);
  const unit=continuous?'per arm':'events total';
  const report=looks.map((n,i)=>{
    const lower=i<looks.length-1&&futility?', lower Z '+fmt(futility[i]):'';
    const a=altOC.looks[i],h=nullOC.looks[i];
    return 'Look '+(i+1)+' at '+n+' '+unit+' · cumulative α '+fmt(spent[i])+', upper Z '+Number(bounds[i].toPrecision(12))+lower+
      '. Null reach '+percent(h.reach)+', efficacy stop '+percent(h.reject)+', futility stop '+percent(h.futile)+
      '. Alternative reach '+percent(a.reach)+', efficacy stop '+percent(a.reject)+', futility stop '+percent(a.futile)+'.';
  });
  report.push('Null rejection '+percent(nullOC.power)+'. Power '+percent(altOC.power)+'. Expected information counts under null and alternative '+
    fmt(max*nullOC.expected)+' and '+fmt(max*altOC.expected)+' '+unit+'.');
  const decisions=[];
  if(observedZ!==undefined){
    requireThat(Array.isArray(observedZ)&&observedZ.length>0&&observedZ.length<=looks.length,'Provide cumulative observed Z values in look order.');
    observedZ.forEach((z,i)=>{
      const last=i===looks.length-1;
      number(z,'Observed Z',-50,50);
      const decision=z>=bounds[i]?'efficacy boundary reached':!last&&futility&&z<=futility[i]?'futility boundary reached':
        last?'final boundary not reached':'continue';
      requireThat(i===observedZ.length-1||decision==='continue','Observed looks continue after a stopping boundary.');
      decisions.push(decision);
      report.push('Observed look '+(i+1)+' Z = '+fmt(z)+' · '+decision+'.');
    });
  }
  return {title:'Group-sequential monitoring',report:report.join('\n'),times,drift,bounds,spent,nullOC,altOC,decisions,
    notes:'One-sided canonical joint normal model with independent increments, positive Z favors A. '+
      (continuous?'Known common SD, equal allocation, higher is better. ':'Equal allocation, proportional hazards, lower hazard is better. ')+
      'Upper limits use Lan–DeMets spending. Lower stops are nonbinding for calibration and followed for reported operating characteristics. No overrun, rescheduling, multiplicity or post-stop effect adjustment. Compare unrounded boundaries.'};
}
