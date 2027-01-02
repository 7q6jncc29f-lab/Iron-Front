// IRON FRONT: original v0.7 playable code, modularized; no claims of AAA visuals.

'use strict';
import * as THREE from 'three';
import { stickVector, readControlSettings, resolutionCap, adjustResolution } from './controls.js?v=1d1';
import { MISSION, missionDefinition, DIFFICULTIES, createCampaign, missionForces, squadRoster, missionObjective, objectiveDistance, stepCampaign, loadCampaignResults, saveCampaignResult, durationLabel } from './campaign.js?v=1d20';
import { createNavigation } from './navigation.js?v=1d2';
import { primeAudio, fireSound, blastSound, defeatCry, getVolume, setVolume, inspectAudio } from './audio.js?v=1d11';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { buildNormandy, normandyBlocked, findNormandySpawn, ditchAt, ditchHeight, ditchNavBlocked, ditchApproach } from './normandy.js?v=1d29';
import { createRifleView, poseRifleView, flashRifleView, disposeRifleView, createCampaignWeaponView, poseCampaignWeaponView, flashCampaignWeaponView, battleSmokeTexture } from './viewmodel.js?v=1d29';
import { createNormandyInfantry, poseNormandyInfantry, poseCampaignInfantryFall, disposeNormandyInfantry } from './infantry.js?v=1d29';
const $=id=>document.getElementById(id), TAU=Math.PI*2, PI=Math.PI;
const isTouch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints>0;
const controlSettings=readControlSettings({getItem:k=>localStorage.getItem(k)});
let resolutionState={ratio:1,slow:0,fast:0},fpsCount=0,fpsElapsed=0,needsFrame=true;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), rand=(a,b)=>a+Math.random()*(b-a), randi=(a,b)=>Math.floor(rand(a,b+1));
const choose=arr=>arr[Math.floor(Math.random()*arr.length)];
let graphicsMode='balanced';
try{graphicsMode=localStorage.getItem('iron-front-quality')||'balanced'}catch(_){}
const qualityModes=['balanced','performance','quality'];
if(!qualityModes.includes(graphicsMode))graphicsMode='balanced';
function chooseQuality(){const i=qualityModes.indexOf(graphicsMode);graphicsMode=qualityModes[(i+1)%3];try{localStorage.setItem('iron-front-quality',graphicsMode)}catch(_){};updateQuality();}
function currentCap(){const el=$('game');return resolutionCap(graphicsMode,el.clientWidth||innerWidth,el.clientHeight||innerHeight,devicePixelRatio,isTouch)}
function applyResolution(ratio){if(!renderer)return;const el=$('game'),w=Math.max(1,el.clientWidth||innerWidth),h=Math.max(1,el.clientHeight||innerHeight);renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();needsFrame=true}
function resetResolution(){resolutionState={ratio:currentCap(),slow:0,fast:0};fpsCount=fpsElapsed=0;applyResolution(resolutionState.ratio)}
function updateQuality(){const btn=$('qualityBtn');if(btn)btn.textContent='GRAPHICS: '+graphicsMode.toUpperCase();if(renderer){resetResolution();if(sun)configureTheatreLighting()}}
function measureFrame(elapsed){if(!isTouch||!controlSettings.adaptive||elapsed<=0||elapsed>250)return;fpsCount++;fpsElapsed+=elapsed;if(fpsElapsed<2000)return;
 const next=adjustResolution(resolutionState,fpsCount*1000/fpsElapsed,currentCap());fpsCount=fpsElapsed=0;
 if(next.ratio!==resolutionState.ratio)applyResolution(next.ratio);resolutionState=next;
}

import { THEATRES, WEAPONS } from './config.js?v=1d29';
// Imported third-party rig and animations, from a CC BY 4.0 credited source.
// Source: https://github.com/cktang88/3d-fps - modified BAMEN soldier (see README).
// The game remains playable with existing generated hitboxes when the model cannot download.
const SOLDIER_MODEL_URL='https://raw.githubusercontent.com/cktang88/3d-fps/main/public/assets/models/characters/soldier.glb';
let soldierTemplate=null, soldierClips=[], soldierFit=null, soldierModelState='LOADING SOLDIER MODEL',legacyStarted=false,normandyModelState='NORMANDY INFANTRY READY';
const mixers=new Set();
const SOLDIER_MODEL_TIMEOUT_MS=10000;
function setSoldierStatus(status){
  soldierModelState=status;
  const banner=$('modelStatus');if(banner&&theatre!=='normandy')banner.textContent=status;
}
function usableSoldierModel(root){
  if(!root)return false;
  let hasMesh=false;root.traverse(o=>{if(o.isMesh&&o.geometry?.attributes?.position?.count>0)hasMesh=true});
  if(!hasMesh)return false;
  root.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(root,true),size=bounds.getSize(new THREE.Vector3());
  return !bounds.isEmpty()&&[size.x,size.y,size.z].every(Number.isFinite)&&size.y>=.001;
}
function standingClips(clips){
  // Exact standing clip names prevent accidentally selecting aim_crouch_walk.
  const select=names=>names.map(name=>clips.find(c=>c.name.toLowerCase()===name)).find(Boolean);
  return {idle:select(['idle','ready_idle','aim_idle']),walk:select(['walk','ready_walk','aim_walk','mocap_walk_f@1.1733'])};
}
function fitSoldierModel(template,clips){
  // Measure the posed skinned geometry, not a cached unanimated bounding box.
  // Fit once per downloaded rig: cloning soldiers uses the same calibrated wrapper.
  const probe=cloneSkeleton(template),preferred=standingClips(clips);
  const mixer=new THREE.AnimationMixer(probe);
  const pose=preferred.idle||preferred.walk;
  if(pose){mixer.clipAction(pose).play();mixer.update(0)}
  probe.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(probe,true),size=bounds.getSize(new THREE.Vector3());
  if(bounds.isEmpty()||!Number.isFinite(size.y)||size.y<.001)throw new Error('Invalid posed soldier dimensions');
  // Sample both standing animation cycles once so the tallest animated pose, not just
  // its first frame, fits the normal soldier's existing hitbox envelope.
  let maxHeight=size.y;
  for(const clip of new Set([preferred.idle,preferred.walk].filter(Boolean))){
    mixer.stopAllAction();mixer.clipAction(clip).reset().play();
    for(const fraction of [0,.2,.4,.6,.8]){
      mixer.setTime(clip.duration*fraction);probe.updateMatrixWorld(true);
      const height=new THREE.Box3().setFromObject(probe,true).getSize(new THREE.Vector3()).y;
      if(!Number.isFinite(height)||height<.001)throw new Error('Invalid animated soldier dimensions');
      maxHeight=Math.max(maxHeight,height);
    }
  }
  const scale=2.18/maxHeight,center=bounds.getCenter(new THREE.Vector3());
  mixer.stopAllAction();mixer.uncacheRoot(probe);
  return {scale,offset:new THREE.Vector3(-center.x*scale,-bounds.min.y*scale,-center.z*scale),...preferred};
}
function setSoldierAnimation(actor,moving){
  if(!actor.actions)return;
  const next=moving?(actor.actions.walk||actor.actions.idle):(actor.actions.idle||actor.actions.walk);
  if(!next||next===actor.activeAction)return;
  if(actor.activeAction)actor.activeAction.fadeOut(.16);
  next.reset().fadeIn(.16).play();actor.activeAction=next;
}
function loadSoldierModel(){
  if(legacyStarted)return;legacyStarted=true;
  let settled=false;
  const timeout=setTimeout(()=>fail(new Error('Optional model loading timed out')),SOLDIER_MODEL_TIMEOUT_MS);
  function fail(error){
    if(settled)return;settled=true;clearTimeout(timeout);
    console.warn('GLB not available, keeping playable fallback:',error);
    setSoldierStatus('3D MODEL UNAVAILABLE · FALLBACK ACTIVE');
  }
  try{
    const loader=new GLTFLoader();
    loader.load(SOLDIER_MODEL_URL,(gltf)=>{
      // A slow optional download must never replace fallback soldiers mid-run after timeout.
      if(settled)return;
      try{
        if(!usableSoldierModel(gltf?.scene))throw new Error('No usable soldier mesh in GLB');
        soldierClips=gltf.animations||[];soldierFit=fitSoldierModel(gltf.scene,soldierClips);soldierTemplate=gltf.scene;
        settled=true;clearTimeout(timeout);setSoldierStatus('RIGGED 3D SOLDIER READY');
        for(const a of [...enemies,...friends])replaceSoldierBody(a);
      }catch(error){fail(error)}
    },undefined,fail);
  }catch(error){fail(error)}
}
function replaceSoldierBody(a){
  if(!soldierTemplate||!soldierFit||a.dead||a.importedBody||a.normandySoldier)return;
  let root,wrapper,mixer,actions;const hidden=[];
  try{
    root=cloneSkeleton(soldierTemplate);
    wrapper=new THREE.Group();wrapper.add(root);wrapper.scale.setScalar(soldierFit.scale);wrapper.position.copy(soldierFit.offset);
    // Collect only existing procedural meshes; their raycast hitboxes remain active.
    a.mesh.traverse(o=>{if(o.isMesh&&o.material&&!Array.isArray(o.material)){
      const original=o.material,material=original.clone();material.colorWrite=false;material.depthWrite=false;
      hidden.push({mesh:o,original,material});
    }});
    if(soldierFit.idle||soldierFit.walk){
      mixer=new THREE.AnimationMixer(root);
      actions={idle:soldierFit.idle?mixer.clipAction(soldierFit.idle):null,walk:soldierFit.walk?mixer.clipAction(soldierFit.walk):null};
      (actions.idle||actions.walk).play();mixer.update(0);
    }
    a.mesh.add(wrapper);a.importedBody=wrapper;
    for(const h of hidden)h.mesh.material=h.material;
    a.hiddenMaterials=hidden;
    if(mixer){a.mixer=mixer;a.actions=actions;a.activeAction=actions.idle||actions.walk;mixers.add(mixer)}
  }catch(error){
    // A failed conversion leaves the original visible, raycastable fallback untouched.
    for(const h of hidden){h.mesh.material=h.original;h.material.dispose()}
    if(mixer){mixer.stopAllAction();mixers.delete(mixer);mixer.uncacheRoot(root)}
    if(wrapper?.parent)wrapper.parent.remove(wrapper);
    a.importedBody=null;a.mixer=null;a.actions=null;a.activeAction=null;a.hiddenMaterials=[];
    soldierTemplate=null;soldierClips=[];soldierFit=null;
    console.warn('Soldier conversion failed, keeping fallback:',error);
    setSoldierStatus('3D MODEL UNAVAILABLE · FALLBACK ACTIVE');
  }
}

