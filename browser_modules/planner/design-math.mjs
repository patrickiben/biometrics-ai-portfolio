// Numerical primitives for the bounded design scenarios. No external runtime.
export function requireThat(condition,message) {
  if(!condition) throw Error(message);
}
export function fields(input,required,optional=[]){
  requireThat(input && typeof input==='object' && !Array.isArray(input) &&
    required.every(k=>Object.hasOwn(input,k)) &&
    Object.keys(input).every(k=>required.includes(k)||optional.includes(k)),
    'Expected '+required.join(', ')+(optional.length?' with optional '+optional.join(', '):'')+'.');
}
export function number(x,name,lo,hi,integer=false){
  requireThat(Number.isFinite(x) && x>=lo && x<=hi && (!integer||Number.isSafeInteger(x)),
    name+' must be '+(integer?'an integer':'a number')+' from '+lo+' to '+hi+'.');
  return x;
}
export const fmt=x=>Number(x.toPrecision(8)).toString();
export const percent=x=>fmt(100*x)+'%';
export const density=x=>Math.exp(-x*x/2)/Math.sqrt(2*Math.PI);
export function tail(x){
  if(x<0) return 1-tail(-x);
  // Mills ratio continued fraction away from zero, integrated exponential series near zero.
  if(x>=2){
    let f=0;
    for(let k=120;k>0;k--) f=k/(x+f);
    return density(x)/(x+f);
  }
  let sum=x,term=x;
  for(let k=1;k<=28;k++){
    term*=-x*x/(2*k);
    sum+=term/(2*k+1);
  }
  return 0.5-sum/Math.sqrt(2*Math.PI);
}
export function inverseTail(p,fn=tail,lo=-10,hi=10){
  for(let i=0;i<56;i++){
    const mid=(lo+hi)/2;
    if(fn(mid)>p)lo=mid;else hi=mid;
  }
  return (lo+hi)/2;
}

// Integrate on a finite interval by Gauss-Legendre quadrature.
function rule(n){
  const nodes=[];
  for(let j=1;j<=n;j++){
    let x=Math.cos(Math.PI*(j-0.25)/(n+0.5)),d;
    for(let i=0;i<15;i++){
      let p=1,q=0;
      for(let k=1;k<=n;k++) [p,q]=[((2*k-1)*x*p-(k-1)*q)/k,p];
      d=n*(x*p-q)/(x*x-1);
      x-=p/d;
      if(Math.abs(p/d)<1e-15)break;
    }
    nodes.push([x,2/((1-x*x)*d*d)]);
  }
  return nodes;
}
const nodes=rule(128);
export function quadrature(lo,hi){
  const h=(hi-lo)/2;
  return nodes.map(([x,w])=>[(hi+lo)/2+h*x,h*w]);
}

// Standard t density normalized by its integral. The angle transform removes
// the infinite support. Work in sqrt(df) * angle to keep the peak near unit scale.
export function critical95(df){
  number(df,'Degrees of freedom',0.9999999999,20000);
  const scale=Math.sqrt(Math.max(1,df)),right=Math.min(12,Math.PI*scale/2);
  const area=upper=>quadrature(0,upper).reduce((s,[x,w])=>s+w*Math.cos(x/scale)**(scale*scale-1),0);
  // For fractional df near one the integrand has an unbounded derivative
  // at pi/2. Substitute angle = pi/2 * (1 - v^8) in the normalizing integral.
  const mass=right===12?area(right):quadrature(0,1).reduce((s,[v,w])=>
    s+w*8*right*v**7*Math.sin(Math.PI/2*v**8)**(scale*scale-1),0);
  const angle=inverseTail(.025,t=>.5*(1-area(t)/mass),0,right);
  return scale*Math.tan(angle/scale);
}
