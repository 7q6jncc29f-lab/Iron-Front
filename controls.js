// Input and resolution helpers. These are independent of browser or game state.
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function stickVector(x,y,dead=.15){
  if(!Number.isFinite(x)||!Number.isFinite(y))return [0,0];
  const length=Math.hypot(x,y);
  if(length<=dead)return [0,0];
  const scale=clamp((length-dead)/(1-dead),0,1)/length;
  return [x*scale,y*scale];
}
export function readControlSettings(storage){
  const defaults={sensitivity:100,adsToggle:true,adaptive:true};
  try{
    const raw=JSON.parse(storage.getItem('iron-front-controls-v1')||'null');
    if(!raw||typeof raw!=='object')return defaults;
    return {sensitivity:Number.isFinite(raw.sensitivity)?clamp(raw.sensitivity,50,180):100,
      adsToggle:typeof raw.adsToggle==='boolean'?raw.adsToggle:true,
      adaptive:typeof raw.adaptive==='boolean'?raw.adaptive:true};
  }catch{return defaults}
}
export function resolutionCap(mode,width,height,dpr,mobile){
  const spec=mode==='quality'?[2,1800000]:mode==='performance'?[1,620000]:[1.5,1050000];
  const max=mobile?Math.min(spec[0],Math.sqrt(spec[1]/Math.max(1,width*height))):spec[0];
  return Math.max(.65,Math.min(max,dpr||1));
}
// Hysteresis: require repeated slow/fast windows so a single hitch won't resize the canvas.
export function adjustResolution(state,fps,cap){
  const s={...state};
  if(!Number.isFinite(fps)||fps<=0)return s;
  s.slow=fps<28?s.slow+1:0;s.fast=fps>43?s.fast+1:0;
  if(s.slow>=2){s.ratio=Math.max(Math.min(.65,cap),Math.round(s.ratio*.85*100)/100);s.slow=s.fast=0}
  else if(s.fast>=3){s.ratio=Math.min(cap,Math.round(s.ratio*1.08*100)/100);s.slow=s.fast=0}
  return s;
}