const SAVE_KEY='iron-front-v06-progress';
function loadSave(){try {const s=JSON.parse(localStorage.getItem(SAVE_KEY)||'{}');return {credits:Math.max(0,Number(s.credits)||0),kills:Math.max(0,Number(s.kills)||0),best:Math.max(0,Number(s.best)||0),unlocked:Array.isArray(s.unlocked)?[...new Set(['garand',...s.unlocked])]:['garand'],selected:WEAPONS.some(w=>w.id===s.selected)?s.selected:'garand'};}catch(e){return {credits:0,kills:0,best:0,unlocked:['garand'],selected:'garand'};}}
const save=loadSave();const persist=()=>{try{localStorage.setItem(SAVE_KEY,JSON.stringify(save));}catch(e){}};
let theatre='normandy', gameRunning=false, paused=false, isDead=false, armFromGame=false, round=0, killsThisRun=0, gameTime=0, nextWaveAt=0, pendingSpawns=0, spawnTimer=0, waveStarted=0, lastFrame=performance.now(), dt=0, shotAt=0, reloadDone=0, grenadeCount=3, fireHeld=false, adsHeld=false, gunBob=0, weaponKick=0, damageOpacity=0, flashOpacity=0, statusUntil=0, statusText='', announUntil=0, announText='', announSub='';
let selectedMode='campaign',activeMode='campaign',difficulty='standard',campaign=null,campaignMarker=null,runSerial=0,pausedBeforeArm=false;
let selectedMission='river-town';
try{if(localStorage.getItem('iron-front-selected-mission')==='crossroads')selectedMission='crossroads'}catch(_){}
let campaignResults=loadCampaignResults(undefined,selectedMission);
const riverTown=()=>activeMode==='campaign'&&selectedMission==='river-town';
const availableWeapons=()=>WEAPONS.filter(w=>!w.riverOnly||((gameRunning?activeMode:selectedMode)==='campaign'&&selectedMission==='river-town'));
let campaignNav=null,npcSurfaceCover=[],fallen=[],damageBearing=null,damageBearingUntil=0;
const npcRay=new THREE.Raycaster(),npcStart=new THREE.Vector3(),npcEnd=new THREE.Vector3(),npcDir=new THREE.Vector3();
let rocketAt=0;let autoReloadAt=0;const runAmmo=new Map();
let gun=WEAPONS.find(w=>w.id===save.selected)||WEAPONS[0], ammo=gun.mag,reserve=gun.stock;
let player={x:0,z:0,yaw:0,pitch:0,hp:100,speed:0,step:0,invuln:0,stance:"stand",eye:1.77,groundY:0};
let enemies=[],friends=[],tanks=[],planes=[],shots=[],effects=[],shootables=[],blockers=[],obstacles=[],worldMeshes=[];
let scene,camera,renderer,clock,hemi,sun,ground,viewGun,viewRig,viewScene,viewCamera,worldRoot,raycaster=new THREE.Raycaster(),scratch=new THREE.Vector3(),sampleMat=new THREE.Matrix4(),textureGround;
const MOBILE_MAX=isTouch?1.45:1.9;
const mats=new Map(),geoms=new Map();
function material(color, rough=0.95, metal=0){const key=[color,rough,metal].join(':');if(!mats.has(key))mats.set(key,new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal}));return mats.get(key);}
function geomBox(w,h,d){const key=`b${w},${h},${d}`;if(!geoms.has(key))geoms.set(key,new THREE.BoxGeometry(w,h,d));return geoms.get(key)}
function geomCyl(rt,rb,h,segments=9){const key=`c${rt},${rb},${h},${segments}`;if(!geoms.has(key))geoms.set(key,new THREE.CylinderGeometry(rt,rb,h,segments));return geoms.get(key)}
function geomSphere(radius=1,segments=10){const key=`s${radius},${segments}`;if(!geoms.has(key))geoms.set(key,new THREE.IcosahedronGeometry(radius,segments>10?2:1));return geoms.get(key)}
function box(parent,w,h,d,x,y,z,color,rx=0,ry=0,rz=0,rough=0.94,metal=0){let m=new THREE.Mesh(geomBox(w,h,d),material(color,rough,metal));m.position.set(x,y,z);m.rotation.set(rx,ry,rz);parent.add(m);return m}
function cyl(parent,rt,rb,h,x,y,z,color,rotationX=0,rotationZ=0){let m=new THREE.Mesh(geomCyl(rt,rb,h),material(color));m.position.set(x,y,z);m.rotation.x=rotationX;m.rotation.z=rotationZ;parent.add(m);return m}
function orb(parent,r,x,y,z,color){let m=new THREE.Mesh(geomSphere(r),material(color));m.position.set(x,y,z);parent.add(m);return m}
function group(parent,x=0,y=0,z=0){let g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g}
function solid(m){blockers.push(m);return m}
function registerActor(actor){actor.mesh.traverse(o=>{if(o.isMesh&&!o.userData.visualOnly&&(!actor.periodRig||o.userData.hitProxy)){o.userData.actor=actor;shootables.push(o)}})}
function unregisterActor(actor){
  if(actor.mixer){actor.mixer.stopAllAction();mixers.delete(actor.mixer);actor.mixer.uncacheRoot(actor.mixer.getRoot());actor.mixer=null;actor.actions=null;actor.activeAction=null}
  for(const h of actor.hiddenMaterials||[]){h.mesh.material=h.original;h.material.dispose()}actor.hiddenMaterials=[];
  actor.mesh.traverse(o=>{if(o.isMesh){let i=shootables.indexOf(o);if(i!==-1)shootables.splice(i,1)}});
  if(actor.periodRig)disposeNormandyInfantry(actor);
  if(actor.campaignArmour)actor.mesh.traverse(o=>{if(o.userData.armourBatch)o.geometry.dispose();if(o.isInstancedMesh&&o.userData.visualOnly)o.dispose()});
  if(actor.mesh.parent)actor.mesh.parent.remove(actor.mesh)
}
const gray=()=>rand(.7,1.1);
// Locally generated tiled textures: no cross-origin texture URLs.
const surfaces={};
function renderSurface(kind){
  if(surfaces[kind])return surfaces[kind];
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');const seed=kind==='brick'?102:kind==='plaster'?67:43;
  const img=c.createImageData(512,512);
  let r=seed;
  for(let i=0;i<img.data.length;i+=4){r=(r*1664525+1013904223)>>>0;const n=(r>>>19)%34-17;
    const base=kind==='brick'?[108,90,75]:kind==='plaster'?[147,142,125]:[81,79,70];
    img.data[i]=base[0]+n;img.data[i+1]=base[1]+n;img.data[i+2]=base[2]+n;img.data[i+3]=255;
  }
  c.putImageData(img,0,0);
  if(kind==='brick'){
    for(let row=0;row<16;row++){
      const y=row*32; c.fillStyle='rgba(36,32,27,.62)';c.fillRect(0,y,512,3);
      for(let k=0;k<9;k++){const x=k*64+(row%2?32:0);c.fillRect(x,y,3,32);
        c.fillStyle='rgba(223,207,179,.09)';c.fillRect(x+4,y+4,54,2);c.fillStyle='rgba(36,32,27,.62)';}
    }
  }else if(kind==='plaster'){
    for(let i=0;i<170;i++){const x=(i*149)%512,y=(i*97)%512;
      c.strokeStyle='rgba(58,52,41,.11)';c.beginPath();c.moveTo(x,y);c.lineTo(x+8+(i%21),y+2+(i%5));c.stroke();}
  }else{
    for(let i=0;i<100;i++){c.fillStyle='rgba(25,20,18,.16)';const x=(i*137)%512,y=(i*231)%512;c.fillRect(x,y,(i%6)+4,(i%2)+1)}
  }
  const tex=new THREE.CanvasTexture(canvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;surfaces[kind]=tex;return tex;
}
function surfaceMaterial(kind){return new THREE.MeshStandardMaterial({map:renderSurface(kind),roughness:.98,metalness:0})}
function applySurface(mesh,kind,rx=1,ry=1){
  const m=surfaceMaterial(kind);m.map=renderSurface(kind).clone();m.map.needsUpdate=true;
  m.map.repeat.set(rx,ry);mesh.material=m;return mesh;
}

function makeTerrainTexture(theme){const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');const hex={r:(theme.ground>>16)&255,g:(theme.ground>>8)&255,b:theme.ground&255},data=ctx.createImageData(256,256),p=data.data;for(let i=0;i<256*256;i++){let d=rand(-17,17),j=i*4;p[j]=clamp(hex.r+d,0,255);p[j+1]=clamp(hex.g+d,0,255);p[j+2]=clamp(hex.b+d,0,255);p[j+3]=255;}ctx.putImageData(data,0,0);for(let i=0;i<650;i++){ctx.fillStyle=`rgba(${randi(25,105)},${randi(39,113)},${randi(28,75)},${rand(.08,.28)})`;ctx.fillRect(rand(0,256),rand(0,256),rand(1,3),rand(1,6))}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(27,27);t.anisotropy=4;t.colorSpace=THREE.SRGBColorSpace;return t}
function makeCanvasFog(theme){scene.background=new THREE.Color(theme.sky);scene.fog=new THREE.FogExp2(theme.fog,theatre==='africa'?.0062:.0085);sun.color.setHex(theme.sun);hemi.color.setHex(theme.sky);hemi.groundColor.setHex(theme.ground);configureTheatreLighting()}
function configureTheatreLighting(){
  const normandy=theatre==='normandy';renderer.shadowMap.enabled=normandy&&graphicsMode!=='performance';renderer.shadowMap.type=THREE.PCFSoftShadowMap;sun.castShadow=renderer.shadowMap.enabled;
  if(!normandy){renderer.toneMappingExposure=1.23;hemi.intensity=2.05;sun.intensity=2.3;sun.position.set(-50,110,-28);sun.target.position.set(0,0,0);return;}
  renderer.toneMappingExposure=1.10;scene.background=new THREE.Color(0xc3d0d1);scene.fog=new THREE.Fog(0xc3d0d1,55,155);
  hemi.color.setHex(0xc5d8e9);hemi.groundColor.setHex(0x797259);hemi.intensity=1.35;sun.color.setHex(0xffe6c2);sun.intensity=3.15;sun.position.set(...(activeMode==='campaign'?[-58,48,30]:[-48,74,25]));sun.target.position.set(0,0,-21);
  if(riverTown()){renderer.toneMappingExposure=1.02;hemi.intensity=.95;sun.intensity=3.05;sun.color.setHex(0xffd9ac);hemi.groundColor.setHex(0x655f51);scene.fog=new THREE.Fog(0xbfbdb3,48,146);}
  const resolution=graphicsMode==='quality'?2048:1024,shadow=sun.shadow;if(shadow.mapSize.x!==resolution){shadow.map?.dispose();shadow.map=null;shadow.mapSize.set(resolution,resolution)}
  Object.assign(shadow.camera,{left:-51,right:51,top:51,bottom:-51,near:.5,far:170});shadow.camera.updateProjectionMatrix();shadow.normalBias=.045;shadow.bias=-.00025;shadow.autoUpdate=false;shadow.needsUpdate=true;
}
function setupRenderer(){renderer=new THREE.WebGLRenderer({antialias:!isTouch,alpha:false,powerPreference:'high-performance'});renderer.setSize(innerWidth,innerHeight,false);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.23;renderer.shadowMap.enabled=false;$('game').appendChild(renderer.domElement);scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(77,innerWidth/innerHeight,.07,360);camera.rotation.order='YXZ';scene.add(camera);hemi=new THREE.HemisphereLight(0xcbd7de,0x65634b,2.05);scene.add(hemi);sun=new THREE.DirectionalLight(0xffe0ae,2.3);sun.position.set(-50,110,-28);scene.add(sun);scene.add(sun.target);worldRoot=group(scene);viewScene=new THREE.Scene();viewCamera=new THREE.PerspectiveCamera(77,innerWidth/innerHeight,.04,6);viewScene.add(new THREE.HemisphereLight(0xd4dbd8,0x665747,2.35));const viewKey=new THREE.DirectionalLight(0xffe6bc,2.1);viewKey.position.set(-2,4,1);viewScene.add(viewKey);const viewRim=new THREE.DirectionalLight(0xc4d9ed,.65);viewRim.position.set(2,1,-4);viewScene.add(viewRim);renderer.info.autoReset=false;resetResolution();addEventListener('resize',()=>{clearInput();resetResolution()});window.visualViewport?.addEventListener('resize',()=>{clearInput();resetResolution()})}
function groundPlane(theme){const geo=new THREE.PlaneGeometry(420,420,80,80);geo.rotateX(-PI/2);const pos=geo.attributes.position;for(let i=0;i<pos.count;i++){let x=pos.getX(i),z=pos.getZ(i);let d=Math.sqrt(x*x+z*z);pos.setY(i,d<20?-.012:Math.sin(x*.11)*Math.cos(z*.075)*.33+Math.sin(x*.24+z*.09)*.13)}geo.computeVertexNormals();textureGround=makeTerrainTexture(theme);const m=new THREE.MeshStandardMaterial({map:textureGround,roughness:1});ground=new THREE.Mesh(geo,m);worldRoot.add(ground);worldMeshes.push(ground)}
function makeCrater(x,z,size,theme){const g=group(worldRoot,x,.02,z);let m=new THREE.Mesh(new THREE.TorusGeometry(size,.19,5,15),material(theme.dirt));m.rotation.x=PI/2;g.add(m);let inner=new THREE.Mesh(new THREE.CircleGeometry(size-.06,14),material(0x39372f));inner.rotation.x=-PI/2;inner.position.y=-.012;g.add(inner);return g}
function makeTree(x,z,theme,style='oak'){const g=group(worldRoot,x,0,z),s=rand(.78,1.38);g.scale.setScalar(s);const trunk=box(g,.33,3.4,.34,0,1.7,0,0x514537);if(style==='pine'){for(let i=0;i<3;i++){const cone=new THREE.Mesh(new THREE.ConeGeometry(1.65-i*.25,3.2,7),material(theme.foliage));cone.position.y=3.1+i*.92;g.add(cone)}}else if(style==='palm'){trunk.rotation.z=.18;const tip=group(g,.5,3.8,0);for(let i=0;i<7;i++){let leaf=box(tip,.65,.09,3,0,-.19,1.25,theme.foliage,0,TAU*i/7,-.18);leaf.position.x=Math.sin(TAU*i/7)*1.35;leaf.position.z=Math.cos(TAU*i/7)*1.35;leaf.rotation.y=TAU*i/7;leaf.rotation.x=.25}}else{for(let i=0;i<5;i++){orb(g,rand(1.05,1.7),rand(-.8,.8),rand(3.3,4.7),rand(-.7,.7),i%2?theme.foliage:0x4e6242)}}return g}
function makeWall(x,z,w,theme,rot=0,h=2.6){const g=group(worldRoot,x,0,z);g.rotation.y=rot;solid(box(g,w,h,.48,0,h/2,0,theme.building));box(g,w+.16,.16,.68,0,h+.05,0,0x776c60);obstacles.push({x,z,r:Math.max(1,w*.4)});return g}
function makeBuilding(x,z,theme,ruined=false,rot=0){const g=group(worldRoot,x,0,z);g.rotation.y=rot;let w=rand(6.5,10),d=rand(6,9),h=rand(4.5,7.5);if(!ruined){solid(applySurface(box(g,w,h,d,0,h/2,0,theme.building),theatre==='normandy'?'plaster':'brick',2,1));applySurface(box(g,w+.55,.4,d+.55,0,h+.2,0,theme.roof,0,0,rand(-.09,.09)),'stone',2,1);for(let side of [-1,1])for(let i=-1;i<=1;i++){box(g,.9,1.25,.09,i*(w/3),2.5,side*d/2+.06,0x252e2d);box(g,1.1,.12,.17,i*(w/3),3.2,side*d/2+.08,0x777568);}box(g,1.45,2.5,.09,0,1.25,d/2+.1,0x403b33)}else{box(g,w,.7,d,0,.35,0,theme.building);for(let s of [-1,1]){solid(box(g,.55,rand(2.4,h),d,s*w/2,2.4,0,theme.building));box(g,w*.4,rand(1,3),.45,s*w*.2,1.6,-d/2,theme.building)}for(let i=0;i<12;i++)box(g,rand(.3,1.2),rand(.2,.9),rand(.3,1.2),rand(-w/2,w/2),rand(.2,.4),rand(-d/2,d/2),0x777369,rand(-.6,.6),rand(-.6,.6))}obstacles.push({x,z,r:Math.max(w,d)*.59});return g}
function makeBarricade(x,z,theme,rot=0){const g=group(worldRoot,x,0,z);g.rotation.y=rot;for(let j=0;j<2;j++)for(let i=-2;i<=2;i++){const m=box(g,.92,.34,.48,i*.89+(j?.41:0),.25+j*.3,0,0x89836a,0,0,rand(-.08,.08));m.scale.x=rand(.85,1.04)}obstacles.push({x,z,r:1.8});return g}
function makeCrate(x,z,theme){let g=group(worldRoot,x,0,z),r=rand(.9,1.4);g.rotation.y=rand(0,TAU);box(g,r,r,r,0,r/2,0,0x655640);for(let side of [-1,1]){box(g,r,.09,.09,0,r*.22,side*r*.51,0xa58f64);box(g,r,.09,.09,0,r*.74,side*r*.51,0xa58f64);box(g,.09,r,.09,side*r*.46,r/2,r*.51,0x392f25)}obstacles.push({x,z,r:r*.52});return g}
function makeGrass(theme){const n=isTouch?230:510,geo=new THREE.PlaneGeometry(.16,rand(.3,.9)),mat=new THREE.MeshStandardMaterial({color:theatre==='eastern'?0x92958c:theatre==='africa'?0x89825a:0x506b48,side:THREE.DoubleSide,transparent:true,opacity:.85});const m=new THREE.InstancedMesh(geo,mat,n);m.frustumCulled=false;let q=new THREE.Quaternion(),v=new THREE.Vector3(),sc=new THREE.Vector3();for(let i=0;i<n;i++){let x=rand(-100,100),z=rand(-100,100),a=rand(0,TAU);if(Math.abs(x)<7||Math.abs(z)<6){x+=x<0?-9:9;z+=z<0?-7:7}v.set(x,.18,z);q.setFromEuler(new THREE.Euler(-rand(.04,.28),a,0));sc.set(rand(.8,1.5),rand(.75,2),1);sampleMat.compose(v,q,sc);m.setMatrixAt(i,sampleMat)}m.instanceMatrix.needsUpdate=true;worldRoot.add(m)}
function makeWire(x,z,len=9){const g=group(worldRoot,x,0,z);for(let i=0;i<=len;i+=2)box(g,.12,1.3,.12,i-len/2,.65,0,0x747875);for(let j=0;j<3;j++)box(g,len,.025,.025,0,.25+j*.38,0,0x81817c);return g}
function makeWorld(){healthPacks=[];clearSquadHazards();clearFallen();clearBattleSmoke();campaignNav=null;for(let a of [...enemies,...friends,...tanks,...planes])unregisterActor(a);enemies=[];friends=[];tanks=[];planes=[];for(const shot of shots){if(shot.mesh?.parent)shot.mesh.parent.remove(shot.mesh)}shots=[];for(let e of effects){if(e.mesh?.parent)e.mesh.parent.remove(e.mesh);if(e.dispose){if(e.mesh.geometry&&!Array.from(geoms.values()).includes(e.mesh.geometry))e.mesh.geometry.dispose();e.mesh.material?.dispose?.()}}effects=[];shootables=[];blockers=[];obstacles=[];worldMeshes=[];while(worldRoot.children.length){let o=worldRoot.children[0];worldRoot.remove(o);o.traverse?.(x=>{if(x.geometry&&!Array.from(geoms.values()).includes(x.geometry))x.geometry.dispose();if(x.material&&!Array.from(mats.values()).includes(x.material)&&x.material!==ground?.material){if(Array.isArray(x.material))x.material.forEach(m=>m.dispose());else x.material.dispose()}})}if(textureGround)textureGround.dispose();if(ground?.material)ground.material.dispose();textureGround=null;ground=null;worldRoot.userData={};let theme=THEATRES[theatre];makeCanvasFog(theme);if(theatre==='normandy'){ground=buildNormandy(worldRoot,blockers,obstacles,graphicsMode,riverTown()?'river-town':'crossroads',activeMode==='campaign');worldMeshes.push(ground);sun.shadow.needsUpdate=true;return;}groundPlane(theme);box(worldRoot,8,.02,360,0,.018,0,theme.road);box(worldRoot,360,.02,8,0,.021,0,theme.road);for(let i=0;i<22;i++){let x=rand(-140,140),z=rand(-140,140);if(Math.abs(x)<28&&Math.abs(z)<28)continue;makeBuilding(x,z,theme,Math.random()<.4,rand(0,PI/2))}for(let i=0;i<48;i++){const x=rand(-130,130),z=rand(-130,130);if(Math.abs(x)<13&&Math.abs(z)<13)continue;const tooClose=obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+2);if(!tooClose)makeTree(x,z,theme,theatre==='africa'?(i%4===0?'palm':'oak'):theatre==='eastern'?'pine':theatre==='pacific'?(i%3===0?'palm':'oak'):'oak')}for(let i=0;i<12;i++){let x=rand(-55,55),z=rand(-55,55);if(Math.abs(x)<8&&Math.abs(z)<8)continue;if(i%3===0)makeBarricade(x,z,theme,rand(0,TAU));else makeCrate(x,z,theme)}for(let i=0;i<15;i++){let x=rand(-70,70),z=rand(-70,70);if(Math.hypot(x,z)>14)makeCrater(x,z,rand(1,2.8),theme)}for(let i=0;i<8;i++)makeWire(rand(-60,60),rand(-60,60),randi(5,11));makeGrass(theme);for(let i=0;i<8;i++){let a=rand(0,TAU),d=rand(12,26);makeBarricade(Math.sin(a)*d,Math.cos(a)*d,theme,a)}
 const skyDome=new THREE.Mesh(new THREE.SphereGeometry(330,18,12),new THREE.MeshBasicMaterial({color:theme.sky,side:THREE.BackSide,fog:false}));worldRoot.add(skyDome);
}
function buildLegacySoldier(ally=false){let t=THEATRES[theatre],g=group(worldRoot),uniform=ally?t.ally:t.enemy,boots=0x35352f,skin=choose([0xc8a47e,0xa78569,0x9d785a]),gear=ally?0x5a5e42:0x444a38;const legL=group(g,-.2,.67,0),legR=group(g,.2,.67,0);box(legL,.29,.94,.34,0,-.3,0,uniform);box(legR,.29,.94,.34,0,-.3,0,uniform);box(legL,.32,.23,.52,0,-.73,.08,boots);box(legR,.32,.23,.52,0,-.73,.08,boots);let torso=box(g,.87,.92,.49,0,1.4,0,uniform);box(g,.83,.18,.53,0,1.03,0,gear);box(g,.5,.67,.15,.03,1.38,.29,gear);box(g,.16,.9,.12,-.3,1.4,-.32,0x9e906b);const head=orb(g,.285,0,2.065,.035,skin);head.scale.set(1,.99,.88);const helmet=orb(g,.345,0,2.27,-.005,ally?0x666d55:0x444d43);helmet.scale.set(1,.58,1.08);cyl(g,.35,.35,.07,0,2.17,.01,ally?0x666d55:0x444d43);const leftArm=group(g,-.57,1.77,0),rightArm=group(g,.56,1.77,0);box(leftArm,.26,.78,.32,0,-.31,.12,uniform,1.05);box(rightArm,.26,.77,.32,0,-.3,.12,uniform,.91);box(g,.13,.13,1.75,.24,1.45,.72,0x33302a,.13);box(g,.2,.2,.6,.24,1.45,1.38,0x4c4336,.13);box(g,.25,.38,.35,0,1.5,-.4,gear);const shadow=new THREE.Mesh(new THREE.CircleGeometry(.7,14),new THREE.MeshBasicMaterial({color:0x11140e,transparent:true,opacity:.2,depthWrite:false}));shadow.rotation.x=-PI/2;shadow.position.y=.03;g.add(shadow);return {mesh:g,legs:[legL,legR],head,helmet,ally,health:ally?150:100,maxHp:ally?150:100,attackCD:rand(.5,2),speed:rand(1.25,2.15),strafe:Math.random()<.5?-1:1,phase:rand(0,TAU),flash:0,lastHit:0,type:'soldier',dead:false}}
function buildSoldier(ally=false,role='infantry',index=-1){
 if(theatre!=='normandy')return buildLegacySoldier(ally);
 try{
  const model=createNormandyInfantry(ally,graphicsMode,activeMode==='campaign'&&!ally,role,activeMode==='campaign',index);worldRoot.add(model.mesh);
  // Identical health, speeds, attack timing and survival scoring to the legacy soldier.
  return {...model,normandySoldier:true,ally,health:ally?150:100,maxHp:ally?150:100,attackCD:rand(.5,2),speed:rand(1.25,2.15),strafe:Math.random()<.5?-1:1,phase:rand(0,TAU),flash:0,lastHit:0,type:'soldier',dead:false};
 }catch(error){
  console.warn('Normandy character unavailable; local fallback:',error);normandyModelState='NORMANDY INFANTRY · FALLBACK ACTIVE';if(theatre==='normandy')$('modelStatus').textContent=normandyModelState;
  return {...buildLegacySoldier(ally),normandySoldier:true};
 }
}
function safeNormandySpawn(min,max,r){return findNormandySpawn(obstacles,[...enemies,...friends,...tanks].filter(a=>!a.dead).map(a=>a.mesh.position),player.x,player.z,min,max,r)}
function spawnSoldier(ally=false){const safe=theatre==='normandy'?safeNormandySpawn(ally?8:34,ally?21:61,.92):null;if(theatre==='normandy'&&!safe)return null;let a=buildSoldier(ally),theta=rand(0,TAU),d=ally?rand(8,21):rand(34,61);a.mesh.position.set(safe?safe.x:clamp(player.x+Math.sin(theta)*d,-125,125),0,safe?safe.z:clamp(player.z+Math.cos(theta)*d,-125,125));(ally?friends:enemies).push(a);registerActor(a);replaceSoldierBody(a);return a}
function buildTank(ally=false){const theme=THEATRES[theatre],g=group(worldRoot),c=ally?0x596b51:(theatre==='africa'?0x989071:0x5b5e4b),dark=0x272e2a;const main=group(g,0,0,0);box(main,3.0,.8,4.9,0,1.05,0,c);box(main,2.6,.45,3.45,0,1.65,-.15,c);box(main,3.2,.4,1.1,0,1.5,-1.65,c,0,.0,.22);for(const s of [-1,1]){box(main,.65,.84,5.25,s*1.62,.62,0,dark);for(let i=-2;i<=2;i++)cyl(main,.37,.37,.15,s*1.65,.55,i*.96,0x50564e,0,PI/2);box(main,.14,.6,4.8,s*1.97,1,0,0x3c4437)}let turret=group(main,0,1.93,.05);cyl(turret,1.26,1.36,.6,0,.0,0,c);box(turret,2.04,.5,1.85,0,.23,0,c);cyl(turret,.29,.32,.3,0,.57,0,c);cyl(turret,.165,.21,3.48,0,.17,2.19,0x343d32,PI/2);cyl(turret,.28,.29,.16,0,.16,3.9,0x212820,PI/2);box(main,.65,.35,.6,-.85,1.86,-1.38,dark);if(theatre==='normandy'&&activeMode==='campaign')detailTank(main,turret,c);const tank={type:'tank',mesh:g,turret,health:ally?540:460,maxHp:ally?540:460,ally,attackCD:rand(3,6),speed:ally?1.65:1.4,dead:false};return tank}
function detailTank(hull,turret,c){
  const hullDetail=group(hull),turretDetail=group(turret);hullDetail.userData.armourDecoration=turretDetail.userData.armourDecoration=true;
  const o=new THREE.Object3D(),links=new THREE.InstancedMesh(geomBox(.74,.07,.15),material(0x22231f,.75,.35),136);let n=0;
  for(const s of [-1,1]){const put=(y,z,rx)=>{o.position.set(s*1.64,y,z);o.rotation.set(rx,0,0);o.updateMatrix();links.setMatrixAt(n++,o.matrix)};
    for(let i=0;i<26;i++){const z=-2.55+i*.204;put(1.07,z,0);put(.17,z,0);}
    for(let i=0;i<8;i++){const a=(i+.5)/8*PI;put(.62+Math.cos(a)*.45,2.64+Math.sin(a)*.22,Math.atan2(Math.sin(a)*.45,Math.cos(a)*.22));put(.62+Math.cos(a)*.45,-2.64-Math.sin(a)*.22,-Math.atan2(Math.sin(a)*.45,Math.cos(a)*.22));}}
  links.count=n;links.castShadow=true;links.userData.visualOnly=true;links.name="Track tread links";hull.add(links);
  if(graphicsMode==='performance')return;
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++){cyl(hullDetail,.13,.13,.08,s*1.75,.55,i*.96,0x50564e,0,PI/2);}
    for(let i=0;i<5;i++)box(hullDetail,.08,.3+(i%2)*.08,.9,s*2.06,1.05,-1.9+i*.95,i===(s>0?1:3)?0x3c4437:c); // uneven, partly rusted skirts
    box(hullDetail,.5,.08,1.5,s*1.65,1.28,-1.5,0x3c4437);cyl(hullDetail,.13,.13,.7,s*.75,1.45,-2.55,0x272e2a,PI/2);
    cyl(hullDetail,.13,.13,.06,s*.95,1.72,2.35,0x50564e,PI/2);box(hullDetail,.5,.18,.34,s*1.62,1.42,-.4,0x3c4437);
  }
  cyl(hullDetail,.16,.16,2.2,0,2.0,-1.95,0x3c4437,0,PI/2);box(hullDetail,.9,.34,.42,.7,2.03,-1.4,0x3c4437); // rolled tarp and stowage
  cyl(turretDetail,.4,.44,.18,-.45,.57,-.35,c);cyl(turretDetail,.34,.34,.06,-.45,.69,-.35,0x272e2a);
  cyl(turretDetail,.012,.018,1.7,.75,1.33,-.75,0x272e2a);box(turretDetail,.6,.44,.3,0,.18,1.06,c);cyl(turretDetail,.04,.04,.7,.36,.2,1.4,0x272e2a,PI/2);
  for(let i=0;i<12;i++){const a=i/12*TAU;cyl(turretDetail,.045,.045,.05,Math.sin(a)*1.3,-.2,Math.cos(a)*1.3,0x272e2a);}
}
function spawnTank(ally=false){const safe=theatre==='normandy'?safeNormandySpawn(ally?24:62,ally?35:83,3):null;if(theatre==='normandy'&&!safe)return null;let a=buildTank(ally),angle=rand(0,TAU),dist=ally?rand(24,35):rand(62,83);a.mesh.position.set(safe?safe.x:clamp(player.x+Math.sin(angle)*dist,-125,125),0,safe?safe.z:clamp(player.z+Math.cos(angle)*dist,-125,125));tanks.push(a);registerActor(a);if(ally)announce('ALLIED ARMOUR','FRIENDLY TANK SUPPORT INBOUND',2.6);else announce('ENEMY ARMOUR','HOSTILE TANK APPROACHING',2.7);return a}
function buildPlane(ally=false){const g=group(worldRoot),dark=ally?0x61746d:(theatre==='pacific'?0x68745c:0x6c746b),trim=ally?0x8e9290:0x484f4f;const body=group(g);cyl(body,.28,.32,6.2,0,0,0,dark,PI/2);const nose=orb(body,.38,0,0,-3,trim);nose.scale.set(1,1,1.5);box(body,10.2,.18,1.32,0,.15,-.2,dark);box(body,3.6,.14,.95,0,.21,2.42,dark);box(body,.13,1.8,1,0,.93,2.42,dark);orb(body,.42,0,.38,-.55,0x576b70);box(body,.09,2.2,.15,0,0,-3.2,0x262e28,0,0,PI/2);box(body,2.2,.09,.15,0,0,-3.2,0x262e28);for(let side of [-1,1]){const mark=orb(body,.3,side*3.3,.27,-.2,ally?0xc0c9bd:0x37392f);mark.scale.y=.12;}return {type:'plane',mesh:g,ally,t:0,duration:9,angle:rand(0,TAU),struck:false,bombs:0,dead:false}}
function spawnPlane(ally=false){const a=buildPlane(ally),angle=a.angle,dist=155;a.mesh.position.set(player.x+Math.sin(angle)*dist,35,player.z+Math.cos(angle)*dist);a.mesh.rotation.y=angle+PI;planes.push(a);announce(ally?'AIR SUPPORT INBOUND':'ENEMY AIR RAID',ally?'FRIENDLY FIGHTER COVER':'TAKE COVER — INCOMING AIRCRAFT',2.7);return a}
function worldPos(a){return a.mesh.position}
function distToPlayer(x,z){return Math.hypot(x-player.x,z-player.z)}
function actorDamage(target,dmg,kind='bullet',head=false){if(!target||target.dead||target.ally)return;target.health-=dmg;if(kind==='player'){if(head&&activeMode!=='campaign')feed('HEADSHOT +25');if(activeMode==='campaign')campaignHit(head,target.health<=0,target.type==='tank'?250:head?90:65);else crossHit(head);}if(target.health<=0){killActor(target,kind,head)}else if(target.type==='soldier'){if(activeMode==='campaign'&&target.periodRig)target.periodRig.hit=1;else target.mesh.position.y=Math.min(.08,(Math.random()*.08));}}
function killActor(target,kind='player',head=false){if(target.dead)return;target.dead=true;let wasEnemy=!target.ally;if(wasEnemy){let p=target.type==='tank'?250:head?90:65;if(kind==='player'){addPoints(p);killsThisRun++;save.kills++;persist();feed((target.type==='tank'?'TANK DESTROYED':'ENEMY DOWN')+` +${p}`)}else{feed(target.type==='tank'?'ALLY DESTROYED ENEMY TANK':'ALLIED FORCES ELIMINATED ENEMY');}if(target.type==='tank')explosion(target.mesh.position.clone().add(new THREE.Vector3(0,1.6,0)),3.5,0xffaa56,true);else spark(target.mesh.position.clone().add(new THREE.Vector3(0,1.4,0)),0xf4a24c,12)}
 if(activeMode==='campaign'&&target.type==='soldier'&&(target.periodRig||!target.ally)){if(!target.ally)defeatCry(spatialSound(target.mesh.position));fallCampaignActor(target);}else unregisterActor(target);if(target.type==='soldier'){let arr=target.ally?friends:enemies;let idx=arr.indexOf(target);if(idx>=0)arr.splice(idx,1)}else if(target.type==='tank'){let idx=tanks.indexOf(target);if(idx>=0)tanks.splice(idx,1)}updateHud()}
