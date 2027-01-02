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
// Original irregular blast/soot decal. One cached texture across mission restarts.
let blastMarkTexture;
function blastMark(){
  if(blastMarkTexture)return blastMarkTexture;
  const size=128,pixels=new Uint8Array(size*size*4);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=(i+.5-size/2)/(size/2),y=(j+.5-size/2)/(size/2),a=Math.atan2(y,x);
    const r=Math.hypot(x,y)/(1+.10*Math.sin(a*5+.7)+.065*Math.cos(a*9-1.5)+.04*Math.sin(a*17));
    const grain=.5+.5*Math.sin(i*12.9898+j*78.233)*Math.cos(i*4.17-j*3.81);
    const ring=Math.exp(-Math.pow((r-.55)/.13,2)),core=Math.max(0,1-r/.54);
    const rays=Math.pow(Math.abs(Math.sin(a*13+Math.sin(a*5))),9)*Math.max(0,1-r);
    const alpha=Math.min(1,Math.max(0,(1-r)*2.2)*(.39+.37*grain)+core*.48+rays*.35);
    const brokenEdge=.60+.40*Math.sin(a*7+i*.13)*Math.cos(a*3+j*.19);
    const shade=39+ring*(36+26*brokenEdge+15*Math.cos(a+.8))+grain*28+Math.max(0,r-.60)*22;
    const k=(j*size+i)*4;pixels[k]=shade*1.12;pixels[k+1]=shade*.99;pixels[k+2]=shade*.83;pixels[k+3]=Math.round(alpha*255);
  }
  const t=new THREE.DataTexture(pixels,size,size);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;blastMarkTexture=t;return t;
}
// Original hand-painted fictional shop signs; cached texture, no external fetch.
const townSigns=new Map();
function townSign(text){
 if(townSigns.has(text))return townSigns.get(text);
 const c=document.createElement('canvas');c.width=384;c.height=96;const ctx=c.getContext('2d');
 ctx.fillStyle='#35433e';ctx.fillRect(0,0,384,96);ctx.strokeStyle='#a99b77';ctx.lineWidth=3;ctx.strokeRect(8,8,368,80);
 ctx.fillStyle='#ded2ae';ctx.font='bold 45px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,192,48,340);
 const rand=seeded(194400+text.length);for(let i=0;i<2400;i++){const a=rand();ctx.fillStyle=a<.5?'rgba(32,33,25,.15)':'rgba(220,209,172,.11)';ctx.fillRect(rand()*384,rand()*96,1+rand()*3,1+rand()*2);}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.name='Original town sign '+text;townSigns.set(text,t);return t;
}
const colorPal=[0x374c26,0x455a2d,0x526a35,0x647a3b,0x7f8846,0x2e4929];

// Fictional game-only depressions. Smooth walkable ends and side slopes,
 // actual geometry and the player elevation use the same height function.
export const RIVER_DITCHES=[
 {x:-17.8,z:.2,hx:1.75,hz:4.0,depth:1.05},
 {x:18.5,z:9.7,hx:1.80,hz:3.35,depth:1.02},
 {x:-18.5,z:-57.0,hx:1.80,hz:4.15,depth:1.08}
];
export function ditchAt(x,z){return RIVER_DITCHES.find(d=>Math.abs(x-d.x)<d.hx&&Math.abs(z-d.z)<d.hz)||null}
export function ditchHeight(x,z){const d=ditchAt(x,z);if(!d)return 0;const t=Math.min(1,(d.hx-Math.abs(x-d.x))/.72,(d.hz-Math.abs(z-d.z))/1.55);return -d.depth*Math.max(0,t);}
export function ditchNavBlocked(x,z,r=.7){return RIVER_DITCHES.some(d=>Math.hypot(Math.max(0,Math.abs(x-d.x)-d.hx),Math.max(0,Math.abs(z-d.z)-d.hz))<r||Math.abs(x-d.x)<=d.hx&&Math.abs(z-d.z)<=d.hz)}
export function ditchApproach(from,to){const d=ditchAt(to.x,to.z);if(!d)return to;const candidates=[{x:d.x-d.hx-1,z:d.z},{x:d.x+d.hx+1,z:d.z},{x:d.x,z:d.z-d.hz-1},{x:d.x,z:d.z+d.hz+1}];return candidates.sort((a,b)=>Math.hypot(from.x-a.x,from.z-a.z)-Math.hypot(from.x-b.x,from.z-b.z))[0];}
export function normandyBlocked(obstacles,x,z,r=.65,includeNpcOnly=true){
  if(Math.abs(x)+r>132||Math.abs(z)+r>132)return true;
  return obstacles.some(o=>(includeNpcOnly||!o.npcOnly)&&(o.hx!==undefined?Math.hypot(Math.max(0,Math.abs(x-o.x)-o.hx),Math.max(0,Math.abs(z-o.z)-o.hz))<r:Math.hypot(x-o.x,z-o.z)<o.r+r));
}
export function findNormandySpawn(obstacles,actors,px,pz,min,max,r,random=Math.random){
  const valid=(x,z)=>!normandyBlocked(obstacles,x,z,r)&&Math.hypot(x-px,z-pz)>=min*.8&&actors.every(a=>Math.hypot(x-a.x,z-a.z)>r+1);
  for(let i=0;i<48;i++){const a=random()*P*2,d=min+(max-min)*random(),x=Math.max(-125,Math.min(125,px+Math.sin(a)*d)),z=Math.max(-125,Math.min(125,pz+Math.cos(a)*d));if(valid(x,z))return{x,z}}
  for(let d=min;d<=max+12;d+=4)for(let a=0;a<P*2;a+=P/12){const x=px+Math.sin(a)*d,z=pz+Math.cos(a)*d;if(valid(x,z))return{x,z}}
  for(let z=-115;z<=115;z+=10)for(let x=-115;x<=115;x+=10)if(valid(x,z))return{x,z};return null;
}

