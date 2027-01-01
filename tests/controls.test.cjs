const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../controls.js'),'utf8');
const mod=import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
test('radial dead zone and diagonal normalization',async()=>{
 const {stickVector}=await mod;
 assert.deepEqual(stickVector(.07,.07),[0,0]);
 assert.deepEqual(stickVector(0,-1),[0,-1]);
 assert.ok(Math.abs(Math.hypot(...stickVector(1,1))-1)<1e-9);
 assert.deepEqual(stickVector(Infinity,0),[0,0]);
});
test('saved preferences are validated, even with disabled storage',async()=>{
 const {readControlSettings}=await mod;
 assert.deepEqual(readControlSettings({getItem:()=>JSON.stringify({sensitivity:999,adsToggle:false,adaptive:false})}),{sensitivity:180,adsToggle:false,adaptive:false});
 assert.deepEqual(readControlSettings({getItem:()=>{throw Error('blocked')}}),{sensitivity:100,adsToggle:true,adaptive:true});
});
test('resolution bounds and hysteresis',async()=>{
 const {resolutionCap,adjustResolution}=await mod;
 const cap=resolutionCap('balanced',430,932,3,true);
 assert.ok(cap<=1.5&&cap*cap*430*932<=1050000);
 assert.ok(resolutionCap('performance',932,430,3,true)<=1);
 let s={ratio:cap,slow:0,fast:0};
 s=adjustResolution(s,21,cap);assert.equal(s.ratio,cap);
 s=adjustResolution(s,21,cap);assert.ok(s.ratio<cap);const lower=s.ratio;
 s=adjustResolution(s,52,cap);s=adjustResolution(s,52,cap);assert.equal(s.ratio,lower);
 s=adjustResolution(s,52,cap);assert.ok(s.ratio>lower&&s.ratio<=cap);
 for(let i=0;i<30;i++)s=adjustResolution(s,10,cap);
 assert.equal(s.ratio,.65);
});
