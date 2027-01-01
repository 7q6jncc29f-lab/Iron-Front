// Original, authored Normandy village. Geometry is grouped by material to keep
// mobile draw calls bounded. Photo material maps are local CC0 Poly Haven assets.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const P=Math.PI,textureCache=new Map();
const loader=new THREE.TextureLoader();
function tex(name,color=true){
  const key=name+':'+color;if(textureCache.has(key))return textureCache.get(key);
  const t=loader.load(new URL(`./assets/normandy/${name}.webp`,import.meta.url).href,undefined,undefined,()=>console.warn('Normandy texture unavailable:',name));
  t.name=`normandy:${name}`;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=4;textureCache.set(key,t);return t;
}
function surface(name,color,normal=false,strength=.5){
  const m=new THREE.MeshStandardMaterial({color,roughness:.94,map:tex(`${name}-albedo`),metalness:0});
  if(normal){m.normalMap=tex(`${name}-normal`,false);m.normalScale.set(strength,strength)}return m;
}
const solidMat=(color,roughness=.9,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
// Size texture coordinates in metres, so big walls don't stretch a tiny tile.
function boxGeometry(w,h,d,tile=2){const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv;for(let i=0;i<uv.count;i++){const face=Math.floor(i/4),u=(face<2?d:w)/tile,v=(face<2||face>3?h:d)/tile;uv.setXY(i,uv.getX(i)*u,uv.getY(i)*v)}return g}
function planeGeometry(w,d,tile=2){const g=new THREE.PlaneGeometry(w,d);g.rotateX(-P/2);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/tile,uv.getY(i)*d/tile);return g}
function gableGeometry(w,rise,depth){const shape=new THREE.Shape();shape.moveTo(-w/2,0);shape.lineTo(w/2,0);shape.lineTo(0,rise);shape.closePath();const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false});g.translate(0,0,-depth/2);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/2,uv.getY(i)/2);return g}
function seeded(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
const colorPal=[0x374c26,0x455a2d,0x526a35,0x647a3b,0x7f8846,0x2e4929];

export function normandyBlocked(obstacles,x,z,r=.65){
  if(Math.abs(x)+r>132||Math.abs(z)+r>132)return true;
  return obstacles.some(o=>o.hx!==undefined?Math.hypot(Math.max(0,Math.abs(x-o.x)-o.hx),Math.max(0,Math.abs(z-o.z)-o.hz))<r:Math.hypot(x-o.x,z-o.z)<o.r+r);
}
export function findNormandySpawn(obstacles,actors,px,pz,min,max,r,random=Math.random){
  const valid=(x,z)=>!normandyBlocked(obstacles,x,z,r)&&Math.hypot(x-px,z-pz)>=min*.8&&actors.every(a=>Math.hypot(x-a.x,z-a.z)>r+1);
  for(let i=0;i<48;i++){const a=random()*P*2,d=min+(max-min)*random(),x=Math.max(-125,Math.min(125,px+Math.sin(a)*d)),z=Math.max(-125,Math.min(125,pz+Math.cos(a)*d));if(valid(x,z))return{x,z}}
  for(let d=min;d<=max+12;d+=4)for(let a=0;a<P*2;a+=P/12){const x=px+Math.sin(a)*d,z=pz+Math.cos(a)*d;if(valid(x,z))return{x,z}}
  for(let z=-115;z<=115;z+=10)for(let x=-115;x<=115;x+=10)if(valid(x,z))return{x,z};return null;
}

export function buildNormandy(root,blockers,obstacles,quality='balanced'){
  root.userData.map='normandy-village-1B1';
  const random=seeded(19440606),rnd=(a,b)=>a+random()*(b-a),pick=a=>a[Math.floor(random()*a.length)];
  const batches=new Map(),colliderMat=new THREE.MeshBasicMaterial({visible:false}),leafInstances=[];
  const mats={stone:surface('stone',0xeee5d2,true,.6),lightStone:surface('stone',0xfff0d6,true,.45),plaster:surface('plaster',0xf0e8d2),roof:surface('roof',0xc4c8bf,true,.55),cobble:surface('cobbles',0xe9e1d3,true,.55),verge:surface('cobbles',0xc4b59a),grass:surface('grass',0xcdcfb4),wood:solidMat(0x5f4935),lightWood:solidMat(0x8e7e5f),trim:solidMat(0xb4ab92),dark:solidMat(0x202422),glass:solidMat(0x33413c,.37,.15),blue:solidMat(0x4d626d),green:solidMat(0x58664c),maroon:solidMat(0x735247),iron:solidMat(0x393b35,.55,.25),trunk:solidMat(0x65523b),dirt:solidMat(0x74664a),sand:solidMat(0x8c8062),rubble:solidMat(0x8b8474)};
  const q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),s=new THREE.Vector3(),matrix=new THREE.Matrix4(),local=new THREE.Matrix4(),parent=new THREE.Matrix4();
  function append(geo,mat,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1,base=null){e.set(rx,ry,rz);q.setFromEuler(e);local.compose(v.set(x,y,z),q,s.set(sx,sy,sz));if(base)matrix.multiplyMatrices(base,local);else matrix.copy(local);geo.applyMatrix4(matrix);if(geo.index){const non=geo.toNonIndexed();geo.dispose();geo=non}const bucket=batches.get(mat)||[];bucket.push(geo);batches.set(mat,bucket);}
  function box(mat,w,h,d,x,y,z,rz=0,base=null,ry=0,rx=0){append(boxGeometry(w,h,d),mat,x,y,z,rx,ry,rz,1,1,1,base)}
  function cylinder(mat,rt,rb,h,x,y,z,segments=10,base=null,rz=0,rx=0){append(new THREE.CylinderGeometry(rt,rb,h,segments),mat,x,y,z,rx,0,rz,1,1,1,base)}
  function baseAt(x,z,rot=0){return new THREE.Matrix4().compose(new THREE.Vector3(x,0,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),rot),new THREE.Vector3(1,1,1))}
  function blocker(x,z,w,d,h,rot=0,minY=0){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),colliderMat);mesh.position.set(x,minY+h/2,z);mesh.rotation.y=rot;mesh.visible=false;root.add(mesh);blockers.push(mesh);const hx=(Math.abs(Math.cos(rot))*w+Math.abs(Math.sin(rot))*d)/2,hz=(Math.abs(Math.sin(rot))*w+Math.abs(Math.cos(rot))*d)/2;obstacles.push({x,z,hx,hz})}
  function groundPatch(mat,w,d,x,z,y=.018){append(planeGeometry(w,d),mat,x,y,z)}
  function pitchedRoof(base,w,d,h,rise,mat=mats.roof){const half=w/2+.42,slant=Math.hypot(half,rise),angle=Math.atan2(rise,half);for(const side of [-1,1])box(mat,slant,.17,d+1.0,side*half/2,h+rise/2,0,-side*angle,base);box(mats.iron,.13,.13,d+1.02,0,h+rise,0,0,base);}
  function trimWindow(base,x,y,z,shutter,scale=1){const w=.90*scale,h=1.20*scale;
    box(mats.trim,w+.20,h+.20,.10,x,y,z,0,base);box(mats.dark,w,h,.11,x,y,z+.064,0,base);box(mats.glass,w-.12,h-.11,.115,x,y,z+.09,0,base);
    box(mats.lightWood,.055,h,.14,x,y,z+.13,0,base);box(mats.lightWood,w,.05,.14,x,y,z+.13,0,base);box(mats.trim,w+.30,.10,.28,x,y-h/2-.09,z+.07,0,base);
    if(shutter)for(const side of [-1,1]){box(shutter,.40*scale,h+.02,.13,x+side*(w/2+.30*scale),y,z+.10,side*.08,base);for(let j=0;j<4;j++)box(mats.wood,.35*scale,.035,.145,x+side*(w/2+.30*scale),y-h*.32+j*h*.20,z+.13,0,base)}
  }
  function doorway(base,x,z,wood=mats.wood){box(mats.trim,1.5,2.47,.16,x,1.20,z,0,base);box(mats.dark,1.24,2.22,.18,x,1.11,z+.04,0,base);for(let i=0;i<5;i++)box(wood,.23,2.13,.13,x-.46+i*.23,1.09,z+.15,0,base);box(mats.iron,1.16,.065,.15,x,1.73,z+.17,0,base);box(mats.iron,.07,.08,.19,x+.43,1.0,z+.23,0,base);box(mats.stone,1.65,.16,.57,x,.08,z+.29,0,base)}
  let buildings=0;
  function house(x,z,w,d,h,rot=0,variant=0){const base=baseAt(x,z,rot),wall=variant%3===1?mats.plaster:mats.stone,shutter=[mats.blue,mats.green,mats.maroon][variant%3];const rise=w*.36;
    box(wall,w,h,d,0,h/2,0,0,base);append(gableGeometry(w,rise,d),wall,0,h,0,0,0,0,1,1,1,base);pitchedRoof(base,w,d,h,rise);
    for(const side of [-1,1]){box(mats.lightStone,.38,h+.08,.12,side*(w/2-.17),h/2,d/2+.04,0,base);box(mats.lightStone,.12,h+.08,.40,side*(w/2+.03),h/2,d/2-.18,0,base)}
    box(mats.trim,w+.17,.13,.20,0,h-.16,d/2+.02,0,base);box(mats.stone,w,.35,.16,0,.18,d/2+.05,0,base);
    doorway(base,variant%2?.6:0,d/2+.04,variant%2?mats.green:mats.wood);
    for(const side of [-1,1])trimWindow(base,side*w*.30,1.48,d/2+.04,shutter,.95);
    if(h>4.6){for(const n of [-1,0,1])trimWindow(base,n*w*.28,h-1.12,d/2+.04,shutter,.88);}
    trimWindow(base,0,h+rise*.38,d/2+.07,null,.7);
    // rear and side windows use mirrored local bases rather than flat decals.
    const rear=base.clone().multiply(new THREE.Matrix4().makeRotationY(P));for(const side of [-1,1])trimWindow(rear,side*w*.27,1.55,d/2+.04,null,.88);
    for(const side of [-1,1]){const sb=base.clone().multiply(new THREE.Matrix4().makeRotationY(side*P/2));for(const a of [-.24,.24])trimWindow(sb,a*d,h>4.6?3.35:1.70,w/2+.03,null,.82)}
    const chimneyX=variant%2?w*.22:-w*.23;box(mats.stone,.75,1.55,.75,chimneyX,h+rise*.75,variant%2?d*.25:-d*.24,0,base);box(mats.iron,.88,.13,.88,chimneyX,h+rise*.75+.81,variant%2?d*.25:-d*.24,0,base);
    blocker(x,z,w,d,h+rise,rot);buildings++;
  }
  function ruin(x,z,w,d,rot){const b=baseAt(x,z,rot);box(mats.stone,w,1.05,d,0,.525,0,0,b);box(mats.stone,.52,4.6,d,-w/2+.26,2.3,0,0,b);box(mats.stone,.48,2.5,d,w/2-.24,1.25,0,0,b);box(mats.stone,w,3.25,.48,0,1.625,-d/2+.24,0,b);box(mats.plaster,w*.44,3.8,.50,-w*.28,1.90,d/2-.25,0,b);trimWindow(b,-w*.28,2.30,d/2-.02,null,.82);for(let i=0;i<35;i++){box(pick([mats.stone,mats.rubble,mats.plaster]),rnd(.22,.95),rnd(.15,.60),rnd(.22,.80),rnd(-w*.5,w*.5),rnd(.2,.65),rnd(-d*.48,d*.6),rnd(-.55,.55),b,rnd(-P,P),rnd(-.4,.4))}for(let i=0;i<7;i++)box(mats.wood,.17,.18,rnd(2.1,4.2),rnd(-w*.35,w*.35),rnd(.4,2.4),rnd(-d*.42,d*.42),rnd(-.6,.6),b,rnd(-P,P),rnd(-.5,.5));blocker(x,z,w,d,1.1,rot);buildings++;}
  function church(x,z){const b=baseAt(x,z,0),w=10,d=18,h=7.6,rise=4.1;box(mats.stone,w,h,d,0,h/2,-4,0,b);append(gableGeometry(w,rise,d),mats.stone,0,h,-4,0,0,0,1,1,1,b);const nave=b.clone().multiply(new THREE.Matrix4().makeTranslation(0,0,-4));pitchedRoof(nave,w,d,h,rise);
    box(mats.lightStone,5.8,13.2,5.8,0,6.6,7,0,b);box(mats.trim,6.0,.26,6.0,0,10.7,7,0,b);box(mats.trim,6.2,.3,6.2,0,13.2,7,0,b);append(new THREE.ConeGeometry(4.55,6.5,4),mats.roof,0,16.57,7,0,P/4,0,1,1,1,b);box(mats.iron,.08,1.2,.08,0,20.1,7,0,b);box(mats.iron,.65,.065,.06,0,20.3,7,0,b);
    doorway(b,0,9.93,mats.wood);for(const j of [-1,1]){trimWindow(b,j*1.34,8.75,9.94,null,1);box(mats.dark,.84,2.14,.12,j*1.35,11.9,9.96,0,b)}
    for(const side of [-1,1]){const sb=b.clone().multiply(new THREE.Matrix4().makeRotationY(side*P/2));for(let i=0;i<4;i++){trimWindow(sb,-side*(i*3.5-7),3.7,w/2+.05,null,1.45);box(mats.lightStone,.8,4.5,.85,-side*(i*4.2-7.9),2.25,w/2+.29,0,sb)}}
    blocker(x,z-4,w,d,h+rise);blocker(x,z+7,5.8,5.8,19.8);buildings++;
  }
  function stoneWall(x,z,len,rot=0,h=1.0){const b=baseAt(x,z,rot);box(mats.stone,len,h,.62,0,h/2,0,0,b);box(mats.lightStone,len+.14,.13,.72,0,h+.065,0,0,b);for(const s of [-1,1])box(mats.stone,.64,h+.2,.72,s*(len/2-.24),(h+.2)/2,0,0,b);blocker(x,z,len,.65,h+.14,rot);}
  function leaf(x,y,z,sx,sy,sz){leafInstances.push({x,y,z,sx,sy,sz,ry:rnd(0,P*2),color:pick(colorPal)});}
  function hedgerow(x,z,len,rot=0){const b=baseAt(x,z,rot),p=new THREE.Vector3();for(let i=-len/2+.6;i<len/2;i+=1.2){for(let j=0;j<3;j++){p.set(i+rnd(-.28,.28),.65+j*.42,rnd(-.45,.45)).applyMatrix4(b);leaf(p.x,p.y,p.z,rnd(.74,1.30),rnd(.57,.96),rnd(.72,1.08))}}blocker(x,z,len,1.55,1.60,rot);}
  function tree(x,z,height=7){const b=baseAt(x,z,rnd(0,P*2)),p=new THREE.Vector3();cylinder(mats.trunk,.13,.42,height*.63,0,height*.315,0,11,b);for(let i=0;i<5;i++){const a=i*P*2/5+rnd(-.3,.3),sy=height*.33;const pos=new THREE.Vector3(Math.sin(a)*.65,height*.52,Math.cos(a)*.65);append(new THREE.CylinderGeometry(.06,.15,sy,7),mats.trunk,pos.x,pos.y,pos.z,Math.cos(a)*.55,0,-Math.sin(a)*.55,1,1,1,b);p.set(Math.sin(a)*height*.20,height*.68+rnd(-.2,.6),Math.cos(a)*height*.2).applyMatrix4(b);leaf(p.x,p.y,p.z,height*rnd(.22,.29),height*rnd(.19,.25),height*rnd(.19,.27))}leaf(x,height*.83,z,height*.27,height*.25,height*.26);for(let k=0;k<4;k++)leaf(x+rnd(-1.7,1.7),height*.74+rnd(-.3,.8),z+rnd(-1.7,1.7),height*.18,height*.18,height*.18);obstacles.push({x,z,r:.43});const trunkHit=new THREE.Mesh(new THREE.CylinderGeometry(.25,.42,height*.65,8),colliderMat);trunkHit.position.set(x,height*.325,z);trunkHit.visible=false;root.add(trunkHit);blockers.push(trunkHit);}
  function sandbags(x,z,len,rot=0){const b=baseAt(x,z,rot);for(let j=0;j<3;j++)for(let i=-len/2+.35;i<len/2;i+=.71){append(new THREE.SphereGeometry(1,10,7),mats.sand,i+(j%2?.23:0),.18+j*.28,0,0,0,rnd(-.10,.10),.39,.20,.31,b)}blocker(x,z,len,.66,.89,rot);}
  function crate(x,z,rot=0){const b=baseAt(x,z,rot);box(mats.wood,1.0,.90,.95,0,.45,0,0,b);for(const side of [-1,1]){box(mats.lightWood,1.02,.10,.98,0,side*.31+.45,0,0,b);for(const a of [-.43,.43])box(mats.lightWood,.10,.82,.98,a,.45,0,0,b)}blocker(x,z,1,.95,.9,rot);}
  // Grass is cut around the roads rather than layered beneath them. Smaller
  // patches also avoid the origin-aligned terrain triangle clipping artifact.
  const patches=[];mats.grass.vertexColors=true;
  function fieldPatch(x1,x2,z1,z2){
    const w=x2-x1,d=z2-z1,g=new THREE.PlaneGeometry(w,d,Math.ceil(w/4),Math.ceil(d/4));g.rotateX(-P/2);g.translate((x1+x2)/2,-.015,(z1+z2)/2);
    const uv=g.attributes.uv,positions=g.attributes.position,colors=[],shade=new THREE.Color();
    for(let i=0;i<uv.count;i++){const x=positions.getX(i),z=positions.getZ(i),n=(Math.sin(x*.08+Math.sin(z*.041))*Math.cos(z*.062)+1)/2;uv.setXY(i,x/2,z/2);shade.setRGB(.77+n*.17,.81+n*.14,.62+n*.15);colors.push(shade.r,shade.g,shade.b)}
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));patches.push(g);
  }
  for(const [x1,x2] of [[-150,-4.84],[4.84,150]]){fieldPatch(x1,x2,-150,-25.64);fieldPatch(x1,x2,-16.36,150)}
  // Fill the outlying ends beyond the paved extents, and maintain a thin
  // overlap at the road edge to eliminate precision gaps.
  fieldPatch(-4.84,4.84,-150,-129.99);fieldPatch(-4.84,4.84,129.99,150);
  fieldPatch(-150,-127.49,-25.64,-16.36);fieldPatch(127.49,150,-25.64,-16.36);
  const terrain=mergeGeometries(patches,false);for(const patch of patches)patch.dispose();
  const ground=new THREE.Mesh(terrain,mats.grass);ground.receiveShadow=true;ground.name='Detailed Normandy ground';root.add(ground);
  // Main village road and a crossroads at z=-21; intersections don't overlap.
  groundPatch(mats.verge,9.7,260,0,0,.012);groundPatch(mats.cobble,7.3,260,0,0,.024);for(const side of [-1,1]){groundPatch(mats.verge,123,9.3,side*66,-21,.011);groundPatch(mats.cobble,122,6.8,side*65.4,-21,.023);groundPatch(mats.cobble,1.16,86,side*4.69,-12,.032);}
  // Original village: walkable street center, staggered short lanes and a landmark church.
  const houses=[[-10.1,-7,9.4,7.4,5.5,P/2,0],[10.2,-7,10,7.4,5.9,-P/2,1],[-10.1,9,8.6,7.0,4.3,P/2,2],[10.0,9,9.4,7.1,4.6,-P/2,0],[-11.5,-35,10.2,8.4,6.1,P/2,1],[-11,-50,9.5,7.4,5.0,P/2,2],[11.5,-49,10.6,8.2,5.7,-P/2,0],[11.0,23,9.8,7.2,5.3,-P/2,2],[-12.4,26,9.2,8.2,4.4,P/2,0],[-30,-31,9.4,7.2,4.8,0,2],[31,-31,9.1,7.8,5.2,0,1],[31,-10,8.4,7.0,4.4,P,0]];
  for(const h of houses)house(...h);ruin(10.5,-34,10.0,8.2,-P/2);church(-25,-59);
  // Borders are deliberately broken into segments with generous movement gaps.
  for(const side of [-1,1]){stoneWall(side*18,1,8,P/2);stoneWall(side*19,16,8,P/2);stoneWall(side*18,-40,8,P/2);stoneWall(side*31,5,9,0);stoneWall(side*28,-45,9,0);for(const z of [-87,-65,47,70,94])hedgerow(side*24,z,14,P/2);for(const z of [-91,-56,47,93])hedgerow(side*52,z,19,0);}
  sandbags(-5.8,-12,3.2,P/2);sandbags(5.9,-27,3.2,P/2);sandbags(-8.5,-25,3.2,0);sandbags(15,-17,3.1,0);for(const [x,z,r] of [[6,13,.15],[-6.5,4,-.13],[14,-25,.2],[-15,-24,.2],[23,-13,.2],[-27,-12,-.1]])crate(x,z,r);
  for(const [x,z,h] of [[-17,-1,6.8],[17,1,6.6],[-18,-13,7.5],[18,-10,7.3],[20,-43,7],[-18,-48,7.5],[-20,24,6.9],[19,27,7.2],[-34,-53,7.7],[-40,-36,6.8],[39,-37,7.2],[33,-3,6.5]])tree(x,z,h);
  for(let i=0;i<32;i++){let x=rnd(-117,117),z=rnd(-117,117);if(Math.abs(x)<32||Math.abs(z+21)<8||normandyBlocked(obstacles,x,z,2))continue;tree(x,z,rnd(5.4,8.9));}
  for(let i=0;i<32;i++){const x=rnd(-28,28),z=rnd(-60,-20);if(Math.abs(x)<4.8||normandyBlocked(obstacles,x,z,.35))continue;box(mats.rubble,rnd(.22,.65),rnd(.10,.28),rnd(.2,.65),x,.10,z,rnd(-.3,.3),null,rnd(-P,P),rnd(-.25,.25));}
  // Instanced irregular foliage: natural silhouettes without a draw call per clump.
  const leafGeo=new THREE.SphereGeometry(1,quality==='performance'?8:12,quality==='performance'?6:9),lp=leafGeo.attributes.position;for(let i=0;i<lp.count;i++){const x=lp.getX(i),y=lp.getY(i),z=lp.getZ(i),scale=1+.12*Math.sin(7*x+3*y)*Math.cos(6*z-5*y)+.045*Math.sin(14*y+8*z);lp.setXYZ(i,x*scale,y*scale,z*scale)}leafGeo.computeVertexNormals();const leafMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1});const leaves=new THREE.InstancedMesh(leafGeo,leafMat,leafInstances.length);const color=new THREE.Color();for(let i=0;i<leafInstances.length;i++){const a=leafInstances[i];matrix.compose(v.set(a.x,a.y,a.z),q.setFromEuler(e.set(0,a.ry,0)),s.set(a.sx,a.sy,a.sz));leaves.setMatrixAt(i,matrix);leaves.setColorAt(i,color.setHex(a.color));}leaves.castShadow=true;leaves.receiveShadow=true;leaves.instanceMatrix.needsUpdate=true;leaves.name='Hedgerows and canopy';root.add(leaves);
  // Subtle grass blades along the road margins, instanced and not collidable.
  const grassGeo=new THREE.PlaneGeometry(.16,.40);grassGeo.translate(0,.18,0);const grassMat=solidMat(0xffffff);grassMat.side=THREE.DoubleSide;const count=quality==='performance'?230:600,grass=new THREE.InstancedMesh(grassGeo,grassMat,count);for(let i=0;i<count;i++){const side=i%2?-1:1,x=side*rnd(5.7,27),z=rnd(-70,60);let y=0;if(normandyBlocked(obstacles,x,z,.05)||Math.abs(z+21)<4.8)y=-5;matrix.compose(v.set(x,y,z),q.setFromEuler(e.set(rnd(-.14,.14),rnd(0,P*2),rnd(-.14,.14))),s.set(rnd(.6,1.4),rnd(.50,1.35),1));grass.setMatrixAt(i,matrix);grass.setColorAt(i,color.setHex(pick([0x526743,0x657744,0x78834a,0x798759])))}grass.instanceMatrix.needsUpdate=true;root.add(grass);
  // Distant soft silhouettes outside collision limits hide the hard horizon.
  const hillMat=solidMat(0x637e5c);for(let i=0;i<16;i++){const angle=i*2*P/16;append(new THREE.SphereGeometry(1,16,10),hillMat,Math.sin(angle)*166,-7,Math.cos(angle)*166,0,angle,0,rnd(30,57),rnd(9,22),rnd(32,48));}
  // Assemble static details per material, keeping render cost low on mobile.
  for(const [mat,geos] of batches){const combined=mergeGeometries(geos,false);for(const g of geos)g.dispose();if(!combined)continue;combined.computeBoundingSphere();const mesh=new THREE.Mesh(combined,mat);mesh.castShadow=mat!==mats.cobble&&mat!==mats.verge&&mat!==hillMat;mesh.receiveShadow=true;root.add(mesh)}
  // Atmospheric gradient and soft layered cloud fields, no external sky requests.
  const sky=new THREE.Mesh(new THREE.SphereGeometry(320,32,18),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{zenith:{value:new THREE.Color(0x628bae)},horizon:{value:new THREE.Color(0xd6dbd3)},cloud:{value:new THREE.Color(0xf6efe1)}},vertexShader:'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:`varying vec3 p; uniform vec3 zenith;uniform vec3 horizon;uniform vec3 cloud;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}void main(){vec3 d=normalize(p);float h=max(0.,d.y);vec3 col=mix(horizon,zenith,pow(h,.65));vec2 q=d.xz/(h+.22)*1.8;float c=n(q)*.55+n(q*2.1)*.26+n(q*4.2)*.12+n(q*8.4)*.07;float m=smoothstep(.48,.70,c)*smoothstep(.02,.28,h)*.75;col=mix(col,cloud,m);gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`}));sky.renderOrder=-10;sky.name='Normandy atmospheric sky';root.add(sky);
  root.userData.layout={buildings,hedgerowInstances:leafInstances.length,colliders:blockers.length,spawn:{x:0,z:0},roads:'crossroads'};
  return ground;
}