function fallCampaignActor(a){
 a.mesh.traverse(o=>{if(o.isMesh){let i=shootables.indexOf(o);if(i>=0)shootables.splice(i,1);if(o.userData.actor===a)delete o.userData.actor}});
 if(a.periodRig){a.periodRig.hit=0;poseNormandyInfantry(a,.12,false);}if(a.mixer){a.mixer.stopAllAction();mixers.delete(a.mixer);}
 fallen.push({a,t:0,side:a.strafe||1,persistent:!a.ally,settled:false,lootAmmo:!a.ally,lootGrenade:!a.ally});
 const temporary=fallen.filter(f=>!f.persistent);if(temporary.length>6){const old=temporary[0];unregisterActor(old.a);fallen.splice(fallen.indexOf(old),1);}
}
function clearFallen(){for(const f of fallen)unregisterActor(f.a);fallen=[]}
function updateFallen(dt){for(let i=fallen.length-1;i>=0;i--){const f=fallen[i];if(f.settled&&f.persistent)continue;f.t+=dt;let t=clamp(f.t/.48,0,1);t=t*t*(3-2*t);if(!poseCampaignInfantryFall(f.a,f.t,f.side)){f.a.mesh.rotation.z=f.side*1.47*t;f.a.mesh.position.y=.11*t;f.a.mesh.updateMatrixWorld(true);}if(f.t>=.94)f.settled=true;if(!f.persistent&&f.t>4.5){unregisterActor(f.a);fallen.splice(i,1)}}}
// Arcade supplies stay on fallen enemies until collected; no change to
// permanent progression or per-weapon magazine state.
let healthPacks=[];
function scatterHealthPacks(){
 if(!riverTown())return;
 const bands=[[-120,-48],[-46,46],[48,120]],banks=[[-114,-36],[-14,85]];
 for(const [x0,x1] of bands)for(const [z0,z1] of banks){
  for(let n=0;n<3;n++){
   let p=null;for(let i=0;i<100;i++){
    const x=rand(x0,x1),z=rand(z0,z1);
    if(!npcBlocked(x,z,1.0)&&Math.hypot(x,z)>4&&healthPacks.every(v=>Math.hypot(x-v.x,z-v.z)>8)&&campaignNav?.reachable({x,z},{x:0,z:0})){p={x,z};break;}
   }
   if(!p)continue;
   const g=group(worldRoot,p.x,.15,p.z);g.name='First aid pickup';
   box(g,.53,.24,.41,0,.13,0,0x4b6853);box(g,.46,.032,.34,0,.268,0,0xe2e4ce);
   box(g,.075,.011,.24,0,.29,0,0x397454);box(g,.24,.011,.075,0,.29,0,0x397454);
   healthPacks.push({...p,mesh:g,amount:35});
  }
 }
}
function collectHealthPacks(){
 if(!riverTown()||player.hp>=100)return;
 for(let i=healthPacks.length-1;i>=0;i--){
  const p=healthPacks[i];if(Math.hypot(player.x-p.x,player.z-p.z)>1.4||Math.abs(player.groundY||0)>.5)continue;
  const delta=Math.min(p.amount,100-player.hp);player.hp+=delta;p.mesh.removeFromParent();healthPacks.splice(i,1);toast('FIRST AID · +'+Math.round(delta)+' HEALTH');updateHud();
  if(player.hp>=100)break;
 }
}
function collectFallenLoot(){
 if(activeMode!=='campaign'||!gameRunning||paused)return;
 let rounds=0,frags=0;
 for(const f of fallen){if(!f.persistent||f.t<.35||(!f.lootAmmo&&!f.lootGrenade))continue;
  const p=f.a.mesh.position;if(Math.hypot(p.x-player.x,p.z-player.z)>1.65||Math.abs((player.groundY||0)-p.y)>1.4)continue;
  if(f.lootAmmo&&reserve<gun.stock*2){const n=Math.min((gun.id==='bazooka'?1:Math.max(8,Math.min(30,gun.mag))),gun.stock*2-reserve);reserve+=n;rounds+=n;f.lootAmmo=false;}
  if(f.lootGrenade&&grenadeCount<6){grenadeCount++;frags++;f.lootGrenade=false;}
 }
 if(rounds||frags){const message=[rounds?'+ '+rounds+' AMMO':'',frags?'+ '+frags+' GRENADE'+(frags>1?'S':''):''].filter(Boolean).join(' · ');toast('SUPPLIES COLLECTED · '+message,2.0);feed(message+' COLLECTED');if(ammo===0&&reserve>0&&!reloadDone)autoReloadAt=gameTime+.3;updateHud();}
}
function campaignHit(head,down,points){
 clearTimeout(hitLabelTimer);$('cross').classList.add('hit');$('cross').classList.toggle('eliminated',down);$('hitlabel').textContent=down?'ENEMY DOWN +'+points:head?'HEADSHOT':'HIT';$('hitlabel').classList.add('visible');
 hitLabelTimer=setTimeout(()=>{$('cross').classList.remove('hit','eliminated');$('hitlabel').classList.remove('visible')},down?650:230);
}
function nearestEnemy(x,z){let min=1e9,best=null;for(let e of enemies)if(!e.dead){let d=Math.hypot(e.mesh.position.x-x,e.mesh.position.z-z);if(d<min){min=d;best=e}}for(let e of tanks)if(!e.ally&&!e.dead){let d=Math.hypot(e.mesh.position.x-x,e.mesh.position.z-z);if(d<min){min=d;best=e}}return best}
function nearestAlly(x,z){let min=1e9,best=null;for(let e of friends)if(!e.dead){let d=Math.hypot(e.mesh.position.x-x,e.mesh.position.z-z);if(d<min){min=d;best=e}}for(let e of tanks)if(e.ally&&!e.dead){let d=Math.hypot(e.mesh.position.x-x,e.mesh.position.z-z);if(d<min){min=d;best=e}}return best}
const cssToast=$('toast');let toastUntil=0;
function toast(s,secs=2){cssToast.textContent=s;cssToast.classList.add('show');toastUntil=gameTime+secs}
function feed(s){let el=document.createElement('div');el.className='killitem';el.textContent=s;$('killfeed').prepend(el);setTimeout(()=>el.remove(),2600)}
function announce(title,sub='',secs=2.5){announText=title;announSub=sub;announUntil=gameTime+secs;$('announce').innerHTML='';let label=document.createElement('span');label.textContent=title;let sm=document.createElement('small');sm.textContent=sub;$('announce').append(label,sm);$('announce').classList.add('visible')}
function addPoints(p){save.credits+=p;persist();updateHud()}
let hitLabelTimer=0;
function crossHit(head=false){$('cross').classList.add('hit');$('hitlabel').textContent=head?'HEADSHOT':'HIT';$('hitlabel').classList.add('visible');clearTimeout(hitLabelTimer);hitLabelTimer=setTimeout(()=>{$('cross').classList.remove('hit');$('hitlabel').classList.remove('visible')},180)}
const normandyVisualEffects=()=>theatre==='normandy'&&activeMode==='campaign';
let vfxSeed=194428;const vfxRand=(a,b)=>a+(b-a)*((vfxSeed=(Math.imul(vfxSeed,1664525)+1013904223)>>>0)/4294967296),vfxChoose=a=>a[Math.floor(vfxRand(0,a.length))];
function muzzle(from,to,color=0xffce77){if(normandyVisualEffects())return campaignMuzzle(from,to,color);if(effects.length>170)return;const verts=new Float32Array([from.x,from.y,from.z,to.x,to.y,to.z]);const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(verts,3));let mat=new THREE.LineBasicMaterial({color,transparent:true,opacity:.88,depthWrite:false});const line=new THREE.Line(geo,mat);scene.add(line);effects.push({mesh:line,ttl:.095,initial:.095,dispose:true})}
function spark(pos,color=0xffbd74,n=8){if(normandyVisualEffects())return campaignSpark(pos,color,n);for(let i=0;i<n;i++){let m=new THREE.Mesh(geomSphere(.04),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));m.position.copy(pos);scene.add(m);effects.push({mesh:m,ttl:rand(.14,.35),initial:.35,vel:new THREE.Vector3(rand(-5,5),rand(0,7),rand(-5,5)),gravity:13,dispose:true})}}
function explosion(pos,r=3,color=0xffad61,heavy=false){if(normandyVisualEffects())return campaignExplosion(pos,r,color,heavy);let m=new THREE.Mesh(geomSphere(.5),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.72,depthWrite:false}));m.position.copy(pos);scene.add(m);effects.push({mesh:m,ttl:.42,initial:.42,scale:r*1.8,dispose:true});spark(pos,color,heavy?25:13);if(heavy){smokePuff(pos,r*.8,7);playExplosionSound(pos)}else smokePuff(pos,r*.3,2);flashOpacity=Math.max(flashOpacity,heavy?.4:.17);if(heavy&&distToPlayer(pos.x,pos.z)<r*2.5)cameraShake=.23}
function campaignMuzzle(from,to,color=0xffce77){if(effects.length>=169)return;const verts=new Float32Array([from.x,from.y,from.z,to.x,to.y,to.z]);const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(verts,3));let mat=new THREE.LineBasicMaterial({color,transparent:true,opacity:.88,depthWrite:false});const line=new THREE.Line(geo,mat);scene.add(line);effects.push({mesh:line,ttl:.095,initial:.095,dispose:true});if(camera.position.distanceTo(from)>2.5&&effects.length<160){const f=new THREE.Mesh(geomSphere(.09),new THREE.MeshBasicMaterial({color:0xffd79a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));f.position.copy(from);f.lookAt(to);f.scale.set(1,1,vfxRand(2,3.5));scene.add(f);effects.push({mesh:f,ttl:.06,initial:.06,dispose:true,vfxKind:"muzzle-flash"})}}
function campaignSpark(pos,color=0xffbd74,n=8){for(let i=0;i<n&&effects.length<170;i++){const m=new THREE.Mesh(geomSphere(.04),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false})),ttl=rand(.14,.35),vel=new THREE.Vector3(rand(-5,5),rand(0,7),rand(-5,5));m.position.copy(pos);m.scale.set(.45,.45,vfxRand(2.5,6));m.lookAt(pos.x+vel.x,pos.y+vel.y,pos.z+vel.z);scene.add(m);effects.push({mesh:m,ttl,initial:.35,vfxKind:"streak",vel,gravity:13,dispose:true})}}
function debris(pos,n){for(let i=0;i<n&&effects.length<170;i++){const m=new THREE.Mesh(geomSphere(.07),new THREE.MeshBasicMaterial({color:vfxChoose([0x3b342b,0x5b5144,0x27241f]),transparent:true}));m.position.copy(pos);m.scale.set(vfxRand(.5,1.8),vfxRand(.3,1),vfxRand(.5,1.5));scene.add(m);effects.push({mesh:m,ttl:vfxRand(.45,1),initial:1,vfxKind:"debris",vel:new THREE.Vector3(vfxRand(-6,6),vfxRand(3,10),vfxRand(-6,6)),gravity:16,dispose:true})}}
function dustRing(pos,r){if(effects.length>=160)return;const m=new THREE.Mesh(new THREE.RingGeometry(.35,.8,24),new THREE.MeshBasicMaterial({color:0x9b8d74,transparent:true,depthWrite:false,side:THREE.DoubleSide}));m.geometry.rotateX(-Math.PI/2);m.position.set(pos.x,.09,pos.z);scene.add(m);effects.push({mesh:m,ttl:.5,initial:.5,scale:r*1.6,vfxKind:"dust-ring",dispose:true})}
function embers(pos,n){for(let i=0;i<n&&effects.length<170;i++){const m=new THREE.Mesh(geomSphere(.04),new THREE.MeshBasicMaterial({color:vfxChoose([0xff8a2a,0xffb347,0xd9481c]),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));m.position.set(pos.x+vfxRand(-1,1),pos.y+vfxRand(0,.8),pos.z+vfxRand(-1,1));m.scale.setScalar(vfxRand(.35,.8));effects.push({mesh:m,ttl:vfxRand(1.2,2.8),initial:2.8,vfxKind:"ember",vel:new THREE.Vector3(vfxRand(-.9,.9),vfxRand(.8,2.4),vfxRand(-.9,.9)),gravity:-.15,dispose:true});scene.add(m)}}
function dirtBurst(pos,n){for(let i=0;i<n&&effects.length<170;i++){const m=new THREE.Mesh(geomSphere(.09),new THREE.MeshBasicMaterial({color:vfxChoose([0x4a3d2c,0x5d5039,0x332b20]),transparent:true}));m.position.set(pos.x,.15,pos.z);m.scale.set(vfxRand(.5,1),vfxRand(1.5,4),vfxRand(.5,1));effects.push({mesh:m,ttl:vfxRand(.4,.8),initial:.8,vfxKind:"dirt-burst",vel:new THREE.Vector3(vfxRand(-1.8,1.8),vfxRand(5,12),vfxRand(-1.8,1.8)),gravity:22,dispose:true});scene.add(m)}}
function scorch(pos,r){if(effects.filter(e=>e.scorch).length>=10||effects.length>160)return;const m=new THREE.Mesh(new THREE.CircleGeometry(Math.min(2.4,r*.55),18),new THREE.MeshBasicMaterial({color:0x14110d,transparent:true,opacity:.6,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}));const p=m.geometry.attributes.position;for(let i=1;i<p.count;i++){const k=vfxRand(.6,1.2);p.setXY(i,p.getX(i)*k,p.getY(i)*k)}m.rotation.x=-PI/2;m.position.set(pos.x,.07+vfxRand(0,.008),pos.z);scene.add(m);effects.push({mesh:m,ttl:14,initial:20,scorch:true,dispose:true,vfxKind:"scorch"})}
function campaignExplosion(pos,r=3,color=0xffad61,heavy=false){if(effects.length>=170){if(heavy){smokePuff(pos,r*.8,7);playExplosionSound(pos)}else smokePuff(pos,r*.3,2);return;}let m=new THREE.Mesh(geomSphere(.5),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.72,depthWrite:false,blending:THREE.AdditiveBlending}));m.position.copy(pos);scene.add(m);effects.push({mesh:m,ttl:.42,initial:.42,scale:r*1.8,dispose:true});campaignSpark(pos,color,heavy?25:13);debris(pos,graphicsMode==='performance'?(heavy?7:2):(heavy?16:5));if(heavy){embers(pos,graphicsMode==='performance'?4:10);if(pos.y<2.5&&(!riverTown()||(!(pos.z>-33&&pos.z<-17)&&!ditchAt(pos.x,pos.z)))){dustRing(pos,r);scorch(pos,r);dirtBurst(pos,graphicsMode==='performance'?4:9)}}if(heavy){smokePuff(pos,r*.8,7);playExplosionSound(pos)}else smokePuff(pos,r*.3,2);flashOpacity=Math.max(flashOpacity,heavy?.4:.17);if(heavy&&distToPlayer(pos.x,pos.z)<r*2.5)cameraShake=.23}
// Camera-facing, softly textured clouds. Dedicated caps prevent smoke
// from consuming the projectile/effect budget or changing gameplay RNG.
const battlePuffs=[],ambientPuffs=[];let smokeSerial=0;
function smokeUnit(){smokeSerial=(Math.imul(smokeSerial,1664525)+1013904223)>>>0;return smokeSerial/4294967296;}
function smokeSprite(color){return new THREE.Sprite(new THREE.SpriteMaterial({map:battleSmokeTexture(),color,transparent:true,opacity:0,depthWrite:false,depthTest:true}));}
function clearBattleSmoke(){for(const a of [...battlePuffs,...ambientPuffs]){a.mesh.removeFromParent();a.mesh.material.dispose();}battlePuffs.length=0;ambientPuffs.length=0;smokeSerial=1414;}
function worldSmoke(pos,kind='blast',size=1,count=6){
 if(activeMode!=='campaign'||!scene)return;
 const cap=graphicsMode==='performance'?26:58;
 if(kind==='blast'){while(battlePuffs.length+count>cap){const i=battlePuffs.findIndex(p=>p.kind!=='blast');const old=battlePuffs.splice(i>=0?i:0,1)[0];if(!old)break;old.mesh.removeFromParent();old.mesh.material.dispose();}}
 const n=Math.min(count,Math.max(0,cap-battlePuffs.length));
 for(let i=0;i<n;i++){
  const r=smokeUnit(),s=smokeUnit(),h=smokeUnit(),blast=kind==='blast',muzzle=kind==='muzzle';
  const mesh=smokeSprite(blast?(i%2?0x53514c:0x77736a):0xc6c4bc);
  const spread=blast?size*.42:muzzle?.035:.11;
  mesh.position.copy(pos).add(new THREE.Vector3((r-.5)*spread,Math.max(.045,h*spread*.4),(s-.5)*spread));scene.add(mesh);
  const life=blast?3.7+r*2.1:muzzle?.75+r*.45:1.4+r*.6,start=blast?size*(.33+.15*s):muzzle?.14:.26;
  const end=blast?size*(1.2+.5*h):muzzle?.45:.71;
  mesh.scale.setScalar(start);mesh.material.rotation=s*6.28;mesh.material.opacity=.12;
  battlePuffs.push({mesh,kind,ttl:life,total:life,start,end,opacity:blast?.65:muzzle?.52:.32,dx:.14+(r-.5)*.54,dy:blast?.45+h*.75:.16+h*.14,dz:(s-.5)*.42,spin:(r-.5)*.38});
 }
}
function initAmbientSmoke(){
 if(!riverTown())return;
 // Existing wrecks and one damaged street facade, not new interactive hazards.
 for(const [x,y,z] of [[21,1.1,0],[7,1.3,-39],[23,1.3,-60],[-11,2.8,-9]]){
  const n=graphicsMode==='performance'?4:6;
  for(let i=0;i<n;i++){const mesh=smokeSprite(i%2?0x55534f:0x727068);scene.add(mesh);ambientPuffs.push({mesh,x,y,z,phase:i/n,offset:smokeUnit()*6.28});}
 }
 updateBattleSmoke(0);
}
function updateBattleSmoke(dt){
 for(let i=battlePuffs.length-1;i>=0;i--){const p=battlePuffs[i];p.ttl-=dt;if(p.ttl<=0){p.mesh.removeFromParent();p.mesh.material.dispose();battlePuffs.splice(i,1);continue;}
  const age=1-p.ttl/p.total;p.mesh.position.x+=p.dx*dt;p.mesh.position.y+=p.dy*dt;p.mesh.position.z+=p.dz*dt;p.mesh.scale.setScalar(p.start+(p.end-p.start)*Math.pow(age,.6));p.mesh.material.rotation+=p.spin*dt;p.mesh.material.opacity=p.opacity*Math.min(1,.28+age*8)*Math.pow(1-age,.88);
 }
 for(const p of ambientPuffs){p.phase=(p.phase+dt*.085)%1;const t=p.phase;p.mesh.position.set(p.x+t*4.8+Math.sin(t*6+p.offset)*.46,p.y+t*12,p.z+t*1.5+Math.cos(t*5+p.offset)*.54);p.mesh.scale.setScalar(1.05+t*4.7);p.mesh.material.opacity=.51*Math.sin(Math.PI*t)*(.95-.28*t);p.mesh.material.rotation=p.offset+t*.8;}
}
function smokePuff(pos,size=1,count=4){
 if(activeMode==='campaign'){worldSmoke(pos,count>=7?'blast':'dust',size,count>=7?(graphicsMode==='performance'?8:13):count);return;}
 if(graphicsMode==='performance'||effects.length>135)return;
 for(let i=0;i<count;i++){
  const geo=geomSphere(.32),mat=new THREE.MeshBasicMaterial({color:i%2?0x535b56:0x77736a,transparent:true,opacity:.34,depthWrite:false});
  const m=new THREE.Mesh(geo,mat);m.position.copy(pos).add(new THREE.Vector3(rand(-.7,.7),rand(0,.6),rand(-.7,.7)));scene.add(m);
  effects.push({mesh:m,ttl:rand(.9,1.8),initial:2.1,scale:size*rand(2,4),vel:new THREE.Vector3(rand(-.3,.3),rand(.45,1.8),rand(-.3,.3)),gravity:0,dispose:true});
 }
}
function casing(){if(graphicsMode==='performance'||effects.length>125)return;const m=new THREE.Mesh(geomCyl(.035,.035,.13,6),new THREE.MeshStandardMaterial({color:0xb18a48,metalness:.65,roughness:.4}));m.position.copy(camera.position).add(new THREE.Vector3(.32,-.17,-.45).applyQuaternion(camera.quaternion));if(viewRig)m.scale.setScalar(.38);scene.add(m);effects.push({mesh:m,ttl:.38,initial:.38,vel:new THREE.Vector3(rand(.4,1.7),rand(.2,.9),rand(-.5,.5)),gravity:6,dispose:true});}
function spatialSound(pos){const dx=pos.x-player.x,dz=pos.z-player.z,distance=Math.hypot(dx,dz);return {distance,pan:(dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw))/Math.max(1,distance)}}
function playExplosionSound(pos){blastSound(activeMode==='campaign'?{campaign:true,...spatialSound(pos)}:undefined)}
let cameraShake=0;
function shotAtPlayer(damage,source){if(player.hp<=0||player.invuln>0)return;player.hp=clamp(player.hp-damage,0,100);damageOpacity=Math.max(damageOpacity,.7);cameraShake=.08;if(activeMode==='campaign'&&source?.mesh){damageBearing={x:source.mesh.position.x,z:source.mesh.position.z};damageBearingUntil=gameTime+1.05;}updateHud();if(player.hp<=0)endGame()}
function damageStructures(pos,kind){
 if(!riverTown())return;
 const reach=kind==='grenade'?2.45:2.8;
 const candidates=(worldRoot.userData.damageBuildings||[]).map(b=>({b,d:Math.hypot(Math.max(0,Math.abs(pos.x-b.x)-b.hx),Math.max(0,Math.abs(pos.z-b.z)-b.hz))})).filter(o=>o.d<reach).sort((a,b)=>a.d-b.d);
 const hit=candidates[0];if(!hit)return;
 const b=hit.b,result=worldRoot.userData.damageBuilding(b,pos,kind);
 worldSmoke(pos,'dust',result==='breach'?2.4:1.2,result==='breach'?9:4);
 if(result!=='breach'){toast('MASONRY DAMAGED');return;}
 worldRoot.updateMatrixWorld(true);npcSurfaceCover=blockers.filter(m=>m!==ground&&m.name!=='Walkable fighting ditch');
 campaignNav=createNavigation((x,z)=>npcBlocked(x,z,.82));
 for(const a of enemies){a.routeWait=0;a.waypoint=null;a.visionWait=0}
 sun.shadow.needsUpdate=true;toast('WALL BREACHED');
}
const projectileRay=new THREE.Raycaster();
function projectileWallHit(from,to){
 const d=to.clone().sub(from),len=d.length();if(len<.001)return null;
 projectileRay.set(from,d.multiplyScalar(1/len));projectileRay.near=.002;projectileRay.far=len;
 return projectileRay.intersectObjects(blockers,false)[0]||null;
}
function missileImpact(pos,power=8,enemy=true){explosion(pos,power/2,0xffae62,true);if(enemy){let d=distToPlayer(pos.x,pos.z);if(d<power)shotAtPlayer(Math.ceil((power-d)/power*29),'explosion')}else{for(let e of [...enemies,...tanks])if(!e.ally&&!e.dead){let d=Math.hypot(e.mesh.position.x-pos.x,e.mesh.position.z-pos.z);if(d<power)actorDamage(e,Math.round((power-d)/power*180),'air')}}}
function throwGrenade(){if(!gameRunning||paused||grenadeCount<=0)return;grenadeCount--;updateHud();const g=new THREE.Group(),core=orb(g,.21,0,0,0,0x384c32);scene.add(g);let dir=new THREE.Vector3();camera.getWorldDirection(dir);dir.y=.25;dir.normalize();g.position.copy(camera.position).addScaledVector(dir,1.2);shots.push({type:'grenade',mesh:g,vel:dir.multiplyScalar(20),ttl:2.25,bounce:0});toast(`${grenadeCount} GRENADES REMAIN`)}
function updateProjectiles(delta){for(let i=shots.length-1;i>=0;i--){let s=shots[i];s.ttl-=delta;if(s.type==='grenade'){const old=s.mesh.position.clone();s.vel.y-=15*delta;s.mesh.position.addScaledVector(s.vel,delta);if(riverTown()){const hit=projectileWallHit(old,s.mesh.position);if(hit&&hit.object!==ground&&hit.object.name!=='Walkable fighting ditch'){s.mesh.position.copy(old);s.vel.x=0;s.vel.z=0;s.vel.y=Math.min(s.vel.y,0)*.2;}}s.mesh.rotation.x+=delta*8;const floor=activeMode==='campaign'?playerGround(s.mesh.position.x,s.mesh.position.z):0;if(s.mesh.position.y<floor+.25){s.mesh.position.y=floor+.25;s.vel.y*=-.35;s.vel.x*=.7;s.vel.z*=.7}}else if(s.type==='shell'){const old=s.mesh.position.clone();s.mesh.position.addScaledVector(s.vel,delta);if(riverTown()){const hit=projectileWallHit(old,s.mesh.position);if(hit){s.mesh.position.copy(hit.point);s.ttl=0;}}s.mesh.rotation.x+=delta*.5;if(s.mesh.position.y<.2)s.ttl=0}else if(s.type==='bazooka'){
  const old=s.mesh.position.clone();s.mesh.position.addScaledVector(s.vel,delta);
  const dir=s.mesh.position.clone().sub(old),len=dir.length();projectileRay.set(old,dir.normalize());projectileRay.near=.001;projectileRay.far=len;
  const hit=projectileRay.intersectObjects([...blockers,...shootables.filter(m=>!m.userData.actor?.ally)],false)[0];
  if(hit){s.mesh.position.copy(hit.point);s.hitActor=hit.object.userData.actor;s.ttl=0}
 }else if(s.type==='rocket'){s.mesh.position.addScaledVector(s.vel,delta)}if(s.ttl<=0){if(s.type==='grenade'){damageStructures(s.mesh.position,'grenade');missileImpact(s.mesh.position.clone(),12,false);for(let e of [...enemies,...tanks]){if(!e.ally&&!e.dead){let d=e.mesh.position.distanceTo(s.mesh.position);if(d<11)actorDamage(e,Math.max(0,Math.round(340*(1-d/11))),'player')}}}else if(s.type==='shell'){damageStructures(s.mesh.position,'shell');missileImpact(s.mesh.position.clone(),9,s.enemy);}else if(s.type==='bazooka'){
  const p=s.mesh.position.clone();explosion(p,3.6,0xffb36b,true);damageStructures(p,'bazooka');
  const target=s.hitActor;if(target&&!target.ally&&!target.dead)actorDamage(target,target.type==='tank'?520:180,'player');
  for(const e of [...enemies,...tanks])if(e!==target&&!e.ally&&!e.dead){
   const dist=e.mesh.position.distanceTo(p);if(dist<4.8&&!projectileWallHit(p.clone().add(new THREE.Vector3(0,.15,0)),e.mesh.position.clone().add(new THREE.Vector3(0,1,0))))actorDamage(e,Math.round(150*(1-dist/4.8)),'player');
  }
 }else if(s.type==='rocket')missileImpact(s.mesh.position.clone(),16,s.enemy);scene.remove(s.mesh);shots.splice(i,1)}}}
