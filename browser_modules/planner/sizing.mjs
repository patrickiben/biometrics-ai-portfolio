// Feasibility scenarios for an individual stage. Never pool stages or prescribe enrollment.

const models={
  response:{
    title:'Exact single-arm response design',
    target:'Assumed response under the alternative (%)',
    nullRate:'Null response rate (%)',
    yieldLabel:'Evaluable participants (%)',
    scope:'One fixed analysis. Independent binary responses, higher is better. One-sided type I error at most 5% and power at least 80%. Justify the benchmark and any exclusions. The response cutoff applies only at the stated evaluable count.'
  },
  safety:{
    title:'Chance of observing an event',
    target:'Assumed risk per participant (%)',
    yieldLabel:'Participants with full observation (%)',
    scope:'One cohort, fixed risk, independent participants and a common observation window. Aim for at least a 95% chance of observing one or more events. This cannot establish safety.'
  },
  continuous:{
    title:'Precision of a mean difference',
    target:'Desired 95% half-width in outcome units',
    yieldLabel:'Evaluable participants (%)',
    scope:'Equal independent arms and a common planning SD. Nominal normal approximation for a mean difference. Check small samples with the intended estimator.'
  },
  binary:{
    title:'Precision of a risk difference',
    target:'Desired 95% half-width in percentage points',
    yieldLabel:'Evaluable participants (%)',
    scope:'Equal independent arms, normal approximation at maximum variance (50% risk in each arm). Actual coverage may be poor for small samples or rare events.'
  },
  survival:{
    title:'Log-rank event target',
    target:'Hazard ratio A / B',
    yieldLabel:'Expected event yield by cutoff (%)',
    scope:'Schoenfeld approximation with equal allocation, proportional hazards, one fixed analysis, two-sided 5% level and 80% power. Include accrual, censoring and loss in event yield.'
  }
};
function available(s){
  if(s.design==='single' && s.endpoint==='binary')return 'response';
  if(s.endpoint==='safety' && ['single','dose','parallel','observational'].includes(s.design))return 'safety';
  if(s.design==='parallel' && ['binary','continuous','survival'].includes(s.endpoint))return s.endpoint;
  return '';
}
const blank=()=>({target:'',alternative:'',sd:'',nullRate:'',yield:''});
function number(value,label) {
  if(typeof value!=='string'||!/^\d*\.?\d+$/.test(value.trim())||!(Number(value)>0)||!Number.isFinite(Number(value))){
    throw Error('Enter a positive decimal for '+label+'.');
  }
  return Number(value);
}
// Store an upper binomial tail and the mass immediately below it as
// integers over den^n. Adding one trial raises the minimum cutoff by 0 or 1.
function responseDesign(nullText,alternativeText) {
  function distribution(text) {
    const [whole,fraction='']=text.trim().split('.');
    const den=100n*10n**BigInt(fraction.length), num=BigInt(whole+fraction);
    if(num<=0n || num>=den)throw Error('Both response rates must be between 0 and 100 percent.');
    return {num,den,base:1n,tail:0n,mass:1n};
  }
  const h0=distribution(nullText),h1=distribution(alternativeText);
  if(h1.num*h0.den<=h0.num*h1.den)throw Error('Expected response must exceed the null rate.');
  // Convert only for display. All decisions use integer comparisons.
  const percent=h=>Number((h.tail*100000000n+h.base/2n)/h.base)/1000000;
  let k=1n;
  for(let n=1n;n<=2000n;n++){
    for(const h of [h0,h1]){
      h.base*=h.den;
      h.tail=h.tail*h.den+h.mass*h.num;
    }
    const raise=h0.tail*20n>h0.base;
    for(const h of [h0,h1]){
      if(raise){
        h.mass=h.mass*h.num*n/k;
        h.tail-=h.mass;
      }else h.mass=h.mass*(h.den-h.num)*n/(n+1n-k);
    }
    if(raise) k++;
    if(h1.tail*5n>=h1.base*4n){
      return {n:Number(n),cutoff:Number(k),alpha:percent(h0),power:percent(h1)};
    }
  }
  throw Error('No qualifying single-stage design found through 2,000 evaluable participants.');
}
function scenario(s) {
  const kind=available(s),raw=s.sizing;
  if(!Object.values(raw).some(x=>x.trim()))return null;
  if(!kind || (kind!=='continuous' && raw.sd.trim()) || (kind!=='response' && raw.nullRate?.trim()))throw Error('These assumptions do not match this design and endpoint.');
  const model=models[kind];
  const yieldPercent=number(raw.yield,model.yieldLabel);
  if(yieldPercent>100)throw Error('The percentage must be at most 100.');
  if(kind==='response')number(raw.nullRate,model.nullRate);
  const sd=kind==='continuous'?number(raw.sd,'the common standard deviation'):null;
  const z=1.959963984540054;
  function calculate(text){
    const value=number(text,model.target);
    let required,unit='evaluable per arm',arms=2,response;
    switch(kind){
      case 'response':
        response=responseDesign(raw.nullRate,text);
        required=response.n;
        unit='evaluable in one arm';
        arms=1;
        break;
      case 'binary':
        if(value>=100)throw Error('Choose a half-width below 100 percentage points.');
        required=Math.ceil(0.5*(100*z/value)**2);
        break;
      case 'continuous':
        required=Math.ceil(2*(z*sd/value)**2);
        break;
      case 'survival':
        if(value===1)throw Error('A hazard ratio of 1 gives no finite event target.');
        required=Math.ceil(4*((z+0.8416212335729143)/Math.log(value))**2);
        unit='events total';
        break;
      case 'safety':
        if(value>=100)throw Error('Use a risk below 100%.');
        required=Math.ceil(Math.log(0.05)/Math.log1p(-value/100));
        arms=1;unit='fully observed in one cohort';
        break;
    }
    const divisor=kind==='survival'?2:1;
    // Round up in decimal arithmetic, including when yield lands exactly on an integer boundary.
    if(!Number.isSafeInteger(required)||required<1)throw Error('The assumptions are outside the supported range.');
    const [whole,fraction='']=raw.yield.trim().split('.');
    const den=BigInt(whole+fraction)*BigInt(divisor);
    const perGroup=Number((BigInt(required)*100n*10n**BigInt(fraction.length)+den-1n)/den);
    const total=arms*perGroup;
    if(!Number.isSafeInteger(total)||total>1e9||required<1)throw Error('The assumptions are outside the supported range of 1 to one billion participants.');
    let result=required+' '+unit+' · '+total+' participants in the scenario'+(arms===2?' ('+perGroup+' per arm)':'');
    if(response){
      result+=' · At least '+response.cutoff+' responses in '+required+
        ' evaluable participants. Type I error '+(response.alpha||'<0.000001')+'%, power '+
        (response.power===100?'>99.999999':response.power)+'%.';
    }
    return {value,required,total,result,...(response?{response}:{})};
  }
  const primary=calculate(raw.target);
  const alternative=raw.alternative.trim()?calculate(raw.alternative):null;
  const inputs=[model.title,model.target+' = '+raw.target,sd?'Planning SD = '+raw.sd:'',
    kind==='response'?model.nullRate+' = '+raw.nullRate:'',
    model.yieldLabel+' = '+raw.yield,alternative?'Alternative target = '+raw.alternative:''].filter(Boolean).join('\n');
  const report=[primary.result,alternative?'Alternative · '+alternative.result:'',model.scope,
    'Expected yield only. Check sensitivity and operating characteristics under the actual design, including selection, dependence, interim analyses and multiplicity.'].filter(Boolean).join('\n');
  return {primary,alternative,inputs,report};
}

export { models, blank, available, scenario };