// Clip display and collision triangles against a game-only aperture. All
// attributes are interpolated, so the surrounding masonry retains its texture.
function cutBox(geometry,lo,hi,start=0,count=geometry.attributes.position.count){
 const attr=geometry.attributes,keys=Object.keys(attr),sizes=keys.map(k=>attr[k].itemSize),offsets=[];let stride=0;
 for(const size of sizes){offsets.push(stride);stride+=size}
 const pos=offsets[keys.indexOf('position')],out=keys.map(()=>[]);
 const src=i=>{const v=[];for(const k of keys){const a=attr[k];for(let j=0;j<a.itemSize;j++)v.push(a.array[i*a.itemSize+j])}return v};
 const emit=p=>{for(let i=1;i<p.length-1;i++)for(const v of [p[0],p[i],p[i+1]])for(let j=0;j<keys.length;j++)out[j].push(...v.slice(offsets[j],offsets[j]+sizes[j]))};
 const half=(p,axis,bound,sign)=>{const a=[],b=[];for(let i=0;i<p.length;i++){
  const u=p[i],v=p[(i+1)%p.length],du=(u[pos+axis]-bound)*sign,dv=(v[pos+axis]-bound)*sign;
  (du>=0?a:b).push(u);if((du>=0)!==(dv>=0)){const t=du/(du-dv),w=u.map((x,j)=>x+(v[j]-x)*t);a.push(w);b.push(w)}
 }return [a,b]};
 for(let i=start;i<start+count;i+=3){
  let p=[src(i),src(i+1),src(i+2)];
  // Fast reject triangles wholly outside any side.
  if([0,1,2].some(a=>p.every(v=>v[pos+a]<lo[a])||p.every(v=>v[pos+a]>hi[a]))){emit(p);continue}
  for(let a=0;a<3&&p.length>=3;a++){let r=half(p,a,lo[a],1);emit(r[1]);p=r[0];if(p.length<3)break;r=half(p,a,hi[a],-1);emit(r[1]);p=r[0]}
 }
 const g=new THREE.BufferGeometry();for(let j=0;j<keys.length;j++)g.setAttribute(keys[j],new THREE.Float32BufferAttribute(out[j],sizes[j]));return g;
}
function rangeIntersects(g,start,count,lo,hi){
 const a=g.attributes.position,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=start;i<start+count;i++){const v=[a.getX(i),a.getY(i),a.getZ(i)];for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j])}}
 return min.every((v,i)=>v<=hi[i]&&max[i]>=lo[i]);
}
export function buildNormandy(root,blockers,obstacles,quality='balanced',layout='crossroads',campaignVisuals=false){
  const river=layout==='river-town';
  root.userData.map=river?'normandy-river-town-1D13':'normandy-village-1B1';
  const random=seeded(19440606),rnd=(a,b)=>a+random()*(b-a),pick=a=>a[Math.floor(random()*a.length)];
  let activeDamage=null;const damageBuildings=[];
  const batches=new Map(),colliderMat=new THREE.MeshBasicMaterial({visible:false,side:THREE.DoubleSide}),leafInstances=[];
  const mats={stone:surface('stone',0xeee5d2,true,.6),lightStone:surface('stone',0xfff0d6,true,.45),plaster:surface('plaster',0xf0e8d2),roof:surface('roof',0xc4c8bf,true,.55),cobble:surface('cobbles',0xe9e1d3,true,.55),verge:surface('cobbles',0xc4b59a),grass:surface('grass',0xcdcfb4),wood:solidMat(0x5f4935),lightWood:solidMat(0x8e7e5f),trim:solidMat(0xb4ab92),dark:solidMat(0x202422),glass:solidMat(0x33413c,.37,.15),blue:solidMat(0x4d626d),green:solidMat(0x58664c),maroon:solidMat(0x735247),iron:solidMat(0x393b35,.55,.25),trunk:solidMat(0x65523b),dirt:solidMat(0x74664a),sand:solidMat(0x8c8062),rubble:solidMat(0x8b8474)};
  const architecture={facades:0,shutters:0,windowDetails:0,gutters:0,downpipes:0,roofRidges:0,chimneyPots:0,dormers:0,shopSigns:0,lamps:0,ruinDetails:0,shopWindows:0,boardedWindows:0,timberGables:0,doorDetails:0,roofRepairs:0,brokenGlass:0};
  const signMats=new Map();
  const shopLabels={0:'BOULANGERIE',3:'CAFÉ',11:'ÉPICERIE',16:'TABAC'};
  const fadedPaint=solidMat(0x53665d,.91),dustGlass=solidMat(0x58615a,.56,.09);
  const timberFinish=surface('plaster',0x6e5947),oldGlass=solidMat(0x78827b,.33,.13);
  oldGlass.side=THREE.DoubleSide;

  if(river){
    // Metre-scale damp, age and hairline faults on formerly uniform render.
    mats.plaster.onBeforeCompile=sh=>{
      sh.vertexShader='varying vec3 townP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntownP=position;');
      sh.fragmentShader='varying vec3 townP;\n'+sh.fragmentShader.replace('#include <map_pars_fragment>',`
        #include <map_pars_fragment>
        float thash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float tn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(thash(i),thash(i+vec2(1.,0.)),f.x),mix(thash(i+vec2(0.,1.)),thash(i+vec2(1.,1.)),f.x),f.y);}
      `).replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 p=vec2(townP.x+townP.z*.71,townP.y);
        float age=tn(p*.55)*.65+tn(p*3.1)*.35;
        float damp=(1.-smoothstep(.16,2.1+tn(p*.7),townP.y))*(.20+.30*tn(p*2.));
        float runoff=smoothstep(.59,.78,tn(p*vec2(7.5,.38)))*.23;
        float crack=(1.-smoothstep(.004,.011,abs(tn(p*1.7)+.06*(tn(p*9.)-.5)-.5)))*smoothstep(.54,.78,tn(p*.55+vec2(8.,4.)));
        diffuseColor.rgb*=mix(vec3(.74,.70,.62),vec3(1.04,1.02,.98),age)*(1.-damp-runoff-crack*.27);
        float missing=smoothstep(.70,.80,tn(p*.92)*.71+tn(p*5.2)*.29+.13*(1.-smoothstep(.0,1.2,townP.y)));
        vec2 brick=p*vec2(4.2,10.2);brick.x+=mod(floor(brick.y),2.)*.5;vec2 f=fract(brick);
        float mortar=1.-smoothstep(.024,.075,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));
        vec3 brickColor=mix(vec3(.25,.13,.087),vec3(.42,.25,.16),thash(floor(brick)));
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(brickColor,vec3(.34,.31,.25),mortar),missing*.88);
      `);
    };mats.plaster.customProgramCacheKey=()=> 'river-render-damp-1d19';
    // Small staggered overlapping slate courses; weathered seam highlights
    // at actual tile scale instead of repeating broad roof stripes.
    mats.roof.onBeforeCompile=sh=>{
      sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 tile=vMapUv*vec2(7.3,5.2);float row=floor(tile.x);tile.y+=mod(row,2.)*.5;
        vec2 f=fract(tile);float seam=max(1.-smoothstep(.02,.07,f.x),1.-smoothstep(.012,.045,f.y))*.45;
        float tone=fract(sin(dot(floor(tile),vec2(12.9898,78.233)))*43758.5453);
        float rim=smoothstep(.88,.97,f.x)*.18;
        diffuseColor.rgb*= (.81+tone*.25+rim)*(1.-seam);
      `);
    };mats.roof.customProgramCacheKey=()=> 'river-slate-courses-1d18';
  }

  if(campaignVisuals){
  // 1D.22: worn ground. World-space dirt, damp patches, cracks and wheel wear.
  for(const [key,rut] of [['cobble',1],['verge',0],['grass',0]]){const m=mats[key];m.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 gP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngP=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader=`varying vec3 gP;
      float gh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5453);}
      float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y);}
    `+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 p=gP.xz;float big=gn(p*.17)*.65+gn(p*.71)*.35;
      float dirt=smoothstep(.46,.72,big+.12*gn(p*5.));
      diffuseColor.rgb=mix(diffuseColor.rgb*(.82+.3*gn(p*.45)),vec3(.16,.125,.08),dirt*.62);
      float crack=1.-smoothstep(.006,.02,abs(gn(p*1.3+gn(p*4.)*.35)-.5));
      diffuseColor.rgb*=1.-crack*smoothstep(.5,.75,gn(p*.3+7.))*.5;
      float rut=(1.-smoothstep(.12,.42,abs(abs(gP.x+gn(p*.2)*.5-.25)-1.15)))*${rut}.;
      diffuseColor.rgb*=1.-rut*(.18+.2*gn(p*2.));`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.38,smoothstep(.66,.8,gn(gP.xz*.33+3.)));`);
  };m.customProgramCacheKey=()=>'ground-1d22-'+key;}
  }
  const q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),s=new THREE.Vector3(),matrix=new THREE.Matrix4(),local=new THREE.Matrix4(),parent=new THREE.Matrix4();
  function append(geo,mat,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1,base=null){e.set(rx,ry,rz);q.setFromEuler(e);local.compose(v.set(x,y,z),q,s.set(sx,sy,sz));if(base)matrix.multiplyMatrices(base,local);else matrix.copy(local);geo.applyMatrix4(matrix);if(geo.index){const non=geo.toNonIndexed();geo.dispose();geo=non}if(activeDamage)geo.userData={...geo.userData,damageId:activeDamage.id};const bucket=batches.get(mat)||[];bucket.push(geo);batches.set(mat,bucket);}
  function box(mat,w,h,d,x,y,z,rz=0,base=null,ry=0,rx=0){append(boxGeometry(w,h,d),mat,x,y,z,rx,ry,rz,1,1,1,base)}
  function cylinder(mat,rt,rb,h,x,y,z,segments=10,base=null,rz=0,rx=0){append(new THREE.CylinderGeometry(rt,rb,h,segments),mat,x,y,z,rx,0,rz,1,1,1,base)}
  function baseAt(x,z,rot=0){return new THREE.Matrix4().compose(new THREE.Vector3(x,0,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),rot),new THREE.Vector3(1,1,1))}
  function blocker(x,z,w,d,h,rot=0,minY=0){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),colliderMat);mesh.position.set(x,minY+h/2,z);mesh.rotation.y=rot;mesh.visible=false;root.add(mesh);blockers.push(mesh);const hx=(Math.abs(Math.cos(rot))*w+Math.abs(Math.sin(rot))*d)/2,hz=(Math.abs(Math.sin(rot))*w+Math.abs(Math.cos(rot))*d)/2;obstacles.push({x,z,hx,hz})}
  function groundPatch(mat,w,d,x,z,y=.018){append(planeGeometry(w,d),mat,x,y,z)}
  function pitchedRoof(base,w,d,h,rise,mat=mats.roof){const half=w/2+.42,slant=Math.hypot(half,rise),angle=Math.atan2(rise,half);for(const side of [-1,1])box(mat,slant,.17,d+1.0,side*half/2,h+rise/2,0,-side*angle,base);box(mats.iron,.13,.13,d+1.02,0,h+rise,0,0,base);}
  function trimWindow(base,x,y,z,shutter,scale=1){const w=.90*scale,h=1.20*scale;
    box(mats.trim,w+.20,h+.20,.10,x,y,z,0,base);box(mats.dark,w,h,.11,x,y,z+.064,0,base);box(mats.glass,w-.12,h-.11,.115,x,y,z+.09,0,base);
    box(mats.lightWood,.055,h,.14,x,y,z+.13,0,base);box(mats.lightWood,w,.05,.14,x,y,z+.13,0,base);box(mats.trim,w+.30,.10,.28,x,y-h/2-.09,z+.07,0,base);
    if(river){
      // Narrow muntins and lipped lintels; window construction reads at arm's length.
      box(mats.lightStone,w+.30,.145,.24,x,y+h/2+.10,z+.06,0,base);
      box(mats.wood,.027,h*.86,.025,x-w*.244,y,z+.161,0,base);box(mats.wood,.027,h*.86,.025,x+w*.244,y,z+.161,0,base);
      for(const side of [-1,1]){box(mats.trim,.055,h*.94,.038,x+side*w*.47,y,z+.15,0,base);}
      architecture.windowDetails++;
    }
    if(shutter)for(const side of [-1,1]){box(shutter,.40*scale,h+.02,.13,x+side*(w/2+.30*scale),y,z+.10,side*.08,base);for(let j=0;j<4;j++)box(mats.wood,.35*scale,.035,.145,x+side*(w/2+.30*scale),y-h*.32+j*h*.20,z+.13,0,base);
      if(river){const sx=x+side*(w/2+.30*scale);for(let j=0;j<7;j++)box(mats.dark,.32*scale,.015,.028,sx,y-h*.39+j*h*.13,z+.185,0,base);
        for(const j of [-1,1])box(mats.iron,.10,.045,.045,sx-side*.12*scale,y+j*h*.31,z+.19,0,base);architecture.shutters++;}
    }
  }
  function doorway(base,x,z,wood=mats.wood){box(mats.trim,1.5,2.47,.16,x,1.20,z,0,base);box(mats.dark,1.24,2.22,.18,x,1.11,z+.04,0,base);for(let i=0;i<5;i++)box(wood,.23,2.13,.13,x-.46+i*.23,1.09,z+.15,0,base);box(mats.iron,1.16,.065,.15,x,1.73,z+.17,0,base);box(mats.iron,.07,.08,.19,x+.43,1.0,z+.23,0,base);box(mats.stone,1.65,.16,.57,x,.08,z+.29,0,base)}
  let buildings=0;
  function shopWindow(base,x,z,paint,id,side){
    // Closed multi-pane shop display with raised pilasters and a recessed-looking backing.
    const ww=1.64,hh=1.47,y=1.35;
    box(paint,ww+.24,hh+.27,.14,x,y,z,0,base);
    box(mats.dark,ww,hh,.035,x,y,z+.082,0,base);
    for(let k=0;k<3;k++){
      const cx=x+(k-1)*.50;
      box(dustGlass,.46,.91,.024,cx,y+.22,z+.111,0,base);
      box(mats.glass,.46,.43,.021,cx,y-.48,z+.112,0,base);
      box(paint,.035,hh,.075,cx-.247,y,z+.155,0,base);
    }
    box(paint,.045,hh,.075,x+.75,y,z+.155,0,base);
    box(paint,ww,.055,.07,x,y-.25,z+.155,0,base);
    box(mats.lightStone,ww+.27,.11,.28,x,y-hh/2-.13,z+.08,0,base);
    box(paint,ww+.13,.36,.11,x,.34,z+.03,0,base);
    for(const e of [-1,1]){
      box(paint,.12,1.98,.17,x+e*.91,1.14,z+.05,0,base);
      box(mats.trim,.18,.16,.19,x+e*.91,2.10,z+.06,0,base);
    }
    if((id+side)%3===0){
      for(let k=0;k<3;k++)box(timberFinish,1.50,.16,.055,x,1.05+k*.36,z+.19,(k-1)*.06,base);
      architecture.boardedWindows++;
    }else{
      box(mats.trim,.035,.53,.014,x-.49,1.59,z+.133,.64,base);
      box(mats.trim,.028,.38,.014,x-.39,1.42,z+.133,-.65,base);
    }
    architecture.shopWindows++;
  }
  function house(x,z,w,d,h,rot=0,variant=0){const base=baseAt(x,z,rot),wall=variant%3===1?mats.plaster:mats.stone,shutter=[mats.blue,mats.green,mats.maroon][variant%3];const rise=w*.36;
    box(wall,w,h,d,0,h/2,0,0,base);append(gableGeometry(w,rise,d),wall,0,h,0,0,0,0,1,1,1,base);pitchedRoof(base,w,d,h,rise);
    for(const side of [-1,1]){box(mats.lightStone,.38,h+.08,.12,side*(w/2-.17),h/2,d/2+.04,0,base);box(mats.lightStone,.12,h+.08,.40,side*(w/2+.03),h/2,d/2-.18,0,base)}
    box(mats.trim,w+.17,.13,.20,0,h-.16,d/2+.02,0,base);box(mats.stone,w,.35,.16,0,.18,d/2+.05,0,base);
    doorway(base,variant%2?.6:0,d/2+.04,variant%2?mats.green:mats.wood);
    const houseId=activeDamage?.id??-1,shop=river&&shopLabels[houseId];
    for(const side of [-1,1]){
      if(shop)shopWindow(base,side*w*.30,d/2+.07,houseId===3?mats.maroon:houseId===11?mats.blue:fadedPaint,houseId,side);
      else trimWindow(base,side*w*.30,1.48,d/2+.04,shutter,.95);
    }
    if(h>4.6){for(const n of [-1,0,1])trimWindow(base,n*w*.28,h-1.12,d/2+.04,shutter,.88);}
    trimWindow(base,0,h+rise*.38,d/2+.07,null,.7);
    // rear and side windows use mirrored local bases rather than flat decals.
    const rear=base.clone().multiply(new THREE.Matrix4().makeRotationY(P));for(const side of [-1,1])trimWindow(rear,side*w*.27,1.55,d/2+.04,null,.88);
    for(const side of [-1,1]){const sb=base.clone().multiply(new THREE.Matrix4().makeRotationY(side*P/2));for(const a of [-.24,.24])trimWindow(sb,a*d,h>4.6?3.35:1.70,w/2+.03,null,.82)}
    const chimneyX=variant%2?w*.22:-w*.23;box(mats.stone,.75,1.55,.75,chimneyX,h+rise*.75,variant%2?d*.25:-d*.24,0,base);box(mats.iron,.88,.13,.88,chimneyX,h+rise*.75+.81,variant%2?d*.25:-d*.24,0,base);
    if(river){
      architecture.facades++;
      const id=activeDamage?.id??0;
      // Zig-zag dressed stone quoins break the uniform full-height strips.
      for(const side of [-1,1])for(let k=0;k<Math.floor(h/.43);k++){
        const width=k%2?.32:.52;box(mats.lightStone,width,.40,.07,side*(w/2-width/2+.025),.22+k*.43,d/2+.12,0,base);
      }
      // Stone plinth band, projecting cornice, gutter channel and downpipe.
      box(mats.lightStone,w+.07,.16,.14,0,.48,d/2+.10,0,base);
      box(mats.trim,w+.10,.12,.16,0,h*.51,d/2+.10,0,base);
      for(const side of [-1,1]){
        box(mats.wood,.13,.20,d+.83,side*(w/2+.25),h-.035,0,0,base);
        cylinder(mats.iron,.063,.063,d+.82,side*(w/2+.40),h-.16,0,8,base,0,P/2);architecture.gutters++;
        const px=side*(w/2-.19),zz=d/2+.18;
        cylinder(mats.iron,.043,.043,h-.30,px,(h-.30)/2+.13,zz,8,base);architecture.downpipes++;
        for(let k=1;k<h;k+=1.55)box(mats.iron,.12,.045,.11,px,k,zz,0,base);
        box(mats.iron,.12,.12,.21,px,.14,zz+.08,.15,base);
        for(let k=0;k<4;k++)box(mats.wood,.10,.12,.35,side*(w/2+.19),h-.10,-d*.38+k*d*.25,0,base);
      }
      // Rounded slate ridge caps and chimney pots.
      for(let zz=-d/2-.32;zz<d/2+.38;zz+=.47){cylinder(mats.roof,.115,.115,.44,0,h+rise+.065,zz,8,base,0,P/2);architecture.roofRidges++;}
      const cz=variant%2?d*.25:-d*.24;
      for(const s of [-1,1]){
        cylinder(mats.rubble,.13,.165,.38,chimneyX+s*.17,h+rise*.75+1.07,cz,10,base);
        cylinder(mats.dark,.081,.081,.018,chimneyX+s*.17,h+rise*.75+1.265,cz,10,base);architecture.chimneyPots++;
      }
      if(id%4===0||id%7===3){
        const side=id%2?-1:1,px=side*w*.23,yy=h+rise*(1-Math.abs(px)/(w/2+.42));
        const dorm=base.clone().multiply(new THREE.Matrix4().makeTranslation(px,yy-.14,-d*.13)).multiply(new THREE.Matrix4().makeRotationY(side*P/2));
        box(mats.plaster,1.12,1.04,.91,0,.52,0,0,dorm);append(gableGeometry(1.12,.39,.91),mats.plaster,0,1.04,0,0,0,0,1,1,1,dorm);
        for(const s of [-1,1])box(mats.roof,.73,.08,1.04,s*.30,1.23,0,-s*.56,dorm);
        box(mats.dark,.54,.68,.04,0,.57,.48,0,dorm);box(mats.trim,.065,.70,.08,0,.57,.51,0,dorm);architecture.dormers++;
      }
      // Period-inspired wall lanterns and fictional painted shop fronts.
      const dx=variant%2?.6:0,front=d/2+.10;
      box(mats.iron,.08,.14,.26,dx+1.05,2.30,front+.12,0,base);
      box(mats.iron,.22,.31,.22,dx+1.05,2.14,front+.25,0,base);
      box(mats.trim,.145,.20,.015,dx+1.05,2.14,front+.372,0,base);
      append(new THREE.ConeGeometry(.19,.15,4),mats.iron,dx+1.05,2.37,front+.25,0,P/4,0,1,1,1,base);architecture.lamps++;
      // Door transoms, lower panel rails, letter slots, and worn thresholds.
      box(mats.dark,1.03,.28,.035,dx,2.04,front+.143,0,base);
      box(mats.lightWood,.045,.28,.06,dx,2.04,front+.17,0,base);
      for(const side of [-1,1])box(mats.lightWood,.40,.055,.038,dx+side*.25,.58,front+.15,0,base);
      box(mats.iron,.24,.045,.045,dx,1.26,front+.15,0,base);
      box(mats.lightStone,1.74,.085,.42,dx,.045,front+.43,0,base);architecture.doorDetails++;
      if(id%4===0&&id!==0&&id!==16){
        const zz=d/2+.10;box(timberFinish,w-.25,.13,.12,0,h+.085,zz,0,base);
        for(const side of [-1,1]){
          for(const t of [.22,.40,.62,.81]){
            const px=side*w*.5*t,top=rise*(1-t),hh=top-.13;
            if(hh>.18)box(timberFinish,.105,hh,.095,px,h+.12+hh/2,zz,0,base);
          }
          const l=Math.hypot(w*.5,rise);box(timberFinish,l-.10,.115,.135,side*w*.25,h+rise*.5,zz,-side*Math.atan2(rise,w*.5),base);
        }
        architecture.timberGables++;
      }
      for(let k=0;k<3;k++){
        const side=k%2?1:-1,px=side*(w*.18+k*.24),half=w/2+.42,yy=h+rise*(1-Math.abs(px)/half)+.12;
        box(k===1?mats.iron:mats.roof,.54,.045,.68,px,yy,d*.21-k*.73,-side*Math.atan2(rise,half),base,.025*(k-1));
        architecture.roofRepairs++;
      }
      if(shopLabels[id]){
        const label=shopLabels[id];if(!signMats.has(label))signMats.set(label,new THREE.MeshStandardMaterial({map:townSign(label),roughness:.89}));
        box(mats.wood,3.58,.53,.11,dx,2.69,front+.04,0,base);
        append(new THREE.PlaneGeometry(3.48,.43),signMats.get(label),dx,2.69,front+.103,0,0,0,1,1,1,base);architecture.shopSigns++;
      }
    }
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
  function sandbags(x,z,len,rot=0,rows=3){const b=baseAt(x,z,rot);for(let j=0;j<rows;j++)for(let i=-len/2+.35;i<len/2;i+=.71){append(new THREE.SphereGeometry(1,10,7),mats.sand,i+(j%2?.23:0),.18+j*.28,0,0,0,rnd(-.10,.10),.39,.20,.31,b)}blocker(x,z,len,.66,rows===3?.89:.38+(rows-1)*.28,rot);}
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
  if(river){
    // Cut the actual ground, rather than laying a decorative ditch over a flat plane.
    for(const [z1,z2] of [[-150,-32],[-18,150]]){
      const ds=RIVER_DITCHES.filter(d=>d.z>z1&&d.z<z2),xs=[-150,150,...ds.flatMap(d=>[d.x-d.hx,d.x+d.hx])].sort((a,b)=>a-b),zs=[z1,z2,...ds.flatMap(d=>[d.z-d.hz,d.z+d.hz])].sort((a,b)=>a-b);
      for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
        const a=xs[i],b=xs[i+1],c=zs[j],e=zs[j+1];
        if(!ditchAt((a+b)/2,(c+e)/2))fieldPatch(a,b,c,e);
      }
    }
  }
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
    // The earth itself participates in gunfire/visibility raycasts.
    ground.material.side=THREE.DoubleSide;blockers.push(ground);
    const earth=surface('stone',0x958269,true,.48);earth.vertexColors=true;earth.side=THREE.DoubleSide;
    const ditchLining=solidMat(0x68563d),ditchCover=[];
    for(const d of RIVER_DITCHES){
      const nx=Math.ceil(d.hx*2/.20),nz=Math.ceil(d.hz*2/.20),xs=Array.from({length:nx+1},(_,i)=>-d.hx+2*d.hx*i/nx),zs=Array.from({length:nz+1},(_,i)=>-d.hz+2*d.hz*i/nz);
      const pos=[],uv=[],col=[],indices=[];
      for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){
        const x=d.x+xs[i],z=d.z+zs[j],y=ditchHeight(x,z);pos.push(x,y-.015,z);uv.push(x/1.3,z/1.3);
        const shade=.66+.34*(1+y/d.depth);col.push(shade,shade*.93,shade*.82);
        if(i<xs.length-1&&j<zs.length-1){const n=j*xs.length+i;indices.push(n,n+xs.length,n+1,n+1,n+xs.length,n+xs.length+1);}
      }
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(indices);g.computeVertexNormals();
      const mesh=new THREE.Mesh(g,earth);mesh.name='Walkable fighting ditch';mesh.receiveShadow=true;root.add(mesh);blockers.push(mesh);
      // Low-profile timber and irregular earth at the sides leave both sloping ends open.
      for(const side of [-1,1]){
        for(let z=d.z-d.hz+1.7;z<d.z+d.hz-1.7;z+=.65){
          const x=d.x+side*(d.hx-.40);box(ditchLining,.075,.51,.10,x,ditchHeight(x,z)+.25,z,0,null,0,-side*.12);
        }
        for(let z=d.z-d.hz+1.7;z<d.z+d.hz-1.7;z+=.85){const x=d.x+side*(d.hx+.19);append(new THREE.DodecahedronGeometry(1,0),mats.dirt,x,.10,z,0,rnd(-P,P),0,.24,.16,.43)}
      }
      for(let z=d.z-d.hz+1.70;z<d.z+d.hz-1.70;z+=.40)box(mats.wood,1.18,.055,.29,d.x,-d.depth+.035,z,rnd(-.025,.025));
      ditchCover.push({x:d.x,z:d.z,depth:d.depth});
    }
    root.userData.ditches=ditchCover;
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
    // The east half of the original stone bridge has collapsed. Its actual
    // mesh ends at the fractured contour; the western deck remains a crossing.
    const bridgeEdge=[[-33,4.70],[-29.4,4.70],[-28.75,3.15],[-28.10,1.65],[-27.15,1.48],[-26.20,1.72],[-25.10,1.42],[-24.10,1.78],[-23.00,1.55],[-22.10,2.30],[-21.35,3.10],[-20.65,4.70],[-17,4.70]];
    function bridgeRight(z){for(let i=1;i<bridgeEdge.length;i++){const [az,ax]=bridgeEdge[i-1],[bz,bx]=bridgeEdge[i];if(z<=bz)return ax+(bx-ax)*Math.max(0,(z-az)/(bz-az));}return 4.70;}
    const deckShape=new THREE.Shape();deckShape.moveTo(-4.70,33);
    for(const [z,x] of bridgeEdge)deckShape.lineTo(x,-z);
    deckShape.lineTo(-4.70,17);deckShape.closePath();
    const deckGeo=new THREE.ExtrudeGeometry(deckShape,{depth:.5,bevelEnabled:false});deckGeo.rotateX(-P/2);
    const duv=deckGeo.attributes.uv;for(let i=0;i<duv.count;i++)duv.setXY(i,duv.getX(i)/1.5,duv.getY(i)/1.5);
    append(deckGeo,mats.stone,0,-.57,0);
    // Conservative segmented edge bounds shared by player movement and NPC
    // routing. They prevent walking over missing deck without a bullet-blocking wall.
    let gapSegments=0;
    for(let i=1;i<bridgeEdge.length;i++){const [za,xa]=bridgeEdge[i-1],[zb,xb]=bridgeEdge[i];const edge=Math.min(xa,xb);if(edge>=4.69)continue;obstacles.push({x:(edge+4.95)/2,z:(za+zb)/2,hx:(4.95-edge)/2,hz:(zb-za)/2});gapSegments++;}
    for(const z of [-32,-25,-18]){const right=z===-25?1.65:4.70,w=right+4.70,c=(right-4.70)/2;box(mats.stone,w,2.6,.92,c,-1.55,z);box(mats.lightStone,w,.17,1.12,c,-.70,z);}
    for(const center of [-28.5,-21.5]){
      for(let i=0;i<15;i++){
        const a=(i+.5)*P/15,z=center+Math.cos(a)*3.08,y=-2.65+Math.sin(a)*2.10;
        const right=bridgeRight(z),w=right+4.70;
        box(mats.lightStone,w,.39,.51,(right-4.70)/2,y,z,0,null,0,-Math.atan2(2.1*Math.cos(a),3.08*Math.sin(a)));
      }
      for(const side of [-1,1])for(let i=0;i<12;i++){
        const z=center-3.25+i*.59;if(side===1&&bridgeRight(z)<4.3)continue;
        const dy=Math.sqrt(Math.max(0,1-((z-center)/3.1)**2))*2.1,bottom=-2.63+dy+.27,h=Math.max(.12,-.52-bottom);
        box(mats.stone,.62,h,.60,side*4.38,bottom+h/2,z);
      }
    }
    stoneWall(-4.34,-25,15.6,P/2,.78);
    stoneWall(4.34,-30.75,2.35,P/2,.78);stoneWall(4.34,-19.32,2.45,P/2,.78);
    // Stone fragments and tilted slabs are below the former road level.
    // They are not a second walkable surface.
    const debrisRng=seeded(19440719),bridgeRand=(a,b)=>a+(b-a)*debrisRng();
    for(let i=0;i<6;i++){
      const z=-28.25+i*1.22,x=bridgeRight(z)+.72;
      box(mats.stone,1.18,.37,1.32,x,-.66-i%3*.22,z,bridgeRand(-.52,.43),null,bridgeRand(-.32,.32),bridgeRand(-.65,.38));
      box(mats.iron,.09,.08,.75,x-.27,-.43-i%3*.22,z,bridgeRand(-.4,.4),null,.31,.4);
    }
    for(let i=0;i<44;i++){
      const z=bridgeRand(-28.6,-21.2),edge=bridgeRight(z),x=bridgeRand(edge+.13,4.53),sz=bridgeRand(.12,.43);
      append(new THREE.DodecahedronGeometry(1,0),mats.rubble,x,bridgeRand(-1.86,-.85),z,bridgeRand(-.6,.6),bridgeRand(-P,P),bridgeRand(-.6,.6),sz*1.35,sz*.7,sz);
    }
    // Broken coping stones and a snapped length of railing at the exposed lip.
    for(const [x,z] of [[3.5,-29.05],[3.45,-20.94],[1.28,-25.85],[1.24,-23.8]])box(mats.lightStone,.45,.17,.35,x,.02,z,0,null,.22,.14);
    // 1D.23: torn core, bent reinforcement and snapped parapet along the break.
    for(let z=-29;z<-21;z+=.36){const x=bridgeRight(z),s2=bridgeRand(.09,.24);
      append(new THREE.DodecahedronGeometry(1,0),mats.rubble,x-.05,bridgeRand(-.55,-.2),z,bridgeRand(-1,1),bridgeRand(-3,3),0,s2,s2*1.5,s2);
      if(bridgeRand(0,1)<.45)box(mats.iron,bridgeRand(.5,1.3),.035,.035,x+.35,bridgeRand(-.75,-.2),z,bridgeRand(-.9,.1),null,bridgeRand(-.5,.5));}
    for(const z of [-29.3,-20.9])for(let j=0;j<4;j++)box(mats.stone,.5,.24,.42,bridgeRight(z)-.3+j*.1,.12+j*.01,z+bridgeRand(-.5,.5),bridgeRand(-.2,.2),null,bridgeRand(-1,1));
    root.userData.bridgeDamage={collapsed:true,side:'east',gapSegments,minimumDeck:6.12,remainingLane:5.32,edge:bridgeEdge,fragments:50};
    // Period road: weathered grey bound gravel/tar, crowned carriageway,
    // dressed kerbs, stone gutters and separate footpaths. No modern markings.
    const roadMat=surface('plaster',0xffffff),paving=surface('cobbles',0xb7b7ad,true,.45);
    const curbMat=surface('stone',0xc8c5b9,true,.33),gutterMat=surface('cobbles',0x8f9188,true,.50);
    roadMat.name='Weathered period road';paving.name='Stone footway';curbMat.name='Dressed stone kerbs';gutterMat.name='Stone drainage gutter';
    roadMat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_pars_fragment>',`
        #include <map_pars_fragment>
        float roadHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float roadNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(roadHash(i),roadHash(i+vec2(1.,0.)),f.x),mix(roadHash(i+vec2(0.,1.)),roadHash(i+vec2(1.,1.)),f.x),f.y);}
      `).replace('#include <map_fragment>',`
        vec2 p=vMapUv;
        float broad=roadNoise(p*.48)*.58+roadNoise(p*1.8)*.28+roadNoise(p*5.3)*.14;
        float grit=roadNoise(p*57.);
        float wander=(roadNoise(p*vec2(.25,.48))-.5)*.28;
        float wear=exp(-pow((abs(p.x)-1.52+wander)/.38,2.))*(.48+.52*roadNoise(p*vec2(.9,.27)));
        float gravel=roadNoise(p*92.);
        float edge=smoothstep(2.7,3.6,abs(p.x))*(.65+.35*roadNoise(p*2.2));
        float repair=smoothstep(.63,.75,roadNoise(p*.92+vec2(14.,39.)));
        float patchEdge=smoothstep(.60,.64,roadNoise(p*.92+vec2(14.,39.)))*(1.-smoothstep(.64,.68,roadNoise(p*.92+vec2(14.,39.))));
        float fissure=1.-smoothstep(.003,.012,abs(roadNoise(p*1.9+vec2(3.,17.))+.07*(roadNoise(p*11.)-.5)-.5));
        fissure*=smoothstep(.51,.71,roadNoise(p*.78+vec2(4.,8.)));
        float pothole=smoothstep(.73,.84,roadNoise(p*2.4+vec2(13.,15.)))*smoothstep(.39,.62,roadNoise(p*.65));
        float fine=texture2D(map,p*.72).r;
        vec3 base=mix(vec3(.115,.124,.124),vec3(.24,.242,.224),broad);
        base=mix(base,vec3(.091,.096,.092),wear*.34+repair*.37);
        base=mix(base,vec3(.255,.218,.162),edge*.77);
        base*= (.82+grit*.19+gravel*.13+fine*.15)*(1.-fissure*.40-pothole*.21-patchEdge*.12);
        float rut=(1.-smoothstep(.20,.51,abs(abs(p.x)-1.55+wander)))*smoothstep(.49,.73,roadNoise(p*vec2(.42,.18)+vec2(9.,5.)));
        float wet=smoothstep(.68,.82,roadNoise(p*vec2(1.25,.43)+vec2(19.,4.)))*(.45+.55*smoothstep(2.1,3.8,abs(p.x)));
        base=mix(base,vec3(.079,.090,.088),wet*.55+rut*.22);
        float wornSetts=smoothstep(.74,.84,roadNoise(p*.68+vec2(22.,8.)))*smoothstep(2.37,3.52,abs(p.x));
        vec2 setts=p*vec2(5.2,7.4);setts.x+=mod(floor(setts.y),2.)*.5;vec2 sf=fract(setts);
        float joints=1.-smoothstep(.032,.085,min(min(sf.x,1.-sf.x),min(sf.y,1.-sf.y)));
        base=mix(base,mix(vec3(.21,.20,.17),vec3(.11,.108,.092),joints),wornSetts*.90);
        diffuseColor*=vec4(base,1.);
      `);
    };
    roadMat.customProgramCacheKey=()=> 'normandy-period-road-1d19';
    paving.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 block=vMapUv*vec2(3.5,2.7);block.x+=mod(floor(block.y),2.)*.50;vec2 f=fract(block);
      float joint=1.-smoothstep(.014,.047,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));
      float grain=fract(sin(dot(floor(block),vec2(127.1,311.7)))*43758.5453);
      diffuseColor.rgb*= (.82+grain*.23)*(1.-joint*.52);
    `);};paving.customProgramCacheKey=()=> 'river-pavement-joints-1d18';
    const roadMetrics={segments:0,kerbs:0,footways:0,gutters:0,bridge:true,roadWidth:7.8,drainGrates:0,utilityCovers:0,damagedKerbs:0,junctionSetts:0,gutterDebris:0};
    function carriageway(width,len,x,z,rot=0,broken=false){
      const g=new THREE.PlaneGeometry(width,len,12,Math.max(2,Math.ceil(len/1.5)));g.rotateX(-P/2);
      const pos=g.attributes.position,uv=g.attributes.uv;
      for(let k=0;k<pos.count;k++){let px=pos.getX(k),pz=pos.getZ(k),along=pz+(rot?x:z);
        if(broken){const right=Math.min(width/2,bridgeRight(along)),t=(px+width/2)/width;px=-width/2+(right+width/2)*t;pos.setX(k,px);}
        pos.setY(k,.027+.040*(1-Math.pow(Math.abs(px)/(width/2),1.6)));
        uv.setXY(k,px,along);
      }
      g.computeVertexNormals();append(g,roadMat,x,0,z,0,rot);roadMetrics.segments++;
    }
    function roadside(len,x,z,rotation=0,bridge=false,sides=[-1,1]){
      const b=baseAt(x,z,rotation);
      for(const side of sides){
        // Stone setts along the drainage channel and a shallow raised footway.
        append(planeGeometry(.40,len,.64),gutterMat,side*3.70,.052,0,0,0,0,1,1,1,b);roadMetrics.gutters++;
        const width=bridge?.36:1.12;
        append(planeGeometry(width,len,1.4),paving,side*(3.93+width/2),.105,0,0,0,0,1,1,1,b);roadMetrics.footways++;
        for(let t=-len/2;t<len/2-.03;t+=.81){
          const l=Math.min(.79,len/2-t);
          const chip=!bridge&&Math.sin(t*5.31+z*.79+side)> .925;
          box(curbMat,.15,chip?.075:.12,l,side*3.94,chip?.042:.059,t+l/2,0,b,chip?.065*side:0,chip?.025:0);roadMetrics.kerbs++;
          if(chip)roadMetrics.damagedKerbs++;
        }
      }
    }
    carriageway(7.8,112,0,38);carriageway(7.8,92,0,-78);for(let i=1;i<bridgeEdge.length;i++){const lo=Math.max(-32,bridgeEdge[i-1][0]),hi=Math.min(-18,bridgeEdge[i][0]);if(hi>lo)carriageway(7.8,hi-lo,0,(hi+lo)/2,0,true);}
    // Footways stop at junctions instead of running straight across them.
    for(const [lo,hi] of [[-124,-69.2],[-60.8,-43.2],[-34.8,-32],[-18,-15.2],[-6.8,13.8],[22.2,94]])roadside(hi-lo,0,(hi+lo)/2);
    roadside(14,0,-25,0,true,[-1]);roadside(2.55,0,-30.725,0,true,[1]);roadside(2.60,0,-19.30,0,true,[1]);
    for(const z of [-11,-39,-65,18])for(const side of [-1,1]){
      carriageway(6.5,75.6,side*41.7,z,P/2);
      // The edges on side streets also carry narrow distinct stone pavements.
      const b=baseAt(side*42.5,z,P/2);
      for(const edge of [-1,1]){
        append(planeGeometry(.72,75,1.5),paving,edge*3.70,.075,0,0,0,0,1,1,1,b);roadMetrics.footways++;
      }
    }
    // Two outer neighborhoods on either side of the original center.
    // Outer roads are flush and leave the damaged bridge as the river crossing.
    for(const side of [-1,1]){
      for(const z of [-11,-39,-65,18,44,88,-96])carriageway(6.5,47,side*103,z,P/2);
      for(const x of [73,101]){carriageway(6.8,106,side*x,35);carriageway(6.8,92,side*x,-78);roadside(106,side*x,35);roadside(92,side*x,-78);}
    }
    // Flush period drainage hardware, not extra collision obstacles.
    for(const side of [-1,1])for(const zz of [-84,-73,-57,-49,-34,-16,-4,7,27,39,55]){
      const xx=side*3.70;box(mats.iron,.36,.025,.57,xx,.065,zz);
      for(let k=0;k<7;k++)box(mats.dark,.25,.012,.025,xx,.084,zz-.235+k*.077);
      box(mats.iron,.045,.012,.53,xx,.086,zz);roadMetrics.drainGrates++;
    }
    for(const [xx,zz] of [[.56,-7],[-.84,-15],[1.45,-42],[-.42,-53],[1.24,-76],[-.9,18]]){
      cylinder(mats.iron,.42,.43,.024,xx,.080,zz,18);cylinder(mats.dark,.35,.35,.009,xx,.097,zz,18);
      for(let i=-2;i<=2;i++)box(mats.iron,.47,.010,.035,xx,.105,zz+i*.105,0,null,0);
      for(let i=-2;i<=2;i++)box(mats.iron,.035,.009,.47,xx+i*.105,.106,zz);
      roadMetrics.utilityCovers++;
    }
    // Stone-sett junction aprons on existing road, flush with the carriageway.
    for(const zz of [-65,-39,-11,18])for(const side of [-1,1]){
      const g=new THREE.PlaneGeometry(1.26,6.32,2,12);g.rotateX(-P/2);
      const a=g.attributes.position,uv=g.attributes.uv;
      for(let j=0;j<a.count;j++){
        const px=a.getX(j),pz=a.getZ(j);a.setY(j,.070+.003*Math.sin(pz*3.5+side));a.setX(j,px+.09*Math.sin(pz*2.8+zz));
        uv.setXY(j,(px+side*4.7)*1.2,(pz+zz)*1.2);
      }
      g.computeVertexNormals();append(g,gutterMat,side*4.65,0,zz);roadMetrics.junctionSetts++;
    }
    const vergeRng=seeded(19440619);
    for(const side of [-1,1])for(const center of [-94,-80,-55,-47,-14,3,11,28,43,57]){
      for(let k=0;k<8;k++){
        const xx=side*(3.63+vergeRng()*.18),zz=center+(vergeRng()-.5)*1.8,sz=.035+vergeRng()*.095;
        if(normandyBlocked(obstacles,xx,zz,.10))continue;
        box(k%3?mats.rubble:mats.roof,sz,.016+vergeRng()*.017,sz*(1+vergeRng()),xx,.069,zz,0,null,vergeRng()*P,.1);roadMetrics.gutterDebris++;
      }
    }
    groundPatch(paving,21,17,17,-7,.022);
    groundPatch(paving,23,16,-18,-43,.021);
    root.userData.roadDetail=roadMetrics;
    // Each damaged house is a building, not a collection of cubes: continuous
    // thick stone shells, broken silhouettes and genuine window/door cutouts.
    // The render meshes are material-batched; gameplay footprints stay unchanged.
    const ruinStone=surface('stone',0xe1d7c5,true,.83);
    const ruinMixed=surface('stone',0xe0d8c7,true,.65);
    const rubbleStone=surface('stone',0xc4b7a0,true,.85);
    const burntWood=solidMat(0x38312a,.98),brick=surface('stone',0xb47b5c,true,.55),floorBoard=surface('roof',0x8b785f,true,.35),interiorPlaster=surface('plaster',0xb9b09e);
    for(const mat of [ruinStone,ruinMixed,rubbleStone])mat.vertexColors=true;
    // Original chipped-render material: locally supplied photo materials are
    // mixed per fragment, with coherent islands of exposed stone and dirt.
    // Non-flat, metre-scaled UVs also repeat independently of wall size.
    ruinMixed.onBeforeCompile=shader=>{
      shader.uniforms.renderPlaster={value:tex('plaster-albedo')};
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_pars_fragment>',`
        #include <map_pars_fragment>
        uniform sampler2D renderPlaster;
        float ruinHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float ruinNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ruinHash(i),ruinHash(i+vec2(1.,0.)),f.x),mix(ruinHash(i+vec2(0.,1.)),ruinHash(i+vec2(1.,1.)),f.x),f.y);}
      `).replace('#include <map_fragment>',`
        vec4 rock=texture2D(map,vMapUv);
        vec4 render=texture2D(renderPlaster,vMapUv*1.15);
        float fracture=ruinNoise(vMapUv*2.1)*.55+ruinNoise(vMapUv*6.8)*.30+ruinNoise(vMapUv*21.)*.15;
        float intact=smoothstep(.40,.52,fracture);
        float edge=smoothstep(.34,.38,fracture)*(1.-smoothstep(.38,.48,fracture));
        vec3 worn=mix(rock.rgb,render.rgb*vec3(1.06,1.02,.96),intact);
        float grime=.79+.21*ruinNoise(vMapUv*3.3+vec2(9.,-5.));
        float soot=smoothstep(.53,.72,ruinNoise(vMapUv*1.4+vec2(5.,-11.)))*.43;
        float runoff=smoothstep(.55,.76,ruinNoise(vMapUv*vec2(12.,.85)+vec2(3.,-8.)))*.17;
        soot+=runoff;
        diffuseColor*=vec4(worn*(grime-edge*.22-soot),1.);
      `).replace('#include <normal_fragment_maps>',`
        vec3 untexturedNormal=normal;
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,untexturedNormal,intact*.92));
      `);
    };
    ruinMixed.customProgramCacheKey=()=> 'normandy-fractured-render-v4';
    // Add baked ambient darkening and subtle shade variance even in the
    // mobile Performance preset where dynamic shadow maps are disabled.
    const shadeGeo=(g,fn)=>{
      const p=g.attributes.position,n=g.attributes.normal,col=[];
      for(let i=0;i<p.count;i++){const c=fn(p.getX(i),p.getY(i),p.getZ(i),n.getZ(i));col.push(c,c*.985,c*.965);}
      g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return g;
    };
    const enterableRuins=[];
    const damageMetrics={impactMarks:0,craterRims:0,interiorDetails:0,wreckDetails:0,rubbleClusters:0};
    const detailRng=seeded(19440815),dr=(a,b)=>a+(b-a)*detailRng();
    const ruinMetrics={shells:0,wallMeshes:0,openings:0,fractureVertices:0,irregularRocks:0,beams:0,exposedFloors:0,chimneys:0,collapseAprons:0,streetDebris:0};
    function shapeFrom(points){const shape=new THREE.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();return shape;}
    // Nonregular fracture stones: convex, chipped faces, irregular flat facets.
    const rockShapes=[];
    for(let kind=0;kind<5;kind++){
      const g=new THREE.DodecahedronGeometry(1,0),a=g.attributes.position;
      for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
        const f=.88+.16*Math.sin(x*11+y*8+kind*2.31)*Math.cos(z*13-y*5+kind);
        a.setXYZ(i,x*f,y*f,z*f);
      }
      g.computeVertexNormals();const uv=g.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.5+kind*.17,uv.getY(i)*.5);
      shadeGeo(g,(x,y,z)=>.70+.24*(y+1)*.5+.06*Math.sin(x*5+z*8+kind));rockShapes.push(g);
    }
    function rock(b,x,y,z,sx,sy,sz){
      const g=pick(rockShapes).clone();append(g,rubbleStone,x,y,z,rnd(-.55,.55),rnd(-P,P),rnd(-.7,.7),sx,sy,sz,b);ruinMetrics.irregularRocks++;
    }
    // A timber with jagged splinter ends rather than floating rectangular slats.
    function timber(b,a,c,width=.16,mat=burntWood){
      const start=new THREE.Vector3(...a),end=new THREE.Vector3(...c),dir=end.clone().sub(start),length=dir.length();
      const g=boxGeometry(width,length,width*.78),p=g.attributes.position;
      for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const f=Math.sin(x*46+z*78);
        p.setXYZ(i,x*(.92+.08*f),y+(y>0?width*.7*f:width*.35*f),z);}
      g.computeVertexNormals();const rot=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));
      const mid=start.add(end).multiplyScalar(.5); append(g,mat,mid.x,mid.y,mid.z,rot.x,rot.y,rot.z,1,1,1,b);ruinMetrics.beams++;
    }
    function shell(x,z,w,d,h,rot=0,variant=0,enterable=false){
      const b=baseAt(x,z,rot),wall=variant===2?ruinStone:ruinMixed,thickness=.42;
      // Different sections fail at different heights; the long-scale shape
      // follows the structure and the fine-scale contour follows broken stone.
      const profiles=[
        [h*.92,h*.96,h*.53,h*.37,h*.44,h*.70,h*.66],
        [h*.60,h*.44,h*.35,h*.66,h*.72,h*.87,h*.90],
        [h*.84,h*.96,h*1.13,h*.84,h*.70,h*.52,h*.60],
        [h*.60,h*.80,h*.89,h*.67,h*.42,h*.27,h*.34]
      ];
      if(variant===1){profiles[0].reverse();profiles[2].reverse();}
      if(variant===2){profiles[1].reverse();profiles[3].reverse();}
      // Match corner levels between adjacent facades; their junctions don't float.
      const corners=[h*.86,h*.62,h*.88,h*.43];
      for(let i=0;i<4;i++){profiles[i][0]=corners[i];profiles[i][6]=corners[(i+1)%4];}
      box(mats.stone,w,enterable?.035:.20,d,0,enterable?.0175:.10,0,0,b);
      // The player uses wall segments, not the former whole-building movement
      // rectangle; NPCs keep the original conservative exterior routing.
      function interiorBox(cx,cz,ww,dd,base=b){
        const p=new THREE.Vector3(cx,0,cz).applyMatrix4(base);
        const ax=new THREE.Vector3(1,0,0).transformDirection(base);
        const hx=(Math.abs(ax.x)*ww+Math.abs(ax.z)*dd)/2,hz=(Math.abs(ax.z)*ww+Math.abs(ax.x)*dd)/2;
        obstacles.push({x:p.x,z:p.z,hx,hz,interior:true});
      }
      function interiorCover(cx,cz,ww,dd,hh){
        const base=b.clone().multiply(new THREE.Matrix4().makeTranslation(cx,0,cz));
        box(mats.stone,ww,hh,dd,0,hh/2,0,0,base);
        box(mats.lightStone,ww+.035,.09,dd+.035,0,hh+.045,0,0,base);
        interiorBox(cx,cz,ww,dd);
        const mesh=new THREE.Mesh(new THREE.BoxGeometry(ww,hh+.09,dd),colliderMat);
        mesh.position.set(cx,(hh+.09)/2,cz).applyMatrix4(b);mesh.rotation.y=rot;mesh.name='Interior masonry cover';mesh.visible=false;root.add(mesh);blockers.push(mesh);
      }
      function wallFace(i,span,depth,angle){
        const localBase=b.clone().multiply(new THREE.Matrix4().makeRotationY(angle));
        const profile=profiles[i],count=Math.ceil(span/.29),edge=[];
        const sample=t=>{const u=Math.min(5.99999,Math.max(0,t*6)),j=Math.floor(u);return profile[j]+(profile[j+1]-profile[j])*(u-j);};
        for(let j=0;j<=count;j++){
          const t=j/count,center=variant===1?.70:variant===2?.57:.40;
          const collapse=(i===0||i===2)?Math.max(0,1-Math.abs(t-center)/.19)*(variant===2?1.45:.95):0;
          const nominal=Math.max(2.48,sample(t)-collapse);
          edge.push([-span*.5+t*span,nominal+(j===0||j===count?0:rnd(-.18,.19))]);
        }
        ruinMetrics.fractureVertices+=edge.length;
        const heightAt=x=>{const t=Math.max(0,Math.min(1,x/span+.5)),u=t*count,j=Math.min(count-1,Math.floor(u));return Math.min(edge[j][1],edge[j+1][1])-.28;};
        // Door cut through its lower boundary, not a painted-on rectangle.
        const door=enterable&&i===2?.96:i===0?(enterable?.96:.68):0;
        const points=[[-span/2,0]];
        if(door){points.push([-door,0],[-door,1.95],[-door*.76,2.23],[door*.80,2.23],[door,1.96],[door,0]);}
        points.push([span/2,0],...edge.slice().reverse());
        const shape=shapeFrom(points),open=[];
        const candidates=i===0?[-span*.30,span*.30]:[-span*.26,span*.26];
        for(const cx of candidates)for(const cy of [1.52,3.87,6.05]){
          const ww=cy===6.05?.83:1.08,hh=cy===6.05?1.02:1.28;
          if(heightAt(cx-ww*.62)<cy+hh/2+.13||heightAt(cx+ww*.62)<cy+hh/2+.13)continue;
          const hole=new THREE.Path(),left=cx-ww/2,right=cx+ww/2,bottom=cy-hh/2,top=cy+hh/2;
          // Small chipped corners around true through-holes, with shaped lintels.
          hole.moveTo(left,bottom+.05);hole.lineTo(left+.08,bottom);hole.lineTo(right-.06,bottom);hole.lineTo(right,bottom+.09);
          hole.lineTo(right,top-.12);hole.lineTo(right-.13,top);hole.lineTo(left+.12,top+.045);hole.lineTo(left,top-.13);hole.closePath();shape.holes.push(hole);open.push({cx,cy,ww,hh});ruinMetrics.openings++;
        }
        const geom=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:true,bevelThickness:.025,bevelSize:.024,bevelSegments:1,steps:1});
        geom.translate(0,0,depth/2-thickness);
        const uv=geom.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)/1.65+x*.079+i*.41,uv.getY(k)/1.65+z*.053);
        shadeGeo(geom,(gx,gy,gz,nz)=>{
          const interior=nz<-.55?.75:nz>.55?1:.83;
          const foot=.70+.28*Math.min(1,gy/1.5);
          const fracture=heightAt(gx)-gy<.36?.82:1;
          return Math.max(.32,foot*interior*fracture*(.94+.06*Math.sin(gx*2.1+gy*1.3+x)));
        });
        // The same fractured wall is used for projectile/visibility raycasts.
        // Enterable rooms use the wall footprint in movement, with doors open.
        // Window apertures remain genuinely open to raycasts.
        const hitGeo=geom.clone().applyMatrix4(localBase);
        const hitMesh=new THREE.Mesh(hitGeo,colliderMat);hitMesh.name='Fractured masonry collider';hitMesh.visible=false;root.add(hitMesh);blockers.push(hitMesh);
        append(geom,wall,0,0,0,0,0,0,1,1,1,localBase);ruinMetrics.wallMeshes++;
        // Window reveals, sills, occasional broken shutters and charred timber.
        for(const {cx,cy,ww,hh} of open){
          const zz=depth/2+.02;
          box(mats.trim,ww+.37,.13,.46,cx,cy-hh/2-.08,zz-.10,0,localBase);
          box(mats.lightStone,ww+.23,.17,.18,cx,cy+hh/2+.12,zz-.035,0,localBase);
          if((i+variant+Math.round(cy*4))%2===0){
            const verts=[cx-ww*.47,cy-hh*.47,zz+.012,cx-ww*.47,cy-hh*.14,zz+.012,cx-ww*.22,cy-hh*.47,zz+.012,
              cx+ww*.47,cy+hh*.45,zz+.012,cx+ww*.47,cy+hh*.13,zz+.012,cx+ww*.27,cy+hh*.45,zz+.012];
            const shard=new THREE.BufferGeometry();shard.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));shard.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,0,1,1,0,1,1,1,0,0,1],2));shard.computeVertexNormals();
            append(shard,oldGlass,0,0,0,0,0,0,1,1,1,localBase);architecture.brokenGlass+=2;
          }
          if((i+variant+Math.round(cy*4))%3===0){
            timber(localBase,[cx-ww*.45,cy-hh*.48,zz],[cx-ww*.43,cy+hh*.46,zz],.07,mats.wood);
            timber(localBase,[cx-ww*.42,cy+.03,zz],[cx+ww*.35,cy+.12,zz],.06,burntWood);
          }else if(cy<2){
            const side=i%2?1:-1;
            for(let k=0;k<4;k++)box(mats.wood,.092,hh*.79,.055,cx+side*(ww*.58+k*.095),cy-.035,zz+.03,side*.07,localBase);
          }
        }
        if(door){box(mats.trim,door*2+.22,enterable?.055:.16,.48,0,enterable?.0275:.10,depth/2+.03,0,localBase);ruinMetrics.openings++;}
        if(enterable){
          const dz=depth/2-thickness/2;
          if(door){const segment=span/2-door;for(const side of [-1,1])interiorBox(side*(door+segment/2),dz,segment,thickness+.05,localBase);}
          else interiorBox(0,dz,span,thickness+.05,localBase);
        }
        if(i===0||i===2){
          const px=span*.43,top=Math.min(heightAt(px)-.20,2.85);
          if(top>1.2){cylinder(mats.iron,.037,.037,top-.28,px,top/2+.12,depth/2+.085,8,localBase);box(mats.iron,.10,.045,.14,px,.95,depth/2+.085,0,localBase);architecture.ruinDetails++;}
          // Fragments of the original gutter and timber trim on surviving walls.
          const xx=-span*.40,yy=heightAt(xx)-.14;
          if(yy>2.4){box(mats.wood,.54,.12,.14,xx,yy,depth/2+.09,.12,localBase);architecture.ruinDetails++;}
        }
        // Dressed corner blocks and occasional surviving plaster trim make
        // the remaining wall recognizably architectural.
        for(const side of [-1,1]){
          const ex=side*(span*.5-.15);
          for(let k=0;k<5;k++){
            const y=.31+k*.49;if(heightAt(ex)<y+.18)break;
            box(mats.lightStone,k%2?.33:.49,.26,.075,ex-side*(k%2?.035:.09),y,depth/2+.024,0,localBase);
          }
        }
        // A low collapse apron visible from the street. Only shallow rubble
        // sits outside the collision footprint, keeping the route unchanged.
        const heapCenter=enterable&&door?.35*span:(i%2?-.21:.23)*span;
        for(let k=0;k<(quality==='performance'?20:33);k++){
          const along=rnd(-1.25,1.25),out=rnd(.03,.90),size=rnd(.055,.23)*(1-out*.45)*(1-Math.abs(along)*.18);
          rock(localBase,heapCenter+along,.06+size*.62,depth/2+out,size*rnd(.8,1.6),size*.63,size*rnd(.8,1.3));
        }
        // Collapsed wall foot: larger split slabs and broken slate among fine scree.
        // Only a low decorative apron (depth <= 1.15m) beyond the existing footprint.
        for(let k=0;k<9;k++){
          const along=heapCenter+(k-4)*.24, out=.14+.64*(.5+.5*Math.sin(k*2.2+variant));
          const size=.13+.11*(.5+.5*Math.sin(k*3.1+i));
          rock(localBase,along,.075+size*.45,depth/2+out,size*1.6,size*.52,size);
          if(k%3===0)box(mats.roof,.24,.035,.33,along+.10,.073,depth/2+out+.12,.16,localBase,.44,.21);
        }
        ruinMetrics.collapseAprons++;
        // Exposed individually shaped blocks embedded in the broken outline.
        for(let j=2;j<edge.length-2;j+=2){
          const [ex,ey]=edge[j];rock(localBase,ex,ey-.06,depth/2-thickness*.45,rnd(.13,.24),rnd(.11,.19),rnd(.18,.25));
        }
      }
      for(let i=0;i<4;i++)wallFace(i,i%2?d:w,i%2?w:d,i*P/2);
      // Floor joists remain embedded in surviving side masonry and end at
      // varying lengths. The player sees exposed dark floors and charred ends.
      const leftHeight=zz=>{const p=Math.max(0,Math.min(5.9999,(zz/d+.5)*6)),i=Math.floor(p);return profiles[3][i]+(profiles[3][i+1]-profiles[3][i])*(p-i);};
      for(let i=0;i<7;i++){
        const zz=-d*.39+i*d*.13,start=[-w*.47,2.84,zz];
        if(leftHeight(zz)>3.05)timber(b,start,[-w*.47+rnd(w*.20,w*.62),2.79+rnd(-.11,.08),zz],.18);
      }
      for(let i=0;i<5;i++)box(mats.wood,w*.28,.08,.26,-w*.34,2.89,-d*.38+i*.28,0,b,0,rnd(-.02,.02));
      // Broken upper floors give a visible cross section of the actual home.
      // Short plank fields stop at staggered ragged edges; walls support the joists.
      for(let k=0;k<16;k++){
        const zz=-d*.43+k*d*.053;
        if(leftHeight(zz)<3.12)continue;
        const len=w*(.18+.09*Math.sin(k*1.37+variant)+.04*Math.cos(k*2.8));
        box(floorBoard,len,.075,.29,-w*.48+len/2,2.94,zz,0,b,0,.012*Math.sin(k));ruinMetrics.exposedFloors++;
      }
      // A surviving brick chimney breast and dark hearth inside the shell.
      // Located behind the facade, not across the door or exterior route.
      const chimneyH=Math.min(h*.8,4.7),cz=-d*.37;
      box(brick,.86,chimneyH,.60,w*.29,chimneyH/2,cz,0,b);
      box(mats.dark,.55,.66,.035,w*.29,.48,cz+.319,0,b);
      box(mats.lightStone,1.03,.14,.73,w*.29,.91,cz,0,b);ruinMetrics.chimneys++;
      box(interiorPlaster,w*.32,1.65,.08,-w*.26,1.02,-d*.48,0,b);
      // Recognizable remains of domestic rooms: wallpaper, splintered
      // furniture and a fallen door. All inside the existing closed footprint.
      const wallpaper=variant===1?mats.green:variant===2?mats.blue:mats.maroon;
      for(let k=0;k<4;k++){
        const px=-w*.38+k*w*.13,hh=.9+dr(0,.6);
        box(wallpaper,w*.115,hh,.034,px,.35+hh/2,-d*.48+.08,.035*Math.sin(k),b);
      }
      box(mats.wood,w*.51,.10,.08,-w*.18,.27,-d*.48+.11,0,b);
      // Broken table top, detached legs, overturned chair and door.
      box(mats.lightWood,1.12,.095,.70,enterable?-w*.34:-w*.12,.43,d*.05,.24,b,.28,.16);
      for(let k=0;k<3;k++)box(burntWood,.095,.59,.09,(enterable?-w*.34:-w*.12)+(k-1)*.39,.27,d*.05+.43,.35+k*.4,b,.19*k,.40);
      box(mats.wood,.63,.075,.52,w*.27,.33,d*.09,.48,b,-.32,.32);
      box(mats.wood,.59,.58,.08,w*.27,.54,d*.28,.44,b,-.32);
      box(mats.wood,.83,.105,1.89,(enterable?w*.40:w*.08),.26,d*.30,.16,b,.42,-.11);
      for(let k=0;k<5;k++)box(burntWood,.055,.075,.19,(enterable?w*.40:w*.08)-.35+k*.16,.32,d*.30,.16,b,.42);
      damageMetrics.interiorDetails+=16;
      // Surviving rafters rest on the taller wall and rise towards the lost ridge.
      // A few slate fragments cling to the eaves rather than floating above.
      const roofSide=-1;
      for(let k=0;k<5;k++){
        const zz=-d*.37+k*d*.17,eaveY=leftHeight(zz)-.10;
        timber(b,[roofSide*w*.48,eaveY,zz],[roofSide*w*.16,eaveY+w*.22+rnd(-.15,.1),zz],.15);
      }
      for(let k=0;k<4;k++){
        const zz=-d*.36+k*.29,eaveY=leftHeight(zz)-.10;box(mats.roof,w*.21,.095,.44,-w*.37,eaveY+w*.075,zz,.57,b);
      }
      // Irregular drifts of masonry concentrated at collapsed walls, not
      // randomly scattered cubes. Pile sizes taper naturally at their edges.
      const piles=enterable?[[-w*.36,d*.32,1.05,1.05,.85],[w*.36,-d*.31,1.05,1.10,1.06],[w*.36,d*.32,.85,.85,.55]]:[[-w*.28,d*.25,w*.31,d*.27,1.24],[w*.29,-d*.24,w*.24,d*.31,1.67],[w*.25,d*.25,w*.22,d*.20,.79]];
      for(const [cx,cz,rx,rz,ht] of piles){
        const slices=18,layers=4,p=[],uv=[],idx=[];
        for(let j=0;j<=layers;j++)for(let i=0;i<=slices;i++){
          const a=i/slices*2*P,r=j/layers,noise=1+.13*Math.sin(a*5+cx)+.08*Math.cos(a*9+cz);
          const px=cx+Math.cos(a)*rx*r*noise,pz=cz+Math.sin(a)*rz*r*noise,py=.12+ht*Math.pow(1-r,1.15)+.09*Math.sin(a*7+r*8)*r;
          p.push(px,py,pz);uv.push(px/1.65,pz/1.65);
          if(j<layers&&i<slices){const n=j*(slices+1)+i;idx.push(n,n+1,n+slices+1,n+1,n+slices+2,n+slices+1);}
        }
        const mound=new THREE.BufferGeometry();mound.setAttribute('position',new THREE.Float32BufferAttribute(p,3));mound.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));mound.setIndex(idx);mound.computeVertexNormals();
        shadeGeo(mound,(x,y)=>.48+.42*Math.min(1,y/ht));
        if(enterable){const hit=new THREE.Mesh(mound.clone().applyMatrix4(b),colliderMat);hit.name='Interior rubble collider';root.add(hit);blockers.push(hit);interiorBox(cx,cz,rx*2.20,rz*2.20);}
        append(mound,rubbleStone,0,0,0,0,0,0,1,1,1,b);
        const number=quality==='performance'?24:43;
        for(let k=0;k<number;k++){
          const angle=rnd(0,2*P),r=Math.sqrt(random())*.94,px=cx+Math.cos(angle)*rx*r,pz=cz+Math.sin(angle)*rz*r;
          const py=.10+ht*Math.pow(1-r,1.15),size=rnd(.08,.32)*(1-.34*r);
          rock(b,px,py+size*.40,pz,size*rnd(.8,1.55),size*rnd(.48,.90),size*rnd(.7,1.4));
        }
      }
      for(let k=0;k<(quality==='performance'?15:28);k++){
        const px=rnd(-w*.43,w*.43),pz=rnd(-d*.43,d*.43),sz=rnd(.065,.24);rock(b,enterable?Math.sign(px||1)*(w*.30+Math.abs(px)*.28):px,(enterable?.035:.14)+sz*.50,pz,sz*rnd(.8,1.4),sz*.66,sz);
      }
      for(let k=0;k<6;k++){
        const rx=rnd(-w*.32,w*.32),px=enterable?Math.sign(rx||1)*w*.37:rx,pz=rnd(-d*.34,d*.34);
        timber(b,[px,.26,pz],[px+rnd(-1.25,1.25),rnd(.30,.73),pz+rnd(-1.3,1.3)],rnd(.10,.17),k%2?burntWood:mats.wood);
      }
      const hx=(Math.abs(Math.cos(rot))*w+Math.abs(Math.sin(rot))*d)/2,hz=(Math.abs(Math.sin(rot))*w+Math.abs(Math.cos(rot))*d)/2;
      if(enterable){
        // Low central side-partition and a cleared central passage. The
        // partition has matching collision and actual visible masonry.
        interiorCover(w*.28,0,.48,2.15,1.08);
        interiorBox(-w*.34,0,1.25,1.35);
        // Exterior navigation target points are outside the original footprint.
        const doors=[-1,1].map(side=>{
          const p=new THREE.Vector3(0,0,side*(d/2+1.35)).applyMatrix4(b);
          return {x:p.x,z:p.z};
        });
        enterableRuins.push({x,z,hx,hz,doors,rot,w,d});
      }
      obstacles.push({x,z,hx,hz,npcOnly:enterable});buildings++;ruinMetrics.shells++;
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
    // Compact original houses in six new blocks (60 extra footprints).
    const expanded={houses:0,ruins:0,rubble:0};
    const er=seeded(194421),erand=(a,b)=>a+(b-a)*er();
    for(const side of [-1,1])for(const col of [60,87,115])for(const z of [-114,-104,-80,-54,-46,-2,9,30,58,72]){
      const w=erand(7.2,9.0),d=erand(5.8,7.0),h=erand(4.5,6.5);
      town.push([side*col,z,w,d,h,side*P/2,Math.floor(er()*3)]);
    }
    function outerHouse(x,z,w,d,h,rot,variant,ruined){
      const b=baseAt(x,z,rot),wall=variant===1?mats.plaster:mats.stone;
      if(!ruined){box(wall,w,h,d,0,h/2,0,0,b);append(gableGeometry(w,w*.28,d),wall,0,h,0,0,0,0,1,1,1,b);pitchedRoof(b,w,d,h,w*.28);expanded.houses++;}
      else{
        // Surviving walls and stepped fractured crowns, exposed joists and missing roof sections.
        for(const side of [-1,1]){
          const hh=h*(side===1?.72:.93);box(wall,.36,hh,d,side*(w/2-.18),hh/2,0,0,b);
          for(let k=0;k<5;k++){const eh=erand(.18,.75);box(mats.stone,.38,eh,d/5-.10,side*(w/2-.18),hh+eh/2,-d*.4+k*d*.2,0,b);}
        }
        box(wall,w,2.6,.37,0,1.3,-d/2+.18,0,b);
        box(wall,w*.34,3.1,.40,-w*.33,1.55,d/2-.2,0,b);box(wall,w*.37,2.2,.4,w*.315,1.1,d/2-.2,0,b);
        for(let k=0;k<6;k++)box(mats.wood,w*.74,.13,.15,0,2.75,-d*.43+k*d*.13,erand(-.13,.13),b);
        box(mats.roof,2.2,.15,d*.48,-w*.34,h*.98,-d*.23,.36,b);
        for(let k=0;k<18;k++){const sz=erand(.13,.47);append(new THREE.DodecahedronGeometry(1,0),mats.rubble,erand(-w*.45,w*.45),sz*.35,erand(-d*.48,d*.55),.3,erand(0,P),.2,sz*1.4,sz*.65,sz,b);expanded.rubble++;}
        expanded.ruins++;
      }
      if(!ruined){for(const sx of [-1,1])for(const yy of [1.45,h-1.15]){box(mats.trim,1.0,1.3,.12,sx*w*.27,yy,d/2+.05,0,b);box(mats.dark,.82,1.10,.045,sx*w*.27,yy,d/2+.13,0,b);box(mats.wood,.065,1.08,.06,sx*w*.27,yy,d/2+.17,0,b);}box(mats.wood,1.3,2.15,.16,0,1.08,d/2+.08,0,b);}
      if(!ruined)blocker(x,z,w,d,h+w*.28,rot);
      else{
        for(const side of [-1,1]){
          const hh=h*(side===1?.72:.93),p=new THREE.Vector3(side*(w/2-.18),0,0).applyMatrix4(b);blocker(p.x,p.z,.36,d,hh,rot);
        }
        for(const [cx,cz,ww,hh] of [[0,-d/2+.18,w,2.6],[-w*.33,d/2-.2,w*.34,3.1],[w*.315,d/2-.2,w*.37,2.2]]){
          const p=new THREE.Vector3(cx,0,cz).applyMatrix4(b);blocker(p.x,p.z,ww,.40,hh,rot);
        }
      }
      buildings++;
    }
    root.userData.expansion=expanded;
    for(let i=0;i<town.length;i++){
      const [x,z,w,d,h,rot]=town[i],hx=(Math.abs(Math.cos(rot))*w+Math.abs(Math.sin(rot))*d)/2,hz=(Math.abs(Math.sin(rot))*w+Math.abs(Math.cos(rot))*d)/2;
      const ruined=i%4===1||i%4===2||i===10||i===13;const record={id:i,x,z,hx,hz,w,d,rot,h,ruined,solid:!ruined,health:100,collapsed:false,ranges:[],blockers:[],obstacles:[],breaches:[],scars:[],wallHits:{},patches:[]};damageBuildings.push(record);activeDamage=record;
      const b0=blockers.length,o0=obstacles.length;
      if(i>=30)outerHouse(...town[i],ruined);else if(ruined)shell(...town[i],[1,2,10,17].includes(i));else house(...town[i]);
      if(ruined){ // 1D.23: gutted interiors. Visual only, no colliders.
        const r=seeded(700+i),R=(a,b)=>a+(b-a)*r(),g=baseAt(x,z,rot),floor=Math.min(3.05,h*.55);
        for(const side of [-1,1]){
          // Snapped joists and floorboards still bedded in the side walls.
          for(let j=0;j<7;j++){const len=R(.5,w*.34),jz=-d/2+.6+j*(d-1.2)/6,tilt=R(.04,.3);
            box(mats.wood,len,.13,.15,side*(w/2-.35-len/2),floor-Math.sin(tilt)*len/2,jz,side*tilt,g);
            if(j<4)box(timberFinish,len*R(.45,.8),.05,(d-1.2)/7,side*(w/2-.35-len*.3),floor+.1-Math.sin(tilt)*len*.3,jz+.2,side*tilt,g);}
          // Ragged masonry crown along the wall heads.
          for(let j=0;j<9;j++)box(mats.stone,R(.25,.55),R(.12,.34),R(.3,.62),side*(w/2-.22),R(floor+.1,floor+.55),-d/2+.4+j*(d-.8)/8,R(-.25,.25),g,R(-.3,.3));
        }
        // Charred rafters fallen from the back wall into the room.
        for(let j=0;j<4;j++)box(mats.dark,.15,.17,R(2.4,Math.max(2.5,d*.6)),R(-w*.35,w*.35),R(2.5,floor+.4),-d/2+R(1.1,1.9),R(-.2,.2),g,R(-.35,.35),R(.35,.75));
        // Low rubble spills against each outside wall, under step height.
        for(let j=0,n=quality==='performance'?16:quality==='quality'?56:32;j<n;j++){const side=j%4,t=R(-.5,.5),out=R(0,1)**2*1.15,sz=R(.05,.2)*(1.25-out*.6);
          const px=side<2?(side?1:-1)*(w/2+out):t*w,pz=side<2?t*d:(side===2?1:-1)*(d/2+out);
          append(new THREE.DodecahedronGeometry(1,0),j%5?mats.rubble:mats.stone,px,sz*.5,pz,R(-1,1),R(-3,3),R(-1,1),sz*1.4,sz*.7,sz,g);}
        for(let j=0;j<5;j++)box(mats.wood,R(1,2.2),.09,.14,(j%2?1:-1)*(w/2+R(.2,.8)),R(.15,.4),R(-d*.4,d*.4),R(-.22,.22),g,R(-1.4,1.4));
      }
      record.blockers=blockers.slice(b0);record.obstacles=obstacles.slice(o0);activeDamage=null;
    }
    // Local breach damage: keep every unaffected wall, upper floor and roof.
    root.userData.damageBuildings=damageBuildings;
    const scorchMat=new THREE.MeshBasicMaterial({map:blastMark(),transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});
    const interiorMat=surface('plaster',0xc0b4a1);
    function removeCollider(m){const i=blockers.indexOf(m);if(i>=0)blockers.splice(i,1);m.removeFromParent();m.geometry.dispose();}
    function rebuildMovement(r){
      for(const o of r.obstacles){const n=obstacles.indexOf(o);if(n>=0)obstacles.splice(n,1)}
      r.obstacles=[];
      const add=(x,z,hx,hz,npcOnly=false)=>{const o={x,z,hx,hz,npcOnly};obstacles.push(o);r.obstacles.push(o)};
      add(r.x,r.z,r.hx,r.hz,true); // NPCs stay outdoors; player enters breaches.
      for(const axis of [0,2])for(const sign of [-1,1]){
        const c=axis===0?r.z:r.x,half=axis===0?r.hz:r.hx,normal=axis===0?r.x+sign*r.hx:r.z+sign*r.hz;
        const open=r.breaches.filter(b=>b.axis===axis&&b.sign===sign).map(b=>[b.center-1.10,b.center+1.10]);
        const oldRoom=enterableRuins.find(a=>a.x===r.x&&a.z===r.z);
        if(oldRoom?.doors?.length)for(const door of oldRoom.doors){
          const n=axis===0?door.x:door.z,t=axis===0?door.z:door.x;if(Math.abs(n-normal)<2.0)open.push([t-.96,t+.96]);
        }
        open.sort((a,b)=>a[0]-b[0]);let end=c-half;
        const segment=(a,b)=>{if(b-a<.04)return;const mid=(a+b)/2,span=(b-a)/2;axis===0?add(normal-sign*.18,mid,.20,span):add(mid,normal-sign*.18,span,.20);};
        for(const [a,b] of open){segment(end,Math.min(a,c+half));end=Math.max(end,b)}segment(end,c+half);
      }
      // Retain internal physical obstacles of already enterable ruined rooms.
      for(const o of r.internalObstacles||[]){obstacles.push(o);r.obstacles.push(o)}
    }
    function rebuildSolidWalls(r){
      for(const m of r.blockers)removeCollider(m);r.blockers=[];
      if(r.inner){r.inner.traverse(o=>{if(o.isMesh)o.geometry.dispose()});r.inner.removeFromParent()}
      const inner=new THREE.Group();r.inner=inner;root.add(inner);
      for(const axis of [0,2])for(const sign of [-1,1]){
        const c=axis===0?r.z:r.x,half=axis===0?r.hz:r.hx,normal=axis===0?r.x+sign*r.hx:r.z+sign*r.hz;
        const holes=r.breaches.filter(b=>b.axis===axis&&b.sign===sign).map(b=>[b.center-1.10,b.center+1.10]).sort((a,b)=>a[0]-b[0]);let end=c-half;
        const wall=(a,b,y0,y1)=>{
          if(b-a<.03||y1-y0<.03)return;
          const mid=(a+b)/2,len=b-a,hh=y1-y0,w=axis===0?.28:len,d=axis===0?len:.28;
          const geo=boxGeometry(w,hh,d),m=new THREE.Mesh(geo,interiorMat);m.position.set(axis===0?normal-sign*.17:mid,y0+hh/2,axis===0?mid:normal-sign*.17);inner.add(m);
          const hit=new THREE.Mesh(new THREE.BoxGeometry(w,hh,d),colliderMat);hit.position.copy(m.position);root.add(hit);blockers.push(hit);r.blockers.push(hit);
        };
        for(const [a,b] of holes){wall(end,a,0,r.h);wall(a,b,2.42,r.h);end=Math.max(end,b)}wall(end,c+half,0,r.h);
      }
    }
    function clipRanges(r,lo,hi){
      for(const range of r.ranges){
        const source=range.cut||range.geometry,first=range.cut?0:range.start,n=range.cut?range.cut.attributes.position.count:range.count;
        if(n===0||!rangeIntersects(source,first,n,lo,hi))continue;
        const cut=cutBox(source,lo,hi,first,n);
        if(range.cut)range.cut.dispose();
        else{const a=range.geometry.attributes.position;for(let j=range.start;j<range.start+range.count;j++)a.setXYZ(j,r.x,-5,r.z);a.needsUpdate=true}
        range.cut=cut;
      }
      for(const mesh of r.patches){mesh.removeFromParent();mesh.geometry.dispose()}r.patches=[];
      const groups=new Map();for(const q of r.ranges)if(q.cut?.attributes.position.count){const list=groups.get(q.mat)||[];list.push(q.cut);groups.set(q.mat,list)}
      for(const [mat,list] of groups){const g=mergeGeometries(list);const m=new THREE.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;root.add(m);r.patches.push(m)}
    }
    root.userData.damageBuilding=(r,pos,kind)=>{
      const dx=pos.x-r.x,dz=pos.z-r.z;
      const axis=Math.abs(Math.abs(dx)-r.hx)<Math.abs(Math.abs(dz)-r.hz)?0:2,sign=(axis===0?dx:dz)>=0?1:-1;
      const c=axis===0?r.z:r.x,half=axis===0?r.hz:r.hx,normal=axis===0?r.x+sign*r.hx:r.z+sign*r.hz;
      const center=THREE.MathUtils.clamp(axis===0?pos.z:pos.x,c-half+1.28,c+half-1.28);
      const key=axis+':'+sign+':'+Math.round((center-c)/2.3);
      r.health=Math.max(1,r.health-(kind==='grenade'?24:40));r.wallHits[key]=(r.wallHits[key]||0)+1;
      if(r.scars.length<6){const scar=new THREE.Mesh(new THREE.PlaneGeometry(2.9,2.5),scorchMat);scar.position.set(axis===0?normal+sign*.20:center,1.25,axis===0?center:normal+sign*.20);if(axis===0)scar.rotation.y=sign*P/2;else if(sign<0)scar.rotation.y=P;root.add(scar);r.scars.push(scar)}
      if(kind==='grenade'&&r.wallHits[key]<2)return 'damaged';
      if(r.breaches.some(b=>b.axis===axis&&b.sign===sign&&Math.abs(b.center-center)<2.35))return 'damaged';
      if(r.breaches.length>=4)return 'damaged';
      r.breaches.push({axis,sign,center,normal});
      // The aperture has a flush floor and a narrow broken crown.
      const lo=axis===0?[normal-1.0,-.12,center-1.10]:[center-1.10,-.12,normal-1.0];
      const hi=axis===0?[normal+1.0,2.42,center+1.10]:[center+1.10,2.42,normal+1.0];
      clipRanges(r,lo,hi);
      for(const scar of r.scars){scar.removeFromParent();scar.geometry.dispose()}r.scars=[];
      if(!r.internalObstacles)r.internalObstacles=r.obstacles.filter(o=>!o.npcOnly&&o.hx<r.hx-.3&&o.hz<r.hz-.3&&Math.abs(o.x-r.x)+o.hx<r.hx-.55&&Math.abs(o.z-r.z)+o.hz<r.hz-.55);
      rebuildMovement(r);
      if(r.solid)rebuildSolidWalls(r);
      else{
        for(const old of [...r.blockers]){
          old.updateMatrixWorld(true);let g=old.geometry.clone().applyMatrix4(old.matrixWorld);if(g.index){const n=g.toNonIndexed();g.dispose();g=n}
          if(!rangeIntersects(g,0,g.attributes.position.count,lo,hi)){g.dispose();continue}
          const cut=cutBox(g,lo,hi);g.dispose();removeCollider(old);r.blockers.splice(r.blockers.indexOf(old),1);
          if(cut.attributes.position.count){const m=new THREE.Mesh(cut,colliderMat);root.add(m);blockers.push(m);r.blockers.push(m)}else cut.dispose();
        }
      }
      if(!enterableRuins.some(a=>a.x===r.x&&a.z===r.z))enterableRuins.push({x:r.x,z:r.z,hx:r.hx,hz:r.hz,w:r.w,d:r.d,rot:r.rot,doors:[]});
      const room=enterableRuins.find(a=>a.x===r.x&&a.z===r.z);room.doors.push({x:axis===0?normal+sign*1.4:center,z:axis===0?center:normal+sign*1.4});
      // Fractured masonry and splinters at sides, never in the traversable opening.
      const parts=[],rng=seeded(194421+r.id*13+r.breaches.length);
      for(let i=0;i<15;i++){
        const edge=(i%2?1:-1)*(1.13+rng()*.35),height=i<5?1.8+rng()*.62:rng()*.25,size=.06+rng()*.13;
        const g=new THREE.DodecahedronGeometry(1,0);g.scale(size*1.5,size*.8,size);g.translate(axis===0?normal+sign*.07:center+edge,height,axis===0?center+edge:normal+sign*.07);shadeGeo(g,()=>.7+rng()*.23);parts.push(g.index?g.toNonIndexed():g);
      }
      const m=new THREE.Mesh(mergeGeometries(parts),rubbleStone);for(const g of parts)g.dispose();root.add(m);
      return 'breach';
    };
    church(-40,-60);

    // A damaged town square with industrial sheds and abandoned armour.
    const tankPaint=surface('plaster',0x6e6b50),tankDark=surface('stone',0x45443a,true,.36),track=solidMat(0x292b28,.9,.17),rust=surface('stone',0x70432e,true,.43);
    tankPaint.roughness=.98;tankPaint.metalness=.20;
    const exposedSteel=solidMat(0x343633,.68,.53);
    tankPaint.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float chips=fract(sin(dot(floor(vMapUv*73.),vec2(127.1,311.7)))*43758.5453);
        float heat=smoothstep(.28,.85,texture2D(map,vMapUv*.61+vec2(.27,.56)).r);
        diffuseColor.rgb=mix(diffuseColor.rgb*mix(.38,1.1,heat),vec3(.095,.051,.028),smoothstep(.86,.97,chips)*.46);
      `);
    };tankPaint.customProgramCacheKey=()=> 'normandy-burnt-armour-v1';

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
      // Warped mudguards, missing panels, blackened hatch and exposed roadwheel hubs.
      for(const side of [-1,1]){
        for(let k=0;k<7;k++)cylinder(exposedSteel,.13,.13,.08,side*1.68,.49,-1.98+k*.66,8,b,P/2);
        for(let k=0;k<3;k++)box(rust,.82,.07,.71,side*1.34,1.08+k*.025,-1.75+k*.76,side*(.13+k*.18),b,side*.09,.12*k);
        box(exposedSteel,.07,.40,1.02,side*1.39,1.25,1.18,side*.15,b);
        box(tankDark,.62,.06,.65,side*1.32,.17,-2.71,0,b,side*.29);
      }
      box(mats.dark,.70,.04,.67,.29,2.19,-.32,0,turret);
      box(exposedSteel,.75,.075,.69,.30,2.51,-.75,.075,turret,0,.90);
      for(let k=0;k<3;k++)box(rust,.22,.05,.39,-.74+k*.41,1.61,-1.38,.05,b,.14*k);
      damageMetrics.wreckDetails+=28;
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
    const bagCover=[[-5.85,-1.5,3.6,P/2],[5.9,-5.6,3.8,P/2],[-12,-15.5,3.6,0],[17,5.85,3.4,0],[-5.9,-39,3.6,P/2]];
    for(const [x,z,len,rot] of bagCover)sandbags(x,z,len,rot,4);
    root.userData.cover=bagCover.map(([x,z,len,rot])=>({x,z,len,rot,height:1.22}));
    // Small-scale street clutter, masonry fragments and damaged roadside walls.
    for(const [x,z,len,rot] of [[-18,15,4,0],[15,-14,4,0],[-19,-37,5,0],[22,-35,5,0],[-36,8,8,P/2],[40,-12,7,P/2]])stoneWall(x,z,len,rot,.72);
    for(const [x,z,h] of [[-20,1,6],[23,5,7],[-43,31,8],[38,24,7],[-44,-44,7],[40,-68,6]])tree(x,z,h);
    for(let i=0;i<(quality==='performance'?180:320);i++){const z=rnd(-82,37),x=rnd(-39,39);if(Math.abs(x)<4.7||z>-32&&z<-18||normandyBlocked(obstacles,x,z,.3))continue;
      const size=rnd(.06,.22);rock(null,x,size*.53,z,size*rnd(.8,1.7),size*.58,size*rnd(.8,1.5));
    }
    // Street-edge chunks from fallen walls, clustered on pavements. The
    // carriageway centre and bridge remain unobstructed; no new colliders.
    // Avoid junctions, sandbags and ditch cuts.
    for(const side of [-1,1])for(const center of [-48,-37,-8,5,24]){
      if([-11,-39,-65,18].some(z=>Math.abs(z-center)<4.5))continue;
      for(let k=0;k<16;k++){
        const x=side*(4.48+.62*random()),z=center+(random()-.5)*3.8;
        if(normandyBlocked(obstacles,x,z,.16)||ditchAt(x,z))continue;
        const size=.06+random()*.11;
        rock(null,x,.13+size*.36,z,size*(1.15+random()*.8),size*.38,size);
        ruinMetrics.streetDebris++;
      }
    }
    // Shaded impact bowls with irregular scorched centres and displaced
    // masonry at the edges. Visual only: no invisible new cover or holes.
    const impactMat=new THREE.MeshBasicMaterial({map:blastMark(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    impactMat.name='Scorched battlefield impact marks';
    const impacts=[[-1.35,-4.9,1.65],[1.50,-13.7,1.23],[-1.75,-36.1,1.27],[1.2,-51.8,1.52],[-1.3,-73,1.51],
      [-8,8.9,1.5],[13.6,-2,1.46],[-20,-12,1.55],[16.5,-47.5,1.8],[-19,-73,1.62]];
    for(const [x,z,rad] of impacts){
      if(normandyBlocked(obstacles,x,z,rad*.62)||ditchAt(x,z)||z>-32&&z<-18)continue;
      const geo=new THREE.PlaneGeometry(rad*2.7,rad*2.7,8,8);geo.rotateX(-P/2);
      const a=dr(-P,P);geo.rotateY(a);
      const pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++){
        const xx=x+pos.getX(i);
        // Follow the existing road crown rather than floating above it.
        const height=Math.abs(xx)<3.9?.027+.040*(1-Math.pow(Math.abs(xx)/3.9,1.6)):.113;
        pos.setY(i,height+.004);
      }
      geo.computeVertexNormals();append(geo,impactMat,x,0,z);damageMetrics.impactMarks++;
      for(let k=0;k<11;k++){
        const a=dr(-P,P),rr=rad*dr(.38,1.05),px=x+Math.cos(a)*rr,pz=z+Math.sin(a)*rr;
        if(normandyBlocked(obstacles,px,pz,.16)||ditchAt(px,pz))continue;
        const sz=dr(.04,.14);
        rock(null,px,.061+sz*.44,pz,sz*1.5,sz*.5,sz);damageMetrics.craterRims++;
      }
    }
    // Dark contact shadows and scorched earth beneath existing wrecks
    // bring them into the road rather than making them appear to float.
    for(const [x,z,angle] of [[21,0,-.75],[7,-39,.68],[23,-60,-1.1]]){
      const geo=new THREE.PlaneGeometry(5.1,8.4);geo.rotateX(-P/2);append(geo,impactMat,x,.12,z,0,angle);damageMetrics.impactMarks++;
    }
    // Rubble drifts along remaining walls, with broken joists contained
    // near buildings rather than dispersed in the main road.
    for(const [x,z] of [[-6.7,-7.7],[6.7,6.6],[-7.0,-46.3],[7.1,-44.8],[-7.3,23.4],[7.1,-77.9]]){
      for(let k=0;k<(quality==='performance'?20:35);k++){
        const px=x+dr(-.44,.44),pz=z+dr(-1.6,1.6),sz=dr(.07,.23);
        if(ditchAt(px,pz)||normandyBlocked(obstacles,px,pz,.15))continue;
        rock(null,px,.09+sz*.5,pz,sz*1.45,sz*.64,sz);damageMetrics.rubbleClusters++;
      }
    }
    root.userData.battleDamage=damageMetrics;
    for(const g of rockShapes)g.dispose();
    root.userData.ruins=ruinMetrics;root.userData.architecture=architecture;root.userData.enterableRuins=enterableRuins;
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
  const grassGeo=new THREE.PlaneGeometry(.16,.40);grassGeo.translate(0,.18,0);const grassMat=solidMat(0xffffff);grassMat.side=THREE.DoubleSide;const count=quality==='performance'?230:600,grass=new THREE.InstancedMesh(grassGeo,grassMat,count);for(let i=0;i<count;i++){const side=i%2?-1:1,x=side*rnd(5.7,27),z=rnd(-70,60);let y=0;if(normandyBlocked(obstacles,x,z,.05)||(river?(z>-33&&z<-17||!!ditchAt(x,z)||[-11,-39,-65,18].some(r=>Math.abs(z-r)<4.25)):Math.abs(z+21)<4.8))y=-5;matrix.compose(v.set(x,y,z),q.setFromEuler(e.set(rnd(-.14,.14),rnd(0,P*2),rnd(-.14,.14))),s.set(rnd(.6,1.4),rnd(.50,1.35),1));grass.setMatrixAt(i,matrix);grass.setColorAt(i,color.setHex(pick([0x526743,0x657744,0x78834a,0x798759])))}grass.instanceMatrix.needsUpdate=true;root.add(grass);
  // Distant soft silhouettes outside collision limits hide the hard horizon.
  const hillMat=solidMat(0x637e5c);for(let i=0;i<16;i++){const angle=i*2*P/16;append(new THREE.SphereGeometry(1,16,10),hillMat,Math.sin(angle)*166,-7,Math.cos(angle)*166,0,angle,0,rnd(30,57),rnd(9,22),rnd(32,48));}
  // Assemble static details per material, keeping render cost low on mobile.
  for(const [mat,geos] of batches){const combined=mergeGeometries(geos,false);if(combined&&river){let offset=0;for(const g of geos){const count=g.attributes.position.count,id=g.userData.damageId;if(id!==undefined)damageBuildings[id].ranges.push({geometry:combined,start:offset,count,mat});offset+=count;}}for(const g of geos)g.dispose();if(!combined)continue;combined.computeBoundingSphere();const mesh=new THREE.Mesh(combined,mat);mesh.castShadow=mat!==mats.cobble&&mat!==mats.verge&&mat!==hillMat&&!['Weathered period road','Stone footway','Stone drainage gutter','Scorched battlefield impact marks'].includes(mat.name);mesh.receiveShadow=mat.name!=='Scorched battlefield impact marks';if(mat.name)mesh.name=mat.name;root.add(mesh)}
  if(campaignVisuals){
  // Loose broken masonry (visual only, no collision, no bullet hits).
  {const count=quality==='performance'?160:quality==='quality'?750:420,r=seeded(1944),
    chips=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),solidMat(0xffffff,.97),count),o=new THREE.Object3D(),c=new THREE.Color();let n=0;
   for(let i=0;i<count*2&&n<count;i++){const cx=(r()-.5)*64,cz=28-r()*95;if(river&&ditchAt(cx,cz))continue;
    // Denser along gutters, sparse on the carriageway.
    const x=r()<.6?Math.sign(cx||1)*(3.2+r()*r()*2.2):cx,size=.025+r()*r()*r()*.17;if(normandyBlocked(obstacles,x,cz,.12)||(river&&(cz>-33&&cz<-17||ditchAt(x,cz))))continue;
    o.position.set(x,.03+size*.25,cz);o.rotation.set(r()*3,r()*3,r()*3);o.scale.set(size*(1+r()),size*.55,size);o.updateMatrix();
    chips.setMatrixAt(n,o.matrix);chips.setColorAt(n,c.setHex([0x8d8779,0x776f62,0x8f5a43,0xa49b88,0x55524b][r()*5|0]));n++;}
   chips.count=n;chips.receiveShadow=true;chips.raycast=()=>{};root.add(chips);}
  // Broken overcast sky that meets the fog colour at the horizon.
  {const sky=new THREE.Mesh(new THREE.SphereGeometry(140,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader:`varying vec3 d;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){vec3 v=normalize(d);vec2 p=v.xz/(max(0.,v.y)+.22)*1.6;float c=n(p)*.55+n(p*2.3)*.3+n(p*5.1)*.15;
      vec3 col=mix(vec3(.36,.47,.6),vec3(.72,.7,.66),smoothstep(.42,.72,c));
      col=mix(vec3(.52,.51,.46),col,smoothstep(0.,.28,v.y));gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
      }`}));sky.frustumCulled=false;sky.renderOrder=-10;sky.name='Normandy atmospheric sky';sky.raycast=()=>{};root.add(sky);}
  // 1D.24: grass tufts along the verges (visual only).
  {const count=quality==='performance'?120:quality==='quality'?680:350,r=seeded(606),blade=new THREE.ConeGeometry(.018,1,3);blade.translate(0,.5,0);
   const grassI=new THREE.InstancedMesh(blade,solidMat(0xffffff,1),count*5),o=new THREE.Object3D(),c=new THREE.Color();let n=0;
   for(let i=0;i<count;i++){const x=(r()<.5?-1:1)*(5.2+r()*r()*9),z=28-r()*95;if(normandyBlocked(obstacles,x,z,.12)||(river?(z>-33&&z<-17||ditchAt(x,z)||[-11,-39,-65,18].some(k=>Math.abs(z-k)<4.25)):Math.abs(z+21)<4.8))continue;const col=[0x66723f,0x7b7a48,0x8c7f52,0x535f35][r()*4|0],h=.1+r()*r()*.28;
    for(let j=0;j<5;j++){o.position.set(x+(r()-.5)*.18,.02,z+(r()-.5)*.18);o.rotation.set((r()-.5)*.8,r()*6,(r()-.5)*.8);o.scale.set(1,h*(.6+r()*.6),1);o.updateMatrix();grassI.setMatrixAt(n,o.matrix);grassI.setColorAt(n++,c.setHex(col));}}
   grassI.count=n;grassI.raycast=()=>{};root.add(grassI);}
  // Slow smoke columns beyond the town.
  {const time={value:0},geo=new THREE.PlaneGeometry(1,1);
   const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time},
    vertexShader:'uniform float time;varying vec2 u;varying float a,k;void main(){u=uv;vec3 c=(modelMatrix*vec4(0,0,0,1)).xyz;k=fract(time*.018+position.z);float seed=modelMatrix[0][0];c.y+=k*30.;c.x+=k*k*11.+sin(k*9.+c.z)*1.2;float size=3.+k*11.;vec4 mv=viewMatrix*vec4(c,1.);mv.xy+=position.xy*size;a=smoothstep(0.,.12,k)*(1.-k);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'varying vec2 u;varying float a,k;void main(){vec2 p=u-.5;float r=length(p)+.06*sin(atan(p.y,p.x)*5.+k*20.);float f=1.-smoothstep(.15,.5,r);gl_FragColor=vec4(mix(vec3(.035,.032,.03),vec3(.22,.21,.2),k),f*a*.55);\n#include <colorspace_fragment>\n}'});
   for(const [x,z] of [[-52,-78],[46,-96],[58,-14]])for(let i=0,n=quality==='performance'?5:quality==='quality'?10:7;i<n;i++){const g=geo.clone();g.translate(0,0,i/n);const puff=new THREE.Mesh(g,mat);puff.position.set(x,2,z);puff.frustumCulled=false;puff.raycast=()=>{};
    puff.onBeforeRender=()=>{time.value=performance.now()/1000;};root.add(puff);}geo.dispose();}
  }else{
  // Atmospheric gradient and soft layered cloud fields, no external sky requests.
  const sky=new THREE.Mesh(new THREE.SphereGeometry(320,32,18),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{zenith:{value:new THREE.Color(river?0x788b96:0x628bae)},horizon:{value:new THREE.Color(river?0xc6c9c5:0xd6dbd3)},cloud:{value:new THREE.Color(river?0xaaaeb0:0xf6efe1)}},vertexShader:'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:`varying vec3 p; uniform vec3 zenith;uniform vec3 horizon;uniform vec3 cloud;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}void main(){vec3 d=normalize(p);float h=max(0.,d.y);vec3 col=mix(horizon,zenith,pow(h,.65));vec2 q=d.xz/(h+.22)*1.8;float c=n(q)*.55+n(q*2.1)*.26+n(q*4.2)*.12+n(q*8.4)*.07;float m=smoothstep(.48,.70,c)*smoothstep(.02,.28,h)*.75;col=mix(col,cloud,m);gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`}));sky.renderOrder=-10;sky.name='Normandy atmospheric sky';root.add(sky);
  }
  root.userData.layout={buildings,hedgerowInstances:leafInstances.length,colliders:blockers.length,spawn:{x:0,z:0},roads:river?'river-town':'crossroads'};
  return ground;
}