function updateEffects(delta){for(let i=effects.length-1;i>=0;i--){let e=effects[i];if(e.type==='airmarker')continue;e.ttl-=delta;if(e.vel){e.mesh.position.addScaledVector(e.vel,delta);e.vel.y-=e.gravity*delta}if(e.scale){let t=1-e.ttl/e.initial;e.mesh.scale.setScalar(1+e.scale*t)}if(e.mesh.material?.opacity!==undefined)e.mesh.material.opacity=Math.max(0,e.ttl/e.initial)*.8;if(e.ttl<=0){scene.remove(e.mesh);if(e.dispose){if(e.mesh.geometry&&!Array.from(geoms.values()).includes(e.mesh.geometry))e.mesh.geometry.dispose();e.mesh.material?.dispose?.()}effects.splice(i,1)}}}
function shootShell(tank,targetX,targetZ){let dir=new THREE.Vector3(targetX-tank.mesh.position.x,0,targetZ-tank.mesh.position.z).normalize();let origin=tank.mesh.position.clone().add(new THREE.Vector3(0,2.35,0)).addScaledVector(dir,3.7);let g=new THREE.Group();orb(g,.19,0,0,0,0xf9c370);g.position.copy(origin);scene.add(g);let dest=new THREE.Vector3(targetX,0,targetZ);let seconds=dest.distanceTo(origin)/37;let vel=dest.sub(origin).divideScalar(Math.max(.1,seconds));shots.push({type:'shell',mesh:g,vel,ttl:seconds,enemy:!tank.ally});explosion(origin,.6,0xfff3b0,false)}
// River Town arcade armour moves only on short pre-validated dry road paths.
// A global fire interval keeps multiple active vehicles playable on mobile.
function armourCanMove(a,x,z){
 if(npcBlocked(x,z,3.15))return false;
 return [...enemies,...friends,...tanks].every(b=>b===a||b.dead||Math.hypot(x-b.mesh.position.x,z-b.mesh.position.z)>(b.type==='tank'?6.3:3.4))
   &&Math.hypot(x-player.x,z-player.z)>3.4;
}
function updateRiverArmour(a,dt){
 if(!campaign?.squadReady)return;
 const p=a.mesh.position,route=a.patrol;
 if(route&&campaign.stage===1){
  const target=route[a.patrolIndex],dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);
  if(d<.16)a.patrolIndex=1-a.patrolIndex;
  else{
   const heading=Math.atan2(dx,dz);a.mesh.rotation.y=turnToward(a.mesh.rotation.y,heading,dt*.8);
   const step=Math.min(d,a.speed*dt),nx=p.x+dx/d*step,nz=p.z+dz/d*step;
   if(Math.abs(Math.atan2(Math.sin(heading-a.mesh.rotation.y),Math.cos(heading-a.mesh.rotation.y)))<.30&&armourCanMove(a,nx,nz)){p.x=nx;p.z=nz;}
  }
 }
 const dx=player.x-p.x,dz=player.z-p.z,d=Math.hypot(dx,dz),want=Math.atan2(dx,dz);
 a.turret.rotation.y=turnToward(a.turret.rotation.y,want-a.mesh.rotation.y,dt*1.1);
 a.attackCD-=dt;
 if(d<85&&a.attackCD<=0&&campaign.armourFireWait<=0&&Math.abs(Math.atan2(Math.sin(want-a.mesh.rotation.y-a.turret.rotation.y),Math.cos(want-a.mesh.rotation.y-a.turret.rotation.y)))<.35){
  campaign.armourFireWait=5; a.attackCD=rand(10,15);
  shootShell(a,player.x+rand(-4,4),player.z+rand(-4,4));worldSmoke(p.clone().add(new THREE.Vector3(0,2,0)),'muzzle',.55,2);
 }
}
function updateTanks(delta){if(riverTown()&&campaign)campaign.armourFireWait=Math.max(0,campaign.armourFireWait-delta);for(const a of tanks){if(a.dead)continue;if(a.campaignArmour){updateRiverArmour(a,delta);continue;}let pos=a.mesh.position,enemy=a.ally?nearestEnemy(pos.x,pos.z):a.campaignArmour?null:nearestAlly(pos.x,pos.z);let tx=enemy?enemy.mesh.position.x:player.x,tz=enemy?enemy.mesh.position.z:player.z;let dx=tx-pos.x,dz=tz-pos.z,d=Math.hypot(dx,dz);let want=Math.atan2(dx,dz);a.mesh.rotation.y=turnToward(a.mesh.rotation.y,want,delta*.7);if(d>30&&d<160){let step=delta*a.speed;if(!nearObstacle(pos.x+dx/d*step,pos.z+dz/d*step,2.2)){pos.x+=dx/d*step;pos.z+=dz/d*step}}a.turret.rotation.y=turnToward(a.turret.rotation.y,want-a.mesh.rotation.y,delta*1.2);a.attackCD-=delta;if(d<95&&a.attackCD<=0){a.attackCD=a.campaignArmour?rand(8,13):rand(4.5,8);shootShell(a,tx+rand(-4,4),tz+rand(-4,4))}}}
function turnToward(from,to,max){let d=Math.atan2(Math.sin(to-from),Math.cos(to-from));return from+clamp(d,-max,max)}
const STANCES={stand:{eye:1.77,speed:6.1,label:'STANDING'},crouch:{eye:1.05,speed:3.45,label:'CROUCHED'},prone:{eye:.36,speed:1.65,label:'PRONE'}};
function refreshStanceUI(){
 const enabled=activeMode==='campaign';$('meleeBtn').classList.toggle('hidden',!enabled);$('meleeBtn').textContent=fittedBayonet()?'BAYONET':'MELEE';$('crouchBtn').classList.toggle('hidden',!enabled);$('proneBtn').classList.toggle('hidden',!enabled);
 $('stanceHud').classList.toggle('hidden',!enabled);
 for(const [id,stance] of [['crouchBtn','crouch'],['proneBtn','prone']]){const value=String(player.stance===stance);if($(id).getAttribute('aria-pressed')!==value)$(id).setAttribute('aria-pressed',value);}
 const label=STANCES[player.stance]?.label||'STANDING';const text=label+(riverTown()&&ditchAt(player.x,player.z)?' · DITCH':activeRuin(player.x,player.z)?' · RUIN':'');if($('stanceHud').textContent!==text)$('stanceHud').textContent=text;
}
function setStance(next){if(!canPlay()||activeMode!=='campaign'||!STANCES[next])return;player.stance=player.stance===next?'stand':next;if(player.stance!=='stand'){input.sprint=false;$('sprintBtn').setAttribute('aria-pressed','false');$('sprintBtn').classList.remove('down')}refreshStanceUI();}
function activeRuin(x,z){return riverTown()?worldRoot.userData.enterableRuins?.find(r=>Math.abs(x-r.x)<r.hx&&Math.abs(z-r.z)<r.hz):null;}
function exteriorRuinGoal(from,to){const r=activeRuin(to.x,to.z);if(!r)return to;return r.doors.filter(p=>!npcBlocked(p.x,p.z,.82)).sort((a,b)=>Math.hypot(a.x-from.x,a.z-from.z)-Math.hypot(b.x-from.x,b.z-from.z))[0]||to;}
function playerGround(x,z){return riverTown()?ditchHeight(x,z):0;}
function npcBlocked(x,z,r=.7){return nearObstacle(x,z,r)||(riverTown()&&ditchNavBlocked(x,z,r));}
function nearObstacle(x,z,r=0.65){if(theatre==='normandy')return normandyBlocked(obstacles,x,z,r);if(Math.abs(x)>132||Math.abs(z)>132)return true;for(let o of obstacles)if(Math.hypot(x-o.x,z-o.z)<o.r+r)return true;return false}
const SOLDIER_CLEARANCE=1.12;
function entersSoldierSpace(x,z,nx,nz,otherX,otherZ,clearance=SOLDIER_CLEARANCE){
  const before=Math.hypot(x-otherX,z-otherZ),after=Math.hypot(nx-otherX,nz-otherZ);
  // Allow an already-overlapping actor to move out rather than get stuck.
  return after<clearance&&after<before-1e-6;
}
function playerStepBlocked(x,z){
  if(riverTown()?normandyBlocked(obstacles,x,z,.5,false):nearObstacle(x,z,.5))return true;
  return [...enemies,...friends,...(riverTown()?tanks:[])].some(a=>!a.dead&&entersSoldierSpace(player.x,player.z,x,z,a.mesh.position.x,a.mesh.position.z,a.type==='tank'?3.1:SOLDIER_CLEARANCE));
}
function soldierCanStep(a,x,z){
  return !(activeMode==='campaign'?npcBlocked(x,z,.7):nearObstacle(x,z,.7))&&!entersSoldierSpace(a.mesh.position.x,a.mesh.position.z,x,z,player.x,player.z);
}
// Original Normandy game characters: shared navigation, actual static cover checks,
// separate guard and player damage. Legacy theatre behavior is untouched.
// Exactly one current, height-aware segment is used for direct NPC fire,
// visibility, and tracer clipping. No cached visibility can authorize damage.
function campaignTargetY(to){return to===player?(player.groundY||0)+(player.eye??1.77)-.12:(to.y||0)+1.55;}
function campaignRayHit(from,to){
 npcDir.subVectors(to,from);const len=npcDir.length();if(len<.012)return null;
 npcRay.set(from,npcDir.multiplyScalar(1/len));npcRay.near=.005;npcRay.far=Math.max(.005,len-.005);
 const list=Math.min(from.y,to.y)<.06?blockers:npcSurfaceCover;
 return npcRay.intersectObjects(list,false)[0]||null;
}
function campaignSight(from,to){
 npcStart.set(from.x,(from.y||0)+1.65,from.z);npcEnd.set(to.x,campaignTargetY(to),to.z);
 return !campaignRayHit(npcStart,npcEnd);
}
function campaignCanStep(a,x,z){
 if(!soldierCanStep(a,x,z))return false;
 const p=a.mesh.position;return ![...enemies,...friends,...(riverTown()?tanks:[])].some(b=>b!==a&&!b.dead&&entersSoldierSpace(p.x,p.z,x,z,b.mesh.position.x,b.mesh.position.z,b.type==='tank'?3.1:SOLDIER_CLEARANCE));
}
function moveCampaignActor(a,to,dt){
 const p=a.mesh.position,dx=to.x-p.x,dz=to.z-p.z,d=Math.hypot(dx,dz);if(d<.06||a.speed<=0)return false;
 // Smooth velocity and heading before checking the identical solid collision
 // and actor clearance. Fall back to the original route direction when blocked.
 const wanted=Math.atan2(dx,dz),previous=a.motionHeading??wanted;
 const smoothHeading=turnToward(previous,wanted,dt*7.0);
 a.motionSpeed=(a.motionSpeed??0)+(a.speed-(a.motionSpeed??0))*(1-Math.exp(-dt*9));
 let amount=Math.min(d,Math.max(.025,a.motionSpeed)*dt);
 let angles=[smoothHeading,wanted,wanted+.55,wanted-.55,wanted+1.1,wanted-1.1,wanted+1.65,wanted-1.65];
 if(riverTown()&&!a.ally){
  // Local pedestrian-style spacing for fictional animated actors. Slow
  // smoothly behind a nearby actor instead of vibrating against its collider.
  let spacing=1,awayX=0,awayZ=0;
  for(const b of enemies){if(b===a||b.dead)continue;const bx=b.mesh.position.x-p.x,bz=b.mesh.position.z-p.z,r=Math.hypot(bx,bz);if(r<.001||r>2.8)continue;
   const ahead=(bx*Math.sin(wanted)+bz*Math.cos(wanted))/r;
   if(ahead>.55)spacing=Math.min(spacing,Math.max(.22,(r-1.30)/1.25));
   const weight=(2.8-r)/2.8;awayX-=bx/r*weight;awayZ-=bz/r*weight;
  }
  const steer=Math.atan2(Math.sin(wanted)+awayX*.48,Math.cos(wanted)+awayZ*.48);
  const side=(a.squadIndex??0)%2?1:-1;
  angles=[turnToward(smoothHeading,steer,dt*4),steer,wanted,wanted+side*.42,wanted-side*.42,wanted+side*.85,wanted-side*.85];
  amount*=spacing*(a.approachPace??1);
 }
 for(const angle of angles){
  const nx=p.x+Math.sin(angle)*amount,nz=p.z+Math.cos(angle)*amount;
  if(campaignCanStep(a,nx,nz)){p.x=nx;p.z=nz;a.motionHeading=angle;return true}
 }
 a.motionSpeed*=Math.exp(-dt*8);return false;
}
const squadHazards=[];
function clearSquadHazards(){for(const h of squadHazards.splice(0)){h.mesh.removeFromParent();h.mesh.geometry.dispose();h.mesh.material.dispose()}}
function queueSquadHazard(a){
 if(squadHazards.length>=1)return false;
 const x=player.x,z=player.z,radius=3.1;
 const mesh=new THREE.Mesh(new THREE.RingGeometry(radius-.20,radius,32),new THREE.MeshBasicMaterial({color:0xff7752,transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false}));
 mesh.rotation.x=-PI/2;mesh.position.set(x,playerGround(x,z)+.085,z);scene.add(mesh);
 squadHazards.push({mesh,x,z,radius,remaining:a.role==='mortar'?2.1:1.6,kind:a.role,source:a});
 return true;
}
function squadPlayerHit(amount,source){
 if(campaign.pressureWait>0)return;
 campaign.pressureWait=.24;shotAtPlayer(amount,source);
}
function updateSquadHazards(dt){
 if(!campaign)return;
 campaign.pressureWait=Math.max(0,campaign.pressureWait-dt);
 for(let i=squadHazards.length-1;i>=0;i--){
  const h=squadHazards[i];h.remaining-=dt;h.mesh.material.opacity=.48+.44*Math.abs(Math.sin(h.remaining*8));
  if(h.remaining>0)continue;
  h.mesh.removeFromParent();h.mesh.geometry.dispose();h.mesh.material.dispose();squadHazards.splice(i,1);
  if(!gameRunning)continue;
  explosion(new THREE.Vector3(h.x,.2,h.z),1.4,0xffb76d,true);
  if(Math.hypot(player.x-h.x,player.z-h.z)<h.radius&&(h.kind==='mortar'||campaignSight(h.source.mesh.position,player)))squadPlayerHit(h.kind==='mortar'?13:16,h.source);
 }
}
function updateCampaignSoldiers(dt){
 const diff=DIFFICULTIES[campaign.difficulty];updateSquadHazards(dt);
 if(campaign.stage===1&&!campaign.squadReady)return;
 for(const a of [...enemies,...friends]){
  if(a.dead||!gameRunning)continue;
  const p=a.mesh.position,ox=p.x,oz=p.z;a.attackCD-=dt;
  if(riverTown()&&!a.ally&&a.approachDelay>0)a.approachDelay=Math.max(0,a.approachDelay-dt);a.senseWait=(a.senseWait??0)-dt;
  if(a.senseWait<=0){
   // Sense at a limited interval; the firing event itself checks current line of sight.
   a.senseWait=.22;
   if(a.ally){
    const sorted=enemies.filter(e=>!e.dead).sort((u,v)=>p.distanceToSquared(u.mesh.position)-p.distanceToSquared(v.mesh.position));
    a.campaignTarget=sorted.find(e=>p.distanceTo(e.mesh.position)<58&&campaignSight(p,e.mesh.position))||null;
   }else{
    a.campaignTarget=null;
    if(!campaignSight(p,player)){
     a.campaignTarget=friends.find(f=>!f.dead&&p.distanceTo(f.mesh.position)<14&&campaignSight(p,f.mesh.position))||null;
    }
   }
  }
  const actor=a.campaignTarget&&!a.campaignTarget.dead?a.campaignTarget:null;
  const to=actor?.mesh.position??player,dist=Math.hypot(to.x-p.x,to.z-p.z);
  const hasTarget=!a.ally||!!actor;
  a.visionWait=(a.visionWait??0)-dt;
  if(a.visionWait<=0){a.visibleTarget=hasTarget&&dist<72&&campaignSight(p,to);a.visionWait=.24}
  let moving=false;
  // Guard AI stays in its assigned position. Enemies navigate around level geometry.
  if(!a.campaignGuard&&!a.ally&&a.speed>0&&!(a.approachDelay>0)&&(!a.visibleTarget||dist>(a.approachStop??17))){
   a.routeWait=(a.routeWait??0)-dt;
   if(a.routeWait<=0||!a.waypoint||Math.hypot(a.waypoint.x-p.x,a.waypoint.z-p.z)<.6){
    a.waypoint=campaignNav?.next(p,riverTown()?exteriorRuinGoal(p,ditchApproach(p,to)):to)||null;a.routeWait=.48;
   }
   if(a.waypoint)moving=moveCampaignActor(a,a.waypoint,dt);
   if(!moving)a.routeWait=0;
  }
  if(!moving&&!a.ally)a.motionSpeed=(a.motionSpeed??0)*Math.exp(-dt*10);
  const heading=moving?Math.atan2(p.x-ox,p.z-oz):Math.atan2(to.x-p.x,to.z-p.z);
  if(hasTarget||moving)a.mesh.rotation.y=turnToward(a.mesh.rotation.y,heading,dt*(a.ally?4:3.8));
  const moved=Math.hypot(p.x-ox,p.z-oz);
  if(a.periodRig){a.mesh.position.y=0;poseNormandyInfantry(a,dt,moved>.0001,moved/Math.max(dt,.001),hasTarget&&a.visibleTarget&&!moving)}
  else{a.phase+=dt*8;for(let i=0;i<2;i++)a.legs[i].rotation.x=moving?Math.sin(a.phase+i*PI)*.42:0;a.mesh.updateMatrixWorld(true)}
  if(!hasTarget||dist>58||a.attackCD>0||a.approachDelay>0||moving||!campaignSight(p,to))continue;
  const role=a.role||'infantry';
  if(!a.ally&&(role==='mortar'||role==='launcher')){
    a.attackCD=queueSquadHazard(a)?rand(5.5,7.5)*diff.tempo:1.2;
    if(a.periodRig)a.periodRig.recoil=.9;continue;
  }
  a.attackCD=(a.ally?rand(2.0,3.1):rand(1.9,3.0)*diff.tempo);
  if(a.periodRig)a.periodRig.recoil=.9;
  const start=new THREE.Vector3(p.x,(p.y||0)+1.65,p.z),end=new THREE.Vector3(to.x,campaignTargetY(to),to.z);
  const chance=a.ally?.45:Math.min(.68,Math.max(.12,.62-dist*.006)*diff.pressure);
  let hits=Math.random()<chance;
  if(!hits)end.add(new THREE.Vector3(rand(-2,2),rand(-.65,.75),rand(-2,2)));
  const obstruction=campaignRayHit(start,end);
  if(obstruction){end.copy(obstruction.point);hits=false;}
  muzzle(start,end,a.ally?0xe9dd92:0xff8a58);worldSmoke(start,'muzzle',.25,1);
  if(!a.ally&&role==='mg42'){muzzle(start,end,0xffad72);}
  const dx=p.x-player.x,dz=p.z-player.z,d=Math.hypot(dx,dz);
  fireSound(a.ally?'Rifle':role==='mg42'?'Machine gun':'Bolt-action',{remote:true,distance:d,pan:(dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw))/Math.max(1,d)});
  if(hits){
   if(a.ally&&actor)actorDamage(actor,rand(12,24),'ally');
   else if(actor?.ally){actor.health-=randi(8,15);if(actor.health<=0)killActor(actor,'enemy');else if(actor.periodRig)actor.periodRig.hit=1;}
   else if(!a.ally)squadPlayerHit(role==='mg42'?randi(6,10):randi(3,7),a);
  }
 }
 updateFallen(dt);
}
function updateSoldiers(delta){if(activeMode==='campaign'&&campaign){updateCampaignSoldiers(delta);return}for(let a of [...enemies,...friends]){if(a.dead)continue;let ap=a.mesh.position;const oldX=ap.x,oldZ=ap.z;let target=a.ally?nearestEnemy(ap.x,ap.z):nearestAlly(ap.x,ap.z);let tx=target?target.mesh.position.x:player.x,tz=target?target.mesh.position.z:player.z;const dx=tx-ap.x,dz=tz-ap.z,d=Math.hypot(dx,dz),toward=Math.atan2(dx,dz);a.mesh.rotation.y=turnToward(a.mesh.rotation.y,toward,delta*2.4);a.attackCD-=delta;if(a.coverCycle===undefined){a.coverCycle=rand(0,TAU);a.coverShift=rand(.7,2.1)}a.coverCycle+=delta*a.coverShift;
 let hasCover=obstacles.some(o=>o.hx!==undefined?Math.hypot(Math.max(0,Math.abs(o.x-ap.x)-o.hx),Math.max(0,Math.abs(o.z-ap.z)-o.hz))<3.3:Math.hypot(o.x-ap.x,o.z-ap.z)<o.r+3.3);
 let move=a.ally?d>20:(d>18&&!hasCover||d>36);if(!a.campaignGuard&&move&&d<180){let speed=delta*a.speed,mx=dx/Math.max(.01,d)*speed,mz=dz/Math.max(.01,d)*speed;
 if(!a.ally&&d<55){let weave=Math.sin(a.coverCycle)*.7;mx+=dz/Math.max(.01,d)*weave*speed;mz-=dx/Math.max(.01,d)*weave*speed;}if(soldierCanStep(a,ap.x+mx,ap.z+mz)){ap.x+=mx;ap.z+=mz}else if(soldierCanStep(a,ap.x-mz,ap.z+mx)){ap.x-=mz;ap.z+=mx}}else if(!a.campaignGuard&&d>.001&&d<28){let speed=delta*.7*a.strafe;if(soldierCanStep(a,ap.x+dz/d*speed,ap.z-dx/d*speed)){ap.x+=dz/d*speed;ap.z-=dx/d*speed}}const moved=Math.hypot(ap.x-oldX,ap.z-oldZ);if(a.periodRig){a.mesh.position.y=0;poseNormandyInfantry(a,delta,moved>.0001,moved/Math.max(delta,.001),d<69&&(!a.ally||!!target)&&(!move||a.attackCD<.75))}else{setSoldierAnimation(a,moved>.0001);a.phase+=delta*9;let bob=move?Math.sin(a.phase)*.11:.01;for(let i=0;i<2;i++)a.legs[i].rotation.x=move?Math.sin(a.phase+i*PI)*.42:0;a.mesh.position.y=bob*.4;}
 if(d<69&&a.attackCD<=0&&(!a.campaignGuard||target)){if(a.periodRig)a.periodRig.recoil=.9;a.attackCD=a.ally?rand(.65,1.8):rand(1.8,3.5);let start=new THREE.Vector3(ap.x,1.7,ap.z),end=new THREE.Vector3(tx+(Math.random()-.5)*2,1.4,tz+(Math.random()-.5)*2);muzzle(start,end,a.ally?0xe9dd92:0xff8a58);const soundDx=ap.x-player.x,soundDz=ap.z-player.z,soundDistance=Math.hypot(soundDx,soundDz);fireSound(a.ally?'Rifle':'Bolt-action',{remote:true,distance:soundDistance,pan:(soundDx*Math.cos(player.yaw)-soundDz*Math.sin(player.yaw))/Math.max(1,soundDistance)});if(a.ally&&target){let chance=Math.max(.23,.66-d*.004);if(Math.random()<chance){if(target.type==='tank'){actorDamage(target,rand(4,12),'ally')}else{actorDamage(target,rand(22,55),'ally')}}}else if(!a.ally){let threat=Math.max(.06,.33-d*.0028)*(hasCover?.72:1);if(Math.random()<threat){shotAtPlayer(randi(3,8),a)}}}
 }}
