const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path');
const moduleReady=import('data:text/javascript;base64,'+fs.readFileSync(path.resolve(__dirname,'../campaign.js')).toString('base64'));
test('mission is finite, gated and spawn failures cannot clear defence',async()=>{
 const m=await moduleReady,c=m.createCampaign('standard'),start={x:0,z:0},cross={x:0,z:-21},end={x:28,z:-21};
 assert.equal(m.stepCampaign(c,1,end,0,()=>true),null);assert.equal(c.stage,0);
 assert.equal(m.stepCampaign(c,1,cross,0,()=>true),'contact');assert.equal(c.pending,6);
 m.stepCampaign(c,1,cross,0,()=>false);assert.equal(c.pending,6);
 for(let i=0;i<3;i++)m.stepCampaign(c,1,cross,0,()=>true);
 assert.equal(c.spawned,3);assert.equal(m.stepCampaign(c,5,cross,1,()=>true),null);assert.equal(c.spawned,3);
 assert.equal(m.stepCampaign(c,.1,cross,0,()=>true),'reinforcements');assert.equal(c.group,2);
 assert.equal(m.stepCampaign(c,1,cross,0,()=>true),null);assert.equal(c.spawned,3);
 for(let i=0;i<3;i++)m.stepCampaign(c,2,cross,0,()=>true);
 assert.equal(c.pending,0);assert.equal(c.spawned,6);assert.equal(m.stepCampaign(c,1,cross,1,()=>true),null);
 assert.equal(m.stepCampaign(c,1,cross,0,()=>true),'clear');assert.equal(m.stepCampaign(c,1,end,0,()=>true),'victory');assert.equal(m.stepCampaign(c,1,end,0,()=>true),null);
});
test('difficulty counts and result persistence, no duplicate or corrupt record',async()=>{
 const m=await moduleReady;let store={getItem:()=>store.value,setItem:(k,v)=>{store.value=v}};
 for(const [d,n] of [['recruit',4],['standard',6],['veteran',8]]){let c=m.createCampaign(d);m.stepCampaign(c,0,{x:0,z:-21},0,()=>true);assert.equal(c.pending,n)}
 assert.equal(m.createCampaign('bad').difficulty,'standard');
 let r=m.loadCampaignResults(store),c=m.createCampaign();assert.equal(m.saveCampaignResult(r,c,'victory',51.7,4,store),true);assert.equal(m.saveCampaignResult(r,c,'victory',12,9,store),false);
 assert.equal(m.saveCampaignResult(r,m.createCampaign(),'defeat',20,1,store),true);
 assert.equal(m.saveCampaignResult(r,m.createCampaign(),'victory',72,5,store),true);
 assert.deepEqual(m.loadCampaignResults(store),{completed:2,defeated:1,best:{standard:51},last:{outcome:'victory',difficulty:'standard',seconds:72,kills:5}});
 store.value='not-json';assert.equal(m.loadCampaignResults(store).completed,0);
});
