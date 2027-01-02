// Iron Front original first-person art. Visual meshes only; no game rules or hitboxes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp, lerp=THREE.MathUtils.lerp;
let shared;
function noise(x,y){let h=Math.imul(x+47,374761393)+Math.imul(y+13,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
function surface(kind){
 const w=256,h=256,data=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const r=noise(x,y)-.5,g=noise(Math.floor(x/3),Math.floor(y/4))-.5;
  let rgb;
  if(kind==='wood'){
   const warp=x+7*Math.sin(y*.028)+2*Math.sin(y*.087+x*.026);
   const grain=Math.sin(warp*.66)*5+Math.sin(warp*.24+Math.sin(y*.015))*10;
   const streak=noise(Math.floor(warp),Math.floor(y/64))<.10?-14:0;
   rgb=[91+grain+r*8+streak,65+grain*.62+r*6+streak*.65,44+grain*.35+r*5+streak*.35];
  }else if(kind==='steel'){
   const scratch=noise(x,Math.floor(y/22))>.984?22:0;
   rgb=[73+r*12+g*9+scratch,76+r*12+g*9+scratch,74+r*12+g*9+scratch];
  }else if(kind==='cloth'){
   const weave=((x+y)%3===0?5:-2)+((x-y+256)%5===0?4:0);
   rgb=[97+r*12+g*15+weave,94+r*12+g*15+weave,73+r*10+g*12+weave];
  }else{rgb=[174+r*9+g*8,126+r*7+g*8,95+r*5+g*6]}
  let i=4*(y*w+x);data[i]=clamp(rgb[0],0,255);data[i+1]=clamp(rgb[1],0,255);data[i+2]=clamp(rgb[2],0,255);data[i+3]=255;
 }
 const t=new THREE.DataTexture(data,w,h);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
function effectTexture(smoke){
 const size=128,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=(x-size/2)/(size/2),dy=(y-size/2)/(size/2),r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
  const rays=.15+.22*Math.pow(Math.abs(Math.cos(a*3+.48)),12)+.25*Math.pow(Math.abs(Math.sin(a*5)),21);
  const alpha=smoke?Math.max(0,1-r)*(.68+.32*noise(x>>2,y>>2)):Math.max(Math.exp(-r*r*36),Math.max(0,1-r/rays)*.83);
  const i=(y*size+x)*4;data[i]=255;data[i+1]=smoke?255:Math.round(lerp(239,143,clamp(r*3,0,1)));data[i+2]=smoke?255:Math.round(lerp(204,48,clamp(r*3,0,1)));data[i+3]=clamp(alpha*255,0,255);
 }
 const t=new THREE.DataTexture(data,size,size);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
let battleCloudTexture;
export function battleSmokeTexture(){
 if(battleCloudTexture)return battleCloudTexture;
 const size=128,bytes=new Uint8Array(size*size*4);
 const value=(x,y)=>{const a=Math.floor(x),b=Math.floor(y),fx=x-a,fy=y-b,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);return lerp(lerp(noise(a,b),noise(a+1,b),u),lerp(noise(a,b+1),noise(a+1,b+1),u),v)};
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const px=(x+.5-size/2)/(size/2),py=(y+.5-size/2)/(size/2),r=Math.hypot(px,py);
  const n=value(px*3.5+17,py*3.5+23)*.56+value(px*9+39,py*9+12)*.29+value(px*19+7,py*19+5)*.15;
  const edge=clamp((1-r)*1.7,0,1),body=clamp((1-r*1.04+(n-.50)*.57)*1.5,0,1);
  const shade=184+Math.round(n*66),k=4*(y*size+x);bytes[k]=shade;bytes[k+1]=shade;bytes[k+2]=shade;bytes[k+3]=Math.round(255*edge*edge*body*(.30+.70*n));
 }
 const t=new THREE.DataTexture(bytes,size,size);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return battleCloudTexture=t;
}
function materials(){
 if(shared)return shared;
 const mat=(kind,roughness,metalness=0)=>new THREE.MeshStandardMaterial({map:surface(kind),roughness,metalness});
 shared={wood:mat('wood',.64),steel:mat('steel',.47,.27),cloth:mat('cloth',.95),skin:mat('skin',.79),
 edge:new THREE.MeshStandardMaterial({color:0x4f5650,roughness:.53,metalness:.52}),
 dark:new THREE.MeshStandardMaterial({color:0x191d1b,roughness:.88}),
 seam:new THREE.MeshStandardMaterial({color:0x55543d,roughness:1}),
 nail:new THREE.MeshStandardMaterial({color:0xb48971,roughness:.77}),
 flash:effectTexture(false),smoke:effectTexture(true)};return shared;
}
function ellipsoid(x,y,z,sx,sy,sz,n){const g=new THREE.SphereGeometry(1,n,Math.max(6,n>>1));g.scale(sx,sy,sz);g.translate(x,y,z);return g}
function rounded(x,y,z,w,h,d,r=.009){const g=new THREE.BoxGeometry(w,h,d,4,4,4),p=g.attributes.position;let v=V(0,0,0),a=V(0,0,0);for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);a.set(clamp(v.x,-w/2+r,w/2-r),clamp(v.y,-h/2+r,h/2-r),clamp(v.z,-d/2+r,d/2-r));v.sub(a).normalize().multiplyScalar(r).add(a);p.setXYZ(i,v.x,v.y,v.z)}g.computeVertexNormals();g.translate(x,y,z);return g}
function loft(sections,n){
 const pos=[],uv=[],idx=[];
 for(let j=0;j<sections.length;j++){const [z,y,rx,ry]=sections[j];for(let i=0;i<=n;i++){let a=i/n*Math.PI*2;const c=Math.cos(a),s=Math.sin(a);pos.push(rx*Math.sign(c)*Math.pow(Math.abs(c),.85),y+ry*Math.sign(s)*Math.pow(Math.abs(s),.85),z);uv.push(i/n,j/(sections.length-1));if(j&&i){let k=j*(n+1)+i;idx.push(k,k-n-2,k-1,k,k-n-1,k-n-2)}}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function tube(points,radii,n,segments=9){
 const c=new THREE.CatmullRomCurve3(points),frames=c.computeFrenetFrames(segments,false),p=[],uv=[],idx=[];
 for(let j=0;j<=segments;j++){const t=j/segments,center=c.getPointAt(t),rIndex=t*(radii.length-1),i0=Math.floor(rIndex),r=lerp(radii[i0],radii[Math.min(i0+1,radii.length-1)],rIndex-i0);for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,pt=center.clone().addScaledVector(frames.normals[j],Math.cos(a)*r).addScaledVector(frames.binormals[j],Math.sin(a)*r);p.push(pt.x,pt.y,pt.z);uv.push(i/n,t);if(j&&i){const k=j*(n+1)+i;idx.push(k,k-1,k-n-2,k,k-n-2,k-n-1)}}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function cylinder(x,y,z,r1,r2,len,n){const g=new THREE.CylinderGeometry(r1,r2,len,n);g.rotateX(Math.PI/2);g.translate(x,y,z);return g}
function batch(parent,parts,m){let gs=parts; if(!gs.length)return;const g=mergeGeometries(gs);for(const p of gs)p.dispose();const mesh=new THREE.Mesh(g,m);parent.add(mesh);return mesh}
function hand(parent,left,n,m){
 const g=new THREE.Group();parent.add(g);
 const sign=left?-1:1,skin=[ellipsoid(0,-.012,0,.033,.027,.05,n),ellipsoid(sign*.014,.004,.014,.024,.024,.031,n)];
 // Curled digits, separate rounded knuckles and a tucked thumb, integral visual hand.
 for(let j=0;j<4;j++){
  const z=-.030+j*.017;
  skin.push(tube([V(sign*.018,.002,z),V(sign*.035,.017,z-.007),V(sign*.027,.037,z-.010),V(-sign*.005,.042,z-.012)],[.011,.010,.009,.003],Math.max(6,n>>1),7));
  skin.push(ellipsoid(sign*.028,.014,z-.005,.012,.012,.011,n));
 }
 skin.push(tube([V(-sign*.017,-.013,.027),V(-sign*.035,.011,.015),V(-sign*.034,.029,-.004),V(-sign*.015,.033,-.019)],[.015,.012,.009,.003],Math.max(6,n>>1),10));
 batch(g,skin,m.skin);return g;
}
function sleeve(parent,n,m){
 const g=new THREE.Group();parent.add(g);
 // Local Z is the arm axis. Tapered cuff and subtle cloth folds.
 batch(g,[loft([[.000,0,.036,.033],[-.018,0,.038,.035],[-.043,.001,.044,.041],[-.073,.003,.043,.043],[-.105,0,.052,.047],[-.15,-.001,.055,.052],[-.19,.001,.061,.056],[-.24,0,.065,.061],[-.31,0,.063,.063],[-.33,0,.0001,.0001]],n)],m.cloth);
 batch(g,[loft([[.004,0,.038,.035],[-.005,0,.040,.037],[-.015,0,.04,.037],[-.020,0,.038,.034]],n)],m.seam);
 return g;
}
function pointSleeve(s,wrist,end){s.position.copy(wrist);const d=end.clone().sub(wrist);s.quaternion.setFromUnitVectors(V(0,0,-1),d.clone().normalize());s.scale.z=d.length()/.32;}
export function createRifleView(quality='balanced'){
 const m=materials(),n=quality==='performance'?10:18,root=new THREE.Group(),rifle=new THREE.Group();root.add(rifle);
 const wood=[
  loft([[.88,-.245,.004,.004],[.82,-.23,.045,.065],[.61,-.19,.049,.064],[.41,-.125,.049,.06],[.235,-.069,.048,.053],[.13,-.036,.045,.043],[.045,-.023,.04,.039],[-.05,-.025,.046,.046],[-.20,-.023,.048,.041],[-.44,-.017,.043,.037],[-.67,-.013,.034,.027],[-.72,-.008,.002,.002]],n),
  loft([[-.12,.022,.002,.002],[-.14,.032,.039,.023],[-.30,.031,.039,.025],[-.50,.027,.032,.02],[-.62,.021,.032,.018],[-.65,.021,.001,.001]],n)
 ];
 batch(rifle,wood,m.wood);
 batch(rifle,[
  rounded(0,.025,-.024,.083,.071,.25,.011),rounded(0,.052,-.071,.065,.031,.138,.007),
  cylinder(0,.044,-.715,.014,.016,.43,n),cylinder(0,.044,-.895,.018,.018,.04,n),
  cylinder(0,.031,-.642,.039,.04,.032,n),cylinder(0,.025,-.364,.043,.043,.028,n),
  rounded(0,.052,.076,.069,.022,.053,.008),
  rounded(-.026,.073,.073,.016,.036,.052,.004),rounded(.026,.073,.073,.016,.036,.052,.004),
  rounded(0,.074,-.851,.008,.036,.033,.003),rounded(-.021,.059,-.852,.012,.024,.045,.003),rounded(.021,.059,-.852,.012,.024,.045,.003),
  rounded(.047,.028,-.023,.02,.025,.04,.005),
  rounded(0,-.088,.084,.03,.059,.11,.012)
 ],m.steel);
 batch(rifle,[rounded(0,.067,-.032,.037,.015,.069,.003),cylinder(0,.044,-.922,.011,.011,.002,n)],m.dark);
 batch(rifle,[rounded(.04,.035,-.124,.008,.014,.19,.003),rounded(0,.087,-.852,.009,.009,.008,.002)],m.edge);
 const left=hand(root,true,n,m),right=hand(root,false,n,m),leftSleeve=sleeve(root,n,m),rightSleeve=sleeve(root,n,m);
 const muzzle=new THREE.Object3D();muzzle.position.set(0,.044,-.928);rifle.add(muzzle);
 const flash=new THREE.Sprite(new THREE.SpriteMaterial({map:m.flash,color:0xffebbc,transparent:true,opacity:1,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,toneMapped:false}));flash.visible=false;flash.scale.set(.40,.40,1);muzzle.add(flash);flash.renderOrder=5;
 const smoke=Array.from({length:2},()=>{const mesh=new THREE.Sprite(new THREE.SpriteMaterial({map:m.smoke,color:0xb5b5a6,depthWrite:false,transparent:true,opacity:0}));mesh.visible=false;root.add(mesh);return {mesh,ttl:0}});
 const rig={root,rifle,left,right,leftSleeve,rightSleeve,muzzle,flash,smoke,flashTTL:0,adsBlend:0,reloadPose:0,age:0,quality};
 poseRifleView(rig,0,{ads:false,move:0,phase:0,reload:0,kick:0,aspect:1.5,quality});return rig;
}
export function poseRifleView(r,dt,{ads,move,phase,reload,kick,aspect,quality}){
 const damp=dt===0?1:1-Math.exp(-dt*14),portrait=clamp((1.2-aspect)/.8,0,1);
 r.age+=dt;r.adsBlend=lerp(r.adsBlend,ads?1:0,damp);
 const a=r.adsBlend,gesture=reload>0?Math.pow(Math.sin(Math.PI*clamp(reload,0,1)),1.25):0;
 r.reloadPose=gesture;
 const idle=(1-a)*.0025*Math.sin(r.age*2.2),bob=Math.sin(phase)*move*(1-a*.78);
 r.root.position.set(lerp(.23-portrait*.065,0,a)+idle+bob*.008,-lerp(.205-portrait*.02,.084,a)+bob*.007-.105*gesture,-lerp(.63,.72,a)+kick*.27);
 r.root.rotation.set(kick*.68+bob*.018+gesture*.20,lerp(.065,0,a)-gesture*.12,gesture*-.13+bob*.012);
 r.right.position.set(.034,-.069,.11);r.right.rotation.set(.24,0,-.60);
 r.left.position.set(-.014-.06*gesture,-.049-.092*gesture,-.295+.26*gesture);
 r.left.rotation.set(-.08+gesture*.68,gesture*-.7,.10-gesture*.30);
 pointSleeve(r.leftSleeve,r.left.position.clone().add(V(-.023,-.020,.026)),V(-.25-portrait*.04,-.32,.17));
 pointSleeve(r.rightSleeve,r.right.position.clone().add(V(.025,-.028,.02)),V(.24,-.29,.37));
 r.flashTTL=Math.max(0,r.flashTTL-dt);r.flash.visible=r.flashTTL>0;r.flash.material.opacity=clamp(r.flashTTL/.045,0,1);
 if(!r.campaign)for(const s of r.smoke){s.ttl=Math.max(0,s.ttl-dt);s.mesh.visible=s.ttl>0&&quality!=='performance';if(s.mesh.visible){s.mesh.position.y+=dt*.085;s.mesh.position.z-=dt*.06;s.mesh.scale.setScalar(.09+(.34-s.ttl)*.32);s.mesh.material.opacity=.22*(s.ttl/.34)}}
}
export function flashRifleView(r,quality){
 r.flashTTL=.065;r.flash.visible=true;r.flash.material.opacity=1;r.flash.material.rotation=Math.random()*Math.PI;r.flash.scale.setScalar(.34+Math.random()*.15);
 if(quality!=='performance'){const s=r.smoke.find(s=>s.ttl<=0)||r.smoke[0];s.ttl=.34;s.mesh.position.copy(r.muzzle.position).add(V(0,.02,-.04));s.mesh.scale.setScalar(.09);s.mesh.material.opacity=.22;s.mesh.visible=true;}
}
export function disposeRifleView(r){r.root.removeFromParent();r.root.traverse(o=>{o.geometry?.dispose();if(o.isSprite)o.material.dispose()})}

// Original display-only campaign silhouettes; dimensionless camera-space art,
// not firearm specifications. Profiles share materials and rounded geometry.
const looks={
 garand:{kind:'rifle',stock:'wood',load:'internal',length:1},
 kar98:{kind:'rifle',stock:'wood',load:'internal',length:1.08},mosin:{kind:'rifle',stock:'wood',load:'internal',length:1.18},
 arisaka:{kind:'rifle',stock:'wood',load:'internal',length:1.04},carcano:{kind:'rifle',stock:'wood',load:'internal',length:.90},
 thompson:{kind:'compact',stock:'wood',load:'bottom',length:.79},sten:{kind:'tube',stock:'wire',load:'side',length:.74},
 mp40:{kind:'tube',stock:'wire',load:'bottom',length:.72},ppsh:{kind:'compact',stock:'wood',load:'drum',length:.82},
 beretta:{kind:'compact',stock:'wood',load:'bottom',length:.94},type100:{kind:'compact',stock:'wood',load:'side',length:.84},
 bren:{kind:'heavy',stock:'wood',load:'top',length:1.12},bar:{kind:'heavy',stock:'wood',load:'bottom',length:1.05},
 bazooka:{kind:'launcher',stock:'none',load:'rocket',length:1.15},
 stg44:{kind:'heavy',stock:'wood',load:'curved',length:.88},mg42:{kind:'heavy',stock:'wood',load:'drum',length:1.24}
};
const ease=(a,b,t)=>{const f=clamp((t-a)/(b-a),0,1);return f*f*(3-2*f)};
function campaignProfile(id){return looks[id]||looks.garand}
export function createCampaignWeaponView(id,quality='balanced',bayonet=false){
 const p=campaignProfile(id),m=materials(),n=quality==='performance'?10:18;
 let r;
 if(id==='garand'){
  r=createRifleView(quality);
 }else{
  const root=new THREE.Group(),rifle=new THREE.Group();root.add(rifle);
  const compact=p.kind==='compact'||p.kind==='tube',heavy=p.kind==='heavy',tubeBody=p.kind==='tube',length=p.length;
  const tip=-.93*length,fore=-.49*length,receiver=heavy?.072:.052;
  const steel=[],wood=[],edges=[],dark=[];
  if(p.kind==='launcher'){
   steel.push(cylinder(0,.035,-.08,.072,.072,1.37,n),cylinder(0,.035,-.74,.083,.083,.055,n),cylinder(0,.035,.57,.085,.085,.055,n));
   dark.push(cylinder(0,.035,-.772,.058,.058,.008,n),rounded(0,-.075,.07,.09,.12,.12,.009));
   edges.push(rounded(-.09,.10,-.28,.04,.10,.08,.005),rounded(-.09,.15,-.28,.065,.025,.07,.003));
  }else if(p.stock==='wood'){
   wood.push(loft([[.72,-.18,.004,.004],[.64,-.17,.055,.074],[.42,-.145,.053,.07],[.23,-.083,.049,.052],[.04,-.035,.045,.04],[-.15,-.035,.045,.04],[fore,-.030,compact?.034:.048,.031],[fore-.06,-.026,.005,.005]],n));
  }else{
   steel.push(tube([V(-.043,-.03,.12),V(-.047,-.08,.48),V(-.026,-.11,.63)],[.010,.010,.010],n,5),tube([V(.043,-.03,.12),V(.047,-.08,.48),V(.026,-.11,.63)],[.010,.010,.010],n,5),rounded(0,-.11,.65,.065,.14,.025,.007));
  }
  if(p.kind!=='launcher'){
  if(tubeBody)steel.push(cylinder(0,.035,-.155,.041,.043,.48,n));
  else steel.push(rounded(0,.03,-.065,receiver*1.55,heavy?.106:.073,compact?.39:.31,.012));
  steel.push(cylinder(0,.044,(tip+fore)/2,.013,.017,Math.abs(tip-fore),n),cylinder(0,.044,tip+.025,.022,.023,.052,n));
  if(heavy||tubeBody)steel.push(cylinder(0,.044,fore-.035,heavy?.037:.031,heavy?.038:.032,Math.max(.18,Math.abs(fore)*.55),n));
  if(heavy)for(let j=0;j<4;j++)edges.push(rounded(0,.082,fore+j*.068,.059,.013,.038,.003));
  if(compact&&!tubeBody)wood.push(rounded(0,-.048,fore+.07,.084,.067,.24,.011));
  steel.push(rounded(0,-.065,.083,.031,.056,.102,.009),rounded(0,.076,.078,.071,.024,.048,.004),rounded(0,.069,tip+.11,.055,.045,.052,.006));
  dark.push(rounded(0,.104,tip+.11,.009,.019,.019,.002),rounded(0,.089,.085,.036,.010,.022,.002),cylinder(0,.044,tip-.003,.012,.012,.003,n));
  edges.push(rounded(.04,.041,-.05,.012,.018,.125,.003),rounded(-.04,.025,-.11,.008,.012,.10,.002));
  if(heavy)edges.push(rounded(-.061,-.025,fore+.055,.023,.05,.10,.006));
  }
  batch(rifle,wood,m.wood);batch(rifle,steel,m.steel);batch(rifle,dark,m.dark);batch(rifle,edges,m.edge);
  const left=hand(root,true,n,m),right=hand(root,false,n,m),leftSleeve=sleeve(root,n,m),rightSleeve=sleeve(root,n,m);
  const muzzle=new THREE.Object3D();muzzle.position.set(0,.044,p.kind==='launcher'?-.78:tip-.012);rifle.add(muzzle);
  const flash=new THREE.Sprite(new THREE.SpriteMaterial({map:m.flash,color:0xffebbc,transparent:true,opacity:1,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,toneMapped:false}));flash.visible=false;flash.scale.set(.40,.40,1);muzzle.add(flash);flash.renderOrder=5;
  const smoke=Array.from({length:2},()=>{const mesh=new THREE.Sprite(new THREE.SpriteMaterial({map:m.smoke,color:0xb5b5a6,depthWrite:false,transparent:true,opacity:0}));mesh.visible=false;root.add(mesh);return {mesh,ttl:0}});
  r={root,rifle,left,right,leftSleeve,rightSleeve,muzzle,flash,smoke,flashTTL:0,adsBlend:0,reloadPose:0,age:0,quality};
 }
 if(bayonet){
  const blade=new THREE.Group(),tip=r.muzzle.position;
  const shape=new THREE.Shape();shape.moveTo(-.016,0);shape.lineTo(.016,0);shape.lineTo(.012,.21);shape.lineTo(0,.32);shape.lineTo(-.011,.23);shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:.004,bevelEnabled:false});g.rotateX(-Math.PI/2);
  blade.add(new THREE.Mesh(g,m.edge));blade.position.set(tip.x-.003,tip.y-.042,tip.z+.02);r.rifle.add(blade);
  batch(blade,[rounded(0,0,.018,.041,.021,.075,.004)],m.steel);r.bayonet=blade;
 }
 // Visible feeding prop for reload animation, wholly cosmetic.
 const feed=new THREE.Group();r.rifle.add(feed);
 const isInternal=p.load==='internal',socket=p.load==='top'?V(0,.14,-.13):p.load==='side'?V(-.12,.015,-.10):V(0,-.13,-.14);
 if(isInternal)socket.set(0,.115,-.035);
 if(p.load==='rocket'){socket.set(0,.035,.63);batch(feed,[cylinder(0,0,0,.036,.036,.29,n)],m.edge);}
 else if(p.load==='drum')batch(feed,[cylinder(0,-.01,0,.09,.09,.055,n)],m.steel);
 else if(p.load==='curved')batch(feed,[tube([V(0,0,0),V(0,-.085,.01),V(0,-.17,.055)],[.032,.034,.033],n,7)],m.steel);
 else batch(feed,[rounded(0,0,0,isInternal?.044:.056,isInternal?.049:.17,.063,.006)],isInternal?m.edge:m.steel);
 if(p.load==='top')feed.rotation.z=Math.PI;
 if(p.load==='side')feed.rotation.z=-Math.PI/2;
 const feedRot=feed.rotation.clone();
 // Independent small flash halo and animated receiver highlight.
 const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:m.flash,color:0xffbc68,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));halo.scale.set(.23,.23,1);halo.visible=false;r.muzzle.add(halo);
 // Campaign smoke is softer, longer lived and visible on mobile Performance.
 for(const s of r.smoke){s.mesh.removeFromParent();s.mesh.material.dispose();}
 r.smoke=Array.from({length:5},()=>{const mesh=new THREE.Sprite(new THREE.SpriteMaterial({map:battleSmokeTexture(),color:0xc5c3b9,transparent:true,opacity:0,depthWrite:false,depthTest:true}));mesh.visible=false;r.root.add(mesh);return {mesh,ttl:0,total:1,drift:0};});
 Object.assign(r,{campaign:true,weaponId:id,profile:p,feed,socket,feedRot,halo,runBlend:0,cycle:0,feedTravel:0,gripZ:-.29*p.length});
 poseCampaignWeaponView(r,0,{ads:false,move:0,phase:0,reload:0,kick:0,aspect:1.5,quality,sprint:false});return r;
}
export function poseCampaignWeaponView(r,dt,state){
 poseRifleView(r,dt,state);
 const {sprint,move,phase,reload,quality}=state;
 const attack=Math.sin(Math.PI*clamp(state.melee||0,0,1));r.root.position.z-=attack*.25;r.root.position.x-=attack*.075;r.root.rotation.x-=attack*.11;r.root.rotation.y+=attack*.22;
 const t=clamp(reload,0,1),active=t>0,ads=r.adsBlend;
 const damp=dt===0?1:1-Math.exp(-dt*12);
 r.runBlend=lerp(r.runBlend,sprint&&move>.08&&!active?1:0,damp);
 const run=r.runBlend,lower=active?ease(0,.20,t)*(1-ease(.76,1,t)):0;
 r.root.position.x+=run*.055+Math.sin(phase*.5)*move*.009*(1-ads);
 r.root.position.y-=run*.095+lower*.025;r.root.rotation.x+=run*.18;r.root.rotation.y+=run*.20;r.root.rotation.z-=run*.22;
 const release=ease(.12,.37,t)*(1-ease(.58,.82,t)),travel=active?release:0;
 const exit=r.profile.load==='top'?V(.015,.18,.04):r.profile.load==='side'?V(-.16,-.04,.06):r.profile.load==='internal'?V(-.075,.16,.12):V(-.045,-.18,.09);
 r.feedTravel=travel;r.feed.position.copy(r.socket).addScaledVector(exit,travel);
 r.feed.rotation.copy(r.feedRot);r.feed.rotation.x+=travel*.22;
 r.feed.visible=!['internal','rocket'].includes(r.profile.load)||active&&t>.20&&t<.77;
 const reach=active?ease(.05,.27,t)*(1-ease(.78,.98,t)):0;
 const grip=V(-.014,-.055,r.gripZ),target=r.feed.position.clone().add(V(-.033,-.034,.025));
 r.left.position.copy(grip).lerp(target,reach);r.left.rotation.set(-.08+reach*.62,-reach*.62,.1-reach*.24);
 pointSleeve(r.leftSleeve,r.left.position.clone().add(V(-.023,-.020,.026)),V(-.25,-.32,.17));
 for(const s of r.smoke){
  s.ttl=Math.max(0,s.ttl-dt);s.mesh.visible=s.ttl>0;
  if(s.mesh.visible){const age=1-s.ttl/s.total;s.mesh.position.y+=dt*.15;s.mesh.position.x+=s.drift*dt;s.mesh.position.z-=dt*.17;s.mesh.material.rotation+=dt*.22;s.mesh.scale.setScalar(.105+age*.28);s.mesh.material.opacity=.47*Math.pow(1-age,.85)*Math.min(1,.28+age*9);}
 }
 r.cycle=Math.max(0,r.cycle-dt*7);
 r.halo.visible=r.flash.visible&&quality!=='performance';r.halo.material.opacity=r.halo.visible?.42*clamp(r.flashTTL/.065,0,1):0;
}
export function flashCampaignWeaponView(r,quality){
 r.flashTTL=.065;r.flash.visible=true;r.flash.material.opacity=1;r.flash.material.rotation=Math.random()*Math.PI;r.cycle=1;
 const active=r.smoke.slice(0,quality==='performance'?3:5);
 const s=active.find(p=>p.ttl<=0)||active.reduce((a,b)=>a.ttl<b.ttl?a:b);
 s.total=r.profile.kind==='heavy'?1.03:.82;s.ttl=s.total;s.drift=(r.smoke.indexOf(s)%2?1:-1)*.037;
 r.root.updateMatrixWorld(true);s.mesh.position.copy(r.root.worldToLocal(r.muzzle.getWorldPosition(V(0,0,0)))).add(V(0,.013,-.025));
 s.mesh.scale.setScalar(.105);s.mesh.material.opacity=.22;s.mesh.material.rotation=r.smoke.indexOf(s)*1.3;s.mesh.visible=true;
 r.flash.scale.setScalar(r.profile.kind==='heavy'?.44:r.profile.kind==='tube'?.28:.36);
 r.halo.visible=quality!=='performance';r.halo.material.opacity=.42;
}