function updatePlanes(delta){for(let i=planes.length-1;i>=0;i--){let p=planes[i];p.t+=delta;let angle=p.angle;const dir=new THREE.Vector3(-Math.sin(angle),0,-Math.cos(angle));p.mesh.position.addScaledVector(dir,delta*41);p.mesh.position.y=35+Math.sin(p.t*1.4)*1.4;let d=distToPlayer(p.mesh.position.x,p.mesh.position.z);if(d<65&&!p.struck){p.struck=true;for(let n=0;n<3;n++){let target=p.ally?nearestEnemy(p.mesh.position.x,p.mesh.position.z):null,tx=target?target.mesh.position.x:player.x,tz=target?target.mesh.position.z:player.z;let x=tx+dir.x*(n-1)*6+rand(-5,5),z=tz+dir.z*(n-1)*6+rand(-5,5);let a={type:'airmarker',ttl:rand(.1,.6),enemy:!p.ally,x,z};effects.push(a);}}
 if(p.t>9){worldRoot.remove(p.mesh);planes.splice(i,1)}}}
function updateAirBombs(delta){for(let i=effects.length-1;i>=0;i--){let a=effects[i];if(a.type==='airmarker'){a.ttl-=delta;if(a.ttl<=0){missileImpact(new THREE.Vector3(a.x,.1,a.z),11,a.enemy);effects.splice(i,1)}}}}
function fireRocket(){if(theatre==='pacific'||theatre==='africa'){spawnPlane(false);return}announce('V-2 ROCKET ALERT','TAKE COVER — ROCKET INBOUND',3);let g=group(scene,player.x+rand(-28,28),75,player.z+rand(-28,28));cyl(g,.52,.52,7,0,0,0,0xc2c2b3);const cone=new THREE.Mesh(new THREE.ConeGeometry(.52,1.65,8),material(0xaaa9a3));cone.position.y=4.3;g.add(cone);let pos=g.position.clone();shots.push({type:'rocket',mesh:g,vel:new THREE.Vector3(0,-30,0),ttl:2.43,enemy:true})}
function updateWave(delta){if(!gameRunning||paused||isDead)return;if(pendingSpawns>0){spawnTimer-=delta;if(spawnTimer<=0&&enemies.length<Math.min(18,6+round*2)){if(spawnSoldier(false)){pendingSpawns--;spawnTimer=rand(.7,1.65)}else spawnTimer=.5}}const alive=enemies.length+tanks.filter(t=>!t.ally).length;if(alive===0&&pendingSpawns<=0&&nextWaveAt===0){nextWaveAt=gameTime+5.1;let bonus=round*85;addPoints(bonus);player.hp=Math.min(100,player.hp+18);reserve=Math.min(gun.stock,reserve+gun.mag*2);grenadeCount=Math.min(3,grenadeCount+1);announce(`WAVE ${round} CLEARED`,`+${bonus} POINTS · RESUPPLIED · +18 HEALTH`,3.5);if(round>save.best){save.best=round;persist()}updateHud()}if(nextWaveAt>0&&gameTime>=nextWaveAt){nextWaveAt=0;startWave()}}
function startWave(){round++;waveStarted=gameTime;pendingSpawns=4+round*2;spawnTimer=1;announText='';announce(`WAVE ${round}`,round===1?'ENEMY INFANTRY APPROACHING':'HOLD YOUR POSITION',2.6);if(round%3===0)spawnTank(false);if(round>=4&&round%4===0)spawnTank(false);if(round%3===2&&round>2)spawnTank(true);if(round%4===2)spawnPlane(true);if(round%5===0)spawnPlane(false);if(round>=6&&round%6===0)rocketAt=gameTime+3.5;if(round===1){spawnSoldier(true);spawnSoldier(true)}updateHud()}
function updateHud(){if(!gameRunning)return;$('theatreHud').textContent=THEATRES[theatre].date;if(activeMode==='campaign'&&campaign){$('waveHud').textContent='MISSION 1';$('enemiesHud').textContent=campaign.stage===1?`/ ${enemies.length+campaign.pending} LEFT`:`/ ${campaign.stage+1} OF 3`;}else{$('waveHud').textContent=`WAVE ${round}`;$('enemiesHud').textContent=`/ ${enemies.length+tanks.filter(t=>!t.ally).length+pendingSpawns} LEFT`;}$('healthText').textContent=Math.max(0,Math.round(player.hp));$('healthBar').style.width=player.hp+'%';$('killsHud').textContent=`${killsThisRun} KILLS · ${grenadeCount} FRAG`;$('gunHud').textContent=gun.name.toUpperCase();$('gunDetail').textContent=`${gun.nation.toUpperCase()} · ${gun.klass.toUpperCase()}`;$('ammoHud').textContent=ammo;$('ammoHud').classList.toggle('lowAmmo',ammo<=Math.max(1,Math.floor(gun.mag*.2)));$('reserveHud').textContent=`/ ${reserve}`;$('creditsHud').textContent=`${save.credits} UNLOCK POINTS`}
// Original, stylized first-person rifle mesh: appearance only, no functional geometry.
// Rounded silhouette and restrained sleeves keep the scene visible on portrait screens.
let rifleWoodMaterial;
function rifleWood(){
 if(rifleWoodMaterial)return rifleWoodMaterial;
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;
 const ctx=canvas.getContext('2d'),gradient=ctx.createLinearGradient(0,0,128,0);
 gradient.addColorStop(0,'#51301f');gradient.addColorStop(.45,'#95633b');gradient.addColorStop(1,'#533522');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,256);
 let seed=109;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<180;i++){const x=random()*128,w=random()*2+.3;ctx.strokeStyle=random()<.5?'rgba(35,19,10,.15)':'rgba(218,167,102,.12)';ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,0);ctx.bezierCurveTo(x+random()*9-4,80,x+random()*9-4,175,x,256);ctx.stroke()}
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
 rifleWoodMaterial=new THREE.MeshStandardMaterial({map,roughness:.83});return rifleWoodMaterial;
}
function rifleLoft(g,sections,mat){
 const n=12,vertices=[],uv=[],indices=[];
 for(let j=0;j<sections.length;j++){const[z,y,w,h]=sections[j];for(let k=0;k<=n;k++){const angle=k/n*TAU;vertices.push(Math.cos(angle)*w,y+Math.sin(angle)*h,z);uv.push(k/n,j/(sections.length-1));if(j&&k){const a=j*(n+1)+k;indices.push(a,a-n-2,a-1,a,a-n-1,a-n-2)}}}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
 // Section order runs from the camera-facing end to the far tip.
 const m=new THREE.Mesh(geometry,mat);g.add(m);return m;
}
function dressRifle(g){
 const steel=material(0x3c4241,.64,.4),dark=material(0x272b2b,.73,.25),wood=rifleWood(),cloth=material(0x6d7255,.96),skin=material(0xa78566,.95);
 rifleLoft(g,[[.32,-.085,.055,.07],[.28,-.08,.065,.066],[.13,-.049,.057,.05],[.025,-.02,.046,.041],[-.21,-.025,.052,.049],[-.49,-.014,.047,.041],[-.64,-.01,.032,.028],[-.66,-.01,.024,.02]],wood);
 rifleLoft(g,[[.15,.018,.041,.027],[.095,.035,.05,.038],[-.12,.035,.05,.038],[-.22,.031,.041,.028]],steel);
 rifleLoft(g,[[-.23,.025,.032,.028],[-.55,.025,.031,.026],[-.65,.026,.023,.023],[-.66,.026,.021,.02]],wood);
 rifleLoft(g,[[-.57,.043,.019,.018],[-.88,.043,.016,.016],[-.90,.043,.014,.014]],dark);
 for(const z of [-.42,-.63])rifleLoft(g,[[z+.016,.006,.047,.052],[z-.016,.006,.047,.052]],dark);
 const rounded=(mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),mat);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.rotation.set(rx,ry,rz);g.add(mesh);return mesh};
 // Small silhouette details for the sight and the player's hands; only ornamental.
 rounded(dark,0,.083,.035,.038,.023,.028);rounded(dark,0,.063,-.86,.013,.021,.022);
 rounded(skin,.024,-.066,.095,.054,.064,.092,0,0,-.24);
 rounded(skin,-.035,-.043,-.38,.050,.045,.094,0,.12,.2);
 rounded(cloth,.105,-.185,.22,.084,.085,.23,.45,-.43,-.16);
 rounded(cloth,-.093,-.155,-.097,.076,.075,.32,.40,-.20,.15);
}
const BAYONET_IDS=new Set(['garand','kar98','mosin','arisaka','carcano']);
let bayonetEnabled=false,meleeUntil=0;
function fittedBayonet(){return activeMode==='campaign'&&bayonetEnabled&&BAYONET_IDS.has(gun.id);}
function meleeAttack(){
 if(!canPlay()||activeMode!=='campaign'||reloadDone>0||gameTime<meleeUntil)return;
 const fitted=fittedBayonet();meleeUntil=gameTime+.58;shotAt=Math.max(shotAt,gameTime+.42);
 scene.updateMatrixWorld(true);const dir=new THREE.Vector3();camera.getWorldDirection(dir);
 raycaster.set(camera.position,dir);raycaster.near=.01;raycaster.far=fitted?2.2:1.55;
 const hit=raycaster.intersectObjects([...shootables,...blockers],false)[0],a=hit?.object.userData.actor;
 if(a&&!a.ally&&a.type==='soldier'){actorDamage(a,fitted?120:55,'player');toast(fitted?'BAYONET HIT':'MELEE HIT');}
 else if(hit) spark(hit.point,0xddd2a9,3);
}
function buildGun(){if(viewRig){disposeRifleView(viewRig);viewRig=null;viewGun=null;}if(viewGun){viewGun.removeFromParent();const cached=new Set(geoms.values());viewGun.traverse(o=>{if(o.geometry&&!cached.has(o.geometry))o.geometry.dispose()})}if(theatre==='normandy'&&(activeMode==='campaign'||gun.id==='garand')){try{viewRig=activeMode==='campaign'?createCampaignWeaponView(gun.id,graphicsMode,fittedBayonet()):createRifleView(graphicsMode);viewGun=viewRig.root;viewScene.add(viewGun);(viewRig.campaign?poseCampaignWeaponView:poseRifleView)(viewRig,0,{ads:false,move:0,phase:0,reload:0,kick:0,aspect:camera.aspect,quality:graphicsMode});return;}catch(e){if(viewRig)disposeRifleView(viewRig);viewRig=null;viewGun=null;console.warn('First-person rig unavailable; using legacy visual',e)}}viewGun=group(camera);const g=viewGun;if(gun.id==='garand'){dressRifle(g);viewGun.position.set(.29,-.28,-.76);viewGun.rotation.y=.055}else{colorizeWeapon(g,gun);viewGun.position.set(.41,-.45,-.77);viewGun.rotation.y=-.04}}
function colorizeWeapon(g,w){const metal=0x333a37,wood=['garand','kar98','mosin','arisaka','carcano','bar','bren'].includes(w.id)?0x806344:0x303a34;box(g,.27,.2,.91,0,0,-.35,metal);box(g,.29,.23,.48,.05,-.1,.24,wood,-.36);box(g,.12,.14,.74,0,.02,-1.1,metal);box(g,.16,.13,.25,0,.02,-1.42,0x202826);box(g,.13,.4,.15,0,-.27,-.39,metal,.13);box(g,.26,.12,.16,0,.16,-.42,metal);box(g,.08,.09,.09,0,.22,-1.02,0xbab49d);box(g,.1,.09,.12,0,.22,-1.28,0xbab49d);if(w.klass==='LMG'||w.klass==='Machine gun'){box(g,.35,.14,.8,0,-.12,-.65,metal);box(g,.27,.37,.31,0,-.33,-.47,0x5c625b)}else if(w.klass==='SMG'){box(g,.19,.14,.42,0,-.05,-.7,metal)}const arm=box(g,.27,.27,.63,.33,-.19,.22,0xa78c68,.12,0,.2);arm.material=material(0x87785d);box(g,.26,.27,.64,-.3,-.24,.18,0x81745d,.12,0,-.15)}
function equipGun(w,notify=true){
 if(notify&&gameRunning){if(w.id===gun.id)return;runAmmo.set(gun.id,{ammo,reserve})}
 const remembered=notify&&gameRunning?runAmmo.get(w.id):null;
 autoReloadAt=0;input.fireQueued=-1;gun=w;ammo=remembered?.ammo??gun.mag;reserve=remembered?.reserve??gun.stock;reloadDone=0;if(gameRunning&&ammo===0&&reserve>0)autoReloadAt=gameTime+.3;save.selected=w.id;persist();buildGun();if(notify)toast(`EQUIPPED: ${gun.name.toUpperCase()}`);updateHud()}
