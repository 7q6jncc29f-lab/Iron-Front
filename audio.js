// Original sample-based game audio. No gameplay state, damage or timing logic.
const clips=['rifle-a','rifle-b','smg-a','smg-b','heavy-a','heavy-b'];
const effects=['blast','cry-a','cry-b','cry-c'];
const allClips=[...clips,...effects];
const sourceFiles=new Map(allClips.map(name=>[name,fetch(new URL('./assets/audio/'+name+'.wav',import.meta.url)).then(r=>{
 if(!r.ok)throw Error('Sound HTTP '+r.status);
 return r.arrayBuffer();
}).catch(()=>null)]));
const KEY='iron-front-sfx-volume';
let volume=.72;
try{const v=localStorage.getItem(KEY);if(v!==null&&Number.isFinite(Number(v)))volume=Math.max(0,Math.min(1,Number(v)))}catch(_){}
let ctx,master,limiter,loading,explosionBuffer,missingShot,remoteAt=-Infinity,explosionAt=-Infinity,cryAt=-Infinity,crySerial=0;
const decoded=new Map(),voices=new Set();
const metrics={local:0,remote:0,sample:0,fallback:0,lastFamily:null,lastClip:null,blasts:0,cries:0,lastBlastGain:0,lastCryGain:0,lastBlastClip:null,lastCryClip:null};
let serial=0;const variants=new Map();
// Audio choices are artistic sound families, not real-world weapon recordings.
export function soundFamily(klass){if(klass==='SMG')return 'smg';if(['LMG','Machine gun','Automatic rifle','Assault rifle'].includes(klass))return 'heavy';return 'rifle'}
export function getVolume(){return volume}
export function setVolume(v){volume=Math.max(0,Math.min(1,Number(v)||0));try{localStorage.setItem(KEY,String(volume))}catch(_){}if(master&&ctx)master.gain.setTargetAtTime(volume,ctx.currentTime,.015)}
function createContext(){
 if(ctx)return true;
 const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;
 ctx=new Audio();master=ctx.createGain();master.gain.value=volume;limiter=ctx.createDynamicsCompressor();
 limiter.threshold.value=-14;limiter.knee.value=18;limiter.ratio.value=8;limiter.attack.value=.002;limiter.release.value=.1;
 master.connect(limiter);limiter.connect(ctx.destination);
 loading=Promise.all(allClips.map(async name=>{const bytes=await sourceFiles.get(name);if(!bytes)return;
  try{const buffer=await new Promise((resolve,reject)=>{const p=ctx.decodeAudioData(bytes.slice(0),resolve,reject);p?.then(resolve,reject)});decoded.set(name,buffer)}catch(_){}
 }));
 return true;
}
export function primeAudio(){
 try{if(!createContext())return;if(ctx.state!=='running')ctx.resume().catch(()=>{});return loading}catch(_){}
}
function synthetic(explosion){
 // Only a cached emergency effect when a local asset cannot be decoded; no new allocation per shot.
 const len=Math.floor(ctx.sampleRate*(explosion?.65:.22));const b=ctx.createBuffer(1,len,ctx.sampleRate),data=b.getChannelData(0);let low=0,seed=explosion?5939:12139;
 for(let i=0;i<len;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=seed/2147483648-1,t=i/ctx.sampleRate;low+=(n-low)*(explosion?.035:.18);
  data[i]=(explosion?low*.85*Math.exp(-t*8):n*.27*Math.exp(-t*37)+low*.56*Math.exp(-t*20))*Math.min(1,i/10);}
 return b;
}
function play(buffer,{gain=.8,rate=1,pan=0,remote=false,cutoff=0}={}){
 if(!buffer||!ctx||ctx.state!=='running'||volume===0)return false;
 // Bound overlap. Prioritize player audio over distant cosmetic voices.
 if(remote&&[...voices].filter(v=>v.remote).length>=6)return false;
 if(voices.size>=18){const oldest=[...voices].find(v=>v.remote)||[...voices][0];try{oldest.source.stop()}catch(_){}voices.delete(oldest)}
 const source=ctx.createBufferSource(),amplifier=ctx.createGain();source.buffer=buffer;source.playbackRate.value=rate;amplifier.gain.value=gain;
 const chain=[source];if(cutoff){const low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=cutoff;chain.push(low)}
 chain.push(amplifier);if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));chain.push(p)}
 chain.push(master);for(let i=0;i<chain.length-1;i++)chain[i].connect(chain[i+1]);
 const voice={source,remote};voices.add(voice);source.onended=()=>{voices.delete(voice);for(const node of chain.slice(0,-1))node.disconnect()};
 source.start();return true;
}
export function fireSound(klass,options={}){
 try{
  if(!ctx||ctx.state!=='running'||volume===0)return;
  const remote=!!options.remote,distance=Math.max(0,options.distance||0);
  if(remote&&(distance>72||ctx.currentTime-remoteAt<.09))return;
  const family=soundFamily(klass),counterKey=family+(remote?'-distant':'-local'),count=variants.get(counterKey)||0;variants.set(counterKey,count+1);serial++;const variant=count%2?'b':'a',key=family+'-'+variant;
  const sample=decoded.get(key)||decoded.get(family+'-a')||decoded.get(family+'-b');
  if(!sample&&!missingShot)missingShot=synthetic(false);
  // Separate audio-only deterministic variation, preserving game RNG and balance.
  const rate=.97+((serial*17)%13)*.005;
  const gain=remote?(.24/(1+distance*.045)):.86;
  if(play(sample||missingShot,{gain,rate,pan:options.pan||0,remote,cutoff:remote?Math.max(900,6700-distance*70):0})){
   if(remote){remoteAt=ctx.currentTime;metrics.remote++}else{metrics.local++;metrics.lastFamily=family;metrics.lastClip=sample?key:'fallback'}
   if(sample)metrics.sample++;else metrics.fallback++;
  }
 }catch(_){}
}
export function blastSound(options={}){
 try{
  if(!ctx||ctx.state!=='running'||volume===0||ctx.currentTime-explosionAt<.13)return;
  const campaign=!!options.campaign,d=Math.max(0,options.distance||0),sample=campaign?decoded.get('blast'):null;
  explosionBuffer??=synthetic(true);
  const gain=campaign?1.65/(1+d*.025):.42;
  if(play(sample||explosionBuffer,{gain,pan:options.pan||0,cutoff:campaign?(sample?Math.max(850,9000-d*80):1800):480})){
   explosionAt=ctx.currentTime;metrics.blasts++;metrics.lastBlastGain=gain;metrics.lastBlastClip=sample?'blast':'fallback';
  }
 }catch(_){}
}
// Short nonverbal enemy defeat effects; bounded overlap and distance, governed by SFX volume.
export function defeatCry({distance=0,pan=0}={}){
 try{
  if(!ctx||ctx.state!=='running'||volume===0||distance>75||ctx.currentTime-cryAt<.18)return;
  const key='cry-'+['a','b','c'][crySerial++%3],sample=decoded.get(key)||effects.slice(1).map(k=>decoded.get(k)).find(Boolean);
  if(!sample)return;
  const gain=1.25/(1+Math.max(0,distance)*.025);
  if(play(sample,{gain,pan,remote:true,rate:.96+(crySerial%4)*.025,cutoff:Math.max(1400,10000-distance*85)})){
   cryAt=ctx.currentTime;metrics.cries++;metrics.lastCryGain=gain;metrics.lastCryClip=key;
  }
 }catch(_){}
}
// Called only in browser regression fixtures; no debug control is exposed in the game UI.
export function inspectAudio(){return {state:ctx?.state||'inactive',decoded:clips.filter(k=>decoded.has(k)).sort(),effects:effects.filter(k=>decoded.has(k)),volume,active:voices.size,...metrics}}
