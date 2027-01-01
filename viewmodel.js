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
 for(const s of r.smoke){s.ttl=Math.max(0,s.ttl-dt);s.mesh.visible=s.ttl>0&&quality!=='performance';if(s.mesh.visible){s.mesh.position.y+=dt*.085;s.mesh.position.z-=dt*.06;s.mesh.scale.setScalar(.09+(.34-s.ttl)*.32);s.mesh.material.opacity=.22*(s.ttl/.34)}}
}
export function flashRifleView(r,quality){
 r.flashTTL=.065;r.flash.visible=true;r.flash.material.opacity=1;r.flash.material.rotation=Math.random()*Math.PI;r.flash.scale.setScalar(.34+Math.random()*.15);
 if(quality!=='performance'){const s=r.smoke.find(s=>s.ttl<=0)||r.smoke[0];s.ttl=.34;s.mesh.position.copy(r.muzzle.position).add(V(0,.02,-.04));s.mesh.scale.setScalar(.09);s.mesh.material.opacity=.22;s.mesh.visible=true;}
}
export function disposeRifleView(r){r.root.removeFromParent();r.root.traverse(o=>{o.geometry?.dispose();if(o.isSprite)o.material.dispose()})}