function switchGun(){if(!canPlay())return;let unlocked=availableWeapons().filter(w=>save.unlocked.includes(w.id)),i=unlocked.findIndex(w=>w.id===gun.id);if(unlocked.length<2){toast('UNLOCK MORE WEAPONS IN ARMOURY');return}equipGun(unlocked[(i+1)%unlocked.length]);}
function reload(){if(!gameRunning||paused||isDead||reloadDone>0||ammo>=gun.mag||reserve<=0)return;reloadDone=gameTime+gun.reload;autoReloadAt=0;toast('RELOADING…',gun.reload*.8);updateHud()}
function completeReload(){let n=Math.min(gun.mag-ammo,reserve);ammo+=n;reserve-=n;reloadDone=0;updateHud()}
function shoot(){if(!gameRunning||paused||isDead||reloadDone>0||gameTime<shotAt)return;if(ammo<=0){reload();return}shotAt=gameTime+60/gun.rpm;ammo--;weaponKick=Math.min(.17,weaponKick+.045);flashOpacity=Math.max(flashOpacity,viewRig?.018:.06);if(viewRig)(viewRig.campaign?flashCampaignWeaponView:flashRifleView)(viewRig,graphicsMode);const start=camera.position.clone(),dir=new THREE.Vector3();camera.getWorldDirection(dir);const sp=gun.spread*(adsHeld?.38:1);dir.x+=rand(-sp,sp);dir.y+=rand(-sp,sp);dir.z+=rand(-sp,sp);dir.normalize();if(gun.id==='bazooka'&&riverTown()){
 const rocket=new THREE.Group();orb(rocket,.09,0,0,0,0xe3b45f);scene.add(rocket);rocket.position.copy(start);shots.push({type:'bazooka',mesh:rocket,vel:dir.multiplyScalar(34),ttl:3.8});
 worldSmoke(start,'muzzle',.6,4);playExplosionSound(start);autoReloadAt=gameTime+.3;updateHud();return;
 }raycaster.set(start,dir);raycaster.far=165;let hit=raycaster.intersectObjects([...shootables,...blockers],false)[0];let end=hit?hit.point:start.clone().addScaledVector(dir,155);let tracerStart=start.clone().addScaledVector(dir,1.1).add(new THREE.Vector3(.24,-.19,0));if(viewRig){viewScene.updateMatrixWorld(true);camera.updateMatrixWorld(true);const p=camera.localToWorld(viewRig.muzzle.getWorldPosition(new THREE.Vector3()));if(p.distanceTo(start)<end.distanceTo(start))tracerStart=p;else tracerStart=start.clone().addScaledVector(dir,Math.min(.2,end.distanceTo(start)*.3));}muzzle(tracerStart,end.clone(),0xffd99c);if(hit){let actor=hit.object.userData.actor;if(actor&&!actor.ally){let head=actor.type==='soldier'&&(hit.object===actor.head||hit.object===actor.helmet);let damage=gun.dmg*(head?1.9:1)*(actor.type==='tank'?.38:1);actorDamage(actor,damage,'player',head)}else if(!actor){spark(end,0xeebc79,4);if(activeMode==='campaign'&&theatre==='normandy'&&effects.length<125)smokePuff(end,.27,2)}}if(ammo<=0)autoReloadAt=gameTime+.3;player.pitch=clamp(player.pitch+rand(.001,.005)*(adsHeld?.5:1),-1.25,1.2);playShotSound(gun.klass);casing();updateHud()}
