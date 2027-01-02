const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path');
const moduleReady=import('data:text/javascript;base64,'+fs.readFileSync(path.resolve(__dirname,'../campaign.js')).toString('base64'));
test('mission is finite, gated and spawn failures cannot clear defence',async()=>{
 const m=await moduleReady,c=m.createCampaign('standard'),start={x:0,z:0},cross={x:0,z:-21},end={x:28,z:-21};
 assert.equal(m.stepCampaign(c,1,end,0,()=>true),null);assert.equal(c.stage,0);
 assert.equal(m.stepCampaign(c,1,cross,0,()=>true),'contact');assert.equal(c.pending,20);
 m.stepCampaign(c,1,cross,0,()=>false);assert.equal(c.pending,20);assert.equal(c.squadReady,false);
 for(let i=0;i<4;i++)m.stepCampaign(c,1,cross,0,()=>true);
 assert.equal(c.spawned,16);assert.equal(c.squadReady,false);
 assert.equal(m.stepCampaign(c,1,cross,16,()=>true),'squadReady');assert.equal(c.spawned,20);assert.equal(c.pending,0);assert.equal(c.squadReady,true);
 assert.equal(m.stepCampaign(c,1,cross,1,()=>true),null);
 assert.equal(m.stepCampaign(c,1,cross,0,()=>true),'clear');assert.equal(m.stepCampaign(c,1,end,0,()=>true),'victory');assert.equal(m.stepCampaign(c,1,end,0,()=>true),null);
});
test('difficulty counts and result persistence, no duplicate or corrupt record',async()=>{
 const m=await moduleReady;let store={getItem:()=>store.value,setItem:(k,v)=>{store.value=v}};
 for(const [d,n] of [['recruit',8],['standard',20],['veteran',20]]){let c=m.createCampaign(d);m.stepCampaign(c,0,{x:0,z:-21},0,()=>true);assert.equal(c.pending,n)}
 assert.equal(m.createCampaign('bad').difficulty,'standard');
 let r=m.loadCampaignResults(store),c=m.createCampaign();assert.equal(m.saveCampaignResult(r,c,'victory',51.7,4,store),true);assert.equal(m.saveCampaignResult(r,c,'victory',12,9,store),false);
 assert.equal(m.saveCampaignResult(r,m.createCampaign(),'defeat',20,1,store),true);
 assert.equal(m.saveCampaignResult(r,m.createCampaign(),'victory',72,5,store),true);
 assert.deepEqual(m.loadCampaignResults(store),{completed:2,defeated:1,best:{standard:51},last:{outcome:'victory',difficulty:'standard',seconds:72,kills:5}});
 store.value='not-json';assert.equal(m.loadCampaignResults(store).completed,0);
});

test('standard squad roster contains exactly 20 mixed opponents',async()=>{
 const m=await moduleReady,r=m.squadRoster('standard');
 assert.deepEqual(Object.fromEntries(['infantry','mortar','launcher','mg42'].map(role=>[role,r.filter(x=>x===role).length])),{infantry:15,mortar:2,launcher:1,mg42:2});
 assert.equal(m.squadRoster('recruit').length,8);assert.equal(m.squadRoster('veteran').length,20);
});

test('river-town stages and mission records are independent from Crossroads',async()=>{
 const m=await moduleReady,values={},store={getItem:k=>values[k],setItem:(k,v)=>values[k]=v};
 const c=m.createCampaign('standard','river-town');assert.equal(c.mission,'river-town');
 assert.equal(m.stepCampaign(c,1,{x:0,z:-21},0,()=>true),null);
 assert.equal(m.stepCampaign(c,1,{x:0,z:-15},0,()=>true),'contact');
 for(let i=0;i<8;i++)m.stepCampaign(c,1,{x:0,z:-15},0,()=>true);
 assert.equal(m.stepCampaign(c,1,{x:0,z:-15},0,()=>true),'clear');
 assert.equal(m.stepCampaign(c,1,{x:0,z:-44},0,()=>true),'victory');
 const old=m.loadCampaignResults(store),river=m.loadCampaignResults(store,'river-town');
 m.saveCampaignResult(old,m.createCampaign(),'victory',120,7,store);
 m.saveCampaignResult(river,c,'victory',90,30,store);
 assert.equal(m.loadCampaignResults(store).last.kills,7);
 assert.equal(m.loadCampaignResults(store,'river-town').last.kills,30);
});

test('River Town expands infantry and armour independently, retaining Crossroads counts',async()=>{
 const m=await moduleReady;
 for(const [d,n,t] of [['recruit',12,1],['standard',30,2],['veteran',36,3]]){
  const forces=m.missionForces(d,'river-town'),r=m.squadRoster(d,'river-town');
  assert.deepEqual(forces,{infantry:n,tanks:t});assert.equal(r.length,n);assert.ok(r.includes('mg42')&&r.includes('mortar')&&r.includes('launcher'));
  const c=m.createCampaign(d,'river-town');assert.equal(m.stepCampaign(c,0,{x:0,z:-15},0,()=>true),'contact');assert.equal(c.pending,n);
  for(let i=0;i<Math.ceil(n/4);i++)m.stepCampaign(c,.1,{x:0,z:-15},0,()=>true);
  assert.equal(c.spawned,n);assert.equal(c.squadReady,true);assert.equal(m.stepCampaign(c,.1,{x:0,z:-15},1,()=>true),null);
 }
});
