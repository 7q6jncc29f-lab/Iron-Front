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
renderFrame();
const realRender=renderFrame;
let previousProjectile=null,previousMixer=null,previousPeriod=null;
window.testGame={
  snapshot:()=>({round,pendingSpawns,alive:enemies.length,gameRunning,paused,ammo,reserve,reloadDone,grenadeCount,gameTime,nextWaveAt,player:{...player},save:JSON.parse(JSON.stringify(save)),killsThisRun,model:theatre==='normandy'?normandyModelState:soldierModelState,period:[...friends,...enemies].filter(a=>a.periodRig).length,imported:friends.filter(a=>a.importedBody).length+enemies.filter(a=>a.importedBody).length,mixers:mixers.size,hiddenWriteDisabled:[...friends,...enemies].filter(a=>a.importedBody).every(a=>a.hiddenMaterials?.length&&a.hiddenMaterials.every(h=>!h.material.colorWrite&&!h.material.depthWrite)),mixerTimes:[...mixers].map(m=>m.time),shots:shots.length,oldProjectileAttached:!!previousProjectile?.parent}),
  advance(seconds){ // Real game loop, fixed timestep; software-GPU drawing skipped during fast-forward.
    renderFrame=()=>{scene.updateMatrixWorld(true);viewScene.updateMatrixWorld(true);};
    try{for(let t=0;t<seconds-1e-8;){const step=Math.min(.04,seconds-t);loop(lastFrame+step*1000);t+=step;}}finally{renderFrame=realRender;}
  },
  render:()=>realRender(scene,camera),
  arrange(){ // Move existing actors to a controlled, obstruction-free test position.
    player.x=0;player.z=0;player.yaw=0;player.pitch=Math.atan2(theatre==='normandy'?.155:.295,5);
    for(const [i,a] of friends.entries()){a.mesh.position.set(30+i*4,0,30);a.speed=0;a.attackCD=1e6;a.strafe=0;}
    for(const [i,a] of enemies.entries()){a.mesh.position.set(i===0?0:20+i*4,0,i===0?-5:30);a.speed=0;a.attackCD=1e6;a.strafe=0;a.mesh.rotation.y=0;if(a.periodRig)poseNormandyInfantry(a,0,false);}
    movePlayer(0);scene.updateMatrixWorld(true);
  },
  inspectPeriod(){
    scene.updateMatrixWorld(true);
    return [...friends,...enemies].filter(a=>a.periodRig).map(a=>{
      const r=a.periodRig;const box=new THREE.Box3().setFromObject(r.body,true);
      const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()).sub(a.mesh.getWorldPosition(new THREE.Vector3()));
      const localBox=new THREE.Box3();
      // Actual posed skin vertices, not enlarged legacy hitbox bounds.
      const inv=a.mesh.matrixWorld.clone().invert(),temp=new THREE.Vector3(),positions=r.body.geometry.attributes.position;
      for(let i=0;i<positions.count;i++){r.body.getVertexPosition(i,temp).applyMatrix4(r.body.matrixWorld).applyMatrix4(inv);localBox.expandByPoint(temp);}
      return {height:localBox.max.y-localBox.min.y,ground:localBox.min.y,width:localBox.max.x-localBox.min.x,centerX:center.x,centerZ:center.z,
        pose:r.pose,gait:r.gait,aim:r.aim,phase:r.phase,bones:r.body.skeleton.bones.length,triangles:r.asset.triangles,groups:r.asset.groups,faction:r.asset.faction,uniform:r.asset.uniform,rank:r.asset.rank,helmet:r.asset.helmet,maps:r.body.material.filter(m=>m.map).map(m=>m.map.name),
        health:a.health,proxyCount:shootables.filter(o=>o.userData.actor===a&&o.userData.hitProxy).length,visualNotRaycast:!shootables.includes(r.body),sharesGeometry:([...friends,...enemies].filter(b=>b!==a&&b.ally===a.ally&&b.periodRig&&b.periodRig.asset.role===r.asset.role&&b.periodRig.asset.uniform===r.asset.uniform&&b.periodRig.asset.rank===r.asset.rank&&b.periodRig.asset.helmet===r.asset.helmet).every(b=>b.periodRig.body.geometry===r.body.geometry))};
    });
  },
  samplePeriod(moving){
    const frames=[];for(let i=0;i<8;i++){for(const a of [...friends,...enemies])if(a.periodRig){if(moving&&a.periodRig.asset.uniform==='spring-smock'){a.mesh.position.x+=Math.sin(a.mesh.rotation.y)*.204;a.mesh.position.z+=Math.cos(a.mesh.rotation.y)*.204;}poseNormandyInfantry(a,.12,moving,moving?1.7:0);}frames.push(...this.inspectPeriod())}return frames;
  },
  motionFixture(){
    if(!enemies.length)spawnSoldier(false);
    const a=enemies[0];for(const f of friends)f.mesh.position.set(30,0,30);
    a.mesh.position.set(0,0,-6.2);a.mesh.rotation.y=0;a.speed=0;a.attackCD=1e6;a.periodRig.locomotion=null;
    poseNormandyInfantry(a,0,false);player.x=0;player.z=-2.3;player.yaw=0;player.pitch=-.12;movePlayer(0);
    return this.motionInspect();
  },
  motionInspect(){
    const a=enemies[0],r=a.periodRig,m=r.locomotion;scene.updateMatrixWorld(true);
    const feet=[5,8].map((b,i)=>({actual:r.bones[b].getWorldPosition(new THREE.Vector3()).toArray(),target:m.feet[i].point.toArray(),planted:!m.feet[i].swing,lift:m.feet[i].point.y-.121}));
    return {feet,steps:m.steps,plantError:Math.max(0,...feet.filter(f=>f.planted).map(f=>Math.hypot(...f.actual.map((v,i)=>v-f.target[i])))),pose:r.pose,gait:r.gait,aim:r.aim,hip:r.bones[0].position.y,phase:r.phase,root:a.mesh.position.toArray(),yaw:a.mesh.rotation.y,prop:r.bones[15].position.toArray(),head:r.bones[2].rotation.toArray().slice(0,3),finite:r.bones.every(b=>b.quaternion.toArray().every(Number.isFinite))};
  },
  motionStep(speed,turn,aim,dt=.04){
    const a=enemies[0];a.mesh.rotation.y+=turn*dt;a.mesh.position.x+=Math.sin(a.mesh.rotation.y)*speed*dt;a.mesh.position.z+=Math.cos(a.mesh.rotation.y)*speed*dt;
    poseNormandyInfantry(a,dt,speed>0,speed,aim);return this.motionInspect();
  },
  motionSequence(){
    this.motionFixture();const frames=[];
    for(let i=0;i<20;i++)frames.push(this.motionStep(i/20*1.7,0,false));
    for(let i=0;i<60;i++)frames.push(this.motionStep(1.7,0,false));
    for(let i=0;i<32;i++)frames.push(this.motionStep(1.4,1.4,false));
    for(let i=0;i<20;i++)frames.push(this.motionStep(1.4*(1-i/20),0,true));
    for(let i=0;i<40;i++)frames.push(this.motionStep(0,0,true));
    for(let i=0;i<32;i++)frames.push(this.motionStep(0,-1.4,true));
    for(let i=0;i<40;i++)frames.push(this.motionStep(0,0,false));
    return frames;
  },
  uniformPortrait(index,angle=0){
    for(const e of enemies)unregisterActor(e);enemies=[];const a=buildSoldier(false,'infantry',index);enemies.push(a);registerActor(a);this.enemyPortrait(angle);return this.inspectPeriod().find(p=>p.rank);
  },
  enemyPortrait(angle=0){
    if(!enemies.length)spawnSoldier(false);
    const a=enemies[0];for(const f of friends)f.mesh.position.set(30,0,30);
    a.mesh.position.set(0,0,-2.15);a.mesh.rotation.y=angle;a.speed=0;a.attackCD=1e6;poseNormandyInfantry(a,.5,false);
    player.x=0;player.z=0;player.yaw=0;player.pitch=-.14;movePlayer(0);scene.updateMatrixWorld(true);realRender(scene,camera);
  },
  periodFixture(){
    if(!enemies.length)spawnSoldier(false);
    // These are existing real actors, moved for isolated screenshot and raycast checks.
    const a=enemies[0],b=friends[0];for(const [i,f] of friends.entries())f.mesh.position.set(i===0?-.96:30,0,i===0?-3.3:30);
    a.mesh.position.set(.96,0,-3.3);a.mesh.rotation.y=0;b.mesh.rotation.y=.08;
    for(const f of [a,b]){f.speed=0;f.strafe=0;f.attackCD=1e6;poseNormandyInfantry(f,.5,false)}
    player.x=0;player.z=0;player.yaw=0;player.pitch=-.14;movePlayer(0);scene.updateMatrixWorld(true);realRender(scene,camera);
  },
  periodAim(){for(const a of [enemies[0],friends[0]]){a.mesh.rotation.y=0;for(let i=0;i<5;i++)poseNormandyInfantry(a,.12,false,0,true)}scene.updateMatrixWorld(true);realRender(scene,camera);return this.inspectPeriod()},
  periodTurn(angle){for(const a of [enemies[0],friends[0]])a.mesh.rotation.y=angle;scene.updateMatrixWorld(true);realRender(scene,camera)},
  periodRay(){
    this.arrange();const a=enemies[0],ray=new THREE.Raycaster();
    const hitAt=y=>{ray.set(new THREE.Vector3(0,y,0),new THREE.Vector3(0,0,-1));const h=ray.intersectObjects([...shootables,...blockers],false)[0];return {actor:h?.object.userData.actor===a,head:h?.object===a.head||h?.object===a.helmet,name:h?.object.name}};
    return {body:hitAt(1.4),head:hitAt(1.91),miss:hitAt(2.17)};
  },
  rememberPeriod(){previousPeriod=enemies[0]?.periodRig;},
  previousPeriodActive(){return [...friends,...enemies].some(a=>a.periodRig===previousPeriod);},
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
  inspectVillage(){
    scene.updateMatrixWorld(true);const textures=new Map();worldRoot.traverse(o=>{if(o.isMesh){for(const m of (Array.isArray(o.material)?o.material:[o.material]))for(const t of [m?.map,m?.normalMap])if(t?.name?.startsWith('normandy:'))textures.set(t.name,!!t.image?.width)}});
    const safe=[];for(let i=0;i<64;i++){const p=findNormandySpawn(obstacles,[],player.x,player.z,8,60,.92);safe.push(!!p&&!nearObstacle(p.x,p.z,.92))}
    const ray=new THREE.Raycaster(new THREE.Vector3(0,1.7,-7),new THREE.Vector3(1,0,0));const wall=ray.intersectObjects(blockers,false)[0];
    return {layout:worldRoot.userData.layout,textures:[...textures],safe:safe.every(Boolean),spawnClear:!nearObstacle(0,0,.65),roadClear:!nearObstacle(0,-27,.65),buildingSolid:nearObstacle(10.2,-7,.65),wallHit:!!wall&&wall.distance<15,actorSpawnsClear:[...friends,...enemies].every(a=>!nearObstacle(a.mesh.position.x,a.mesh.position.z,.75)),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,shadows:renderer.shadowMap.enabled};
  },
  view(x,z,yaw,pitch=0){player.x=x;player.z=z;player.yaw=yaw;player.pitch=pitch;movePlayer(0);scene.updateMatrixWorld(true);realRender(scene,camera)},
  inspectView(){viewScene.updateMatrixWorld(true);let triangles=0,meshes=0;viewRig?.root.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;meshes++}});return {campaign:!!viewRig?.campaign,weapon:viewRig?.weaponId,profile:viewRig?.profile?.kind,load:viewRig?.profile?.load,feedTravel:viewRig?.feedTravel,runBlend:viewRig?.runBlend,halo:viewRig?.halo?.visible,present:!!viewRig,overlay:viewGun.parent===viewScene,triangles,meshes,ads:viewRig?.adsBlend,x:viewRig?.root.position.x,y:viewRig?.root.position.y,gesture:viewRig?.reloadPose,flash:viewRig?.flash.visible,smoke:viewRig?.smoke.filter(s=>s.mesh.visible).length,muzzle:viewRig?.muzzle.getWorldPosition(new THREE.Vector3()).toArray(),ammo,reserve,quality:graphicsMode}},
  mission:()=>({mode:activeMode,selectedMode,campaign:campaign?{...campaign}:null,results:JSON.parse(JSON.stringify(campaignResults)),marker:campaignMarker?campaignMarker.position.toArray():null,actorsSafe:[...friends,...enemies].every(a=>!nearObstacle(a.mesh.position.x,a.mesh.position.z,.7))}),
  combatFixture(){
    // Actual campaign opponent in the authored village, with a solid house between actors.
    campaign.pending=0;campaign.squadReady=true;for(const a of enemies.slice(1)) {unregisterActor(a);enemies.splice(enemies.indexOf(a),1)}
    if(!enemies.length)spawnCampaignAt(false,0);
    const a=enemies[0];if(!a.mesh.visible){a.mesh.visible=true;registerActor(a)}player.x=0;player.z=-7;player.yaw=0;player.pitch=0;movePlayer(0);
    a.mesh.position.set(16,0,-7);a.speed=0;a.attackCD=0;a.visionWait=a.senseWait=a.routeWait=0;
    for(const [i,f] of friends.entries()){f.mesh.position.set(0,0,30+i*3);f.attackCD=1e6;}
    scene.updateMatrixWorld(true);return this.combatInspect()
  },
  combatInspect(){const a=enemies[0];return {enemy:a?{x:a.mesh.position.x,z:a.mesh.position.z,hp:a.health,cd:a.attackCD,hit:a.periodRig?.hit,clear:!nearObstacle(a.mesh.position.x,a.mesh.position.z,.7),sight:campaignSight(a.mesh.position,player)}:null,playerHp:player.hp,fallen:fallen.map(f=>({t:f.t,settled:f.settled,angle:f.a.mesh.rotation.z,attached:!!f.a.mesh.parent,registered:shootables.some(o=>o.userData.actor===f.a)})),navigation:campaignNav?.stats(),allSafe:[...enemies,...friends].every(a=>!nearObstacle(a.mesh.position.x,a.mesh.position.z,.7)),group:campaign?.group}},
  enableEnemyMovement(){enemies[0].speed=2.2;enemies[0].attackCD=1e6;},
  hitFixture(){const a=enemies[0];actorDamage(a,12,'player');return this.combatInspect()},
  killFixture(){actorDamage(enemies[0],999,'player',true);return this.combatInspect()},
  damageFromEnemy(){shotAtPlayer(8,enemies[0]);updateVisualHud(0);},
  squadInspect(){scene.updateMatrixWorld(true);return {ready:campaign?.squadReady,pending:campaign?.pending,alive:enemies.length,visible:enemies.filter(a=>a.mesh.visible).length,roster:enemies.map(a=>({role:a.role,meshRole:a.periodRig?.asset.role,uniform:a.periodRig?.asset.uniform,rank:a.periodRig?.asset.rank,helmet:a.periodRig?.asset.helmet,triangles:a.periodRig?.asset.triangles,x:a.mesh.position.x,z:a.mesh.position.z,px:a.mesh.visible,registered:shootables.some(o=>o.userData.actor===a)})),hazards:squadHazards.map(h=>({kind:h.kind,x:h.x,z:h.z,t:h.remaining})),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,hp:player.hp,allSafe:enemies.every(a=>!nearObstacle(a.mesh.position.x,a.mesh.position.z,.7))}},
  specialistFixture(role){const a=enemies.find(e=>e.role===role);for(const e of [...enemies,...friends]){e.attackCD=1e6;e.speed=0;}player.x=0;player.z=-21;player.hp=100;player.invuln=0;campaign.pressureWait=0;a.mesh.position.set(0,0,-31);a.attackCD=0;a.visionWait=a.senseWait=0;movePlayer(0);scene.updateMatrixWorld(true);},
  armourInspect(){scene.updateMatrixWorld(true);return tanks.filter(a=>a.campaignArmour).map(a=>({x:a.mesh.position.x,z:a.mesh.position.z,hp:a.health,path:a.patrol,clear:!npcBlocked(a.mesh.position.x,a.mesh.position.z,3.15),registered:shootables.some(m=>m.userData.actor===a),batches:a.mesh.getObjectsByProperty('isMesh',true).length,cd:a.attackCD}));},
  armourFixture(){for(const a of [...enemies,...friends]){a.attackCD=1e6;a.speed=0;}for(const a of tanks)a.attackCD=1e6;return this.armourInspect();},
  riverInspect(){scene.updateMatrixWorld(true);return {map:worldRoot.userData.map,expansion:worldRoot.userData.expansion,ditches:worldRoot.userData.ditches,cover:worldRoot.userData.cover,ruins:worldRoot.userData.ruins,architecture:worldRoot.userData.architecture,battleDamage:worldRoot.userData.battleDamage,impactMesh:!!worldRoot.getObjectByName('Scorched battlefield impact marks'),roadDetail:worldRoot.userData.roadDetail,bridgeDamage:worldRoot.userData.bridgeDamage,gapBlocked:nearObstacle(3,-25,.5),roadMeshes:worldRoot.children.filter(o=>['Weathered period road','Stone footway','Dressed stone kerbs','Stone drainage gutter'].includes(o.name)).map(o=>o.name),ruinColliders:blockers.filter(b=>b.name==='Fractured masonry collider').length,landmarks:worldRoot.userData.landmarks,layout:worldRoot.userData.layout,bridgeClear:[-17,-20,-25,-30,-33].every(z=>!nearObstacle(0,z,.82)),waterBlocked:[-120,-30,-8,8,30,120].every(x=>nearObstacle(x,-25,.5)),bankRoute:campaignNav?.reachable({x:20,z:-12},{x:0,z:-44}),allEnemyRoutes:enemies.every(a=>campaignNav?.reachable(a.mesh.position,{x:0,z:-15})),waterMesh:!!worldRoot.getObjectByName('River · below street level'),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}},
  bridgeApproachInspect(){
    const roster=enemies.map(a=>({x:a.mesh.position.x,z:a.mesh.position.z,wait:a.approachDelay||0,pace:a.approachPace,clear:!npcBlocked(a.mesh.position.x,a.mesh.position.z,.7)}));
    let separation=Infinity;for(let i=0;i<roster.length;i++)for(let j=i+1;j<roster.length;j++)separation=Math.min(separation,Math.hypot(roster[i].x-roster[j].x,roster[i].z-roster[j].z));
    return {roster,separation,nearBank:roster.filter(a=>a.z>-32).length,crossed:roster.filter(a=>a.z>-18).length};
  },
  bridgeApproachFixture(){for(const a of [...enemies,...friends,...tanks])a.attackCD=1e6;player.x=0;player.z=5;player.hp=100;movePlayer(0);return this.bridgeApproachInspect()},
  aimAtEnemy(){const a=enemies[0];if(!a)return;scene.updateMatrixWorld(true);const target=a.head.getWorldPosition(new THREE.Vector3());player.yaw=Math.atan2(player.x-target.x,player.z-target.z);player.pitch=Math.atan2(target.y-camera.position.y,Math.hypot(target.x-player.x,target.z-player.z));movePlayer(0);scene.updateMatrixWorld(true)},
  stanceInspect(){const a=enemies[0];return {stance:player.stance,eye:player.eye,ground:player.groundY,cameraY:camera.position.y,health:player.hp,enemyHp:a?.health??0,sight:a?campaignSight(a.mesh.position,player):null,cooldown:a?.attackCD,position:[player.x,player.z],ditch:!!ditchAt(player.x,player.z),npcBlocked:npcBlocked(player.x,player.z,.7),terrainMeshes:worldRoot.children.filter(m=>m.name==='Walkable fighting ditch').length}},
  coverFixture(ex,ez,px,pz){campaign.pending=0;campaign.squadReady=true;campaign.stage=1;for(const e of enemies.slice(1)){unregisterActor(e);enemies.splice(enemies.indexOf(e),1)}
    if(!enemies.length)spawnCampaignAt(false,0);const a=enemies[0];if(!a.mesh.visible){a.mesh.visible=true;registerActor(a)}
    a.role='infantry';a.approachDelay=0;a.mesh.position.set(ex,0,ez);a.speed=0;a.attackCD=0;a.visionWait=a.senseWait=100;a.visibleTarget=true;a.campaignTarget=null;
    for(const [i,f] of friends.entries()){f.mesh.position.set(34+i*3,0,42);f.attackCD=1e6;f.speed=0;}
    player.x=px;player.z=pz;player.hp=100;player.invuln=0;campaign.pressureWait=0;movePlayer(0);scene.updateMatrixWorld(true);return this.stanceInspect();},
  forcedCoverShot(){const a=enemies[0];a.attackCD=0;a.visibleTarget=true;a.visionWait=a.senseWait=100;a.campaignTarget=null;campaign.pressureWait=0;const original=Math.random;try{Math.random=()=>.001;updateCampaignSoldiers(.04)}finally{Math.random=original}return this.stanceInspect();},
  pickupInspect(){return {hp:player.hp,packs:healthPacks.map(p=>({x:p.x,z:p.z,clear:!npcBlocked(p.x,p.z,1),visible:!!p.mesh.parent}))}},
  pickupFixture(hp){const p=healthPacks[0];player.hp=hp;player.x=p.x;player.z=p.z;movePlayer(0);return this.pickupInspect()},
  tankRocketFixture(){const a=tanks.find(t=>t.campaignArmour);if(!a)throw Error('Missing tank');for(const e of [...enemies,...friends]){e.speed=0;e.attackCD=1e6;e.mesh.position.set(30+e.squadIndex||30,0,35)}for(const t of tanks){t.attackCD=1e6;t.patrol=null}
   a.mesh.position.set(0,0,-7);player.x=0;player.z=0;player.yaw=0;player.pitch=-.02;movePlayer(0);scene.updateMatrixWorld(true);return a.health;},
  breachProbe(id){const b=worldRoot.userData.damageBuildings[id],q=b.breaches[0];if(!q)return null;const from=new THREE.Vector3(q.axis===0?q.normal+q.sign*.9:q.center,1.2,q.axis===0?q.center:q.normal+q.sign*.9),to=new THREE.Vector3(q.axis===0?q.normal-q.sign*.40:q.center,1.2,q.axis===0?q.center:q.normal-q.sign*.40);return {clear:!projectileWallHit(from,to),moveClear:!normandyBlocked(obstacles,to.x,to.z,.5,false),upper:b.ranges.some(r=>r.geometry.attributes.position.getY(r.start)>3),patches:b.patches.length};},
  destructionInspect(){const bs=worldRoot.userData.damageBuildings||[];return {buildings:bs.map(b=>({id:b.id,health:b.health,breaches:b.breaches.length,scars:b.scars.length,patches:b.patches.length,collapsed:b.collapsed,hasRubble:!!b.rubble?.parent,blockers:b.blockers.filter(m=>blockers.includes(m)).length,obstacles:b.obstacles.filter(o=>obstacles.includes(o)).length,ranges:b.ranges.length,hidden:b.collapsed&&b.ranges.every(r=>r.geometry.attributes.position.getY(r.start)===-5)})),tanks:tanks.filter(a=>a.campaignArmour).length,melee:meleeUntil>gameTime,bayonet:!!viewRig?.bayonet,ammo,grenadeCount,gun:gun.id}},
  collapsedOrphans(id){const rs=worldRoot.userData.damageBuildings,b=rs[id],geos=new Set(rs.flatMap(r=>r.ranges.map(k=>k.geometry)));let count=0;for(const g of geos){const a=g.attributes.position;for(let i=0;i<a.count;i++)if(a.getY(i)>.85&&Math.abs(a.getX(i)-b.x)<b.hx-.20&&Math.abs(a.getZ(i)-b.z)<b.hz-.20)count++;}return count;},
  shellBuildingFixture(x=-11,z=-9){const a=tanks.find(t=>t.campaignArmour);if(!a)throw Error('Missing campaign armour');a.mesh.position.set(0,0,z);a.patrol=null;for(const t of tanks)t.attackCD=1e6;shootShell(a,x,z);scene.updateMatrixWorld(true);},
  interiorInspect(){scene.updateMatrixWorld(true);return {inside:!!activeRuin(player.x,player.z),rooms:worldRoot.userData.enterableRuins.map(r=>{
    const transform=new THREE.Matrix4().makeRotationY(r.rot);transform.setPosition(r.x,0,r.z);
    const clear=[-1.1,-.85,-.5,0,.5,.85,1.1].every(t=>{const p=new THREE.Vector3(0,0,t*r.d/2).applyMatrix4(transform);return !normandyBlocked(obstacles,p.x,p.z,.5,false);});
    return {...r,clear,npcExcluded:npcBlocked(r.x,r.z,.7),approach:!npcBlocked(exteriorRuinGoal({x:0,z:0},r).x,exteriorRuinGoal({x:0,z:0},r).z,.82)};
  }),cover:blockers.filter(b=>b.name==='Interior masonry cover').length,rubble:blockers.filter(b=>b.name==='Interior rubble collider').length,player:[player.x,player.z]}},
  ruinRayCheck(){scene.updateMatrixWorld(true);const facade=blockers.find(b=>b.name==='Fractured masonry collider');const ray=new THREE.Raycaster(new THREE.Vector3(5,1.2,5),new THREE.Vector3(1,0,0),0,2);const doorway=ray.intersectObject(facade,false).length===0;ray.ray.origin.z=7.2;const masonry=ray.intersectObject(facade,false).length>0;return {doorway,masonry}},
  ruinTextures(){const maps={};worldRoot.traverse(o=>{if(o.isMesh&&o.material?.map?.name.startsWith('normandy:')){const t=o.material.map;maps[t.name]={width:t.image?.width||0,height:t.image?.height||0}}});return maps},
  riverView(x,z,yaw,pitch=0){player.x=x;player.z=z;player.yaw=yaw;player.pitch=pitch;movePlayer(0);scene.updateMatrixWorld(true);realRender(scene,camera)},
  riverOverview(){const pos=camera.position.clone(),rot=camera.quaternion.clone();camera.position.set(40,54,27);camera.lookAt(0,0,-30);realRender(scene,camera);camera.position.copy(pos);camera.quaternion.copy(rot);},
  missionPosition(x,z){player.x=x;player.z=z;player.yaw=0;player.pitch=0;movePlayer(0);scene.updateMatrixWorld(true)},
  display:()=>({full:!!fullscreenElement(),requested:landscapeRequested,aspect:camera.aspect,canvas:[renderer.domElement.width,renderer.domElement.height],game:[document.getElementById('game').clientWidth,document.getElementById('game').clientHeight],cssCanvas:[renderer.domElement.getBoundingClientRect().width,renderer.domElement.getBoundingClientRect().height]}),
  controls:()=>({ads:adsHeld,mx:input.mx,my:input.my,lx:input.lx,ly:input.ly,queued:input.fireQueued,settings:{...controlSettings},ratio:renderer.getPixelRatio(),resolution:{...resolutionState},canvas:[renderer.domElement.width,renderer.domElement.height],gameFire:input.gameFire,sprint:input.sprint}),
  simulateSlowFrames(){for(let i=0;i<100;i++)measureFrame(50);return this.controls()},
  smokeInspect(){return {ambient:ambientPuffs.length,active:battlePuffs.length,blast:battlePuffs.filter(p=>p.kind==='blast').length,muzzle:battlePuffs.filter(p=>p.kind==='muzzle').length,visible:battlePuffs.every(p=>p.mesh.parent&&p.mesh.material.opacity>0),view:viewRig?.smoke.filter(p=>p.mesh.visible).length||0,ammo,reserve,grenadeCount,loot:fallen.map(f=>({ammo:f.lootAmmo,frag:f.lootGrenade,x:f.a.mesh.position.x,z:f.a.mesh.position.z,settled:f.settled})),phases:ambientPuffs.map(p=>p.phase)}},
  lootFixture(x=0,z=-5){if(!spawnCampaignAt(false,enemies.length))throw Error('loot fixture spawn');const a=enemies[enemies.length-1];a.mesh.position.set(x,0,z);a.speed=0;a.attackCD=1e6;if(!a.mesh.visible){a.mesh.visible=true;registerActor(a)}actorDamage(a,999,'player');return this.smokeInspect()},
  lootCapacity(r,g){reserve=r;grenadeCount=g;updateHud()},
  debugSmokeBurst(){const p=new THREE.Vector3(player.x,0,player.z-8);for(let i=0;i<12;i++)worldSmoke(p,'blast',2,8);return this.smokeInspect()},
  audio:()=>inspectAudio(),
  testBlast(){playExplosionSound(new THREE.Vector3(player.x,0,player.z));return inspectAudio()},
  fixtureEquip(id){equipGun(WEAPONS.find(w=>w.id===id),false)},
  graphics28Inspect(){const detail=tanks.filter(a=>a.campaignArmour).map(a=>{const tracks=a.mesh.getObjectByName('Track tread links');return {links:tracks?.count||0,notShootable:!!tracks&&!shootables.includes(tracks),visible:!!tracks?.parent,decorations:a.mesh.getObjectsByProperty('userData',tracks?.userData).length,meshes:a.mesh.getObjectsByProperty('isMesh',true).length}});return {detail,effects:effects.length,kinds:effects.filter(e=>e.vfxKind).map(e=>e.vfxKind),scorches:effects.filter(e=>e.scorch).length,finite:effects.filter(e=>e.mesh).every(e=>e.mesh.position.toArray().every(Number.isFinite)),worn:[...friends,...enemies].filter(a=>a.periodRig).every(a=>a.periodRig.body.material[0].bumpScale===.0035&&a.periodRig.body.material[0].bumpMap)};},
  graphics28Blast(){muzzle(new THREE.Vector3(0,1.4,-10),new THREE.Vector3(0,1,-2));explosion(new THREE.Vector3(0,.1,-7),4,0xffa557,true);realRender(scene,camera);return this.graphics28Inspect();},
  graphics28Storm(){for(let i=0;i<18;i++)explosion(new THREE.Vector3(0,.1,-7),4,0xffa557,true);return this.graphics28Inspect();},
  environmentInspect(){const sky=worldRoot.children.filter(o=>o.name==='Normandy atmospheric sky');return {sky:sky.length,campaign:activeMode==='campaign',shadows:renderer.shadowMap.enabled,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};},
  selectQuality(mode){graphicsMode=mode;updateQuality();realRender(scene,camera)},
};`;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname;
  const name=p===prefix?'index.html':p.slice(prefix.length), file=path.resolve(root,name);
  if(!p.startsWith(prefix)||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
  if(name==='game.js')return res.end(fs.readFileSync(file,'utf8')+'\n'+fixture);
  fs.createReadStream(file).pipe(res);
});
function body(u){if(!cache.has(u))cache.set(u,execFileSync('curl',['-fsSL','--max-time','30',u],{maxBuffer:15*1024*1024}));return cache.get(u);}
async function newGame(browser,url,modelMode,options={}){
  const page=await browser.newPage({viewport:options.viewport||{width:900,height:600},...(options.mobile?{isMobile:true,hasTouch:true}: {})}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(quality=>{
    const pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad],configurable:true});
    window.connectPad=connected=>{pad.connected=connected;};
    window.setPad=(axes,pressed=[])=>{pad.axes=axes;pad.buttons=pad.buttons.map((_,i)=>({pressed:pressed.includes(i),value:pressed.includes(i)?1:0}));};
    localStorage.setItem('iron-front-quality',quality||'performance');
    if(!localStorage.getItem('iron-front-v06-progress'))localStorage.setItem('iron-front-v06-progress',JSON.stringify({credits:123,kills:9,best:0,unlocked:['garand'],selected:'garand'}));
    // Deterministic random stream; ordinary game logic still runs.
    let seed=71035;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  },options.quality||'performance');
  await page.route(`${cdn}**`,route=>process.env.IRON_FRONT_FETCH_CDN_WITH_CURL==='1'?route.fulfill({status:200,contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:body(route.request().url())}):route.continue());
  if(options.audioFailure)await page.route('**/assets/audio/*.wav',route=>route.abort());
  if(options.periodFailure)await page.route('**/infantry.js*',route=>route.fulfill({status:200,contentType:'text/javascript',body:'export function createNormandyInfantry(){throw new Error("Injected character creation failure")} export function poseNormandyInfantry(){} export function poseCampaignInfantryFall(){return false} export function disposeNormandyInfantry(){}'}));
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
  assert.equal(await page.locator('#modeCampaign').getAttribute('aria-pressed'),'true');
  if(options.campaign&&!options.riverTown)await page.locator('#missionSelect').selectOption('crossroads');
  if(!options.campaign)await page.locator('#modeSurvival').click();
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
    await page.waitForFunction(()=>document.getElementById('modelStatus').textContent.includes('NORMANDY INFANTRY READY'));
    await page.locator('#deploy').click();assert.equal((await snap(page)).round,1);assert.equal((await snap(page)).period,2);assert.equal(await page.locator('#ammoHud').textContent(),'8');
    await page.keyboard.down('w');await step(page,.4);await page.keyboard.up('w');assert.ok((await snap(page)).player.z<-.5,'W moves the player');
    await setPad(page,[0,0,.8,0]);await step(page,.2);await setPad(page,neutral);assert.ok(Math.abs((await snap(page)).player.yaw)>.01,'simulated right stick changes aim');
    await page.locator('#pauseBtn').click();const time=(await snap(page)).gameTime;await step(page,.5);assert.equal((await snap(page)).gameTime,time);await page.locator('#resumeBtn').click();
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
    await g.page.locator('[data-theatre=eastern]').click();await g.page.waitForFunction(()=>document.getElementById('modelStatus').textContent.includes('READY'),undefined,{timeout:30000});await g.page.locator('#deploy').click();let s=await snap(g.page);assert.equal(s.imported,2);assert.equal(s.mixers,2);assert.equal(s.hiddenWriteDisabled,true);const initial=await g.page.evaluate(()=>testGame.inspectImported());assert.ok(initial.every(p=>p.height>=1.75&&p.height<=2.30&&Math.abs(p.ground)<.05&&p.active==='idle'),'model must be human-sized and grounded at spawn');
    for(const moving of [false,true]){const poses=await g.page.evaluate(m=>testGame.samplePoses(m),moving);for(const p of poses){assert.ok(p.height>=1.6&&p.height<=2.45,`animated height out of range: ${JSON.stringify(p)}`);assert.ok(Math.abs(p.ground)<.3,`animation feet out of range: ${JSON.stringify(p)}`);assert.ok(Math.hypot(p.centerX,p.centerZ)<.75,`animation drifts away from original hitbox: ${JSON.stringify(p)}`);assert.equal(p.active,moving?'walk':'idle');}console.log(`PASS: ${moving?'walk':'idle'} animation ${Math.min(...poses.map(p=>p.height)).toFixed(2)}–${Math.max(...poses.map(p=>p.height)).toFixed(2)} units, grounded and centered`);}
    await g.page.evaluate(()=>testGame.closeSoldier());await g.page.keyboard.down('w');await step(g.page,.65);await g.page.keyboard.up('w');const close=await g.page.evaluate(()=>testGame.closeDistance());assert.ok(close>=1.12&&close<1.6,`player walked into soldier: ${close}`);await g.page.keyboard.down('s');await step(g.page,.2);await g.page.keyboard.up('s');assert.ok(await g.page.evaluate(()=>testGame.closeDistance())>close,'player can back away from soldier');console.log('PASS: physical soldier clearance prevents camera overlap and player can back away');
    await step(g.page,.2);s=await snap(g.page);assert.ok(s.mixerTimes.every(t=>t>0));await step(g.page,1);assert.ok((await snap(g.page)).alive>0);await g.page.evaluate(()=>testGame.arrange());const killsBefore=(await snap(g.page)).killsThisRun;await g.page.evaluate(()=>testGame.rememberEnemyMixer());assert.equal(await g.page.evaluate(()=>testGame.previousMixerActive()),true);await pressTrigger(g.page);assert.equal((await snap(g.page)).killsThisRun,killsBefore+1);assert.equal(await g.page.evaluate(()=>testGame.previousMixerActive()),false,'defeated soldier animation mixer removed');await g.page.evaluate(()=>testGame.render());assert.deepEqual(g.errors,[]);console.log('PASS: actual GLB parsed, imported soldiers animated, hitbox retained, mixer cleaned');
  }finally{await g.page.close();}
  g=await newGame(browser,url,'invalid');try{await g.page.locator('[data-theatre=eastern]').click();await g.page.waitForFunction(()=>document.getElementById('modelStatus').textContent.includes('FALLBACK ACTIVE'),undefined,{timeout:18000});await g.page.locator('#deploy').click();assert.equal((await snap(g.page)).imported,0);assert.deepEqual(g.errors,[]);console.log('PASS: structurally valid but empty glTF falls back');}finally{await g.page.close();}
  g=await newGame(browser,url,'stalled');try{await g.page.locator('[data-theatre=eastern]').click();await g.page.locator('#deploy').click();assert.equal((await snap(g.page)).gameRunning,true);await g.page.waitForFunction(()=>document.getElementById('modelStatus').textContent.includes('FALLBACK ACTIVE'),undefined,{timeout:18000});await g.releaseStalled();await g.page.waitForTimeout(1200);assert.match((await snap(g.page)).model,/FALLBACK ACTIVE/);assert.equal((await snap(g.page)).imported,0);assert.deepEqual(g.errors,[]);console.log('PASS: stalled optional model times out, late response does not interrupt deployment');}finally{await g.page.close();}
}
async function campaignEnemyMotion(browser,url){
 const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,mobile:true,quality:'balanced',viewport:{width:844,height:390}});
 try{
   await page.locator('#deploy').click();
   const frames=await page.evaluate(()=>testGame.motionSequence());
   const moving=frames.slice(20,80),stopped=frames.slice(152,172),end=frames.slice(-15);
   const maxPlant=Math.max(...frames.map(f=>f.plantError));
   const actualDrifts=[];
   for(let i=1;i<frames.length;i++)for(let j=0;j<2;j++){
     const a=frames[i-1].feet[j],b=frames[i].feet[j];
     if(a.planted&&b.planted&&Math.hypot(a.target[0]-b.target[0],a.target[2]-b.target[2])<1e-5)actualDrifts.push(Math.hypot(a.actual[0]-b.actual[0],a.actual[2]-b.actual[2]));
   }
   console.log('MOTION',JSON.stringify({maxPlant,maxDrift:Math.max(...actualDrifts),steps:frames.at(-1).steps,hip:[Math.min(...frames.map(f=>f.hip)),Math.max(...frames.map(f=>f.hip))],plantedDriftPassRatio:actualDrifts.filter(x=>x<.025).length/actualDrifts.length}));
   assert.ok(frames.every(f=>f.finite&&f.hip>.78&&f.hip<1.02));
   assert.ok(moving.some(f=>f.feet.some(o=>o.lift>.04))&&moving.every(f=>f.pose==='walk'));
   assert.ok(frames.at(-1).steps>=15);
   assert.ok(frames.every(f=>f.feet.some(o=>o.planted)), 'at least one boot remains supported');
   assert.ok(maxPlant<.10,'planted ankle error '+maxPlant);
   assert.ok(actualDrifts.filter(x=>x<.025).length/actualDrifts.length>.90,'planted feet visibly slide');
   assert.ok(stopped.slice(-8).every(f=>f.pose==='idle'&&f.aim>.9),JSON.stringify(stopped.slice(-2)));
   assert.ok(end.every(f=>f.pose==='idle'&&f.gait<.02&&f.aim<.02&&f.feet.every(o=>o.planted)));
   // Capture actual model poses with stable camera and no gameplay fixture controls in production.
   if(process.env.IRON_FRONT_SCREENSHOT_DIR){
     await page.evaluate(()=>{testGame.motionFixture();testGame.render()});await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'motion-idle.png')});
     for(let i=0;i<18;i++)await page.evaluate(()=>testGame.motionStep(1.35,0,false));
     await page.evaluate(()=>{testGame.render()});await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'motion-step.png')});
     await page.evaluate(()=>{for(let i=0;i<28;i++)testGame.motionStep(0,0,true);testGame.render()});await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'motion-aim.png')});
   }
   assert.deepEqual(errors,[]);console.log('PASS: actual skeletal boot contacts, alternating steps, curved moving turn, stopping, turn in place, aim and idle; finite poses');
 }finally{await page.close()}
}
async function campaignEnemyGraphics(browser,url){
  let high=0;
  for(const quality of ['balanced','performance']){
    const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,quality,mobile:true,viewport:{width:390,height:844}});
    const shaderErrors=[];page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|texture/.test(m.text().toLowerCase()))shaderErrors.push(m.text())});
    try{
      await page.locator('#deploy').click();await page.evaluate(()=>testGame.enemyPortrait());
      const actors=await page.evaluate(()=>testGame.inspectPeriod()),enemy=actors.find(a=>a.uniform==='spring-smock');
      assert.ok(enemy,JSON.stringify(actors));assert.equal(enemy.groups,4);assert.ok(enemy.maps.includes('normandy:original-ss-spring-smock'));
      assert.ok(enemy.height>=1.85&&enemy.height<=2.15&&Math.abs(enemy.ground)<.10&&enemy.proxyCount>=10&&enemy.visualNotRaycast&&enemy.sharesGeometry,JSON.stringify(enemy));
      assert.ok(enemy.triangles<35000,JSON.stringify(enemy));assert.ok(actors.filter(a=>a.faction==='US-style').every(a=>a.groups===3&&a.uniform==='legacy'));
      if(quality==='balanced')high=enemy.triangles;else assert.ok(enemy.triangles<high);
      if(process.env.IRON_FRONT_SCREENSHOT_DIR&&quality==='balanced'){
        for(const [name,angle] of [['front',0],['side',Math.PI*.55],['back',Math.PI]]){await page.evaluate(a=>testGame.enemyPortrait(a),angle);await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'enemy-'+name+'.png')});}
      }
      const poses=await page.evaluate(()=>testGame.samplePeriod(true));assert.ok(poses.some(a=>a.uniform==='spring-smock'&&a.pose==='walk'));assert.ok(poses.filter(a=>a.uniform==='spring-smock').every(a=>a.height>=1.75&&a.height<=2.2&&Math.abs(a.ground)<.14));
      assert.deepEqual(errors,[]);assert.deepEqual(shaderErrors,[]);
      console.log('PASS: campaign-only M42-inspired smock, camo material, grounded animated mesh, unchanged allies and '+quality+' geometry '+enemy.triangles);
    }finally{await page.close()}
  }
}
async function uniform29(browser,url){
 for(const quality of ['performance','balanced','quality']){
  const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,quality,mobile:true,viewport:{width:390,height:844}});
  const shaderErrors=[];page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|texture/i.test(m.text()))shaderErrors.push(m.text())});
  try{
   await page.locator('#deploy').click();
   const variants=[[0,'field-tunic','Scharführer'],[1,'spring-smock','Schütze'],[2,'dot-tunic','Schütze'],[3,'spring-smock','Sturmmann'],[5,'field-tunic','Rottenführer'],[7,'field-tunic','Unterscharführer']];
   for(const [index,cut,rank] of variants){
    const r=await page.evaluate(i=>testGame.uniformPortrait(i),index);assert.equal(r.uniform,cut);assert.equal(r.rank,rank);assert.equal(r.groups,4);assert.ok(r.height>1.85&&r.height<2.15&&Math.abs(r.ground)<.10&&r.proxyCount>=10&&r.visualNotRaycast,JSON.stringify(r));assert.ok(r.triangles<(quality==='performance'?15000:35000),JSON.stringify(r));
    if(process.env.IRON_FRONT_SCREENSHOT_DIR&&quality==='balanced'){await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'uniform-'+index+'.png')});await page.evaluate(i=>testGame.uniformPortrait(i,Math.PI*.42),index);await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'uniform-side-'+index+'.png')});}
   }
   assert.deepEqual(shaderErrors,[]);assert.deepEqual(errors,[]);console.log('PASS: six uniform/rank variants, geometry budget, hit proxies and renderer',quality);
  }finally{await page.close();}
 }
}
async function periodModels(browser,url){
  const {page,errors}=await newGame(browser,url,'blocked',{quality:'balanced',viewport:{width:1170,height:780}});
  const consoleErrors=[],modelRequests=[];page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|texture/.test(m.text().toLowerCase()))consoleErrors.push(m.text())});page.on('request',r=>{if(r.url()===modelURL)modelRequests.push(r.url())});
  try{
    await page.locator('#deploy').click();assert.equal((await snap(page)).period,2);assert.deepEqual(modelRequests,[],'Normandy must not request the legacy model');
    await page.evaluate(()=>testGame.periodFixture());
    const initial=await page.evaluate(()=>testGame.inspectPeriod());console.log('INFANTRY',JSON.stringify(initial));
    assert.equal(initial.length,3);assert.ok(initial.some(p=>p.faction==='US-style')&&initial.some(p=>p.faction==='German-style'));
    for(const p of initial){assert.ok(p.height>=1.85&&p.height<=2.15&&Math.abs(p.ground)<.10,JSON.stringify(p));assert.equal(p.bones,16);assert.equal(p.groups,3);assert.ok(p.proxyCount>=10&&p.visualNotRaycast&&p.sharesGeometry);assert.ok(p.triangles<=20000);}
    const poses=await page.evaluate(()=>testGame.samplePeriod(true));assert.ok(poses.some(p=>p.pose==='walk'));for(const p of poses){assert.ok(p.height>=1.75&&p.height<=2.2&&Math.abs(p.ground)<.14,JSON.stringify(p));}
    const still=await page.evaluate(()=>testGame.samplePeriod(false));assert.ok(still.slice(-3).every(p=>p.pose==='idle'));
    console.log('PASS: distinct local soldiers, shared 3-group rig, animated grounded skin geometry');
    if(process.env.IRON_FRONT_SCREENSHOT_DIR){
      await page.evaluate(()=>testGame.periodFixture());await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'infantry-front.png')});
      const aimed=await page.evaluate(()=>testGame.periodAim());assert.ok(aimed.filter(p=>p.aim>.9).length>=2);await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'infantry-aim.png')});await page.evaluate(()=>testGame.periodFixture());await page.evaluate(()=>testGame.periodTurn(Math.PI*.65));await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'infantry-side.png')});
      await page.setViewportSize({width:390,height:844});await page.evaluate(()=>testGame.periodFixture());await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'infantry-portrait.png')});
    }
    const hits=await page.evaluate(()=>testGame.periodRay());console.log('HIT PROXIES',JSON.stringify(hits));assert.ok(hits.body.actor&&!hits.body.head&&hits.head.actor&&hits.head.head&&!hits.miss.actor);
    await page.evaluate(()=>testGame.closeSoldier());await page.keyboard.down('w');await step(page,.65);await page.keyboard.up('w');const close=await page.evaluate(()=>testGame.closeDistance());assert.ok(close>=1.12&&close<1.6);
    await page.evaluate(()=>testGame.arrange());await page.evaluate(()=>testGame.rememberPeriod());await pressTrigger(page);assert.equal(await page.evaluate(()=>testGame.previousPeriodActive()),false);assert.equal((await snap(page)).killsThisRun,1);
    assert.deepEqual(errors,[]);assert.deepEqual(consoleErrors,[]);assert.deepEqual(modelRequests,[]);console.log('PASS: period model body/head raycasts, clearance, kill and disposal; no model downloads or errors');
  }finally{await page.close();}
}
async function periodFallback(browser,url){
  let g=await newGame(browser,url,'blocked',{periodFailure:true,quality:'performance'});try{
    await g.page.locator('#deploy').click();const s=await snap(g.page);assert.equal(s.period,0);assert.equal(s.gameRunning,true);assert.match(s.model,/FALLBACK ACTIVE/);assert.deepEqual(g.errors,[]);console.log('PASS: injected local rig construction failure retains playable fallback');
  }finally{await g.page.close();}
  g=await newGame(browser,url,'blocked',{quality:'performance'});try{
    await g.page.locator('#deploy').click();const v=await g.page.evaluate(()=>testGame.inspectPeriod());assert.equal(v.length,2);assert.ok(v.every(p=>p.triangles<11592&&p.groups===3));console.log('PASS: Performance-mode infantry triangle budget',v.map(p=>p.triangles));
  }finally{await g.page.close();}
}
async function campaignPlay(browser,url){
 const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,quality:'performance',mobile:true,viewport:{width:390,height:844}});
 const mission=()=>page.evaluate(()=>testGame.mission());
 const capture=async(name)=>{if(process.env.IRON_FRONT_SCREENSHOT_DIR){await page.evaluate(()=>testGame.render());await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,name+'.png')});}};
 try{
  await page.locator('#modeCampaign').click();assert.equal(await page.locator('#missionBrief').isVisible(),true);
  await page.locator('#difficulty').selectOption('recruit');assert.equal(await page.locator('#missionDifficultyHint').textContent(),'8 opponents');
  await page.locator('#difficulty').selectOption('standard');assert.equal(await page.locator('#missionDifficultyHint').textContent(),'20 opponents');await capture('campaign-brief');
  await page.locator('#deploy').click();let m=await mission();assert.equal(m.mode,'campaign');assert.equal(m.campaign.stage,0);assert.deepEqual(m.marker,[0,.08,-21]);assert.equal((await snap(page)).round,0);assert.equal((await snap(page)).alive,0);await capture('campaign-approach');
  await page.keyboard.down('w');await step(page,3.35);await page.keyboard.up('w');m=await mission();await capture('campaign-reached');assert.equal(m.campaign.stage,1,JSON.stringify({m,state:await snap(page)}));assert.ok(m.campaign.pending+m.campaign.spawned===20);assert.equal(m.actorsSafe,true);
  await page.locator('#pauseBtn').click();assert.equal(await page.locator('#pausePanel').isVisible(),true);let time=(await snap(page)).gameTime;await step(page,1);assert.equal((await snap(page)).gameTime,time);await page.locator('#resumeBtn').click();
  await step(page,.35);let squad=await page.evaluate(()=>testGame.squadInspect());assert.equal(squad.alive,20);assert.equal(squad.visible,20);assert.equal(squad.ready,true);
  for(let i=0;i<20;i++){
   let state=await snap(page);for(let j=0;j<65&&!state.alive;j++){await step(page,.08);state=await snap(page)}
   assert.ok(state.alive>0,JSON.stringify(state));assert.equal((await mission()).campaign.stage,1);
   await page.evaluate(()=>testGame.arrange());if((await snap(page)).ammo===0)await step(page,2.6);const prev=(await snap(page)).killsThisRun;await pressTrigger(page);assert.equal((await snap(page)).killsThisRun,prev+1);
  }
  await step(page,5);const corpses=await page.evaluate(()=>testGame.combatInspect().fallen);assert.equal(corpses.length,20);assert.ok(corpses.every(f=>f.settled&&f.attached&&!f.registered));
  m=await mission();assert.equal(m.campaign.group,1);assert.equal(m.campaign.stage,2);assert.equal(m.campaign.pending,0);assert.equal(m.campaign.spawned,20);assert.deepEqual(m.marker,[28,.08,-21]);
  assert.equal(m.results.completed,0);assert.equal((await snap(page)).save.best,0);
  // Controlled positioning at last objective start; actual movement along the entire east road.
  await page.evaluate(()=>testGame.missionPosition(0,-21));await capture('campaign-evacuation');await page.keyboard.down('d');await step(page,4.65);await page.keyboard.up('d');
  m=await mission();assert.equal(m.campaign.outcome,'victory',JSON.stringify(m));assert.equal(m.results.completed,1);assert.equal(m.results.last.kills,20);assert.equal((await snap(page)).gameRunning,false);assert.equal(await page.locator('#resultTitle').textContent(),'MISSION COMPLETE');assert.equal(m.marker,null);assert.equal((await snap(page)).save.best,0);const credits=(await snap(page)).save.credits;assert.ok(credits>=123+250+20*65);await capture('campaign-victory');
  await step(page,1);assert.equal((await mission()).results.completed,1);assert.equal((await snap(page)).save.credits,credits);
  await page.locator('#resultRestart').click();m=await mission();assert.equal(m.campaign.stage,0);assert.equal((await page.evaluate(()=>testGame.combatInspect())).fallen.length,0);assert.equal((await snap(page)).player.hp,100);assert.equal((await snap(page)).ammo,8);
  await page.evaluate(()=>testGame.damagePlayer(100));assert.equal(await page.locator('#resultTitle').textContent(),'MISSION FAILED');assert.equal((await mission()).results.defeated,1);await capture('campaign-defeat');
  await page.locator('#resultMenu').click();assert.equal(await page.locator('#screen').isVisible(),true);assert.equal(await page.locator('#resultPanel').isVisible(),false);assert.match(await page.locator('#missionRecord').textContent(),/1 completed/);
  await page.locator('#modeSurvival').click();await page.locator('#deploy').click();assert.equal((await snap(page)).round,1);assert.equal((await mission()).campaign,null);
  await page.locator('#pauseBtn').click();await page.locator('#pauseRestart').click();assert.equal((await snap(page)).round,1);await page.locator('#pauseBtn').click();await page.locator('#pauseMenu').click();assert.equal(await page.locator('#screen').isVisible(),true);
  await page.reload();await page.waitForFunction(()=>!!window.testGame&&!document.getElementById('deploy').disabled);
  m=await mission();assert.equal(m.results.completed,1);assert.equal(m.results.defeated,1);assert.equal((await snap(page)).save.credits,credits);assert.deepEqual(errors,[]);
  console.log('PASS: campaign briefing/difficulty, keyboard approach, actual spawned 20 opponents/raycast eliminations, pause/resume, evacuation road traversal, victory bonus once, defeat/restart/menu, persistent results, Survival mode restart and quit');
 }finally{await page.close()}
}
async function graphicsImport(browser,url){
 for(const riverTown of [false,true]){
  for(const quality of ['performance','balanced','quality']){
   const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,riverTown,quality,mobile:true,viewport:{width:844,height:390}});
   const consoleErrors=[];page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|texture/i.test(m.text()))consoleErrors.push(m.text());});
   try{await page.locator('#deploy').click();const r=await page.evaluate(()=>{testGame.render();return testGame.environmentInspect()});assert.equal(r.sky,1);assert.equal(r.campaign,true);assert.ok(r.calls>0&&r.triangles>0);assert.equal(r.shadows,quality!=='performance');assert.deepEqual(errors,[]);assert.deepEqual(consoleErrors,[]);console.log('PASS: graphics import',riverTown?'River Town':'Crossroads',quality,r);}
   finally{await page.close();}
  }
 }
}
async function graphics28(browser,url){
 for(const quality of ['performance','balanced','quality']){
  const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,riverTown:true,quality,mobile:true,viewport:{width:844,height:390}});
  const shaderErrors=[];page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|texture/i.test(m.text()))shaderErrors.push(m.text())});
  try{
   await page.locator('#deploy').click();await page.evaluate(()=>testGame.missionPosition(0,-15));await step(page,1.4);await page.evaluate(()=>testGame.armourFixture());
   let v=await page.evaluate(()=>testGame.graphics28Inspect());assert.equal(v.detail.length,2);assert.ok(v.detail.every(d=>d.links===136&&d.notShootable&&d.visible&&d.meshes<25),JSON.stringify(v));assert.ok(v.worn);
   await page.evaluate(()=>{testGame.riverView(0,0,0,0);testGame.render()});v=await page.evaluate(()=>testGame.graphics28Blast());
   for(const k of ['muzzle-flash','streak','debris','ember','dust-ring','scorch','dirt-burst'])assert.ok(v.kinds.includes(k),JSON.stringify(v));assert.ok(v.finite);
   if(process.env.IRON_FRONT_SCREENSHOT_DIR&&quality==='balanced'){await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'blast-visuals.png')});const a=await page.evaluate(()=>testGame.armourInspect());await page.evaluate(p=>testGame.riverView(p.x,p.z+9,0,.03),a[0]);await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'tank-detail.png')});}
   v=await page.evaluate(()=>testGame.graphics28Storm());assert.ok(v.effects<=170&&v.scorches<=10&&v.finite,JSON.stringify(v));await page.evaluate(()=>testGame.advance(15));v=await page.evaluate(()=>testGame.graphics28Inspect());assert.equal(v.scorches,0);
   await page.locator('#pauseBtn').click();await page.locator('#pauseRestart').click();v=await page.evaluate(()=>testGame.graphics28Inspect());assert.equal(v.effects,0);assert.deepEqual(shaderErrors,[]);assert.deepEqual(errors,[]);console.log('PASS: 1D.29 armour tracks, cosmetic-only hit registration, worn infantry, flashes, capped blast debris and cleanup',quality);
  }finally{await page.close();}
 }
}
async function riverTownMap(browser,url){
 const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,riverTown:true,mobile:true,quality:process.env.IRON_FRONT_RIVER_QUALITY||'performance',viewport:{width:844,height:390}});
 const inspect=()=>page.evaluate(()=>testGame.riverInspect());
 const shaderErrors=[];page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|texture/i.test(m.text()))shaderErrors.push(m.text())});
 try{
  assert.equal(await page.locator('#missionSelect').inputValue(),'river-town');
  assert.match(await page.locator('#missionName').textContent(),/STONE CROSSING/);
  await page.locator('#deploy').click();let r=await inspect();console.log('RIVER layout',JSON.stringify(r));
  assert.equal(r.map,'normandy-river-town-1D13');assert.equal(r.layout.buildings,91);assert.equal(r.expansion.houses+r.expansion.ruins,60);assert.ok(r.expansion.rubble>450);assert.ok(r.ruins.shells>=12&&r.ruins.openings>50&&r.ruins.irregularRocks>1000&&r.ruins.fractureVertices>1000);assert.equal(r.ruinColliders,r.ruins.wallMeshes);assert.ok(r.ruins.exposedFloors>70&&r.ruins.chimneys===15&&r.ruins.collapseAprons===60&&r.ruins.streetDebris>20);assert.ok(r.roadDetail.kerbs>300&&r.roadDetail.segments>=11&&r.roadMeshes.length===4);assert.equal(r.architecture.facades,15);assert.ok(r.architecture.shutters>100&&r.architecture.windowDetails>120&&r.architecture.gutters===30&&r.architecture.downpipes===30&&r.architecture.roofRidges>150&&r.architecture.chimneyPots===30&&r.architecture.dormers>2&&r.architecture.shopSigns===4&&r.architecture.lamps===15&&r.architecture.ruinDetails>=30,JSON.stringify(r.architecture));assert.ok(r.architecture.shopWindows===8&&r.architecture.boardedWindows>=2&&r.architecture.timberGables>=3&&r.architecture.doorDetails===15&&r.architecture.roofRepairs===45&&r.architecture.brokenGlass>20,JSON.stringify(r.architecture));assert.ok(r.roadDetail.junctionSetts===8&&r.roadDetail.gutterDebris>80,JSON.stringify(r.roadDetail));assert.ok(r.roadDetail.drainGrates===22&&r.roadDetail.utilityCovers===6&&r.roadDetail.damagedKerbs>10,JSON.stringify(r.roadDetail));assert.deepEqual(await page.evaluate(()=>testGame.ruinRayCheck()),{doorway:true,masonry:true});assert.ok(r.bridgeDamage.collapsed&&r.gapBlocked&&r.bridgeDamage.minimumDeck>5);assert.ok(r.impactMesh&&r.battleDamage.impactMarks>=8&&r.battleDamage.craterRims>=40&&r.battleDamage.interiorDetails===240&&r.battleDamage.wreckDetails===84&&r.battleDamage.rubbleClusters>=20,JSON.stringify(r.battleDamage));assert.equal(r.landmarks.tanks,3);assert.equal(r.landmarks.gunPositions,2);assert.equal(r.ditches.length,3);assert.equal(r.cover.length,5);assert.ok(r.layout.buildings>=20&&r.bridgeClear&&r.waterBlocked&&r.bankRoute&&r.waterMesh);
  if(process.env.IRON_FRONT_SCREENSHOT_DIR){
    await page.waitForTimeout(1200);console.log('RUIN TEXTURES',JSON.stringify(await page.evaluate(()=>testGame.ruinTextures())));await page.waitForFunction(()=>{const maps=Object.values(testGame.ruinTextures());return maps.length>=5&&maps.every(m=>m.width>0&&m.height>0)},{},{timeout:10000});
    await page.evaluate(()=>{document.getElementById('announce').style.display='none';testGame.riverView(0,1,-1.17,.13)});await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'ruin-close.png')});
    await page.evaluate(()=>testGame.riverView(-4,-4,.83,.06));await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'ruin-street.png')});
    await page.evaluate(()=>testGame.riverView(-3,3,Math.PI/2,.16));await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'shop-facade.png')});
    await page.evaluate(()=>testGame.riverView(0,1,0,-.23));await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'crater-street.png')});
    await page.evaluate(()=>testGame.riverOverview());await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'river-overview.png')});
    await page.evaluate(()=>testGame.riverView(10,-12,-1.15,-.06));await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'river-bridge.png')});
    await page.evaluate(()=>testGame.riverView(11,1,-.9,-.06));await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'river-square.png')});
    await page.evaluate(()=>testGame.riverView(-1,-24,-1.57,-.32));await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'bridge-collapse.png')});
    await page.setViewportSize({width:390,height:844});await page.evaluate(()=>testGame.riverView(0,-13,0,-.07));await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'road-portrait.png')});
    await page.setViewportSize({width:844,height:390});
  }
  // Walk toward the missing deck from the intact crossing.
  await page.evaluate(()=>testGame.missionPosition(0,-25));await page.keyboard.down('d');await step(page,1);await page.keyboard.up('d');
  assert.ok((await snap(page)).player.x<1.25,JSON.stringify(await snap(page)));
  // Verify actual movement hits river boundary, not just metadata.
  await page.evaluate(()=>testGame.missionPosition(8,-14));await page.keyboard.down('w');await step(page,2.5);await page.keyboard.up('w');
  assert.ok((await snap(page)).player.z>=-18,JSON.stringify(await snap(page)));
  await page.evaluate(()=>testGame.missionPosition(0,0));await page.keyboard.down('w');await step(page,2.5);await page.keyboard.up('w');await step(page,1);
  let m=await page.evaluate(()=>testGame.mission());assert.equal(m.campaign.stage,1);let squad=await page.evaluate(()=>testGame.squadInspect());assert.equal(squad.visible,30);assert.ok(squad.allSafe);
  assert.ok(squad.roster.filter(a=>a.x<-6).length>=6&&squad.roster.filter(a=>a.x>6).length>=6&&squad.roster.filter(a=>Math.abs(a.x)<=6).length>=6,JSON.stringify(squad.roster));
  const armour=await page.evaluate(()=>testGame.armourInspect());assert.equal(armour.length,2);assert.ok(Math.abs(armour[0].x-armour[1].x)>8,JSON.stringify(armour));assert.ok(armour.every(a=>a.clear&&a.registered&&a.path.length===2&&a.batches<20),JSON.stringify(armour));
  console.log('ARMOUR',JSON.stringify(armour));
  if(process.env.IRON_FRONT_SCREENSHOT_DIR){await page.evaluate(a=>testGame.riverView(a.x,a.z+9,0,.03),armour[0]);await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'active-armour.png')});await page.evaluate(()=>testGame.missionPosition(0,-15));}
  r=await inspect();assert.ok(r.allEnemyRoutes,'all staged enemies must reach the bridge');await page.evaluate(()=>testGame.render());r=await inspect();assert.ok(r.calls<300&&r.triangles<1000000,JSON.stringify(r));console.log('RIVER squad render',r.calls,r.triangles);
  // Let the actual staged squad walk naturally along the route. Suppress
  // fixture-only fire so motion can be observed independently of combat.
  const start=await page.evaluate(()=>testGame.bridgeApproachFixture());
  assert.ok(start.roster.every(a=>a.clear&&a.pace>0));assert.ok(new Set(start.roster.map(a=>a.pace)).size>=3);
  let advancing=start;
  for(let i=0;i<19;i++){await step(page,2);advancing=await page.evaluate(()=>testGame.bridgeApproachInspect());assert.ok(advancing.roster.every(a=>a.clear),JSON.stringify(advancing));assert.ok(advancing.separation>=1.10,JSON.stringify(advancing));}
  assert.ok(advancing.roster.filter((a,i)=>a.z>start.roster[i].z+5).length>=15&&advancing.nearBank>=3,JSON.stringify(advancing));
  const movedArmour=await page.evaluate(()=>testGame.armourInspect());assert.ok(movedArmour.every(a=>a.clear)&&movedArmour.some((a,i)=>Math.hypot(a.x-armour[i].x,a.z-armour[i].z)>.3),JSON.stringify(movedArmour));
  console.log('PASS: natural staged approach, open bridge route, no actor overlap',JSON.stringify({nearBank:advancing.nearBank,crossed:advancing.crossed,separation:advancing.separation}));
  if(process.env.IRON_FRONT_SCREENSHOT_DIR){await page.evaluate(()=>testGame.riverView(0,-12,0,.02));await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'bridge-enemy-approach.png')});}
  await page.evaluate(()=>testGame.missionPosition(0,-15));
  // Use existing raycast fixture to resolve all 30 enemy actors.
  for(let i=0;i<30;i++){await page.evaluate(()=>{testGame.arrange();testGame.aimAtEnemy()});const prev=(await snap(page)).killsThisRun;for(let attempt=0;attempt<4&&(await snap(page)).killsThisRun===prev;attempt++){if((await snap(page)).ammo===0)await step(page,2.6);await pressTrigger(page);}assert.equal((await snap(page)).killsThisRun,prev+1,'actual aimed raycast elimination '+i);}
  m=await page.evaluate(()=>testGame.mission());assert.equal(m.campaign.stage,2);assert.deepEqual(m.marker,[0,.08,-44]);
  // Traverse the bridge with real player input without repositioning on it.
  await page.evaluate(()=>testGame.missionPosition(0,-15));await page.keyboard.down('w');await step(page,4.85);await page.keyboard.up('w');
  m=await page.evaluate(()=>testGame.mission());assert.equal(m.campaign.outcome,'victory',JSON.stringify({m,player:(await snap(page)).player}));assert.equal(m.results.completed,1);
  await page.locator('#resultMenu').click();await page.locator('#missionSelect').selectOption('crossroads');assert.match(await page.locator('#missionRecord').textContent(),/Not yet completed/);
  await page.locator('#missionSelect').selectOption('river-town');assert.match(await page.locator('#missionRecord').textContent(),/1 completed/);
  await page.reload();await page.waitForFunction(()=>!!window.testGame&&!document.getElementById('deploy').disabled);
  assert.equal(await page.locator('#missionSelect').inputValue(),'river-town');assert.match(await page.locator('#missionRecord').textContent(),/1 completed/);
  for(const [d,n,t] of [['recruit',12,1],['veteran',36,3]]){
    await page.locator('#difficulty').selectOption(d);assert.match(await page.locator('#missionDifficultyHint').textContent(),new RegExp(n+' infantry'));
    await page.locator('#deploy').click();await page.evaluate(()=>testGame.missionPosition(0,-15));await step(page,1.4);
    const roster=await page.evaluate(()=>testGame.squadInspect()),arm=await page.evaluate(()=>testGame.armourInspect());
    assert.equal(roster.visible,n);assert.equal(arm.length,t);assert.ok(arm.every(a=>a.clear&&a.registered));if(t===3)assert.ok(arm.some(a=>a.x<-8)&&arm.some(a=>a.x>8),JSON.stringify(arm));console.log('PASS: '+d+' roster',n,t);
    await page.locator('#pauseBtn').click();await page.locator('#pauseMenu').click();
  }
  assert.deepEqual(shaderErrors,[]);assert.deepEqual(errors,[]);console.log('PASS: river-town bridge navigation, river collision, group staging, 30 raycast eliminations, real bridge crossing, victory and separate persistent mission records');
 }finally{await page.close()}
}
async function campaignCoverStances(browser,url){
 const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,riverTown:true,mobile:true,quality:'performance',viewport:{width:844,height:390}});
 const inspect=()=>page.evaluate(()=>testGame.stanceInspect());
 const force=()=>page.evaluate(()=>testGame.forcedCoverShot());
 const fixture=(ex,ez,px,pz)=>page.evaluate(([a,b,c,d])=>testGame.coverFixture(a,b,c,d),[ex,ez,px,pz]);
 try{
  assert.match(await page.title(),/Iron Front 1D.29/);
  assert.equal(await page.locator('meta[name="apple-mobile-web-app-title"]').getAttribute('content'),'Iron Front 1D.29');
  await page.locator('#deploy').click();assert.equal((await inspect()).terrainMeshes,3);
  let room=await page.evaluate(()=>testGame.interiorInspect());console.log('ENTERABLE',JSON.stringify(room));assert.equal(room.rooms.length,4);assert.ok(room.rooms.every(r=>r.clear&&r.npcExcluded&&r.approach),JSON.stringify(room));assert.equal(room.cover,4);assert.equal(room.rubble,12);
  // Actual keyboard inputs through matching front and rear openings.
  await page.evaluate(()=>testGame.missionPosition(4.8,5));await page.keyboard.down('d');await step(page,.83);await page.keyboard.up('d');
  room=await page.evaluate(()=>testGame.interiorInspect());assert.ok(room.inside&&room.player[0]>9.3,JSON.stringify(room));assert.match(await page.locator('#stanceHud').textContent(),/RUIN/);
  if(process.env.IRON_FRONT_SCREENSHOT_DIR){await page.evaluate(()=>{document.getElementById('announce').style.display='none';testGame.render()});await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'enterable-ruin.png')});}
  await page.keyboard.down('d');await step(page,.95);await page.keyboard.up('d');room=await page.evaluate(()=>testGame.interiorInspect());assert.ok(!room.inside&&room.player[0]>14.5,JSON.stringify(room));
  // Attempt entry through masonry beside the door. The wall stops movement.
  await page.evaluate(()=>testGame.missionPosition(4.8,6.7));await page.keyboard.down('d');await step(page,.6);await page.keyboard.up('d');room=await page.evaluate(()=>testGame.interiorInspect());assert.ok(!room.inside&&room.player[0]<5.7,JSON.stringify(room));
  // Low interior partition stops actual movement.
  await page.evaluate(()=>testGame.missionPosition(10,6.5));await page.keyboard.down('s');await step(page,.45);await page.keyboard.up('s');room=await page.evaluate(()=>testGame.interiorInspect());assert.ok(room.inside&&room.player[1]<7.12,JSON.stringify(room));
  // Direct fire from a hidden side of the facade cannot hit the player.
  let indoor=await fixture(4.2,6.7,9,6.7);assert.equal(indoor.sight,false,JSON.stringify(indoor));assert.equal((await force()).health,100);
  indoor=await fixture(4.2,5,9,5);assert.equal(indoor.sight,true,JSON.stringify(indoor));assert.ok((await force()).health<100);
  // Actual low partition is exposed while standing and blocks prone fire.
  indoor=await fixture(10,6.3,10,8.6);assert.equal(indoor.sight,true,JSON.stringify(indoor));
  await page.keyboard.press('KeyZ');await step(page,.5);indoor=await fixture(10,6.3,10,8.6);assert.equal(indoor.stance,'prone');assert.equal(indoor.sight,false,JSON.stringify(indoor));assert.equal((await force()).health,100);
  await page.keyboard.press('KeyZ');await step(page,.45);
  // Reset to an untouched mission before testing the existing ditches.
  await page.locator('#pauseBtn').click();await page.locator('#pauseRestart').click();

  await page.evaluate(()=>testGame.missionPosition(-17.8,5.1));await page.keyboard.down('w');await step(page,.80);await page.keyboard.up('w');
  let s=await inspect();assert.ok(s.ditch&&s.ground<-.95&&s.cameraY<.85&&s.npcBlocked,JSON.stringify(s));
  // Walk back up the sloping end, then re-enter with keyboard.
  await page.keyboard.down('s');await step(page,.85);await page.keyboard.up('s');s=await inspect();assert.ok(!s.ditch&&Math.abs(s.ground)<.01&&s.cameraY>1.70,JSON.stringify(s));
  await page.keyboard.down('w');await step(page,.85);await page.keyboard.up('w');s=await inspect();assert.ok(s.ditch);
  await page.locator('#crouchBtn').tap();await step(page,.40);s=await inspect();assert.equal(s.stance,'crouch');assert.ok(s.eye<1.10&&s.cameraY<.13);assert.equal(await page.locator('#crouchBtn').getAttribute('aria-pressed'),'true');
  await page.locator('#proneBtn').tap();await step(page,.45);s=await inspect();assert.equal(s.stance,'prone');assert.ok(s.eye<.40&&s.cameraY<-.60);
  if(process.env.IRON_FRONT_SCREENSHOT_DIR){await page.evaluate(()=>testGame.render());await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'ditch-prone.png')});}
  await page.locator('#proneBtn').tap();await step(page,.45);s=await inspect();assert.equal(s.stance,'stand');assert.ok(s.eye>1.70);
  // Exposed versus hidden behind the exact same masonry corner. Stale cached
  // visibility must never authorize damage after the player steps into cover.
  s=await fixture(15.5,-.8,4.8,-.8);assert.equal(s.sight,true,JSON.stringify(s));s=await force();assert.ok(s.health<100);
  s=await fixture(15.5,.6,4.8,.6);assert.equal(s.sight,false,JSON.stringify(s));s=await force();assert.equal(s.health,100);assert.equal(s.cooldown,-.04);
  // Same 4-row sandbag barrier: standing is exposed, crouch/prone protected.
  s=await fixture(7.1,-5.6,5.01,-5.6);assert.equal(s.sight,true,JSON.stringify(s));s=await force();assert.ok(s.health<100);
  await page.keyboard.press('KeyC');await step(page,.5);s=await fixture(7.1,-5.6,5.01,-5.6);assert.equal(s.stance,'crouch');assert.equal(s.sight,false,JSON.stringify(s));s=await force();assert.equal(s.health,100);
  await page.keyboard.press('KeyZ');await step(page,.45);s=await fixture(7.1,-5.6,5.01,-5.6);assert.equal(s.stance,'prone');assert.equal(s.sight,false);assert.equal((await force()).health,100);
  await page.keyboard.press('KeyZ');await step(page,.45);
  // A ditch is a real elevation change and gives low stances physical cover.
  s=await fixture(-28,1.5,-17.8,.2);assert.ok(s.ditch&&s.ground<-1&&s.sight,JSON.stringify(s));s=await force();assert.ok(s.health<100);
  await page.keyboard.press('KeyZ');await step(page,.5);s=await fixture(-28,1.5,-17.8,.2);assert.equal(s.sight,false,JSON.stringify(s));assert.equal((await force()).health,100);
  // Firing from a ditch uses the lowered camera and valid ammo flow.
  const ammo=(await snap(page)).ammo;await pressTrigger(page);assert.equal((await snap(page)).ammo,ammo-1);
  await page.keyboard.press('KeyZ');await step(page,.5);s=await fixture(-28,1.5,-17.8,.2);assert.equal(s.stance,'stand');assert.equal(s.sight,true);
  await page.evaluate(()=>testGame.aimAtEnemy());const hpBefore=s.enemyHp;
  for(let n=0;n<4&&(await inspect()).enemyHp===hpBefore;n++)await pressTrigger(page);
  assert.ok((await inspect()).enemyHp<hpBefore,'actual fire from standing in ditch must hit exposed opponent');
  // Real gamepad edges, pause/restart, mobile rotation and overlap checks.
  await setPad(page,neutral,[1]);await step(page,.04);await setPad(page,neutral);await step(page,.35);assert.equal((await inspect()).stance,'crouch');
  await page.setViewportSize({width:390,height:844});
  for(const [w,h] of [[390,844],[844,390]]){
    await page.setViewportSize({width:w,height:h});await page.waitForFunction(([w,h])=>testGame.display().game[0]===w&&testGame.display().game[1]===h,[w,h]);
    const bounds=await page.evaluate(()=>Object.fromEntries(['crouchBtn','proneBtn','sprintBtn','stick','fireBtn','adsBtn','reloadBtn','swapBtn','grenadeBtn','bottomHud'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [id,{x:r.x,y:r.y,w:r.width,h:r.height,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.id}]})));
    const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
    for(const id of ['crouchBtn','proneBtn']){const b=bounds[id];assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=w&&b.y+b.h<=h&&b.hit===id,JSON.stringify(bounds));for(const k of Object.keys(bounds))if(k!==id)assert.ok(!overlap(b,bounds[k]),id+' overlap '+k);}
  }
  await page.locator('#pauseBtn').click();assert.equal((await inspect()).stance,'crouch');await page.locator('#pauseRestart').click();assert.equal((await inspect()).stance,'stand');
  assert.deepEqual(errors,[]);console.log('PASS: four enterable ruins, actual front/rear traversal, solid walls and partition, doorway exposure and prone cover; version title and three walkable ditches; stance camera, real touch/keyboard/gamepad controls, direct corner and sandbag protection, terrain cover, firing from ditch, portrait/landscape buttons and restart');
 }finally{await page.close()}
}
async function campaignDestruction(browser,url){
 const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,riverTown:true,mobile:true,quality:'performance',viewport:{width:844,height:390}});
 const inspect=()=>page.evaluate(()=>testGame.destructionInspect());
 try{
  await page.locator('#deploy').click();let s=await inspect();assert.equal(s.buildings.length,90);assert.ok(s.buildings.every(b=>b.health===100&&b.blockers&&b.obstacles&&b.ranges));
  const pickups=await page.evaluate(()=>testGame.pickupInspect());assert.equal(pickups.packs.length,18);assert.ok(pickups.packs.every(p=>p.clear&&p.visible));await page.evaluate(()=>testGame.pickupFixture(100));await step(page,.08);assert.equal((await page.evaluate(()=>testGame.pickupInspect())).packs.length,18);
  await page.evaluate(()=>testGame.pickupFixture(50));await step(page,.08);const healed=await page.evaluate(()=>testGame.pickupInspect());assert.equal(healed.hp,85);assert.equal(healed.packs.length,17);
  // First grenade damages the masonry; the second opens only the local wall.
  for(let i=0;i<2;i++){
   await page.evaluate(()=>testGame.riverView(2.8,6.7,-Math.PI/2,0));await page.locator('#grenadeBtn').tap();await step(page,2.4);
   s=await inspect();console.log('BLAST',i,s.buildings[1]);assert.ok(s.buildings[1].health<100&&!s.buildings[1].collapsed);assert.equal(s.buildings[1].breaches,i);
  }
  let b=s.buildings[1];assert.ok(b.breaches===1&&b.patches&&!b.hidden&&b.blockers&&b.obstacles,JSON.stringify(b));assert.equal(s.grenadeCount,1);
  let probe=await page.evaluate(()=>testGame.breachProbe(1));assert.ok(probe.clear&&probe.moveClear&&probe.upper,JSON.stringify(probe));
  await page.evaluate(()=>testGame.missionPosition(4.8,6.7));await page.keyboard.down('d');await step(page,.50);await page.keyboard.up('d');assert.ok((await snap(page)).player.x>6.3);
  if(process.env.IRON_FRONT_SCREENSHOT_DIR){await page.evaluate(()=>testGame.riverView(2.8,6.7,-Math.PI/2,0));await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'breached-ruin.png')});}
  await page.evaluate(()=>testGame.missionPosition(0,-15));await step(page,1);s=await inspect();assert.equal(s.tanks,2);
  await page.evaluate(()=>testGame.shellBuildingFixture());await step(page,1);s=await inspect();b=s.buildings[2];assert.ok(b.breaches===1&&!b.collapsed&&b.blockers,JSON.stringify(b));
  await page.evaluate(()=>testGame.shellBuildingFixture(-11,3));await step(page,1);s=await inspect();b=s.buildings[0];assert.ok(b.breaches===1&&!b.collapsed&&b.blockers&&b.patches,JSON.stringify(b));
  probe=await page.evaluate(()=>testGame.breachProbe(0));assert.ok(probe.clear&&probe.moveClear&&probe.upper,JSON.stringify(probe));
  // Equip the new launcher via the actual armoury and fire through the normal input path.
  await page.locator('#armBtn').click();const item=page.locator('.weaponItem').filter({hasText:'M1 Bazooka'});await item.getByRole('button',{name:'EQUIP',exact:true}).click();await page.locator('#closeArm').click();
  await page.evaluate(()=>testGame.tankRocketFixture());await pressTrigger(page);await step(page,.55);s=await inspect();assert.equal(s.tanks,1);assert.equal(s.ammo,0);
  await step(page,3.2);assert.equal((await inspect()).ammo,1);
  // A launcher shot opens a wall without destroying its upper floors.
  await page.evaluate(()=>testGame.riverView(-2,22,Math.PI/2,0));await pressTrigger(page);await step(page,.65);s=await inspect();assert.ok(s.buildings[8].breaches===1&&!s.buildings[8].collapsed,JSON.stringify(s.buildings[8]));
  await page.evaluate(()=>testGame.fixtureEquip('garand'));
  // Real melee button, no ammunition consumed; equip optional blade in armoury.
  await page.evaluate(()=>testGame.coverFixture(0,-1.3,0,0));await page.evaluate(()=>testGame.aimAtEnemy());const ammo=(await inspect()).ammo;
  await page.locator('#meleeBtn').tap();assert.equal((await inspect()).melee,true);assert.equal((await inspect()).ammo,ammo);assert.ok((await page.evaluate(()=>testGame.stanceInspect())).enemyHp<100);
  await page.locator('#armBtn').click();await page.locator('#bayonetOpt').check();await page.locator('#closeArm').click();assert.equal((await inspect()).bayonet,true);
  await step(page,.7);await page.evaluate(()=>testGame.aimAtEnemy());await page.keyboard.press('KeyV');assert.equal((await inspect()).ammo,ammo);assert.equal((await page.evaluate(()=>testGame.stanceInspect())).enemyHp,0);
  await page.locator('#pauseBtn').click();await page.locator('#pauseRestart').click();s=await inspect();assert.ok(s.buildings.every(b=>b.health===100&&!b.collapsed&&!b.breaches));assert.equal((await page.evaluate(()=>testGame.pickupInspect())).packs.length,18);assert.equal(s.tanks,0);assert.equal(s.grenadeCount,3);
  assert.deepEqual(errors,[]);console.log('PASS: 90 buildings, localized grenade/shell/launcher breaches, remaining structure and traversable breach, actual launcher tank destruction, first aid collection, melee, bayonet and restart');
 }finally{await page.close()}
}
async function campaignSquad(browser,url){
 const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,mobile:true,quality:'performance',viewport:{width:844,height:390}});
 const inspect=()=>page.evaluate(()=>testGame.squadInspect());
 try{
  await page.locator('#deploy').click();await page.evaluate(()=>testGame.missionPosition(0,-21));await step(page,.09);let staged=await inspect();
  assert.ok(staged.pending>0&&!staged.ready&&staged.visible===0,JSON.stringify(staged));
  await step(page,.40);let s=await inspect();assert.equal(s.alive,20);assert.equal(s.visible,20);assert.equal(s.ready,true);assert.equal(s.pending,0);
  const counts=Object.fromEntries(['infantry','mortar','launcher','mg42'].map(r=>[r,s.roster.filter(a=>a.role===r).length]));
  assert.deepEqual(counts,{infantry:15,mortar:2,launcher:1,mg42:2});assert.equal(new Set(s.roster.map(a=>a.uniform)).size,3);assert.equal(new Set(s.roster.map(a=>a.rank)).size,5);assert.equal(new Set(s.roster.map(a=>a.helmet)).size,2);
  assert.ok(s.allSafe&&s.roster.every(a=>a.z<-35&&a.registered&&a.meshRole===a.role&&a.triangles<15000),JSON.stringify(s));
  await page.evaluate(()=>testGame.render());s=await inspect();assert.ok(s.calls<300&&s.triangles<1000000,JSON.stringify({calls:s.calls,triangles:s.triangles}));
  if(process.env.IRON_FRONT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'squad-20.png')});
  console.log('PASS: 20 simultaneous campaign enemies; exact mixed roster, shared entry region and render budget',counts,'calls',s.calls,'triangles',s.triangles);
  await step(page,1.2);s=await inspect();assert.ok(s.allSafe&&s.roster.some((a,i)=>a.z>staged.roster[i]?.z||a.z>-39));
  for(const role of ['mortar','launcher']){
   await page.evaluate(r=>testGame.specialistFixture(r),role);await step(page,.08);s=await inspect();assert.equal(s.hazards.length,1);assert.equal(s.hazards[0].kind,role);
   const t=s.hazards[0].t;await page.locator('#pauseBtn').click();await step(page,1);assert.equal((await inspect()).hazards[0].t,t);await page.locator('#resumeBtn').click();
   if(role==='mortar')await page.evaluate(()=>testGame.missionPosition(0,-10));await step(page,2.3);s=await inspect();assert.equal(s.hazards.length,0);assert.equal(role==='mortar'?s.hp===100:s.hp<100,true,JSON.stringify(s));
  }
  await page.evaluate(()=>testGame.specialistFixture('launcher'));await step(page,.08);assert.equal((await inspect()).hazards.length,1);
  await page.locator('#pauseBtn').click();await page.locator('#pauseRestart').click();assert.equal((await inspect()).hazards.length,0);assert.equal((await inspect()).alive,0);
  assert.deepEqual(errors,[]);console.log('PASS: scripted specialist warnings, avoidable damage, pause and restart cleanup');
 }finally{await page.close()}
}
async function campaignCombat(browser,url){
 const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,mobile:true,quality:'performance',viewport:{width:390,height:844}});
 const inspect=()=>page.evaluate(()=>testGame.combatInspect());
 try{
  await page.locator('#deploy').click();await page.waitForFunction(()=>testGame.audio().state==='running'&&testGame.audio().effects.length===4);const blast=await page.evaluate(()=>testGame.testBlast());assert.equal(blast.lastBlastClip,'blast');assert.ok(blast.lastBlastGain>1.5);await page.keyboard.down('w');await step(page,3.4);await page.keyboard.up('w');await step(page,.15);
  let state=await page.evaluate(()=>testGame.combatFixture());assert.ok(state.enemy.clear);assert.equal(state.enemy.sight,false,JSON.stringify(state));const hp=state.playerHp;
  await step(page,2);state=await inspect();assert.equal(state.playerHp,hp);assert.ok(state.enemy.cd<=0,'wall should prevent enemy firing');
  await page.evaluate(()=>testGame.enableEnemyMovement());let maxZ=0,visible=false;
  for(let i=0;i<48;i++){await step(page,.35);state=await inspect();assert.ok(state.enemy.clear,'opponent traversed solid geometry');maxZ=Math.max(maxZ,Math.abs(state.enemy.z+7));if(state.enemy.sight){visible=true;break}}
  assert.ok(visible&&maxZ>2,JSON.stringify(state));assert.ok(state.navigation.builds>0);
  console.log('PASS: real campaign enemy behind building does not shoot through it, moves around solid geometry to clear sight',JSON.stringify(state.enemy));
  await page.evaluate(()=>testGame.damageFromEnemy());assert.ok(Number(await page.locator('#damageDirection').evaluate(e=>e.style.opacity))>.5);
  await step(page,1.2);assert.equal(await page.locator('#damageDirection').evaluate(e=>e.style.opacity),'0');
  state=await page.evaluate(()=>testGame.hitFixture());assert.equal(state.enemy.hit,1);await step(page,.12);state=await inspect();assert.ok(state.enemy.hit>0&&state.enemy.hit<1);
  state=await page.evaluate(()=>testGame.killFixture());assert.equal(state.fallen.length,1);assert.equal(state.fallen[0].registered,false);assert.equal(state.fallen[0].attached,true);assert.match(await page.locator('#hitlabel').textContent(),/ENEMY DOWN/);const cry=await page.evaluate(()=>testGame.audio());assert.ok(cry.cries>0&&cry.lastCryGain>.2);
  await step(page,.35);state=await inspect();assert.ok(Math.abs(state.fallen[0].angle)>.5);await step(page,4.8);state=await inspect();assert.equal(state.fallen.length,1);assert.ok(state.fallen[0].settled&&state.fallen[0].attached&&!state.fallen[0].registered);const frozen=state.fallen[0];await step(page,2);assert.deepEqual((await inspect()).fallen[0],frozen);await page.locator('#pauseBtn').click();await page.locator('#pauseRestart').click();assert.equal((await inspect()).fallen.length,0);
  assert.deepEqual(errors,[]);console.log('PASS: directional damage indicator, non-gory hit reaction, immediate hitbox removal and settled persistent fall and restart cleanup');
 }finally{await page.close()}
}
async function battlefieldSmokeLoot(browser,url){
 const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,riverTown:true,mobile:true,quality:'performance',viewport:{width:844,height:390}});
 const inspect=()=>page.evaluate(()=>testGame.smokeInspect());
 try{
  await page.locator('#deploy').click();let a=await inspect();assert.equal(a.ambient,16);assert.equal(a.grenadeCount,3);const original=a;
  await page.evaluate(()=>testGame.riverView(0,0,-.9,.02));
  if(process.env.IRON_FRONT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'ambient-smoke.png')});
  await page.evaluate(()=>testGame.missionPosition(0,0));await pressTrigger(page);a=await inspect();assert.ok(a.view>=1&&a.ammo===original.ammo-1,JSON.stringify(a));
  if(process.env.IRON_FRONT_SCREENSHOT_DIR){await page.evaluate(()=>testGame.render());await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'weapon-smoke.png')});}
  await step(page,1.1);assert.equal((await inspect()).view,0);
  await page.locator('#grenadeBtn').tap();await step(page,2.30);a=await inspect();assert.ok(a.blast>=6&&a.visible&&a.grenadeCount===2,JSON.stringify(a));
  if(process.env.IRON_FRONT_SCREENSHOT_DIR){await page.evaluate(()=>testGame.render());await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'grenade-smoke.png')});}
  const blastCount=a.blast;await page.locator('#pauseBtn').click();await step(page,2);assert.equal((await inspect()).blast,blastCount);assert.deepEqual((await inspect()).phases,a.phases);await page.locator('#resumeBtn').click();await step(page,6);assert.equal((await inspect()).blast,0);
  await page.evaluate(()=>testGame.lootFixture(0,-5));await step(page,.9);let before=await inspect();assert.equal(before.loot.length,1);assert.equal(before.reserve,original.reserve);
  await page.keyboard.down('w');await step(page,.77);await page.keyboard.up('w');a=await inspect();assert.equal(a.reserve,before.reserve+8);assert.equal(a.grenadeCount,before.grenadeCount+1);assert.equal(a.ammo,before.ammo);assert.ok(a.loot.every(p=>!p.ammo&&!p.frag));assert.match(await page.locator('#toast').textContent(),/SUPPLIES COLLECTED/);
  await step(page,1.5);assert.equal((await inspect()).reserve,a.reserve);assert.equal((await inspect()).grenadeCount,a.grenadeCount);
  // Both supplies full: keep flags available. One collectible resource may be taken later once.
  await page.evaluate(()=>{testGame.lootCapacity(160,6);testGame.lootFixture(0,-7)});await step(page,1);await page.keyboard.down('w');await step(page,.4);await page.keyboard.up('w');a=await inspect();assert.equal(a.reserve,160);assert.equal(a.grenadeCount,6);assert.ok(a.loot[1].ammo&&a.loot[1].frag);
  await page.evaluate(()=>testGame.lootCapacity(158,5));await step(page,.15);a=await inspect();assert.equal(a.reserve,160);assert.equal(a.grenadeCount,6);assert.ok(!a.loot[1].ammo&&!a.loot[1].frag);
  a=await page.evaluate(()=>testGame.debugSmokeBurst());assert.equal(a.active,26);await page.locator('#pauseBtn').click();await page.locator('#pauseRestart').click();a=await inspect();assert.equal(a.loot.length,0);assert.equal(a.active,0);assert.equal(a.ambient,16);assert.equal(a.reserve,80);assert.equal(a.grenadeCount,3);
  assert.deepEqual(errors,[]);console.log('PASS: campaign Performance muzzle smoke, real grenade cloud/decay, pause freeze, ambient plumes, actual walking loot, cap, no double collection and restart cleanup');
 }finally{await page.close()}
}
async function audioUnlock(browser,url){
 let g=await newGame(browser,url,'blocked',{quality:'performance',mobile:true,viewport:{width:390,height:844}});
 try{
  const p=g.page, audio=()=>p.evaluate(()=>testGame.audio());
  const original=await snap(p);await p.locator('#openArm').click();await p.locator('#unlockAllBtn').click();
  let s=await snap(p);assert.equal(s.save.unlocked.length,15);assert.equal(s.save.credits,original.save.credits);assert.equal(s.save.selected,original.save.selected);assert.equal(await p.locator('#unlockAllBtn').isDisabled(),true);
  assert.equal(await p.getByRole('button',{name:'EQUIP',exact:true}).count(),14);
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('iron-front-v06-progress')).unlocked),s.save.unlocked);
  await p.locator('#sfxVolume').fill('45');assert.equal((await audio()).volume,.45);assert.equal(await p.locator('#sfxVolumeText').textContent(),'45%');
  await p.reload();await p.waitForFunction(()=>!!window.testGame&&!document.getElementById('deploy').disabled);
  assert.equal((await snap(p)).save.unlocked.length,15);assert.equal((await audio()).volume,.45);
  await p.locator('#deploy').click();await p.waitForFunction(()=>testGame.audio().state==='running'&&testGame.audio().decoded.length===6,undefined,{timeout:15000});
  await p.evaluate(()=>testGame.arrange());await pressTrigger(p);let a=await audio();assert.equal(a.local,1);assert.equal(a.lastFamily,'rifle');assert.ok(a.lastClip.startsWith('rifle-'));assert.equal((await snap(p)).ammo,7);
  await pressTrigger(p);const b=await audio();assert.equal(b.local,2);assert.notEqual(b.lastClip,a.lastClip);
  await p.evaluate(()=>testGame.fixtureEquip('thompson'));await pressTrigger(p);a=await audio();assert.equal(a.lastFamily,'smg');assert.equal((await snap(p)).ammo,29);
  await p.evaluate(()=>testGame.fixtureEquip('mg42'));await pressTrigger(p);a=await audio();assert.equal(a.lastFamily,'heavy');assert.equal((await snap(p)).ammo,74);assert.ok(a.sample>=4&&a.fallback===0&&a.active<=18,JSON.stringify(a));
  // Unlocks accessible in combat armoury; muting does not alter game firing.
  await p.locator('#armBtn').click();assert.equal(await p.locator('#unlockAllBtn').isDisabled(),true);await p.locator('#sfxVolume').fill('0');await p.locator('#closeArm').click();const prior=(await audio()).local;let n=(await snap(p)).ammo;await pressTrigger(p);assert.equal((await snap(p)).ammo,n-1);assert.equal((await audio()).local,prior);
  assert.deepEqual(g.errors,[]);console.log('PASS: all 15 free unlocks, preserved points/loadout, persisted on reload, touch armoury, volume/mute; six real WAVs decoded, rifle/SMG/heavy samples played with alternating variants and unchanged ammunition');
 }finally{await g.page.close()}
 g=await newGame(browser,url,'blocked',{audioFailure:true});try{
  await g.page.locator('#deploy').click();await g.page.waitForFunction(()=>testGame.audio().state==='running');
  await g.page.evaluate(()=>testGame.arrange());await pressTrigger(g.page);const a=await g.page.evaluate(()=>testGame.audio());assert.equal(a.fallback,1);assert.equal((await snap(g.page)).ammo,7);assert.deepEqual(g.errors,[]);console.log('PASS: blocked audio samples retain playable firing with cached fallback sound');
 }finally{await g.page.close()}
}
async function landscapeDisplay(browser,url){
  // Real native fullscreen enter/exit on a supported browser.
  const desktop=await newGame(browser,url,'blocked',{campaign:true,quality:'performance'});
  try{
    const p=desktop.page;
    await p.locator('#displayBtn').click();
    await p.waitForFunction(()=>testGame.display().full);
    assert.equal(await p.locator('#displayBtn').textContent(),'EXIT FULL SCREEN');
    await p.locator('#displayBtn').click();
    await p.waitForFunction(()=>!testGame.display().full&&!testGame.display().requested);
    assert.deepEqual(desktop.errors,[]);
    console.log('PASS: real document fullscreen enter/exit on Chromium');
  }finally{await desktop.page.close()}
  // Emulate iPhone Safari's unsupported/denied fullscreen, then rotate manually.
  const mobile=await newGame(browser,url,'blocked',{campaign:true,mobile:true,quality:'balanced',viewport:{width:390,height:844}});
  try{
    const p=mobile.page;
    await p.evaluate(()=>{Object.defineProperty(document.documentElement,'requestFullscreen',{value:undefined,configurable:true});Object.defineProperty(document.documentElement,'webkitRequestFullscreen',{value:undefined,configurable:true});});
    const before=await snap(p);
    await p.locator('#displayBtn').click();
    assert.match(await p.locator('#displayHomeStatus').textContent(),/Rotate your phone sideways/);
    assert.match(await p.locator('#displayHomeStatus').textContent(),/Add to Home Screen/);
    await p.locator('#deploy').click();
    await p.evaluate(()=>testGame.arrange());await step(p,.10);
    const playBefore=await snap(p);
    await p.setViewportSize({width:844,height:390});await p.waitForFunction(()=>testGame.display().aspect>2);
    const d=await p.evaluate(()=>testGame.display());
    assert.deepEqual(d.game,[844,390]);assert.deepEqual(d.cssCanvas,[844,390]);assert.ok(Math.abs(d.canvas[0]/d.canvas[1]-844/390)<.02);
    const bounds=await p.evaluate(()=>Object.fromEntries(['pauseBtn','armBtn','displayHudBtn','stick','sprintBtn','fireBtn','adsBtn','reloadBtn','swapBtn','grenadeBtn','bottomHud'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [id,{x:r.x,y:r.y,w:r.width,h:r.height}]})));
    const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
    for(const [id,b] of Object.entries(bounds)){assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=844.1&&b.y+b.h<=390.1,id+JSON.stringify(b));}
    for(const [id,b] of Object.entries(bounds))if(id!=='bottomHud')assert.ok(!overlap(b,bounds.bottomHud),'HUD overlap '+id);
    assert.ok(!overlap(bounds.stick,bounds.sprintBtn));
    assert.ok(!overlap(bounds.fireBtn,bounds.adsBtn));
    const hit=await p.evaluate(()=>['fireBtn','adsBtn','reloadBtn','swapBtn','grenadeBtn','sprintBtn','pauseBtn','armBtn','displayHudBtn'].every(id=>{const b=document.getElementById(id),r=b.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b}));
    assert.ok(hit,'all landscape actions must receive touch/click');
    assert.equal((await snap(p)).ammo,playBefore.ammo);assert.deepEqual((await snap(p)).save,before.save);
    if(process.env.IRON_FRONT_SCREENSHOT_DIR){await p.evaluate(()=>testGame.render());await p.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'landscape-game.png')});}
    await p.locator('#pauseBtn').click();assert.match(await p.locator('#displayPauseStatus').textContent(),/Landscape ready/);
    await p.locator('#displayPauseBtn').click();assert.equal((await p.evaluate(()=>testGame.display())).requested,false);
    await p.locator('#resumeBtn').click();await p.setViewportSize({width:390,height:844});
    await p.waitForFunction(()=>testGame.display().aspect<1);assert.deepEqual((await p.evaluate(()=>testGame.display())).cssCanvas,[390,844]);
    assert.equal((await snap(p)).ammo,playBefore.ammo);assert.deepEqual((await snap(p)).save,before.save);
    assert.deepEqual(mobile.errors,[]);
    console.log('PASS: unsupported fullscreen guidance, portrait↔landscape full viewport, safe non-overlapping touch controls, pause/resume, ammo and saves');
  }finally{await mobile.page.close()}
}
async function gameplayControls(browser,url){
 const {page,errors}=await newGame(browser,url,'blocked',{mobile:true,quality:'balanced',viewport:{width:390,height:844}});
 const input=()=>page.evaluate(()=>testGame.controls());
 const box=async id=>{const b=await page.locator('#'+id).boundingBox();assert.ok(b,id);return {x:b.x+b.width/2,y:b.y+b.height/2}};
 const cdp=await page.context().newCDPSession(page);
 const touch=async(type,points=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 const point=(id,p)=>({id,x:p.x,y:p.y,radiusX:4,radiusY:4});
 try{
  await page.locator('#deploy').click();await page.evaluate(()=>testGame.arrange());await step(page,.12);
  const fire=await box('fireBtn'),ads=await box('adsBtn'),stick=await box('stick');
  // A complete tap between simulation frames must still fire exactly once.
  await touch('touchStart',[point(1,fire)]);await touch('touchEnd');assert.equal((await snap(page)).ammo,8);await step(page,.04);assert.equal((await snap(page)).ammo,7);await step(page,.3);assert.equal((await snap(page)).ammo,7);
  await touch('touchStart',[point(1,ads)]);await touch('touchEnd');await step(page,.4);assert.equal((await input()).ads,true,'neutral controller must not cancel touch ADS');
  // Fire+drag is one thumb; left thumb can keep moving at the same time.
  const yaw=(await snap(page)).player.yaw;
  await touch('touchStart',[point(1,stick)]);await touch('touchMove',[point(1,{x:stick.x,y:stick.y-40})]);
  await touch('touchStart',[point(1,{x:stick.x,y:stick.y-40}),point(2,fire)]);
  await touch('touchMove',[point(1,{x:stick.x,y:stick.y-40}),point(2,{x:fire.x-25,y:fire.y})]);
  await step(page,.24);let st=await snap(page);assert.ok(st.player.z<-.25);assert.ok(Math.abs(st.player.yaw-yaw)>.015);assert.equal(st.ammo,6);
  await touch('touchCancel');await step(page,.05);assert.equal((await input()).my,0);assert.equal((await input()).queued,-1);console.log('PASS: actual touch tap between frames, independent ADS, multi-touch movement + fire-drag aim, cancellation');
  // Neutral gamepad and touch coexist; disconnect clears controller-held ADS.
  await touch('touchStart',[point(1,ads)]);await touch('touchEnd');await step(page,.05);assert.equal((await input()).ads,false);
  await setPad(page,neutral,[6]);await step(page,.05);assert.equal((await input()).ads,true);
  await page.evaluate(()=>connectPad(false));await step(page,.04);assert.equal((await input()).ads,false);
  const stopped=(await snap(page)).player.z;await page.keyboard.down('w');await step(page,.15);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));assert.equal((await snap(page)).paused,true);
  await page.keyboard.up('w');await page.locator('#resumeBtn').click();let resumed=await snap(page);await step(page,.2);assert.equal((await snap(page)).player.z,resumed.player.z);assert.ok(resumed.player.z<stopped);
  await page.evaluate(()=>connectPad(true));await step(page,.04);
  await setPad(page,neutral,[9]);await step(page,.04);assert.equal((await snap(page)).paused,true);await step(page,.2);assert.equal((await snap(page)).paused,true);
  await setPad(page,neutral);await step(page,.04);await setPad(page,neutral,[9]);await step(page,.04);assert.equal((await snap(page)).paused,false);
  await setPad(page,neutral);await step(page,.04);
  // Settings and pause panel are real interactive DOM controls.
  await page.locator('#pauseBtn').click();await page.locator('#aimSensitivity').fill('150');await page.locator('#toggleAds').uncheck();
  await page.locator('#resumeBtn').click();assert.equal((await input()).settings.sensitivity,150);
  await touch('touchStart',[point(1,ads)]);await step(page,.1);assert.equal((await input()).ads,true);await touch('touchEnd');await step(page,.05);assert.equal((await input()).ads,false);
  const initial=(await input()).ratio;const low=await page.evaluate(()=>testGame.simulateSlowFrames());assert.ok(low.ratio<initial&&low.ratio>=.65);
  await page.setViewportSize({width:844,height:390});await step(page,.05);assert.equal((await input()).my,0);assert.ok(await page.locator('#fireBtn').isVisible());assert.ok(await page.locator('#sprintBtn').isVisible());
  // Swap cannot refill ammo, and single-weapon swap cannot reset a magazine.
  const ammo=(await snap(page)).ammo;await page.keyboard.press('q');assert.equal((await snap(page)).ammo,ammo);
  // Open the existing armoury and unlock/equip, then return to the previous weapon.
  await page.locator('#armBtn').click();await page.locator('#unlockAllBtn').click();await page.locator('#closeArm').click();
  await page.keyboard.press('q');assert.equal((await snap(page)).ammo,30);
  await page.locator('#armBtn').click();await page.locator('.weaponItem').filter({hasText:'M1 Garand'}).getByRole('button',{name:'EQUIP'}).click();await page.locator('#closeArm').click();assert.equal((await snap(page)).ammo,ammo);
  await page.keyboard.press('r');await step(page,.3);assert.equal(await page.locator('#reloadProgress').isVisible(),true);
  await page.locator('#pauseBtn').click();const time=(await snap(page)).gameTime;await step(page,1);assert.equal((await snap(page)).gameTime,time);
  await page.locator('#resumeBtn').click();await step(page,1.6);assert.equal((await snap(page)).ammo,8);
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!window.testGame&&!document.getElementById('deploy').disabled);
  assert.equal((await input()).settings.sensitivity,150);assert.equal((await input()).settings.adsToggle,false);
  assert.deepEqual(errors,[]);console.log('PASS: controller disconnect and menu edge, blur/pause clearing, persistent sensitivity and ADS settings, adaptive pixel ratio and landscape, swap ammo retention, reload pause/resume');
 }finally{await cdp.detach();await page.close()}
}
async function campaignWeapons(browser,url){
 const {page,errors}=await newGame(browser,url,'blocked',{campaign:true,quality:'balanced',mobile:true,viewport:{width:390,height:844}});
 const inspect=()=>page.evaluate(()=>testGame.inspectView());
 try{
  await page.locator('#deploy').click();await step(page,.1);
  const ids=['garand','thompson','kar98','sten','mosin','mp40','arisaka','carcano','bren','ppsh','beretta','type100','bar','stg44','mg42'];
  const types=new Set(),loads=new Set();
  for(const id of ids){
   await page.evaluate(id=>testGame.fixtureEquip(id),id);let v=await inspect();
   assert.equal(v.weapon,id);assert.ok(v.campaign&&v.overlay&&v.triangles>1000&&v.triangles<22000&&v.meshes<=16&&v.muzzle.every(Number.isFinite),JSON.stringify(v));
   types.add(v.profile);loads.add(v.load);
   if(['garand','thompson','bren','mg42'].includes(id)){await page.evaluate(()=>testGame.render());if(process.env.IRON_FRONT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'campaign-weapon-'+id+'.png')});}
  }
  assert.equal(types.size,4);assert.ok(loads.size>=5);console.log('PASS: all 15 Normandy campaign view rigs, 4 original silhouette families and 6 reload prop layouts, bounded geometry');
  await page.evaluate(()=>testGame.fixtureEquip('thompson'));const initial=await inspect();await setPad(page,neutral,[6]);await step(page,.4);assert.ok((await inspect()).ads>.95);
  await setPad(page,neutral,[6,7]);await step(page,.04);let v=await inspect();assert.equal(v.ammo,initial.ammo-1);assert.ok(v.flash&&v.halo);await setPad(page,neutral);await step(page,.35);
  await page.keyboard.press('r');await step(page,.9);v=await inspect();assert.ok(v.feedTravel>.6&&v.gesture>.6&&v.ammo===initial.ammo-1,JSON.stringify(v));
  await step(page,1.4);v=await inspect();assert.equal(v.ammo,initial.ammo);assert.equal(v.reserve,initial.reserve-1);assert.equal(v.feedTravel,0);
  await page.keyboard.down('Shift');await page.keyboard.down('w');await step(page,.4);v=await inspect();assert.ok(v.runBlend>.9,JSON.stringify(v));await page.keyboard.up('w');await page.keyboard.up('Shift');await step(page,.4);assert.ok((await inspect()).runBlend<.1);
  const high=await inspect();await page.evaluate(()=>{testGame.selectQuality('performance');testGame.fixtureEquip('thompson')});v=await inspect();assert.ok(v.triangles<high.triangles);await setPad(page,neutral,[7]);await step(page,.04);v=await inspect();assert.ok(v.flash&&!v.halo&&v.smoke===0);assert.deepEqual(errors,[]);
  console.log('PASS: actual campaign aim, flash/halo, staged reload prop with unchanged ammo, sprint transition, lower Performance geometry and effects');
 }finally{await page.close()}
}
async function firstPerson(browser,url){
 const {page,errors}=await newGame(browser,url,'blocked',{quality:'balanced',viewport:{width:1170,height:780}});
 const inspect=()=>page.evaluate(()=>testGame.inspectView());const capture=async name=>{await page.evaluate(()=>testGame.render());if(process.env.IRON_FRONT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,name+'.png')});};
 try{
  await page.locator('#deploy').click();await page.evaluate(()=>testGame.arrange());await step(page,.16);
  let v=await inspect();assert.ok(v.present&&v.overlay&&v.triangles>1000&&v.meshes<=12&&v.muzzle.every(Number.isFinite),JSON.stringify(v));const budget=v.triangles;await capture('view-hip');
  await setPad(page,neutral,[6]);await step(page,.45);v=await inspect();assert.ok(v.ads>.98&&Math.abs(v.x)<.01,JSON.stringify(v));await capture('view-ads');
  await setPad(page,neutral,[6,7]);await step(page,.04);v=await inspect();assert.equal(v.ammo,7);assert.equal(v.flash,true);assert.equal(v.smoke,1);await capture('view-flash');
  await setPad(page,neutral);await step(page,.42);v=await inspect();assert.ok(!v.flash&&!v.smoke);await page.keyboard.press('r');await step(page,.72);v=await inspect();assert.ok(v.gesture>.85&&v.ammo===7&&v.reserve===80,JSON.stringify(v));await capture('view-reload');
  await step(page,1.1);v=await inspect();assert.equal(v.ammo,8);assert.equal(v.reserve,79);assert.equal(v.gesture,0);
  await page.setViewportSize({width:390,height:844});await step(page,.2);await capture('view-portrait');
  await page.evaluate(()=>testGame.fixtureEquip('thompson'));assert.equal((await inspect()).present,false);await page.evaluate(()=>testGame.fixtureEquip('garand'));assert.ok((await inspect()).present);assert.deepEqual(errors,[]);console.log('PASS: first-person overlay, ADS, flash/smoke decay, reload timing/ammo, portrait, legacy swap',budget,'triangles');
  await page.evaluate(()=>{testGame.selectQuality('performance');testGame.fixtureEquip('garand')});v=await inspect();assert.ok(v.triangles<budget,JSON.stringify(v));/* A viewport resize deliberately invalidates held controller state. Allow pending resize events and a neutral frame before a new trigger press. */await page.waitForTimeout(250);await setPad(page,neutral);await step(page,.08);await setPad(page,neutral,[7]);await step(page,.04);v=await inspect();assert.equal(v.flash,true);assert.equal(v.smoke,0);console.log('PASS: Performance-mode view rig',v.triangles,'triangles, smoke disabled');
 }finally{await page.close()}
 const touch=await newGame(browser,url,'blocked',{quality:'balanced',mobile:true,viewport:{width:390,height:844}});try{
  await touch.page.locator('#deploy').click();await touch.page.evaluate(()=>testGame.render());
  assert.equal(await touch.page.locator('#touch').isVisible(),true);
  assert.equal((await touch.page.evaluate(()=>testGame.inspectView())).present,true);
  if(process.env.IRON_FRONT_SCREENSHOT_DIR)await touch.page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'view-mobile-touch.png')});
  assert.deepEqual(touch.errors,[]);console.log('PASS: touch-mode portrait overlay and visible mobile controls');
 }finally{await touch.page.close()}
}
async function visuals(browser,url){const {page,errors}=await newGame(browser,url,'blocked',{quality:'balanced',viewport:{width:1170,height:780}});const consoleErrors=[];page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|texture/.test(m.text().toLowerCase()))consoleErrors.push(m.text())});try{
  await page.locator('#deploy').click();await page.waitForFunction(()=>{const v=testGame.inspectVillage();return v.textures.length===8&&v.textures.every(t=>t[1])},undefined,{timeout:30000});await page.evaluate(()=>testGame.view(0,0,0,0));let v=await page.evaluate(()=>testGame.inspectVillage());
  assert.ok(v.layout.buildings>=12&&v.layout.hedgerowInstances>100&&v.layout.colliders>20,JSON.stringify(v.layout));assert.ok(v.spawnClear&&v.roadClear&&v.buildingSolid&&v.wallHit&&v.safe&&v.actorSpawnsClear,JSON.stringify(v));assert.ok(v.shadows);console.log('PASS: Normandy layout, all 8 textures, open road, solid buildings, blocker raycasts, 64 safe spawns',JSON.stringify(v));
  if(process.env.IRON_FRONT_SCREENSHOT_DIR){await page.waitForTimeout(300);await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'normandy-spawn.png')});await page.evaluate(()=>testGame.view(0,0,.025,0));await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'normandy-spawn-turned.png')});await page.evaluate(()=>testGame.view(0,-24,.52,0));await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'normandy-crossroads.png')});await page.setViewportSize({width:390,height:844});await page.evaluate(()=>testGame.view(0,0,0,0));await page.waitForTimeout(300);await page.screenshot({path:path.join(process.env.IRON_FRONT_SCREENSHOT_DIR,'normandy-portrait.png')});}
  await page.evaluate(()=>testGame.selectQuality('performance'));v=await page.evaluate(()=>testGame.inspectVillage());assert.equal(v.shadows,false);await page.evaluate(()=>testGame.selectQuality('quality'));assert.equal((await page.evaluate(()=>testGame.inspectVillage())).shadows,true);assert.deepEqual(errors,[]);assert.deepEqual(consoleErrors,[]);console.log('PASS: scalable static shadows and no shader/page errors');
}finally{await page.close();}}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-zygote']});const url=`http://127.0.0.1:${server.address().port}${prefix}`;if(process.env.IRON_FRONT_UNIFORM29_ONLY)await uniform29(browser,url);else if(process.env.IRON_FRONT_GRAPHICS28_ONLY)await graphics28(browser,url);else if(process.env.IRON_FRONT_GRAPHICS_IMPORT_ONLY)await graphicsImport(browser,url);else if(process.env.IRON_FRONT_DESTRUCTION_ONLY)await campaignDestruction(browser,url);else if(process.env.IRON_FRONT_BATTLEFIELD_ONLY)await battlefieldSmokeLoot(browser,url);else if(process.env.IRON_FRONT_COVER_ONLY)await campaignCoverStances(browser,url);else if(process.env.IRON_FRONT_RIVER_ONLY)await riverTownMap(browser,url);else if(process.env.IRON_FRONT_MOTION_ONLY)await campaignEnemyMotion(browser,url);else if(process.env.IRON_FRONT_SQUAD_ONLY)await campaignSquad(browser,url);else if(process.env.IRON_FRONT_DISPLAY_ONLY)await landscapeDisplay(browser,url);else if(process.env.IRON_FRONT_ENEMY_ONLY)await campaignEnemyGraphics(browser,url);else if(process.env.IRON_FRONT_WEAPON_ONLY)await campaignWeapons(browser,url);else if(process.env.IRON_FRONT_NORMANDY_GATE){await campaignWeapons(browser,url);await campaignCombat(browser,url);await campaignPlay(browser,url);await gameplayControls(browser,url);await audioUnlock(browser,url);await firstPerson(browser,url)}else if(process.env.IRON_FRONT_COMBAT_ONLY)await campaignCombat(browser,url);else if(process.env.IRON_FRONT_CONTROLS_ONLY)await gameplayControls(browser,url);else if(process.env.IRON_FRONT_CAMPAIGN_ONLY)await campaignPlay(browser,url);else if(process.env.IRON_FRONT_AUDIO_ONLY)await audioUnlock(browser,url);else if(process.env.IRON_FRONT_VIEW_ONLY)await firstPerson(browser,url);else if(process.env.IRON_FRONT_VISUAL_ONLY)await visuals(browser,url);else if(process.env.IRON_FRONT_PERIOD_ONLY){await periodModels(browser,url);await periodFallback(browser,url)}else{if(!process.env.IRON_FRONT_MODEL_ONLY){await survival(browser,url);await periodModels(browser,url);await periodFallback(browser,url)}await models(browser,url);}}finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