function playShotSound(klass){fireSound(klass)}
// Campaign map uses the existing fictional street grid; explicit road points are tested for collision.
// A single entry region on the fictional village map. Whole roster activates together.
const missionSpawns=[];
for(let z=-39;z>=-100;z-=2.7)for(const x of [0,-2.7,2.7,-5.4,5.4,-8.1,8.1])missionSpawns.push([x,z]);
function spawnCampaignAt(ally,index){
 const sector=index%3,riverSpawns=[];
 // The original map has three broad spawn bands. Cycle them so every
 // staged batch has visible spread rather than one dense queue.
 const bands=[[-3,0,3],[-9,-14,-19,-24,-29,-34,-39], [9,14,19,24,29,34,39]];
 for(let band=0;band<3;band++){
  const cols=bands[(sector+band)%3];
  for(let z=-48;z>=-92;z-=4)for(const x of cols)riverSpawns.push([x,z]);
 }
 const candidates=riverTown()?(ally?[[5,-12],[-5,-12]]:riverSpawns):(ally?[[3,-15],[-3,-17]]:missionSpawns);
 const occupied=[...friends,...enemies,...tanks].filter(a=>!a.dead);
 let point=null;
 for(let j=0;j<candidates.length;j++){
  const [x,z]=candidates[(ally?index+j:j)%candidates.length];
  if(!npcBlocked(x,z,.95)&&Math.hypot(x-player.x,z-player.z)>(ally?3:9)&&occupied.every(a=>Math.hypot(x-a.mesh.position.x,z-a.mesh.position.z)>(a.type==='tank'?5.5:2.7))&&(!riverTown()||ally||campaignNav?.reachable({x,z},{x:0,z:-15}))){point={x,z};break}
 }
 if(!point&&ally)point=safeNormandySpawn(5,16,.95);
 if(!point)return false;
 const role=ally?'infantry':squadRoster(campaign?.difficulty,campaign?.mission)[index]||'infantry';
 const a=buildSoldier(ally,role,index);a.role=role;
 if(ally)a.campaignGuard=true;
 else{a.squadIndex=index;a.attackCD=.8+(index%5)*.18;a.senseWait=(index%5)*.035;a.visionWait=(index%5)*.036;a.mesh.rotation.y=0;if(riverTown()){a.approachDelay=(index%6)*.21+Math.floor(index/6)*.31;a.approachPace=.88+(index%4)*.055;a.approachStop=13+(index%5)*.85;}}
 a.mesh.position.set(point.x,0,point.z);(ally?friends:enemies).push(a);
 if(!ally&&campaign?.stage===1&&!campaign.squadReady)a.mesh.visible=false;else registerActor(a);
 replaceSoldierBody(a);return true;
}
function batchArmour(a){
 // Merge static hull and independently rotating turret, by material.
 for(const part of [a.mesh.children[0],a.turret,...[a.mesh.children[0],a.turret].flatMap(g=>g.children.filter(o=>o.userData.armourDecoration))]){
  const buckets=new Map();
  for(const child of [...part.children])if(child.isMesh&&!child.isInstancedMesh){
   child.updateMatrix();const g=child.geometry.clone().applyMatrix4(child.matrix);
   const geo=g.index?g.toNonIndexed():g;if(geo!==g)g.dispose();
   const list=buckets.get(child.material)||[];list.push(geo);buckets.set(child.material,list);part.remove(child);
  }
  for(const [mat,list] of buckets){const geo=mergeGeometries(list);for(const g of list)g.dispose();const mesh=new THREE.Mesh(geo,mat);mesh.userData.armourBatch=true;if(part.userData.armourDecoration)mesh.userData.visualOnly=true;part.add(mesh)}
 }
}
function spawnRiverArmour(){
 const count=missionForces(campaign.difficulty,campaign.mission).tanks;
 const paths=[[[0,-62],[0,-54]]];
 // Prefer lateral patrols before accepting any second central road patrol.
 // Scan only the invented map's dry far bank; test the complete path.
 for(const side of [-1,1]){
  for(const z of [-40,-45,-50,-55,-60,-65,-70,-75,-80,-85]){
   for(let x=12;x<=52;x+=4){
    paths.push([[side*x,z],[side*x,z-6]],[[side*x,z],[side*(x+6),z]]);
   }
  }
 }
 paths.push([[0,-87],[0,-79]]);
 const safePath=([a,b])=>Array.from({length:17},(_,i)=>({x:a[0]+(b[0]-a[0])*i/16,z:a[1]+(b[1]-a[1])*i/16})).every(p=>!npcBlocked(p.x,p.z,3.15)&&tanks.every(t=>t.patrol.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>8)));
 for(let i=0;i<count;i++){
  const preferred=i===0?paths.filter(p=>p[0][0]===0):paths.filter(p=>Math.sign(p[0][0])===(i===1?-1:1));
  const path=preferred.find(safePath)||paths.find(safePath);if(!path)break;
  const [p,q]=path,a=buildTank(false);a.campaignArmour=true;a.speed=1.35;a.health=a.maxHp=campaign.difficulty==='recruit'?280:360;
  a.patrol=path.map(([x,z])=>({x,z}));a.patrolIndex=1;a.attackCD=7+tanks.length*3;
  a.mesh.position.set(p[0],0,p[1]);a.mesh.rotation.y=Math.atan2(q[0]-p[0],q[1]-p[1]);
  batchArmour(a);tanks.push(a);registerActor(a);
 }
}
function clearCampaignMarker(){
 if(!campaignMarker)return;campaignMarker.removeFromParent();campaignMarker.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()});campaignMarker=null;
}
function drawCampaignMarker(){
 clearCampaignMarker();if(!campaign||campaign.outcome)return;
 const {point,radius}=missionObjective(campaign),root=new THREE.Group();root.name='Campaign objective';root.position.set(point.x,.08,point.z);
 const color=campaign.stage===2?0x9ddcb0:0xe9bc74;
 const ring=new THREE.Mesh(new THREE.RingGeometry(radius-.20,radius,48),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity:.80,depthWrite:false}));ring.rotation.x=-Math.PI/2;root.add(ring);
 const diamond=new THREE.Mesh(new THREE.OctahedronGeometry(.34),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.88,depthWrite:false}));diamond.position.y=2.7;root.add(diamond);worldRoot.add(root);campaignMarker=root;
}
function beginCampaign(){campaign=createCampaign(difficulty,selectedMission);npcSurfaceCover=blockers.filter(b=>b!==ground&&b.name!=='Walkable fighting ditch');campaignNav=createNavigation((x,z)=>npcBlocked(x,z,.82));worldRoot.updateMatrixWorld(true);$('missionGuide').classList.remove('hidden');spawnCampaignAt(true,0);spawnCampaignAt(true,1);drawCampaignMarker();initAmbientSmoke();scatterHealthPacks();announce(missionDefinition(campaign.mission).name,'FOLLOW THE GOLD OBJECTIVE MARKER',3.2);updateHud();updateVisualHud(0)}
function updateCampaign(dt){
 if(!campaign||!gameRunning||paused)return;
 const before=campaign.pending,event=stepCampaign(campaign,dt,player,enemies.length,n=>spawnCampaignAt(false,n));
 if(campaign.pending!==before)updateHud();
 if(event==='contact'){if(riverTown())spawnRiverArmour();announce(riverTown()?'DEFEND THE BRIDGE':'DEFEND THE CROSSROADS','HOSTILE SQUAD INCOMING',2.8);drawCampaignMarker();updateHud()}
 else if(event==='squadReady'){for(const a of enemies){if(!a.mesh.visible){a.mesh.visible=true;registerActor(a)}}announce('SQUAD ASSAULT',campaign.spawned+' INFANTRY'+(riverTown()?' · '+tanks.length+' TANKS':''),2.1);updateHud()}
 else if(event==='clear'){clearSquadHazards();announce(riverTown()?'BRIDGE SECURED':'CROSSROADS SECURED','MOVE TO THE GREEN EVACUATION MARKER',3);drawCampaignMarker();updateHud()}
 else if(event==='victory'){finishCampaign('victory');return}
 if(campaignMarker){campaignMarker.children[1].rotation.y=gameTime*.9;campaignMarker.children[1].position.y=2.7+Math.sin(gameTime*3)*.13}
}
function missionHudText(){
 if(!campaign)return '';
 if(campaign.stage===1)return campaign.squadReady?(riverTown()?'DEFEND · '+tanks.filter(t=>t.campaignArmour).length+' TANKS ACTIVE':'DEFEND · SQUAD ASSAULT'):'HOSTILE SQUAD ASSEMBLING';
 const obj=missionObjective(campaign),dx=obj.point.x-player.x,dz=obj.point.z-player.z;
 const angle=Math.atan2(dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw),-dx*Math.sin(player.yaw)-dz*Math.cos(player.yaw));
 const dir=Math.abs(angle)<.34?'↑':Math.abs(angle)>2.6?'↓':angle>0?'→':'←';
 return (campaign.stage===0?(riverTown()?'BRIDGE':'CROSSROADS'):'EVACUATION')+' · '+dir+' '+Math.ceil(objectiveDistance(campaign,player))+'m';
}
function showMissionResult(outcome){
 const result=campaignResults.last;
 $('resultTitle').textContent=outcome==='victory'?'MISSION COMPLETE':'MISSION FAILED';
 $('resultSubtitle').textContent=missionDefinition(campaign.mission).name+' · '+DIFFICULTIES[campaign.difficulty].name.toUpperCase();
 $('resultSummary').textContent=`${durationLabel(result?.seconds??Math.floor(gameTime))} · ${killsThisRun} eliminations · ${Math.max(0,Math.round(player.hp))}% health`;
 $('resultReward').textContent=outcome==='victory'?'+250 UNLOCK POINTS':'Restart from the village entrance.';
 $('resultPanel').classList.remove('hidden');
}
function stopRun(){
 gameRunning=false;paused=false;clearInput();needsFrame=true;
 runSerial++;clearCampaignMarker();clearSquadHazards();clearFallen();clearBattleSmoke();campaignNav=null;document.exitPointerLock?.();$('pausePanel').classList.add('hidden');$('armoury').classList.add('hidden');armFromGame=false;pausedBeforeArm=false;
 $('touch').classList.add('hidden');$('hud').classList.add('hidden');$('announce').classList.remove('visible');
}
function finishCampaign(outcome){
 if(!campaign||campaign.recorded||!gameRunning)return;
 if(saveCampaignResult(campaignResults,campaign,outcome,gameTime,killsThisRun)&&outcome==='victory')addPoints(250);
 isDead=outcome==='defeat';stopRun();showMissionResult(outcome);
}
function returnToMenu(){stopRun();isDead=false;campaign=null;$('resultPanel').classList.add('hidden');$('screen').classList.remove('hidden');$('deploy').textContent=selectedMode==='campaign'?'▶ START MISSION':'▶ DEPLOY';refreshHome()}
function updateModeUI(){
 const isCampaign=selectedMode==='campaign';$('modeCampaign').classList.toggle('active',isCampaign);$('modeSurvival').classList.toggle('active',!isCampaign);
 $('modeCampaign').setAttribute('aria-pressed',String(isCampaign));$('modeSurvival').setAttribute('aria-pressed',String(!isCampaign));
 $('missionBrief').classList.toggle('hidden',!isCampaign);$('theatreSelect').classList.toggle('hidden',isCampaign);$('difficulty').value=difficulty;
 const definition=missionDefinition(selectedMission);$('missionSelect').value=selectedMission;$('missionName').textContent=definition.name;$('missionDescription').textContent=definition.brief;
 const r=campaignResults,best=r.best[difficulty];
 $('missionRecord').textContent=r.completed?`${r.completed} completed${best!==undefined?' · best '+durationLabel(best):''}`:r.defeated?'Mission not yet completed':'Not yet completed';
 const force=missionForces(difficulty,selectedMission);$('missionDifficultyHint').textContent=selectedMission==='river-town'?force.infantry+' infantry · '+force.tanks+' tanks':force.infantry+' opponents';
}
function selectMode(mode){selectedMode=mode;if(mode==='campaign')theatre='normandy';$('deploy').textContent=mode==='campaign'?'▶ START MISSION':'▶ DEPLOY';refreshHome()}
function refreshHome(){updateModeUI();$('modelStatus').textContent=theatre==='normandy'?normandyModelState:soldierModelState;$('bestWave').textContent=save.best;$('totalKills').textContent=save.kills;$('totalCredits').textContent=save.credits;$('startCredits').textContent=`${save.credits} POINTS`;$('starterGun').textContent=`${gun.name} · ${gun.nation} · ${gun.klass}`;[...$('theatres').children].forEach(c=>c.classList.toggle('active',c.dataset.theatre===theatre))}
function renderTheatres(){const node=$('theatres');node.innerHTML='';for(let [k,t] of Object.entries(THEATRES)){let b=document.createElement('button');b.className='theatre';b.dataset.theatre=k;b.innerHTML=`<b>${t.name}</b><small>${t.sub}</small>`;b.addEventListener('click',()=>{theatre=k;if(k!=='normandy'){selectedMode='survival';$('deploy').textContent='▶ DEPLOY';loadSoldierModel()}refreshHome()});node.append(b)}refreshHome()}
function renderArmoury(){const opt=$('bayonetOpt');opt.checked=bayonetEnabled;opt.disabled=!BAYONET_IDS.has(gun.id)||(armFromGame?activeMode:selectedMode)!=='campaign';opt.onchange=()=>{bayonetEnabled=opt.checked;if(gameRunning)buildGun();updateHud();};const node=$('weaponGrid');node.innerHTML='';const arsenal=availableWeapons(),all=arsenal.every(w=>save.unlocked.includes(w.id));$('unlockAllBtn').disabled=all;$('unlockAllBtn').textContent=all?'ALL '+arsenal.length+' WEAPONS UNLOCKED':'UNLOCK ALL WEAPONS · FREE';$('armCredit').textContent=`${save.credits} available points · Kills and cleared waves earn more points. Purchases are permanent.`;for(let w of arsenal){let unlocked=save.unlocked.includes(w.id),sel=save.selected===w.id,card=document.createElement('div');card.className='weaponItem'+(sel?' selected':'');let desc=document.createElement('div');desc.innerHTML=`<span class="region">${w.nation} · ${w.klass}</span><h3>${w.name}</h3><span class="detail">${w.mag}-round magazine · ${w.auto?'Automatic':'Semi / bolt action'}</span>`;let b=document.createElement('button');if(unlocked){b.textContent=sel?'✓ EQUIPPED':'EQUIP';b.disabled=sel;b.className='selectGun';b.onclick=()=>{equipGun(w);renderArmoury();refreshHome()}}else{b.textContent=`UNLOCK · ${w.cost} PTS`;b.disabled=save.credits<w.cost;b.onclick=()=>{if(save.credits<w.cost)return;save.credits-=w.cost;save.unlocked.push(w.id);persist();equipGun(w);renderArmoury();refreshHome()}}card.append(desc,b);node.append(card)}}
function unlockAllWeapons(){const arsenal=availableWeapons();if(arsenal.every(w=>save.unlocked.includes(w.id)))return;save.unlocked=[...new Set([...save.unlocked,...arsenal.map(w=>w.id)])];persist();renderArmoury();refreshHome();updateHud();toast('ALL WEAPONS UNLOCKED')}
function showArmoury(){armFromGame=gameRunning&&!isDead;pausedBeforeArm=paused;$('armoury').classList.remove('hidden');if(armFromGame){paused=true;clearInput();needsFrame=true;hideTouch();$('pausePanel').classList.add('hidden');document.exitPointerLock?.()}renderArmoury()}
function closeArmoury(){$('armoury').classList.add('hidden');if(armFromGame&&gameRunning&&!isDead){paused=pausedBeforeArm;clearInput();lastFrame=performance.now();$('pauseBtn').textContent=paused?'▶':'Ⅱ';$('pausePanel').classList.toggle('hidden',!paused)}armFromGame=false;pausedBeforeArm=false;syncTouch();if(canPlay())pollGamepad(0);refreshHome()}
function beginGame(){primeAudio();if(!renderer){toast('GAME ENGINE NOT READY');return}runSerial++;clearCampaignMarker();campaign=null;activeMode=selectedMode;if(activeMode==='campaign')theatre='normandy';$('resultPanel').classList.add('hidden');$('pausePanel').classList.add('hidden');$('armoury').classList.add('hidden');armFromGame=false;pausedBeforeArm=false;gameRunning=true;paused=false;isDead=false;round=0;killsThisRun=0;gameTime=0;meleeUntil=0;rocketAt=0;nextWaveAt=0;pendingSpawns=0;spawnTimer=0;fireHeld=false;adsHeld=false;shotAt=0;reloadDone=0;grenadeCount=3;clearInput();resetResolution();lastFrame=performance.now();damageOpacity=flashOpacity=cameraShake=weaponKick=0;damageBearing=null;damageBearingUntil=0;$('damageDirection').style.opacity='0';$('cross').classList.remove('hit','eliminated');$('hitlabel').classList.remove('visible');toastUntil=announUntil=0;cssToast.classList.remove('show');$('announce').classList.remove('visible');$('damage').style.opacity=$('flash').style.opacity=0;player={x:0,z:0,yaw:0,pitch:0,hp:100,speed:0,step:0,invuln:0,stance:"stand",eye:1.77,groundY:0};camera.position.set(0,1.77,0);camera.rotation.set(0,0,0);makeWorld();runAmmo.clear();if(riverTown()&&!save.unlocked.includes('bazooka')){save.unlocked.push('bazooka');persist()}equipGun(availableWeapons().some(w=>w.id===gun.id)?gun:WEAPONS[0],false);$('screen').classList.add('hidden');$('hud').classList.remove('hidden');syncTouch();refreshStanceUI();$('pauseBtn').textContent='Ⅱ';$('killfeed').innerHTML='';$('reloadProgress').classList.add('hidden');if(activeMode==='campaign')beginCampaign();else startWave();pollGamepad(0);updateHud()}
function endGame(){if(activeMode==='campaign'){finishCampaign('defeat');return}const serial=runSerial;isDead=true;gameRunning=false;paused=false;clearInput();hideTouch();needsFrame=true;document.exitPointerLock?.();if(round>save.best){save.best=round;persist()}setTimeout(()=>{if(gameRunning||serial!==runSerial)return;$('hud').classList.add('hidden');$('touch').classList.add('hidden');$('screen').classList.remove('hidden');$('deploy').textContent=`↻ REDEPLOY · WAVE ${round}`;refreshHome();toast(`FALLEN IN BATTLE · ${killsThisRun} KILLS`,4)},1600)}
// Native fullscreen where available; Safari/installed web apps keep a true
// responsive layout when the device is rotated. Never fake a fullscreen success.
let landscapeRequested=false,orientationLocked=false,displayBusy=false,wasNativeFullscreen=false;
const fullscreenElement=()=>document.fullscreenElement||document.webkitFullscreenElement;
const standaloneDisplay=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches;
function refreshDisplayMode(){
  const full=!!fullscreenElement(),wide=innerWidth>innerHeight,standalone=standaloneDisplay();
  const label=full?'EXIT FULL SCREEN':landscapeRequested?'USE AUTO ORIENTATION':'LANDSCAPE / FULL SCREEN';
  for(const id of ['displayBtn','displayPauseBtn','displayHudBtn']){
    const b=$(id);if(id!=='displayHudBtn')b.textContent=label;else{b.title=label;b.setAttribute('aria-label',label);}
    b.setAttribute('aria-pressed',String(full||landscapeRequested));
  }
  let message='';
  if(landscapeRequested&&!wide)message='Rotate your phone sideways. Turn off Portrait Orientation Lock if needed.';
  else if(landscapeRequested&&wide)message='Landscape ready.';
  if(landscapeRequested&&!full&&!standalone)message+=(message?' ':'')+(isTouch?'For a screen without Safari bars on iPhone, open this site in Safari → Share → Add to Home Screen → Open as Web App.':'This browser did not allow native full screen.');
  if(full&&wide)message='Full screen active. Exit full screen to return.';
  for(const id of ['displayHomeStatus','displayPauseStatus']){const t=$(id);t.textContent=message;t.classList.toggle('hidden',!message);}
}
function unlockDisplayOrientation(){if(orientationLocked){try{screen.orientation?.unlock?.()}catch{}orientationLocked=false;}}
async function toggleDisplayMode(){
  if(displayBusy)return;displayBusy=true;clearInput();
  try{
    if(fullscreenElement()){
      unlockDisplayOrientation();landscapeRequested=false;
      const exit=document.exitFullscreen||document.webkitExitFullscreen;
      if(exit){try{await exit.call(document);}catch{/* Native browser exit may be denied; reflect actual state. */}}
    }else if(landscapeRequested){
      unlockDisplayOrientation();landscapeRequested=false;
    }else{
      landscapeRequested=true;
      const root=document.documentElement,request=root.requestFullscreen||root.webkitRequestFullscreen;
      if(request&&!standaloneDisplay()){
        try{await request.call(root,{navigationUI:'hide'});}catch{/* Safari or embedding can deny fullscreen. Keep rotation guidance. */}
      }
      if(fullscreenElement()&&isTouch&&screen.orientation?.lock){
        try{await screen.orientation.lock('landscape');orientationLocked=true;}catch{/* orientation lock is not universally supported */}
      }
      if(!fullscreenElement()&&!standaloneDisplay()&&canPlay())pauseGame();
      else if(isTouch&&innerWidth<=innerHeight&&canPlay())pauseGame();
    }
  }finally{displayBusy=false;refreshDisplayMode();resetResolution();}
}
function setupDisplayMode(){
  for(const id of ['displayBtn','displayPauseBtn','displayHudBtn'])$(id).addEventListener('click',toggleDisplayMode);
  const changed=()=>{const full=!!fullscreenElement();if(!full&&wasNativeFullscreen){unlockDisplayOrientation();landscapeRequested=false;}wasNativeFullscreen=full;clearInput();refreshDisplayMode();resetResolution();};
  for(const name of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,changed);
  window.addEventListener('resize',refreshDisplayMode);
  screen.orientation?.addEventListener?.('change',refreshDisplayMode);
  refreshDisplayMode();
}
function hideTouch(){$('touch').classList.add('hidden')}
function syncTouch(){$('touch').classList.toggle('hidden',!isTouch||!canPlay())}
function pauseGame(){if(!gameRunning||isDead||armFromGame)return;paused=!paused;clearInput();syncTouch();needsFrame=true;fpsCount=fpsElapsed=0;
 $('pausePanel').classList.toggle('hidden',!paused);$('pauseBtn').textContent=paused?'▶':'Ⅱ';$('announce').classList.remove('visible');if(paused)document.exitPointerLock?.();else{lastFrame=performance.now();pollGamepad(0)}}
const keys=new Set(),input={mx:0,my:0,lx:0,ly:0,stickPointer:null,lookPointer:null,lookX:0,lookY:0,
 mouseFire:false,mouseAds:false,touchFire:false,touchAds:false,gameFire:false,gameAds:false,gameSprint:false,
 prevButtons:[],padIndex:null,padBlocked:true,fireQueued:-1,held:new Map(),fireX:0,fireY:0,sprint:false};
