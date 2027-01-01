const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path');
const mod=import('data:text/javascript;base64,'+fs.readFileSync(path.resolve(__dirname,'../navigation.js')).toString('base64'));
test('grid route goes around a solid fictional level obstacle and shares a target field',async()=>{
 const {createNavigation}=await mod;
 const blocked=(x,z)=>Math.abs(x)<2.1&&Math.abs(z)<4.5;
 const nav=createNavigation(blocked,{extent:12,step:1});
 const goal={x:7,z:0};let p={x:-7,z:0},maxZ=0;
 for(let i=0;i<60;i++){if(Math.hypot(p.x-goal.x,p.z-goal.z)<.01)break;const next=nav.next(p,goal);assert.ok(next);assert.ok(!blocked(next.x,next.z));assert.notDeepEqual(next,p);p=next;maxZ=Math.max(maxZ,Math.abs(p.z))}
 assert.deepEqual(p,goal);assert.ok(maxZ>=5);
 const count=nav.stats().builds;assert.ok(nav.reachable({x:-7,z:1},goal));assert.equal(nav.stats().builds,count);
});
test('unreachable regions return null without repeated field builds',async()=>{
 const {createNavigation}=await mod,nav=createNavigation((x,z)=>Math.abs(x)<1.1,{extent:8,step:1});
 const a={x:-5,z:0},b={x:5,z:0};assert.equal(nav.reachable(a,b),false);assert.equal(nav.next(a,b),null);assert.equal(nav.stats().builds,1);
});
