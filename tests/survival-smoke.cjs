// Real Chromium + Three.js test. The local server appends test-only fixtures to game.js;
// no debug controls or synthetic enemies are added to the shipped game.
// Run: node tests/survival-smoke.cjs (CHROMIUM_EXECUTABLE and IRON_FRONT_FETCH_CDN_WITH_CURL optional).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/Iron-Front/';
const cdn = 'https://cdn.jsdelivr.net/npm/three@0.160.1/';
const modelURL = 'https://raw.githubusercontent.com/cktang88/3d-fps/main/public/assets/models/characters/soldier.glb';
const cache = new Map();
const fixture = `
// Appended exclusively by the test HTTP server.
renderer.setAnimationLoop(null);
renderer.render(scene,camera);
const realRender=renderer.render.bind(renderer);
let previousProjectile=null,previousMixer=null;
window.testGame={
  snapshot:()=>({round,pendingSpawns,alive:enemies.length,gameRunning,paused,ammo,reserve,reloadDone,grenadeCount,gameTime,nextWaveAt,player:{...player},save:JSON.parse(JSON.stringify(save)),killsThisRun,model:soldierModelState,imported:friends.filter(a=>a.importedBody).length+enemies.filter(a=>a.importedBody).length,mixers:mixers.size,hiddenWriteDisabled:[...friends,...enemies].filter(a=>a.importedBody).every(a=>a.hiddenMaterials?.length&&a.hiddenMaterials.every(h=>!h.material.colorWrite&&!h.material.depthWrite)),mixerTimes:[...mixers].map(m=>m.time),shots:shots.length,oldProjectileAttached:!!previousProjectile?.parent}),
  advance(seconds){ // Real game loop, fixed timestep; software-GPU drawing skipped during fast-forward.
    renderer.render=()=>scene.updateMatrixWorld(true);
    try{for(let t=0;t<seconds-1e-8;){const step=Math.min(.04,seconds-t);loop(lastFrame+step*1000);t+=step;}}finally{renderer.render=realRender;}
  },
  render:()=>realRender(scene,camera),
  arrange(){ // Move existing actors to a controlled, obstruction-free test position.
    player.x=0;player.z=0;player.yaw=0;player.pitch=Math.atan2(.295,5);
    for(const [i,a] of friends.entries()){a.mesh.position.set(30+i*4,0,30);a.speed=0;a.attackCD=1e6;a.strafe=0;}
    for(const [i,a] of enemies.entries()){a.mesh.position.set(i===0?0:20+i*4,0,i===0?-5:30);a.speed=0;a.attackCD=1e6;a.strafe=0;}
    movePlayer(0);scene.updateMatrixWorld(true);
  },
  inspectImported(){
    scene.updateMatrixWorld(true);
    return [...friends,...enemies].filter(a=>a.importedBody).map(a=>{
      const root=a.importedBody; const box=new THREE.Box3().setFromObject(root,true);
      const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()).sub(a.mesh.getWorldPosition(new THREE.Vector3()));
      const ground=box.min.y-a.mesh.getWorldPosition(new THREE.Vector3()).y;
      return {height:size.y,width:size.x,depth:size.z,ground,centerX:center.x,centerZ:center.z,scale:root.scale.toArray(),active:a.activeAction?.getClip().name,clips:a.mixer?._actions?.map(action=>action.getClip().name)||[]};
    });
  },
  samplePoses(moving){
    const samples=[];for(let i=0;i<8;i++){
      for(const a of [...friends,...enemies])if(a.mixer){setSoldierAnimation(a,moving);a.mixer.update(.2)}
      samples.push(...this.inspectImported());
    }return samples;
  },
  closeSoldier(){
    player.x=0;player.z=0;player.yaw=0;player.pitch=0;
    for(const [i,a] of friends.entries()){a.mesh.position.set(i===0?0:30,0,i===0?-2.5:30);a.speed=0;a.attackCD=1e6;a.strafe=0;}
    movePlayer(0);scene.updateMatrixWorld(true);
  },
  rememberEnemyMixer:()=>{previousMixer=enemies[0]?.mixer;},
  previousMixerActive:()=>!!previousMixer&&mixers.has(previousMixer),
  closeDistance:()=>Math.hypot(player.x-friends[0].mesh.position.x,player.z-friends[0].mesh.position.z),
  damagePlayer:n=>shotAtPlayer(n,'regression fixture'),
  rememberProjectile:()=>{previousProjectile=shots[0]?.mesh;},
};`;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname;
  const name=p===prefix?'index.html':p.slice(prefix.length), file=path.resolve(root,name);
  if(!p.startsWith(prefix)||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
  if(name==='game.js')return res.end(fs.readFileSync(file,'utf8')+'\n'+fixture);
  fs.createReadStream(file).pipe(res);
});
function body(u){if(!cache.has(u))cache.set(u,execFileSync('curl',['-fsSL','--max-time','30',u],{maxBuffer:15*1024*1024}));return cache.get(u);}
async function newGame(browser,url,modelMode){
  const page=await browser.newPage({viewport:{width:900,height:600}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad],configurable:true});
    window.setPad=(axes,pressed=[])=>{pad.axes=axes;pad.buttons=pad.buttons.map((_,i)=>({pressed:pressed.includes(i),value:pressed.includes(i)?1:0}));};
    localStorage.setItem('iron-front-quality','performance');
    if(!localStorage.getItem('iron-front-v06-progress'))localStorage.setItem('iron-front-v06-progress',JSON.stringify({credits:123,kills:9,best:0,unlocked:['garand'],selected:'garand'}));
    // Deterministic random stream; ordinary game logic still runs.
    let seed=71035;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  });
  await page.route(`${cdn}**`,route=>process.env.IRON_FRONT_FETCH_CDN_WITH_CURL==='1'?route.fulfill({status:200,contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:body(route.request().url())}):route.continue());
  let stalled;
  await page.route(modelURL,async route=>{
    if(modelMode==='blocked')return route.abort();
    if(modelMode==='invalid')return route.fulfill({status:200,contentType:'model/gltf+json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({asset:{version:'2.0'},scenes:[{nodes:[]}],scene:0})});
    if(modelMode==='stalled'){stalled=route;return;}
    if(process.env.IRON_FRONT_FETCH_CDN_WITH_CURL==='1')return route.fulfill({status:200,contentType:'model/gltf-binary',headers:{'Access-Control-Allow-Origin':'*'},body:body(modelURL)});
    return route.continue();
  });
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.testGame&&!document.getElementById('deploy').disabled,undefined,{timeout:45000});
  return {page,errors,releaseStalled:async()=>{assert.ok(stalled,'model request was intercepted');await stalled.fulfill({status:200,contentType:'model/gltf-binary',headers:{'Access-Control-Allow-Origin':'*'},body:body(modelURL)});}};
}
const snap=page=>page.evaluate(()=>testGame.snapshot());
const step=(page,seconds)=>page.evaluate(s=>testGame.advance(s),seconds);
const setPad=(page,axes,pressed=[])=>page.evaluate(([a,b])=>setPad(a,b),[axes,pressed]);
const neutral=[0,0,0,0];
async function pressTrigger(page){await setPad(page,neutral,[7]);await step(page,.04);await setPad(page,neutral);await step(page,.32);}
async function survival(browser,url){
  const {page,errors}=await newGame(browser,url,'blocked');
  try{
    await page.waitForFunction(()=>document.getElementById('modelStatus').textContent.includes('FALLBACK ACTIVE'));
    await page.locator('#deploy').click();assert.equal((await snap(page)).round,1);assert.equal(await page.locator('#ammoHud').textContent(),'8');
    await page.keyboard.down('w');await step(page,.4);await page.keyboard.up('w');assert.ok((await snap(page)).player.z<-.5,'W moves the player');
    await setPad(page,[0,0,.8,0]);await step(page,.2);await setPad(page,neutral);assert.ok(Math.abs((await snap(page)).player.yaw)>.01,'simulated right stick changes aim');
    await page.locator('#pauseBtn').click();const time=(await snap(page)).gameTime;await step(page,.5);assert.equal((await snap(page)).gameTime,time);await page.locator('#pauseBtn').click();
    console.log('PASS: deployment, movement, look and pause/resume');
    // Wait for actual wave spawns, then exercise actual firing and collision/damage logic.
    for(let i=0;i<6;i++){
      let state=await snap(page);for(let k=0;k<80&&!state.alive;k++){await step(page,.04);state=await snap(page);}
      assert.ok(state.alive>0,`expected spawned opponent ${i+1}`);
      assert.equal(state.nextWaveAt,0,'wave must not award completion while an opponent is still alive');
      await page.evaluate(()=>testGame.arrange());
      const previous=(await snap(page)).killsThisRun;await pressTrigger(page);
      const after=await snap(page);assert.ok(after.killsThisRun===previous+1,`shot should eliminate fixture opponent (${i+1}), got ${JSON.stringify(after)}`);
      assert.equal(Number(await page.locator('#ammoHud').textContent()),after.ammo);
      if(i===0){assert.equal(after.ammo,7);await page.keyboard.press('r');assert.ok((await snap(page)).reloadDone>0);await step(page,1.8);const reloaded=await snap(page);assert.equal(reloaded.ammo,8);assert.equal(reloaded.reserve,79);console.log('PASS: firing, real hit detection and manual reload/ammunition');}
    }
    let state=await snap(page);assert.equal(state.alive,0);assert.equal(state.pendingSpawns,0);assert.ok(state.nextWaveAt>0);assert.equal(state.save.best,1);assert.ok(state.save.credits>=123+6*65+85);assert.equal(state.save.kills,15);
    await step(page,5.2);assert.equal((await snap(page)).round,2);console.log('PASS: six wave opponents, cleared-wave bonus, saved kills and wave 2');
    await page.keyboard.press('g');assert.equal((await snap(page)).shots,1);await page.evaluate(()=>testGame.rememberProjectile());
    await page.evaluate(()=>testGame.damagePlayer(35));assert.equal(await page.locator('#healthText').textContent(),'65');
    await page.evaluate(()=>testGame.damagePlayer(100));assert.equal((await snap(page)).gameRunning,false);await page.locator('#screen').waitFor({state:'visible',timeout:5000});assert.match(await page.locator('#deploy').textContent(),/REDEPLOY/);
    const saved=JSON.parse(await page.evaluate(()=>localStorage.getItem('iron-front-v06-progress')));
    await page.locator('#deploy').click();state=await snap(page);assert.equal(state.round,1);assert.equal(state.player.hp,100);assert.equal(state.ammo,8);assert.equal(state.grenadeCount,3);assert.equal(state.shots,0);assert.equal(state.oldProjectileAttached,false,'old projectile mesh detached on redeploy');assert.equal(state.killsThisRun,0);assert.deepEqual(state.save,saved);
    await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!window.testGame&&!document.getElementById('deploy').disabled);assert.deepEqual((await snap(page)).save,saved);assert.deepEqual(errors,[]);
    console.log('PASS: health damage, defeat, redeployment state, projectile cleanup and progress after reload');
  }finally{await page.close();}
}
async function models(browser,url){
  let g=await newGame(browser,url,'success');try{
    await g.page.waitForFunction(()=>document.getElementById('modelStatus').textContent.includes('READY'),undefined,{timeout:30000});await g.page.locator('#deploy').click();let s=await snap(g.page);assert.equal(s.imported,2);assert.equal(s.mixers,2);assert.equal(s.hiddenWriteDisabled,true);const initial=await g.page.evaluate(()=>testGame.inspectImported());assert.ok(initial.every(p=>p.height>=1.75&&p.height<=2.30&&Math.abs(p.ground)<.05&&p.active==='idle'),'model must be human-sized and grounded at spawn');
    for(const moving of [false,true]){const poses=await g.page.evaluate(m=>testGame.samplePoses(m),moving);for(const p of poses){assert.ok(p.height>=1.6&&p.height<=2.45,`animated height out of range: ${JSON.stringify(p)}`);assert.ok(Math.abs(p.ground)<.3,`animation feet out of range: ${JSON.stringify(p)}`);assert.ok(Math.hypot(p.centerX,p.centerZ)<.75,`animation drifts away from original hitbox: ${JSON.stringify(p)}`);assert.equal(p.active,moving?'walk':'idle');}console.log(`PASS: ${moving?'walk':'idle'} animation ${Math.min(...poses.map(p=>p.height)).toFixed(2)}–${Math.max(...poses.map(p=>p.height)).toFixed(2)} units, grounded and centered`);}
    await g.page.evaluate(()=>testGame.closeSoldier());await g.page.keyboard.down('w');await step(g.page,.65);await g.page.keyboard.up('w');const close=await g.page.evaluate(()=>testGame.closeDistance());assert.ok(close>=1.12&&close<1.6,`player walked into soldier: ${close}`);await g.page.keyboard.down('s');await step(g.page,.2);await g.page.keyboard.up('s');assert.ok(await g.page.evaluate(()=>testGame.closeDistance())>close,'player can back away from soldier');console.log('PASS: physical soldier clearance prevents camera overlap and player can back away');
    await step(g.page,.2);s=await snap(g.page);assert.ok(s.mixerTimes.every(t=>t>0));await step(g.page,1);assert.ok((await snap(g.page)).alive>0);await g.page.evaluate(()=>testGame.arrange());const killsBefore=(await snap(g.page)).killsThisRun;await g.page.evaluate(()=>testGame.rememberEnemyMixer());assert.equal(await g.page.evaluate(()=>testGame.previousMixerActive()),true);await pressTrigger(g.page);assert.equal((await snap(g.page)).killsThisRun,killsBefore+1);assert.equal(await g.page.evaluate(()=>testGame.previousMixerActive()),false,'defeated soldier animation mixer removed');await g.page.evaluate(()=>testGame.render());assert.deepEqual(g.errors,[]);console.log('PASS: actual GLB parsed, imported soldiers animated, hitbox retained, mixer cleaned');
  }finally{await g.page.close();}
  g=await newGame(browser,url,'invalid');try{await g.page.waitForFunction(()=>document.getElementById('modelStatus').textContent.includes('FALLBACK ACTIVE'),undefined,{timeout:18000});await g.page.locator('#deploy').click();assert.equal((await snap(g.page)).imported,0);assert.deepEqual(g.errors,[]);console.log('PASS: structurally valid but empty glTF falls back');}finally{await g.page.close();}
  g=await newGame(browser,url,'stalled');try{await g.page.locator('#deploy').click();assert.equal((await snap(g.page)).gameRunning,true);await g.page.waitForFunction(()=>document.getElementById('modelStatus').textContent.includes('FALLBACK ACTIVE'),undefined,{timeout:18000});await g.releaseStalled();await g.page.waitForTimeout(1200);assert.match((await snap(g.page)).model,/FALLBACK ACTIVE/);assert.equal((await snap(g.page)).imported,0);assert.deepEqual(g.errors,[]);console.log('PASS: stalled optional model times out, late response does not interrupt deployment');}finally{await g.page.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-zygote']});const url=`http://127.0.0.1:${server.address().port}${prefix}`;if(!process.env.IRON_FRONT_MODEL_ONLY)await survival(browser,url);await models(browser,url);}finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