function canPlay(){return gameRunning&&!paused&&!isDead&&!armFromGame}
function updateAim(){adsHeld=input.touchAds||input.mouseAds||input.gameAds;$('adsBtn').classList.toggle('down',input.touchAds);$('adsBtn').setAttribute('aria-pressed',String(input.touchAds))}
function clearInput(){
 keys.clear();input.mx=input.my=input.lx=input.ly=0;input.stickPointer=input.lookPointer=null;
 input.mouseFire=input.mouseAds=input.touchFire=input.touchAds=input.gameFire=input.gameAds=input.gameSprint=input.sprint=false;
 input.padBlocked=true;input.fireQueued=-1;fireHeld=false;adsHeld=false;input.held.clear();
 for(const el of [$('moveZone'),$('lookZone'),...document.querySelectorAll('.actionBtn')]){
   // Pointer cancellation can arrive after the overlay opens; invalidate ownership first.
   const ids=el._ironPointers||[];for(const id of ids){try{if(el.hasPointerCapture(id))el.releasePointerCapture(id)}catch{}}el._ironPointers=[];
   el.classList.remove('down');
 }
 $('stick').style.removeProperty('left');$('stick').style.removeProperty('top');$('stick').style.removeProperty('bottom');$('nub').style.transform='translate(0,0)';
 updateAim();$('sprintBtn').setAttribute('aria-pressed','false');
}
function capture(el,id){el._ironPointers=[id];try{el.setPointerCapture(id)}catch{}}
function queueShot(){if(canPlay())input.fireQueued=gameTime+.18}
function aimDelta(dx,dy,s=1){if(!canPlay())return;const sensitivity=controlSettings.sensitivity/100*(adsHeld?.62:1);player.yaw-=dx*.0029*s*sensitivity;player.pitch=clamp(player.pitch-dy*.00245*s*sensitivity,-1.36,1.28)}
function setupInputs(){
 window.addEventListener('keydown',e=>{if(gameRunning&&['Escape','KeyP'].includes(e.code)&&!e.repeat){e.preventDefault();pauseGame();return}
   if(e.target?.matches('input,select,textarea')||!canPlay())return;
   if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault();
   keys.add(e.code);if(e.repeat)return;
   if(e.code==='Space')queueShot();if(e.code==='KeyR')reload();if(e.code==='KeyQ')switchGun();if(e.code==='KeyG')throwGrenade();if(e.code==='Tab')showArmoury();if(e.code==='KeyV')meleeAttack();if(e.code==='KeyC')setStance('crouch');if(e.code==='KeyZ')setStance('prone');
 });
 window.addEventListener('keyup',e=>keys.delete(e.code));
 const canvas=renderer.domElement;
 canvas.addEventListener('pointerdown',e=>{if(!canPlay()||e.pointerType==='touch')return;if(e.button===0){input.mouseFire=true;queueShot();try{canvas.requestPointerLock?.()?.catch?.(()=>{})}catch{}}else if(e.button===2){input.mouseAds=true;updateAim()}});
 window.addEventListener('pointerup',e=>{if(e.pointerType==='touch')return;if(e.button===0)input.mouseFire=false;if(e.button===2){input.mouseAds=false;updateAim()}});
 window.addEventListener('mousemove',e=>{if(canPlay()&&(document.pointerLockElement===canvas||input.mouseFire||input.mouseAds))aimDelta(e.movementX,e.movementY,.7)});
 let wasLocked=false;document.addEventListener('pointerlockchange',()=>{const locked=document.pointerLockElement===canvas;if(wasLocked&&!locked&&canPlay())pauseGame();wasLocked=locked});
 window.addEventListener('contextmenu',e=>{if(gameRunning)e.preventDefault()});canvas.addEventListener('wheel',e=>{if(canPlay()){e.preventDefault();switchGun()}},{passive:false});
 const suspend=()=>{if(canPlay())pauseGame();else{clearInput();if(armFromGame)pausedBeforeArm=true}lastFrame=performance.now()};
 window.addEventListener('blur',suspend);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else{lastFrame=performance.now();needsFrame=true}});window.addEventListener('pagehide',suspend);
 let stick=$('stick'),nub=$('nub'),mz=$('moveZone'),originX=0,originY=0;
 const setMove=(x,y)=>{const r=Math.max(24,(stick.clientWidth-nub.clientWidth)/2),[a,b]=stickVector((x-originX)/r,(y-originY)/r,.12);input.mx=a;input.my=b;nub.style.transform=`translate(${a*r}px,${b*r}px)`};
 mz.addEventListener('pointerdown',e=>{if(!canPlay()||input.stickPointer!==null)return;e.preventDefault();input.stickPointer=e.pointerId;capture(mz,e.pointerId);
   const b=mz.getBoundingClientRect(),half=stick.clientWidth/2;originX=clamp(e.clientX,b.left+half,b.right-half);originY=clamp(e.clientY,b.top+half,b.bottom-half);
   stick.style.left=(originX-b.left-half)+'px';stick.style.top=(originY-b.top-half)+'px';stick.style.bottom='auto';setMove(e.clientX,e.clientY)
 });
 mz.addEventListener('pointermove',e=>{if(input.stickPointer===e.pointerId&&canPlay())setMove(e.clientX,e.clientY)});
 const resetMove=e=>{if(input.stickPointer!==e.pointerId)return;input.stickPointer=null;input.mx=input.my=0;nub.style.transform='translate(0,0)';for(const prop of ['left','top','bottom'])stick.style.removeProperty(prop)};
 for(const name of ['pointerup','pointercancel','lostpointercapture'])mz.addEventListener(name,resetMove);
 let lz=$('lookZone');lz.addEventListener('pointerdown',e=>{if(!canPlay()||input.lookPointer!==null)return;e.preventDefault();input.lookPointer=e.pointerId;input.lookX=e.clientX;input.lookY=e.clientY;capture(lz,e.pointerId)});
 lz.addEventListener('pointermove',e=>{if(input.lookPointer===e.pointerId&&canPlay()){aimDelta(e.clientX-input.lookX,e.clientY-input.lookY,1.2);input.lookX=e.clientX;input.lookY=e.clientY}});
 const resetLook=e=>{if(input.lookPointer===e.pointerId)input.lookPointer=null};for(const name of ['pointerup','pointercancel','lostpointercapture'])lz.addEventListener(name,resetLook);
 const bindHold=(id,onDown,onUp,onMove)=>{let b=$(id);
   b.addEventListener('pointerdown',e=>{if(!canPlay()||input.held.has(id))return;e.preventDefault();e.stopPropagation();input.held.set(id,e.pointerId);capture(b,e.pointerId);if(id!=='adsBtn'&&id!=='sprintBtn')b.classList.add('down');onDown(e)});
   if(onMove)b.addEventListener('pointermove',e=>{if(input.held.get(id)===e.pointerId&&canPlay())onMove(e)});
   const release=e=>{if(input.held.get(id)!==e.pointerId)return;input.held.delete(id);if(id!=='adsBtn'&&id!=='sprintBtn')b.classList.remove('down');onUp?.(e)};
   for(const name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,release);
 };
 bindHold('fireBtn',e=>{input.touchFire=true;input.fireX=e.clientX;input.fireY=e.clientY;queueShot()},()=>input.touchFire=false,e=>{aimDelta(e.clientX-input.fireX,e.clientY-input.fireY,1.2);input.fireX=e.clientX;input.fireY=e.clientY});
 bindHold('adsBtn',()=>{input.touchAds=controlSettings.adsToggle?!input.touchAds:true;updateAim()},()=>{if(!controlSettings.adsToggle){input.touchAds=false;updateAim()}});
 bindHold('sprintBtn',()=>{if(activeMode==='campaign'&&player.stance!=='stand')return;input.sprint=!input.sprint;$('sprintBtn').classList.toggle('down',input.sprint);$('sprintBtn').setAttribute('aria-pressed',String(input.sprint))});
 bindHold('crouchBtn',()=>setStance('crouch'));bindHold('proneBtn',()=>setStance('prone'));
 bindHold('meleeBtn',meleeAttack);bindHold('reloadBtn',reload);bindHold('swapBtn',switchGun);bindHold('grenadeBtn',throwGrenade);
 window.addEventListener('gamepaddisconnected',()=>{input.lx=input.ly=0;input.gameFire=input.gameAds=input.gameSprint=false;input.padBlocked=true;input.padIndex=null;input.prevButtons=[];updateAim()});
}
function pollGamepad(delta){
 let ps;try{ps=navigator.getGamepads?.()||[]}catch{ps=[]}
 const gp=Array.from(ps).find(p=>p&&p.connected);
 if(!gp){input.lx=input.ly=0;input.gameFire=input.gameAds=input.gameSprint=false;input.padIndex=null;input.prevButtons=[];input.padBlocked=true;updateAim();return}
 const idx=gp.index??0,buttons=Array.from(gp.buttons,b=>!!(b.pressed||b.value>.55)),edge=i=>buttons[i]&&!input.prevButtons[i];
 if(input.padIndex!==idx){input.padIndex=idx;input.padBlocked=true;input.prevButtons=buttons}
 const [lx,ly]=stickVector(gp.axes[0]||0,gp.axes[1]||0),[rx,ry]=stickVector(gp.axes[2]||0,gp.axes[3]||0);
 if(edge(9)&&gameRunning&&!armFromGame){input.prevButtons=buttons;pauseGame();return}
 if(input.padBlocked&&!(buttons.some(Boolean)||lx||ly||rx||ry))input.padBlocked=false;
 const active=canPlay()&&!input.padBlocked;
 input.lx=active?lx:0;input.ly=active?ly:0;input.gameFire=active&&!!buttons[7];input.gameAds=active&&!!buttons[6];input.gameSprint=active&&!!buttons[10];updateAim();
 if(active){aimDelta(rx*delta*530,ry*delta*530,.75);if(edge(7))queueShot();if(edge(2))reload();if(edge(3))switchGun();if(edge(5))throwGrenade();if(edge(11))meleeAttack();if(edge(1))setStance('crouch');if(edge(0))setStance('prone')}
 input.prevButtons=buttons;
}
function movePlayer(delta){let x=0,z=0;if(keys.has('KeyW')||keys.has('ArrowUp'))z-=1;if(keys.has('KeyS')||keys.has('ArrowDown'))z+=1;if(keys.has('KeyA')||keys.has('ArrowLeft'))x-=1;if(keys.has('KeyD')||keys.has('ArrowRight'))x+=1;x+=input.mx+input.lx;z+=input.my+input.ly;let mag=Math.hypot(x,z);if(mag>1){x/=mag;z/=mag}const stance=activeMode==='campaign'?(STANCES[player.stance]||STANCES.stand):STANCES.stand;let sprint=(keys.has('ShiftLeft')||keys.has('ShiftRight')||input.sprint||input.gameSprint)&&!adsHeld&&stance===STANCES.stand;let speed=sprint?10:stance.speed;const dx=(Math.cos(player.yaw)*x+Math.sin(player.yaw)*z)*speed*delta,dz=(-Math.sin(player.yaw)*x+Math.cos(player.yaw)*z)*speed*delta;if(!playerStepBlocked(player.x+dx,player.z))player.x+=dx;if(!playerStepBlocked(player.x,player.z+dz))player.z+=dz;player.speed=mag;player.step+=delta*mag*(sprint?14:10);player.groundY=playerGround(player.x,player.z);player.eye??=1.77;player.eye+=(stance.eye-player.eye)*(1-Math.exp(-delta*13));refreshStanceUI();camera.position.set(player.x,player.groundY+player.eye+Math.sin(player.step)*mag*(activeMode!=='campaign'?.042:stance===STANCES.prone?.009:.032),player.z);camera.rotation.y=player.yaw;camera.rotation.x=player.pitch;camera.fov+=((adsHeld?51:77)-camera.fov)*Math.min(1,delta*10);camera.updateProjectionMatrix();weaponKick=Math.max(0,weaponKick-delta*.9);if(viewRig){(viewRig.campaign?poseCampaignWeaponView:poseRifleView)(viewRig,delta,{ads:adsHeld,move:mag,sprint,phase:player.step,melee:Math.max(0,(meleeUntil-gameTime)/.58),reload:reloadDone>0?clamp(1-(reloadDone-gameTime)/gun.reload,0,1):0,kick:weaponKick,aspect:camera.aspect,quality:graphicsMode})}else if(viewGun){const rifle=gun.id==='garand';viewGun.position.x+=( (rifle?(adsHeld?.01:.29):(adsHeld?.09:.41))-viewGun.position.x)*Math.min(1,delta*12);viewGun.position.y+=( (rifle?(adsHeld?-.14:-.28):(adsHeld?-.37:-.45))-viewGun.position.y)*Math.min(1,delta*12);viewGun.position.z+=( (rifle?-.76:(adsHeld?-.58:-.77))-viewGun.position.z)*Math.min(1,delta*12);viewGun.rotation.x=weaponKick+Math.sin(player.step)*mag*.015+(reloadDone>0?Math.sin(Math.max(0,Math.min(1,(reloadDone-gameTime)/Math.max(.1,gun.reload)))*PI)*.47:0)}}
function updateVisualHud(delta){
 const guide=$('missionGuide'),indicator=$('damageDirection');
 if(activeMode==='campaign'&&campaign){
  guide.classList.remove('hidden');const guidance=campaign.stage===0?'MOVE TO THE GOLD MARKER':campaign.stage===1?(squadHazards.length?'DANGER ZONE · MOVE CLEAR':!campaign.squadReady?'SQUAD INCOMING':'ELIMINATE REMAINING OPPONENTS · USE COVER'):'FOLLOW THE GREEN MARKER TO EVACUATE';if(guide.textContent!==guidance)guide.textContent=guidance;
  if(damageBearing&&gameTime<damageBearingUntil){
   const dx=damageBearing.x-player.x,dz=damageBearing.z-player.z,angle=Math.atan2(dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw),-dx*Math.sin(player.yaw)-dz*Math.cos(player.yaw));
   indicator.style.transform=`translate(-50%,-50%) rotate(${angle}rad)`;indicator.style.opacity=String(Math.min(1,(damageBearingUntil-gameTime)*2.5));
  }else indicator.style.opacity='0';
 }else{guide.classList.add('hidden');indicator.style.opacity='0'}
const progress=reloadDone>0?clamp(1-(reloadDone-gameTime)/gun.reload,0,1):0;const bar=$('reloadProgress');bar.classList.toggle('hidden',reloadDone<=0);bar.firstElementChild.style.width=(progress*100)+'%';damageOpacity=Math.max(0,damageOpacity-delta*.5);flashOpacity=Math.max(0,flashOpacity-delta*2.5);$('damage').style.opacity=damageOpacity;$('flash').style.opacity=flashOpacity;if(toastUntil&&gameTime>toastUntil)cssToast.classList.remove('show');if(gameTime>announUntil)$('announce').classList.remove('visible');$('statusHud').textContent=reloadDone>0?'RELOADING…':paused?'PAUSED':activeMode==='campaign'?missionHudText():nextWaveAt>0?'NEXT WAVE IN '+Math.max(0,Math.ceil(nextWaveAt-gameTime))+'s':round%3===0?'ARMOURED CONTACT':'SURVIVE THE ASSAULT';}
function renderFrame(){renderer.info.reset();renderer.render(scene,camera);if(viewRig){viewCamera.fov=camera.fov;viewCamera.aspect=camera.aspect;viewCamera.updateProjectionMatrix();const auto=renderer.autoClear;renderer.autoClear=false;try{renderer.clearDepth();renderer.render(viewScene,viewCamera)}finally{renderer.autoClear=auto}}}
function loop(now){
 const elapsed=now-lastFrame,delta=clamp(elapsed/1000||.016,0,.05);lastFrame=now;if(!renderer||document.hidden)return;
 if(canPlay()){
   pollGamepad(delta);if(!canPlay()){if(needsFrame){renderFrame();needsFrame=false}return}
   gameTime+=delta;measureFrame(elapsed);movePlayer(delta);
   if(reloadDone>0&&gameTime>=reloadDone)completeReload();
   if(autoReloadAt>0&&gameTime>=autoReloadAt){autoReloadAt=0;if(ammo===0)reload()}
   fireHeld=input.touchFire||input.mouseFire||input.gameFire||keys.has('Space');
   const queued=input.fireQueued>=gameTime;
   if((queued||(gun.auto&&fireHeld))&&gameTime>=shotAt&&reloadDone<=0){input.fireQueued=-1;shoot()}
   for(const m of mixers)m.update(delta);updateSoldiers(delta);updateTanks(delta);updatePlanes(delta);updateAirBombs(delta);updateProjectiles(delta);updateEffects(delta);updateBattleSmoke(delta);collectFallenLoot();collectHealthPacks();
   if(activeMode==='campaign')updateCampaign(delta);else{if(rocketAt&&gameTime>=rocketAt){rocketAt=0;fireRocket()}updateWave(delta)}
   if(gameRunning)updateVisualHud(delta);if(Math.random()<.01)updateHud();
   if(cameraShake>0){camera.position.x+=rand(-cameraShake,cameraShake);camera.position.y+=rand(-cameraShake,cameraShake)*.25;cameraShake=Math.max(0,cameraShake-delta*.9)}
   renderFrame();needsFrame=false;
 }else{
   if(paused)pollGamepad(0);
   // A covered menu does not need continuous GPU work. Redraw once on pause/resize.
   if(needsFrame){renderFrame();needsFrame=false}
 }
}
function saveControlSettings(){try{localStorage.setItem('iron-front-controls-v1',JSON.stringify(controlSettings))}catch{}}
function renderControlSettings(){$('aimSensitivity').value=controlSettings.sensitivity;$('aimSensitivityValue').textContent=controlSettings.sensitivity+'%';$('toggleAds').checked=controlSettings.adsToggle;$('adaptiveResolution').checked=controlSettings.adaptive}
$('aimSensitivity').addEventListener('input',e=>{controlSettings.sensitivity=Number(e.target.value);saveControlSettings();renderControlSettings()});
$('toggleAds').addEventListener('change',e=>{controlSettings.adsToggle=e.target.checked;saveControlSettings();clearInput()});
$('adaptiveResolution').addEventListener('change',e=>{controlSettings.adaptive=e.target.checked;saveControlSettings();resetResolution()});renderControlSettings();

$('missionSelect').addEventListener('change',()=>{selectedMission=$('missionSelect').value;campaignResults=loadCampaignResults(undefined,selectedMission);try{localStorage.setItem('iron-front-selected-mission',selectedMission)}catch(_){}refreshHome()});
$('modeCampaign').addEventListener('click',()=>selectMode('campaign'));
$('modeSurvival').addEventListener('click',()=>selectMode('survival'));
$('difficulty').addEventListener('change',e=>{if(Object.hasOwn(DIFFICULTIES,e.target.value))difficulty=e.target.value;updateModeUI()});
$('resumeBtn').addEventListener('click',pauseGame);
for(const id of ['pauseRestart','resultRestart'])$(id).addEventListener('click',beginGame);
for(const id of ['pauseMenu','resultMenu'])$(id).addEventListener('click',returnToMenu);
function renderVolume(){const percent=Math.round(getVolume()*100);$('sfxVolume').value=percent;$('sfxVolumeText').textContent=percent+'%';}
$('sfxVolume').addEventListener('input',e=>{setVolume(Number(e.target.value)/100);renderVolume()});renderVolume();
$('unlockAllBtn').addEventListener('click',unlockAllWeapons);
for(const event of ['pointerdown','pointerup','keydown','click'])window.addEventListener(event,()=>primeAudio(),{capture:true,passive:true});
$('qualityBtn').addEventListener('click',chooseQuality);updateQuality();$('deploy').addEventListener('click',beginGame);$('openArm').addEventListener('click',showArmoury);$('closeArm').addEventListener('click',closeArmoury);$('pauseBtn').addEventListener('click',pauseGame);$('armBtn').addEventListener('click',showArmoury);
try{setupRenderer();renderTheatres();setupInputs();setupDisplayMode();makeWorld();buildGun();camera.position.set(0,1.77,0);refreshHome();renderer.setAnimationLoop(loop)}catch(err){
  // Propagate initialization errors to the page bootstrap rather than leaving a half-ready menu.
  if(renderer){renderer.setAnimationLoop(null);renderer.dispose()}
  throw err;
}
// Normandy's original local rig needs no external download. Other theatres retain their optional legacy model.
