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

export function buildNormandy(root,blockers,obstacles,quality='balanced',layout='crossroads'){
  const river=layout==='river-town';
  root.userData.map=river?'normandy-river-town-1D8':'normandy-village-1B1';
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
  if(river){fieldPatch(-150,150,-150,-32);fieldPatch(-150,150,-18,150);}
  else{
  for(const [x1,x2] of [[-150,-4.84],[4.84,150]]){fieldPatch(x1,x2,-150,-25.64);fieldPatch(x1,x2,-16.36,150)}
  // Fill the outlying ends beyond the paved extents, and maintain a thin
  // overlap at the road edge to eliminate precision gaps.
  fieldPatch(-4.84,4.84,-150,-129.99);fieldPatch(-4.84,4.84,129.99,150);
  fieldPatch(-150,-127.49,-25.64,-16.36);fieldPatch(127.49,150,-25.64,-16.36);
  }
  const terrain=mergeGeometries(patches,false);for(const patch of patches)patch.dispose();
  const ground=new THREE.Mesh(terrain,mats.grass);ground.receiveShadow=true;ground.name='Detailed Normandy ground';root.add(ground);
  if(river){
    // The two banks are actual separate ground meshes with a single level crossing.
    // Water is below the walkable terrain; navigation colliders span the river
    // on either side of the bridge, including the outer map boundary.
    const water=new THREE.Mesh(planeGeometry(300,14,3),new THREE.ShaderMaterial({
      uniforms:{deep:{value:new THREE.Color(0x273c3a)},shallow:{value:new THREE.Color(0x677a6e)}},
      vertexShader:'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 p; uniform vec3 deep;uniform vec3 shallow;
      void main(){float wave=.5+.5*sin(p.x*1.8+sin(p.z*4.3)*1.2)+.15*sin(p.x*7.+p.z*12.);float bank=pow(abs(p.z)/7.,3.);vec3 c=mix(deep,shallow,clamp(.15+wave*.22+bank*.4,0.,1.));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));
    water.position.set(0,-2.1,-25);water.name='River · below street level';root.add(water);
    for(const side of [-1,1]){
      obstacles.push({x:side*77.45,z:-25,hx:72.55,hz:7});
      // Quay revetments end where the bridge begins. Below the walking surface,
      // their modeled masonry remains visible when viewed from the bank.
      for(const bank of [-18,-32]){
        box(mats.stone,145,2.9,.70,side*77.3,-1.46,bank,0);
        box(mats.lightStone,145,.20,.85,side*77.3,-.08,bank,0);
      }
      for(const bank of [-17.65,-32.35]){
        stoneWall(side*15.5,bank,19,0,.84);stoneWall(side*37.5,bank,21,0,.84);
        // Low collapsed masonry near the intervening quay gap.
        for(let j=0;j<8;j++)box(mats.rubble,rnd(.35,.72),rnd(.18,.42),.57,side*(25+j*.36),.16,bank,rnd(-.25,.25));
      }
    }
    // Original two-arch masonry bridge, with a level cobbled deck and damaged parapets.
    box(mats.stone,9.4,.50,16,0,-.32,-25);
    groundPatch(mats.cobble,8.85,16.1,0,-25,.026);
    for(const z of [-32,-25,-18]){box(mats.stone,9.45,2.6,.92,0,-1.55,z);box(mats.lightStone,9.5,.17,1.12,0,-.70,z);}
    for(const center of [-28.5,-21.5]){
      for(let i=0;i<15;i++){
        const a=(i+.5)*P/15;
        const z=center+Math.cos(a)*3.08,y=-2.65+Math.sin(a)*2.10;
        box(mats.lightStone,9.4,.39,.51,0,y,z,0,null,0,-Math.atan2(2.1*Math.cos(a),3.08*Math.sin(a)));
      }
      for(const side of [-1,1])for(let i=0;i<12;i++){
        const z=center-3.25+i*.59,dy=Math.sqrt(Math.max(0,1-((z-center)/3.1)**2))*2.1;
        const bottom=-2.63+dy+.27,h=Math.max(.12,-.52-bottom);
        box(mats.stone,.62,h,.60,side*4.38,bottom+h/2,z);
      }
    }
    for(const side of [-1,1])for(const [z,len] of (side===1?[[-29.4,5.6],[-21.1,6.5]]:[[-25,15.6]]))
      {stoneWall(side*4.34,z,len,P/2,.78);}
    // Streets and small paved quays on both banks, no overlapping roads over water.
    groundPatch(mats.verge,10.5,112,0,38,.015);groundPatch(mats.cobble,7.8,112,0,38,.027);
    groundPatch(mats.verge,10.5,92,0,-78,.015);groundPatch(mats.cobble,7.8,92,0,-78,.027);
    for(const z of [-11,-39,-65,18])for(const side of [-1,1]){
      groundPatch(mats.verge,75,8.3,side*42.5,z,.012);groundPatch(mats.cobble,75,6.5,side*42.5,z,.024);
    }
    groundPatch(mats.cobble,21,17,17,-7,.027);
    groundPatch(mats.verge,23,16,-18,-43,.021);
    // Bomb-damaged masonry shells: open windows, ragged wall crowns, broken
    // flooring and individual rubble blocks. Static collision matches their footprints.
    function shell(x,z,w,d,h,rot=0,variant=0){
      const b=baseAt(x,z,rot),wall=variant%2?mats.plaster:mats.stone,front=d/2-.24;
      box(mats.stone,w,.31,d,0,.155,0,0,b);
      for(const side of [-1,1]){
        const ht=h*(side===1?.45:1);
        box(wall,.50,ht,d,side*(w/2-.25),ht/2,0,0,b);
        for(let i=0;i<8;i++)box(mats.stone,.51,rnd(.16,.65),d/8+.03,side*(w/2-.25),ht+rnd(0,.12),-d/2+(i+.5)*d/8,0,b);
      }
      // Broken rear facade has two genuine apertures and irregular masonry.
      for(const px of [-w*.43,0,w*.43])box(wall,w*.14,h*.70,.50,px,h*.35,-d/2+.25,0,b);
      box(wall,w,.54,.50,0,2.53,-d/2+.25,0,b);
      box(wall,w*.82,.62,.50,-w*.09,h*.66,-d/2+.25,0,b);
      for(const side of [-1,1])for(let j=0;j<5;j++){
        const y=.57+j*.89;
        box(mats.lightStone,.56,.18,.62,side*(w/2-.25),y,front-.11,0,b);
      }
      // Facade piers and lintels leave real apertures in the mesh.
      for(const px of [-w*.43,-w*.13,w*.16,w*.43])box(wall,w*.15,h*.68,.48,px,h*.34,front,0,b);
      box(wall,w,.45,.49,0,2.52,front,0,b);
      box(wall,w*.72,.54,.49,-w*.12,h*.65,front,0,b);
      for(let i=0;i<9;i++)box(mats.stone,rnd(.25,.8),rnd(.2,.7),.52,rnd(-w*.45,w*.18),h*.69,front,rnd(-.16,.16),b);
      for(let k=0;k<5;k++){
        const px=-w*.40+k*w*.16;
        box(mats.stone,rnd(.35,.75),rnd(.18,.60),.51,px,h*.72+rnd(.06,.30),-d/2+.25,rnd(-.23,.23),b);
      }
      // Surviving roof portion, snapped rafters and visible upper floor.
      const rise=w*.29,half=w*.5,angle=Math.atan2(rise,half);
      box(mats.roof,Math.hypot(half,rise),.18,d*.40,-half*.5,h+rise*.5,-d*.28,angle,b);
      for(let k=0;k<5;k++)box(mats.wood,Math.hypot(half,rise),.14,.15,-half*.5,h+rise*.5,-d*.10+k*d*.13,angle,b);
      for(let k=0;k<3;k++)box(mats.wood,.20,.23,d*.78,-w*.30+k*w*.25,2.84-k*.22,.18,0,b,rnd(-.15,.15),rnd(-.19,.19));
      for(let k=0;k<36;k++)box(pick([mats.rubble,mats.stone,mats.plaster]),rnd(.22,1.04),rnd(.14,.52),rnd(.27,.87),rnd(-w*.50,w*.50),rnd(.12,.48),rnd(-d*.46,d*.57),rnd(-.56,.56),b,rnd(-P,P),rnd(-.45,.45));
      for(let k=0;k<6;k++)box(mats.roof,rnd(.7,1.3),.12,rnd(1.1,2.4),rnd(-w*.38,w*.38),rnd(.18,.65),rnd(-d*.34,d*.34),rnd(-.5,.5),b,rnd(0,P),rnd(-.22,.22));
      blocker(x,z,w,d,h*.8,rot);buildings++;
    }
    const town=[
      [-10,3,9,8,5.5,P/2,1],[10,5,10,8,6.6,-P/2,0],[-11,-9,10,7.6,6.5,P/2,0],
      [11,-9,9,7,5.8,-P/2,1],[-27,-8,10,10,6.2,0,0],[29,-8,10,8,6.9,P,1],
      [-28,12,10,9,6.5,0,2],[28,13,10,9,6.7,P,0],[-11,22,10,8,5.4,P/2,2],
      [11,23,10,8,6.1,-P/2,0],[-12,-44,10,8,6.6,P/2,0],[12,-43,10,8,6,-P/2,1],
      [-27,-46,9.5,8,5.8,0,1],[28,-47,10,9.4,7,P,0],[-24,-67,10,9,5.8,0,0],
      [25,-66,10,8,6.6,P,1],[-12,-76,9.6,7.4,5.6,P/2,0],[12,-80,10,8,6.2,-P/2,2],
      [-37,-4,8.4,8,5.3,0,1],[40,-48,9,8,5.4,0,2],
      [-25,36,9,9,6.8,0,0],[27,34,9,9,6.5,P,1],[-39,13,9,8,6.2,0,2],[40,12,9,8,5.8,P,1],
      [-24,-85,10,9,6.1,P,0],[24,-88,10,9,5.9,P,1],[40,-82,10,8,6.4,0,0],[-43,-86,10,8,5.9,0,2],
      [-43,-8,8,8,6.4,P,1],[46,-9,9,8,6.7,P,0]];
    for(let i=0;i<town.length;i++){if(i%4===1||i%4===2||i===10||i===13)shell(...town[i]);else house(...town[i]);}
    church(-40,-60);
    // A damaged town square with industrial sheds and abandoned armour.
    const tankPaint=solidMat(0x60604a,.86,.12),tankDark=solidMat(0x34372e,.83,.22),track=solidMat(0x292b28,.9,.17);
    function wreck(x,z,rotation,variant){
      const b=baseAt(x,z,rotation);
      for(const side of [-1,1]){
        box(track,.68,.77,4.9,side*1.31,.54,0,0,b);
        for(let i=0;i<7;i++)cylinder(tankDark,.36,.36,.22,side*1.53,.49,-1.98+i*.66,12,b,P/2);
        for(let i=0;i<19;i++)box(tankDark,.70,.09,.17,side*1.31,.93,-2.24+i*.249,0,b);
        box(tankPaint,.77,.12,5.08,side*1.31,1.01,0,0,b);
      }
      box(tankPaint,2.65,.71,4.15,0,1.18,0,0,b);
      box(tankPaint,2.56,.33,1.08,0,1.42,1.67,0,b,0,-.22);
      const turret=b.clone().multiply(new THREE.Matrix4().makeRotationY(variant));
      append(new THREE.CylinderGeometry(1.03,1.18,.65,8),tankPaint,0,1.84,-.16,0,P/8,0,1,1,1,turret);
      box(tankDark,.69,.14,.65,.33,2.23,-.36,.32,turret);
      box(tankPaint,.65,.45,.36,0,1.85,.90,0,turret);
      cylinder(tankDark,.088,.125,2.35,0,1.85,2.08,12,turret,0,P/2);
      cylinder(tankDark,.16,.16,.29,0,1.85,3.32,12,turret,0,P/2);
      for(let i=0;i<5;i++)box(tankDark,.48,.055,.10,-.48+i*.24,1.58,-1.45,0,b);
      box(mats.wood,.36,.36,.64,.92,1.56,-1.59,0,b);
      blocker(x,z,3.42,5.10,2.35,rotation);
    }
    wreck(21,0,-.75,.32);wreck(7,-39,.68,-.42);wreck(23,-60,-1.1,.55);
    const metal=solidMat(0x4e5140,.85,.16),black=solidMat(0x2f322c,.85,.15);
    function gunPosition(x,z,rotation){
      const b=baseAt(x,z,rotation);
      for(const a of [-1.1,1.1]){box(metal,.17,.19,2.45,a*.45,.19,.13,0,b,a);box(metal,.75,.16,.55,a,.115,-.68,0,b)}
      cylinder(metal,.48,.65,.24,0,.19,0,12,b);
      cylinder(metal,.17,.23,.85,0,.73,0,10,b);
      box(metal,.54,.39,.83,0,1.23,.18,0,b);
      box(metal,1.12,.70,.11,0,1.28,.52,0,b);
      cylinder(black,.057,.078,1.66,0,1.51,1.04,10,b,0,P/2-.14);
      box(black,.35,.43,.25,.29,1.53,-.08,0,b);
      box(metal,.48,.11,.39,-.49,.82,-.44,0,b);
      blocker(x,z,2.2,2.6,1.72,rotation);
      sandbags(x,z+2.15,4.5,0);sandbags(x-2.6,z,3.7,P/2);
      crate(x+2.0,z-1.9,.13);
    }
    gunPosition(17,-10,P);gunPosition(22,-10,P*.95);
    // Small-scale street clutter, masonry fragments and damaged roadside walls.
    for(const [x,z,len,rot] of [[-18,15,4,0],[15,-14,4,0],[-19,-37,5,0],[22,-35,5,0],[-36,8,8,P/2],[40,-12,7,P/2]])stoneWall(x,z,len,rot,.72);
    for(const [x,z,h] of [[-20,1,6],[23,5,7],[-43,31,8],[38,24,7],[-44,-44,7],[40,-68,6]])tree(x,z,h);
    for(let i=0;i<(quality==='performance'?180:320);i++){const z=rnd(-82,37),x=rnd(-39,39);if(Math.abs(x)<4.7||z>-32&&z<-18||normandyBlocked(obstacles,x,z,.3))continue;
      box(pick([mats.rubble,mats.stone,mats.plaster]),rnd(.14,.65),rnd(.07,.26),rnd(.16,.62),x,.10,z,rnd(-.42,.42),null,rnd(-P,P),rnd(-.27,.27));
    }
    root.userData.landmarks={bridge:{x:0,z:-25,deckWidth:8.85},river:{minZ:-32,maxZ:-18},church:{x:-40,z:-60},tanks:3,gunPositions:2};
  }else{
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
  }
  // Instanced irregular foliage: natural silhouettes without a draw call per clump.
  const leafGeo=new THREE.SphereGeometry(1,quality==='performance'?8:12,quality==='performance'?6:9),lp=leafGeo.attributes.position;for(let i=0;i<lp.count;i++){const x=lp.getX(i),y=lp.getY(i),z=lp.getZ(i),scale=1+.12*Math.sin(7*x+3*y)*Math.cos(6*z-5*y)+.045*Math.sin(14*y+8*z);lp.setXYZ(i,x*scale,y*scale,z*scale)}leafGeo.computeVertexNormals();const leafMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1});const leaves=new THREE.InstancedMesh(leafGeo,leafMat,leafInstances.length);const color=new THREE.Color();for(let i=0;i<leafInstances.length;i++){const a=leafInstances[i];matrix.compose(v.set(a.x,a.y,a.z),q.setFromEuler(e.set(0,a.ry,0)),s.set(a.sx,a.sy,a.sz));leaves.setMatrixAt(i,matrix);leaves.setColorAt(i,color.setHex(a.color));}leaves.castShadow=true;leaves.receiveShadow=true;leaves.instanceMatrix.needsUpdate=true;leaves.name='Hedgerows and canopy';root.add(leaves);
  // Subtle grass blades along the road margins, instanced and not collidable.
  const grassGeo=new THREE.PlaneGeometry(.16,.40);grassGeo.translate(0,.18,0);const grassMat=solidMat(0xffffff);grassMat.side=THREE.DoubleSide;const count=quality==='performance'?230:600,grass=new THREE.InstancedMesh(grassGeo,grassMat,count);for(let i=0;i<count;i++){const side=i%2?-1:1,x=side*rnd(5.7,27),z=rnd(-70,60);let y=0;if(normandyBlocked(obstacles,x,z,.05)||(river?(z>-33&&z<-17):Math.abs(z+21)<4.8))y=-5;matrix.compose(v.set(x,y,z),q.setFromEuler(e.set(rnd(-.14,.14),rnd(0,P*2),rnd(-.14,.14))),s.set(rnd(.6,1.4),rnd(.50,1.35),1));grass.setMatrixAt(i,matrix);grass.setColorAt(i,color.setHex(pick([0x526743,0x657744,0x78834a,0x798759])))}grass.instanceMatrix.needsUpdate=true;root.add(grass);
  // Distant soft silhouettes outside collision limits hide the hard horizon.
  const hillMat=solidMat(0x637e5c);for(let i=0;i<16;i++){const angle=i*2*P/16;append(new THREE.SphereGeometry(1,16,10),hillMat,Math.sin(angle)*166,-7,Math.cos(angle)*166,0,angle,0,rnd(30,57),rnd(9,22),rnd(32,48));}
  // Assemble static details per material, keeping render cost low on mobile.
  for(const [mat,geos] of batches){const combined=mergeGeometries(geos,false);for(const g of geos)g.dispose();if(!combined)continue;combined.computeBoundingSphere();const mesh=new THREE.Mesh(combined,mat);mesh.castShadow=mat!==mats.cobble&&mat!==mats.verge&&mat!==hillMat;mesh.receiveShadow=true;root.add(mesh)}
  // Atmospheric gradient and soft layered cloud fields, no external sky requests.
  const sky=new THREE.Mesh(new THREE.SphereGeometry(320,32,18),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{zenith:{value:new THREE.Color(0x628bae)},horizon:{value:new THREE.Color(0xd6dbd3)},cloud:{value:new THREE.Color(0xf6efe1)}},vertexShader:'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:`varying vec3 p; uniform vec3 zenith;uniform vec3 horizon;uniform vec3 cloud;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}void main(){vec3 d=normalize(p);float h=max(0.,d.y);vec3 col=mix(horizon,zenith,pow(h,.65));vec2 q=d.xz/(h+.22)*1.8;float c=n(q)*.55+n(q*2.1)*.26+n(q*4.2)*.12+n(q*8.4)*.07;float m=smoothstep(.48,.70,c)*smoothstep(.02,.28,h)*.75;col=mix(col,cloud,m);gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`}));sky.renderOrder=-10;sky.name='Normandy atmospheric sky';root.add(sky);
  root.userData.layout={buildings,hedgerowInstances:leafInstances.length,colliders:blockers.length,spawn:{x:0,z:0},roads:river?'river-town':'crossroads'};
  return ground;
}
