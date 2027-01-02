// IRON FRONT — original Normandy infantry mesh and in-place articulated animation.
// A small shared, weighted mesh per uniform/quality; no downloaded character asset.
// Period-inspired visual approximations, not reproductions of any existing game assets.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), Q=()=>new THREE.Quaternion(), DOWN=V(0,-1,0);
const TAU=Math.PI*2, C=(v)=>new THREE.Color(v);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const palette={
  us:{jacket:0x8b8968,pants:0x625e43,helmet:0x565d43,web:0x91835e,pouch:0x746a47,boot:0x493a2c,collar:0x73705a,skin:0xa78972,trim:0x5e5c42,leather:0x66513a,shirt:0x635b47},
  german:{jacket:0x626d61,pants:0x536054,helmet:0x414e48,web:0x3d4037,pouch:0x4e4d3d,boot:0x302e2a,collar:0x45534b,skin:0xad8e76,trim:0x4d594e,leather:0x33352e,shirt:0x4d5047}
};
// Rest transforms are in metres in local +Z-facing coordinates. Mesh pieces
// are generated in model space and assigned skeletal weights.
const specs=[
  ['pelvis',-1,0,.995,0],['chest',0,0,.285,0],['head',1,0,.425,.008],
  ['leftThigh',0,-.137,-.025,0],['leftShin',3,0,-.440,0],['leftFoot',4,0,-.405,0],
  ['rightThigh',0,.137,-.025,0],['rightShin',6,0,-.440,0],['rightFoot',7,0,-.405,0],
  ['leftArm',1,-.254,.335,0],['leftForearm',9,0,-.285,0],['leftHand',10,0,-.275,0],
  ['rightArm',1,.254,.335,0],['rightForearm',12,0,-.285,0],['rightHand',13,0,-.275,0],
  ['heldProp',1,.238,.025,.200]
];
const rest=specs.map(([name,parent,x,y,z],i)=>V(x,y,z));
const jointWorld=rest.map((p,i)=>{const v=p.clone();let parent=specs[i][1];while(parent>=0){v.add(rest[parent]);parent=specs[parent][1]}return v});
const cache=new Map();
let sharedMaterials,ssMaterials,wornMaterials,wornSSMaterials,fieldMaterials,dotMaterials,proxyMaterial,shadowMaterial,shadowGeometry;

// Fine local cloth grain: no remotely hosted images. Texture appears only on cloth.
function materials(){
  if(sharedMaterials)return sharedMaterials;
  const dim=128,data=new Uint8Array(dim*dim*4);let seed=401;
  for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const n=(seed>>>24)/255,warp=(x%4===0?-.055:.015)+(y%4===0?-.04:0);
    const v=Math.round(clamp(.89+n*.10+warp,.67,1)*255),i=(y*dim+x)*4;data.set([v,v,v,255],i);
  }
  const weave=new THREE.DataTexture(data,dim,dim);weave.colorSpace=THREE.SRGBColorSpace;weave.wrapS=weave.wrapT=THREE.RepeatWrapping;weave.magFilter=THREE.LinearFilter;weave.minFilter=THREE.LinearMipmapLinearFilter;weave.generateMipmaps=true;weave.anisotropy=4;weave.needsUpdate=true;
  sharedMaterials=[
    new THREE.MeshStandardMaterial({vertexColors:true,map:weave,roughness:.94,metalness:0}),
    new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0}),
    new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.12})
  ];
  proxyMaterial=new THREE.MeshBasicMaterial({visible:false,colorWrite:false,depthWrite:false});
  shadowMaterial=new THREE.MeshBasicMaterial({color:0x191c16,transparent:true,opacity:.21,depthWrite:false});
  shadowGeometry=new THREE.CircleGeometry(.43,18);
  return sharedMaterials;
}
// Original tileable spring camouflage: irregular mottled foliage patches, layered
// contrasting small flecks, and fine cotton grain. No photographic or imported art.
function campaignMaterials(){
  if(ssMaterials)return ssMaterials;
  const size=256,data=new Uint8Array(size*size*4);
  const hash=(x,y,seed)=>{let n=Math.imul(x+seed*71,374761393)+Math.imul(y+seed*13,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295};
  const noise=(x,y,cells,seed)=>{const xx=x/size*cells,yy=y/size*cells,i=Math.floor(xx),j=Math.floor(yy),fx=xx-i,fy=yy-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);const at=(a,b)=>hash((a+cells)%cells,(b+cells)%cells,seed);return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;};
  const inks=[[98,91,64],[62,76,50],[104,116,64],[44,48,34],[145,129,88]];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const broad=noise(x,y,6,4)*.64+noise(x,y,15,7)*.36, fleck=noise(x,y,37,19),edge=noise(x,y,21,31);
    let color=broad<.37?0:broad<.51?1:broad<.66?2:0;
    if(fleck>.72&&edge>.39)color=3;else if(fleck<.27&&edge>.36)color=4;
    const grain=(hash(x,y,11)-.5)*13+(x%3===0?-3:1)+(y%3===0?-2:1),i=(y*size+x)*4;
    for(let k=0;k<3;k++)data[i+k]=clamp(inks[color][k]+grain,0,255);data[i+3]=255;
  }
  const map=new THREE.DataTexture(data,size,size);map.name='normandy:original-ss-spring-smock';map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  ssMaterials=[...materials(),new THREE.MeshStandardMaterial({vertexColors:true,map,roughness:.98,metalness:0,bumpMap:map,bumpScale:.002})];
  return ssMaterials;
}
// Campaign-only materials. Fine bump scale in metres, not the handover's oversized .6.
function wornCampaignMaterials(ss){
  if(ss&&wornSSMaterials)return wornSSMaterials;if(!ss&&wornMaterials)return wornMaterials;
  const result=(ss?campaignMaterials():materials()).map(m=>m.clone());
  result[0].bumpMap=result[0].map;result[0].bumpScale=.0035;result[0].roughness=.96;
  result[2].roughness=.65;result[2].metalness=.18;
  if(ss)wornSSMaterials=result;else wornMaterials=result;return result;
}
// Visual-only 1944 roster variation. The rank does not alter combat statistics.
export function normandyUniform(index=-1,role='infantry'){
  if(index<0)return {cut:'spring-smock',rank:'Schütze',helmet:'covered'};
  const slot=index%10,rank=index%15===0?'Scharführer':index%7===0?'Unterscharführer':index%5===0?'Rottenführer':index%3===0?'Sturmmann':'Schütze';
  const cut=rank==='Scharführer'||slot===5||slot===7?'field-tunic':slot===2||slot===6||slot===9?'dot-tunic':'spring-smock';
  return {cut,rank,helmet:cut!=='spring-smock'?'steel':'covered'};
}
function uniformMaterials(cut){
  if(cut==='spring-smock')return wornCampaignMaterials(true);
  if(cut==='field-tunic'){
    if(!fieldMaterials){fieldMaterials=[...wornCampaignMaterials(true)];fieldMaterials[3]=fieldMaterials[0].clone();}
    return fieldMaterials;
  }
  if(dotMaterials)return dotMaterials;
  const size=256,data=new Uint8Array(size*size*4),inks=[[139,123,89],[92,77,55],[62,75,48],[155,148,108],[47,50,36]];
  const h=(x,y,k)=>{let n=Math.imul(x+71*k,374761393)+Math.imul(y+13*k,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295};
  // Small overlapping dots on larger irregular colour islands, tiled without seams.
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const cx=Math.floor(x/32),cy=Math.floor(y/32),base=h(cx,cy,4),fx=x%32/32,fy=y%32/32;
    const broad=base*.65+h((cx+1)%8,cy,4)*fx*.18+h(cx,(cy+1)%8,4)*fy*.17;
    const xx=Math.floor(x/5),yy=Math.floor(y/5),d=h(xx,yy,8),r=Math.hypot(x%5-2.3,y%5-2.3);
    const ink=inks[r<1.4+d*.8?Math.floor(h(xx,yy,3)*5):broad<.3?1:broad<.58?0:broad<.77?2:3],o=(y*size+x)*4,grain=(h(x,y,12)-.5)*10;
    for(let k=0;k<3;k++)data[o+k]=clamp(ink[k]+grain,0,255);data[o+3]=255;
  }
  const map=new THREE.DataTexture(data,size,size);map.name='normandy:original-erbsenmuster-1944';map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  dotMaterials=[...wornCampaignMaterials(true)];dotMaterials[3]=new THREE.MeshStandardMaterial({vertexColors:true,map,bumpMap:map,bumpScale:.0018,roughness:.98});
  return dotMaterials;
}
function ringMesh(rings,segments,shape){
  // Each [y, radiusX, radiusZ, centerX, centerZ, wrinkle] ring is closed.
  // Deform the ring to make tailored silhouettes and folds, not simple cylinders.
  const pos=[],uv=[],idx=[];
  for(let j=0;j<rings.length;j++){
    const [y,rx,rz,cx=0,cz=0,w=0]=rings[j];
    for(let i=0;i<=segments;i++){
      const a=TAU*i/segments,fx=Math.cos(a),fz=Math.sin(a),ripple=1+w*(.67*Math.sin(a*3+j*.65)+.33*Math.cos(a*7-j*1.2));
      let p=V(cx+fx*rx*ripple,y,cz+fz*rz*ripple);if(shape)shape(p,a,j);pos.push(p.x,p.y,p.z);uv.push(i/segments,j/(rings.length-1));
      if(j&&i){const q=j*(segments+1)+i;idx.push(q,q-1,q-segments-2,q,q-segments-2,q-segments-1);}
    }
  }
  // The rings are ordered bottom to top; flip winding for outward normals.
  for(let i=0;i<idx.length;i+=3){let t=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function roundedBox(w,h,d,r=.03,segments=3){
  const g=new THREE.BoxGeometry(w,h,d,segments,segments,segments),p=g.attributes.position;
  const inner=V(Math.max(.001,w/2-r),Math.max(.001,h/2-r),Math.max(.001,d/2-r)),v=V(),c=V(),n=V();
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);c.set(clamp(v.x,-inner.x,inner.x),clamp(v.y,-inner.y,inner.y),clamp(v.z,-inner.z,inner.z));n.copy(v).sub(c).normalize().multiplyScalar(r);v.copy(c).add(n);p.setXYZ(i,v.x,v.y,v.z)}
  g.computeVertexNormals();return g;
}
function buildGeometry(ally,quality,ss=false,role='infantry',worn=false,uniform=normandyUniform()){
  const cut=ss?uniform.cut:'legacy',rank=ss?uniform.rank:null,smock=ss&&cut==='spring-smock',field=ss&&cut==='field-tunic',covered=ss&&uniform.helmet==='covered',nco=rank==='Unterscharführer'||rank==='Scharführer';
  const key=(ss?'ss-m42:'+role+':'+cut+':'+rank+':'+uniform.helmet:ally?'us':'german')+':'+quality+(worn?':field-worn':'');if(cache.has(key))return cache.get(key);
  materials();const p=ss?{...palette.german,jacket:field?0x747a65:0xecebe2,pants:field?0x666e61:0x686d5f,helmet:0x4d5549,skin:0xb89983,web:0x35332b,leather:0x362e26,pouch:0x625d49,boot:0x3a332b,trim:0x53594a}:palette[ally?'us':'german'],segments=quality==='performance'?12:ss?28:20,faceSegments=quality==='performance'?14:ss?32:24;
  const batches=ss?[[],[],[],[]]:[[],[],[]];const rot=Q(),s=V(1,1,1),m=new THREE.Matrix4(),dummy=new THREE.Euler(),colored=C(0xffffff);
  function add(g,category,color,bone,position,rotation=[0,0,0],scale=[1,1,1],blend=null){
    // Assign contiguous skeletal vertex groups; blend jacket and trouser seam vertices.
    rot.setFromEuler(dummy.set(...rotation));m.compose(V(...position),rot,s.set(...scale));g.applyMatrix4(m);
    const pos=g.attributes.position,uv=g.attributes.uv,col=[],skin=[],weights=[],base=C(color);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const n=Math.sin(x*147.1+y*72.3+z*99.6)*.5+.5;
      const shade=category===0?.89+.105*n:category===1?.962+.038*n:.93+.07*n;
      colored.copy(base).multiplyScalar(shade);
      if(worn){
      // 1D.25: field wear, folds, mud and facial grime.
      const g1=Math.sin(x*23+y*17-z*31)*Math.sin(y*29+z*19+x*11),g2=Math.sin(x*57-y*43+z*37);
      if(category===0||category===3){
        colored.multiplyScalar(.92+.09*g1+.06*Math.sin(y*95+x*40+Math.sin(z*60)*2));
        const mud=clamp((.62-y)/.62+g2*.18,0,1);colored.lerp(new THREE.Color(0x4f4230),mud*mud*.48);
        if(g1>.55)colored.multiplyScalar(.90);
      }else if(category===1){colored.multiplyScalar(.93+.1*g1-(g2>.6?.08:0));}
      else if(category===2){colored.multiplyScalar(.9+.16*g2*g1);if(y<.18)colored.lerp(new THREE.Color(0x4f4230),.45);}
      }
      if(ss&&(category===0||category===3)){
        const crease=.5+.5*Math.sin(x*35+y*48+z*28)*Math.cos(y*71-z*34);
        colored.multiplyScalar(.89+.11*crease);
      }
      if(ss&&bone===2&&category===1&&color===p.skin){
        const yy=y-jointWorld[2].y,zz=z-jointWorld[2].z;
        // Subtle beard shadow and cheek tone, not a uniform plastic skin finish.
        if(zz>.025&&yy<.086)colored.multiplyScalar(.86+.14*clamp(yy/.086,0,1));
        if(zz>.055&&yy>.075&&yy<.13)colored.r*=1.06;
      }
      col.push(colored.r,colored.g,colored.b);
      let b=blend?clamp(blend.weight(x,y,z),0,1):0;skin.push(bone,blend?blend.bone:bone,0,0);weights.push(1-b,b,0,0);
      if(category===0&&uv)uv.setXY(i,uv.getX(i)*5,uv.getY(i)*5);
      if(category===3&&uv)uv.setXY(i,uv.getX(i)*1.7,uv.getY(i)*1.4);
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skin,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));batches[category].push(g);return g;
  }
  const at=(bone,x=0,y=0,z=0)=>jointWorld[bone].clone().add(V(x,y,z)).toArray();
  const shape=(rings,color,bone,opts={})=>add(ringMesh(rings,opts.segments||segments,opts.shape),opts.cat??0,color,bone,at(bone,...(opts.offset||[0,0,0])),opts.rotation||[0,0,0],[1,1,1],opts.blend);
  // Blend weights across the sleeve/trouser joints to avoid the segmented toy look.
  const jointBlend=(bone,other,atY,lower,width=.09)=>ss?{bone:other,weight:(x,y)=>.5*clamp(1+(lower?atY-y:y-atY)/width,0,1)}:null;
  const box=(w,h,d,r,color,bone,x,y,z,rx=0,ry=0,rz=0,cat=0)=>add(roundedBox(w,h,d,r,quality==='performance'||Math.max(w,h,d)<.22?2:3),cat,color,bone,at(bone,x,y,z),[rx,ry,rz]);
  const ell=(rx,ry,rz,color,bone,x,y,z,cat=1,ro=[0,0,0])=>add(new THREE.SphereGeometry(1,Math.max(rx,ry,rz)>.07?(quality==='performance'?10:14):8,Math.max(rx,ry,rz)>.07?(quality==='performance'?7:10):6),cat,color,bone,at(bone,x,y,z),ro,[rx,ry,rz]);
  function link(a,b,width,depth,color,bone,cat=0){
    const from=V(...a),to=V(...b),dir=to.clone().sub(from),mid=from.clone().add(to).multiplyScalar(.5),rotation=new THREE.Euler().setFromQuaternion(Q().setFromUnitVectors(V(0,1,0),dir.clone().normalize()));
    add(roundedBox(width,dir.length()+.006,depth,Math.min(width,depth)*.35,2),cat,color,bone,at(bone,...mid.toArray()),rotation.toArray().slice(0,3));
  }
  // Tailored field jacket / tunic. Full shoulder, narrower waist, raised collar.
  shape([
    [ally?-.135:-.197,.17,.115,0,.003],[ally?-.122:-.184,.226,.147,0,.003,.012],[-.05,.236,.151,0,.002,.028],
    [.038,.222,.145,0,.005,.035],[.104,.215,.140,0,.006,.04],[.16,.239,.149,0,.006,.026],
    [.225,.265,.166,0,.008,.021],[.305,.284,.169,0,.003,.015],[.395,.279,.160,0,-.003,.030],
    [.490,.268,.153,0,-.005,.022],[.554,ss?.225:.203,.128,0,-.004,.009],[.626,ss?.114:.101,.087,0,0],[.636,.003,.003]
  ],p.jacket,0,{cat:ss?3:0,shape:ss?(v,a,j)=>{v.x*=j>5?.94:.97;v.z*=.97}:undefined,blend:{bone:1,weight:(x,y)=>clamp((y-1.10)/.31,0,1)}});
  // Connect shoulder cloth to the torso rather than leaving a toy-like ball joint.
  if(ss)for(const side of [-1,1]){
    const bone=side<0?9:12;
    add(new THREE.SphereGeometry(1,quality==='performance'?8:12,quality==='performance'?5:8),3,p.jacket,1,at(1,side*.215,.304,0),[0,0,side*.20],[.118,.087,.109],{bone,weight:(x,y)=>clamp((Math.abs(x)-.16)/.12,0,1)*.9});
  }
  // Belt around the waist; individually rounded pockets, collar and central seam.
  shape([[.044,.225,.153], [.052,.232,.161],[.112,.232,.162],[.119,.225,.152]],p.leather,0,{cat:2});
  box(.082,.061,.02,.009,ally?0x8b825c:0x686a62,0,0,.082,.167,0,0,0,2);
  if(!ss||!smock)box(.024,.323,.014,.005,p.trim,1,0,.046,.175,0,0,0,0);
  if(!ss||!smock)for(let i=0;i<5;i++)ell(.012,.012,.007,ally?0x625a43:0x6e7063,1,.006,-.10+i*.070,.183,2);
  ell(ss?.063:.078,.066,ss?.064:.073,p.skin,2,0,-.032,0,1);
  if(!ss||!smock)shape([[.297,.102,.092,0,.009],[.328,.097,.087,0,.007],[.352,.084,.075,0,.005]],p.collar,1);
  if(smock){
    box(.082,.152,.016,.008,0x45483b,1,0,.249,.157,-.11,0,0,0);
    shape([[.306,.081,.074,0,.006],[.328,.087,.079,0,.002],[.348,.075,.070,0,.001]],p.jacket,1,{cat:3});

    for(let j=0;j<4;j++){const y=.30-j*.025;for(const side of [-1,1])ell(.008,.008,.004,0x38352d,1,side*.032,y,.175,1);if(j<3){link([-.032,y,.181],[.032,y-.025,.181],.008,.008,0x8c7959,1);link([.032,y,.182],[-.032,y-.025,.182],.008,.008,0x8c7959,1)}}
  }
  for(const sign of [-1,1]){
    if(!ss||!smock)box(.122,.065,.055,.014,p.collar,1,sign*.065,.307,.104,-.28,sign*.19,sign*.47);
    if(!ss)box(.14,.022,.09,.006,p.trim,1,sign*.19,.306,-.027,0,0,-sign*.16,0);
    const px=sign*.135;
    if(!ss||!smock)box(.145,.139,.021,.006,p.jacket,1,px,.105,.161,.04,0,sign*.025,ss?3:0);
    if(!ss||!smock)box(.153,.043,.026,.006,ss?p.jacket:p.trim,1,px,.161,.172,.02,0,sign*.025,ss?3:0);
    if(!ss||!smock)ell(.008,.008,.005,p.leather,1,px,.146,.196,2);
    if(!ally){
      box(.166,.137,.035,.012,p.jacket,0,sign*.132,-.051,.145,0,0,sign*.04,ss?3:0);
      box(.172,.044,.039,.01,ss?p.jacket:p.trim,0,sign*.132,.009,.151,0,0,sign*.04,ss?3:0);
    }
    // Period-style canvas/leather suspenders and pouches, no modern plate carrier.
    link([sign*.105,-.145,.164],[sign*.21,.314,.064],.035,.014,p.web,1,0);
    link([sign*.14,-.157,-.147],[sign*.21,.313,-.073],.035,.014,p.web,1,0);
    if(!ss)box(.102,.116,.079,.012,p.pouch,0,sign*.132,.063,.19);
    if(!ss)box(.109,.043,.087,.009,p.web,0,sign*.132,.103,.194);
    if(!ally&&!ss)box(.070,.123,.072,.009,p.pouch,0,sign*.202,.055,.149,0,sign*.27,0);
    if(ss){for(let j=0;j<3;j++){const x=sign*(.075+j*.046);box(.043,.101,.062,.006,0x292824,0,x,.063,.205,0,sign*.12,0,1);box(.039,.037,.066,.005,0x38332c,0,x,.105,.207,0,sign*.12,0,1);ell(.006,.006,.004,0x8b8068,0,x,.094,.24,2)}}
  }
  if(ss){
    const plain=(w,h,d,color,bone,x,y,z,rx=0,ry=0,rz=0,cat=2)=>add(new THREE.BoxGeometry(w,h,d),cat,color,bone,at(bone,x,y,z),[rx,ry,rz]);
    const silver=0xa4a49a,black=0x292b28;
    if(smock){
      // Elastic waist and fabric foliage loops, rather than shoulder boards.
      shape([[.036,.227,.153],[.049,.231,.156],[.063,.229,.154]],p.jacket,0,{cat:3,segments});
      for(const side of [-1,1]){
        plain(.10,.017,.025,p.jacket,1,side*.19,.305,-.035,0,0,-side*.12,3);
        plain(.088,.018,.014,p.jacket,1,side*.19,.19,-.151,0,0,-side*.12,3);
        plain(.085,.017,.009,p.jacket,side<0?9:12,0,-.086,-.089,0,0,0,3);
      }
    }else{
      // Sewn shoulder boards on wool/1944 dot tunic, white infantry piping.
      for(const side of [-1,1]){
        plain(.119,.012,.064,0x999b8b,1,side*.197,.314,-.02,0,0,-side*.16);
        plain(.105,.016,.052,0x343a32,1,side*.197,.321,-.02,0,0,-side*.16);
        if(nco){plain(.087,.006,.008,silver,1,side*.197,.331,-.043);plain(.087,.006,.008,silver,1,side*.197,.331,.002);}
      }
    }
    if(field){
      // Wool tunic collar tabs: right-side historical unit insignia and left rank.
      // Enemy depiction only. No selectable emblem, banner or reward.
      for(const side of [-1,1])plain(.058,.039,.005,black,1,side*.069,.314,.137,-.24,side*.18,side*.42);
      // Tiny woven runic unit mark on the wearer's right collar.
      for(const dx of [-.009,.009]){
        plain(.004,.018,.003,silver,1,.069+dx,.323,.144,-.24,.18,.35);
        plain(.004,.016,.003,silver,1,.069+dx-.005,.310,.146,-.24,.18,-.65);
      }
      // Schütze/Sturmmann/Rottenführer have plain collar rank tabs; NCO pip and braid.
      if(nco){plain(.010,.010,.004,silver,1,-.069,.314,.146,0,0,.785);
        if(rank==='Scharführer')plain(.039,.005,.004,silver,1,-.069,.299,.146,0,0,-.42);}
    }
    const chevrons=rank==='Rottenführer'?2:rank==='Sturmmann'?1:0;
    // Rank markings follow the left sleeve bone, with low-poly raised stitch geometry.
    if(chevrons||nco&&!field){
      const baseY=-.125,angle=-.85,outer=-.073,front=.071;
      plain(.076,chevrons===2?.073:.057,.006,black,9,outer,baseY,front,0,angle,0);
      const mark=(x,y,w,h,rz,color)=>plain(w,h,.004,color,9,outer+Math.cos(angle)*x-.004,y,front-Math.sin(angle)*x+.004,0,angle,rz);
      if(chevrons){for(let j=0;j<chevrons;j++){mark(-.015,baseY+.012-j*.021,.032,.006,-.52,silver);mark(.015,baseY+.012-j*.021,.032,.006,.52,silver);}}
      else {for(let j=0;j<(rank==='Scharführer'?2:1);j++)mark(0,baseY+.012-j*.016,.058,.008,0,0x78855e);}
    }
    // Canteen strap, bread-bag buckle and dark leather support over the back.
    plain(.035,.025,.012,0x848374,0,-.077,.09,-.269);
    plain(.027,.032,.011,0x8b8976,1,.10,.09,-.272);
    const back=V(0,-.125,-.153);
    link([-.15,.205,-.145],back.toArray(),.022,.009,0x34312a,1,2);
    link([.15,.205,-.145],back.toArray(),.022,.009,0x34312a,1,2);
  }
  // Haversack, rolled blanket, canteen/bread bag.
  if(ally){
    box(.285,.313,.131,.027,p.pouch,1,0,.058,-.198);
    box(.305,.082,.151,.022,p.web,1,0,.19,-.199);
    for(const side of [-1,1])link([side*.087,-.095,-.27],[side*.087,.196,-.274],.035,.013,p.web,1);
    ell(.177,.051,.056,p.trim,1,0,.245,-.194,0);
  }else{
    box(.257,.195,.132,.025,p.pouch,0,-.069,.075,-.198,0,0,.12);
    ell(.079,.177,.076,0x424d47,1,.102,.029,-.206,2,[0,0,-.11]);
    link([.049,-.091,-.263],[.149,.177,-.260],.024,.015,p.web,1);
  }
  ell(.084,.112,.047,p.pouch,0,.219,.004,-.095,0,[0,0,-.12]);
  ell(.033,.028,.033,p.leather,0,.218,.109,-.093,2);
  // Trouser legs and articulated boot / gaiter geometry.
  for(const [i,sign] of [[3,-1],[6,1]]){
    shape([[-.446,.084,.080,0,0,.015],[-.40,.088,.085,0,.008,.045],[-.31,.092,.09,0,-.001,.040],[-.20,.107,.10,0,.002,.032],[-.10,.124,.123,0,-.005,.035],[.015,.127,.13,0,-.008,.012],[.055,.065,.065]],p.pants,i,{blend:jointBlend(i,i+1,jointWorld[i+1].y,true)});
    // Fold and cuff in the knee and calf region.
    shape([[-.405,.065,.072,0,.012],[-.356,.076,.078,0,-.001,.06],[-.29,.079,.081,0,-.003,.072],[-.22,.086,.089,0,-.009,.052],[-.125,.096,.093,0,-.009,.038],[-.060,.087,.084,0,.002,.065],[.022,.086,.085,0,.007,.025]],p.pants,i+1,{blend:jointBlend(i+1,i,jointWorld[i+1].y,false)});
    if(ally){
      shape([[-.401,.068,.074,0,.01],[-.367,.079,.085,0,.009,.016],[-.25,.083,.086,0,-.008,.032],[-.21,.084,.087,0,-.007],[ -.205,.082,.084]],p.web,i+1);
      for(let j=0;j<4;j++)box(.012,.012,.041,.004,p.trim,i+1,sign*.062,-.25-j*.029,.041,0,sign*.24,0);
    }else{
      shape([[-.404,.075,.078],[-.358,.080,.083],[-.247,.081,.085],[-.219,.082,.086]],p.boot,i+1,{cat:2});
    }
    // Foot silhouette: raised heel, tapered rounded toe, thin dark sole.
    box(.162,.036,.285,.017,0x302c27,i+2,0,-.101,.063,0,0,0,2);
    box(.151,.087,.270,.034,p.boot,i+2,0,-.057,.068,0,0,0,2);
    ell(.074,.061,.100,p.boot,i+2,0,-.009,.114,2);
    ell(.072,.092,.078,p.boot,i+2,0,.016,.005,2);
    if(ss){for(let j=0;j<3;j++)shape([[-.35+j*.043,.081,.084,0,.001,.025],[-.342+j*.043,.082,.085,0,.001,.025]],0x473e33,i+1,{cat:1,segments:12});}
    if(ally)for(let j=0;j<3;j++)box(.08,.01,.018,.004,0x74604a,i+2,0,.030-j*.009,.037+j*.025,0,0,.06,1);
  }
  // Sleeves, elbows, closed cuff; small hands with a thumb silhouette.
  for(const [i,sign] of [[9,-1],[12,1]]){
    shape([[-.293,.068,.068,0,0,.025],[-.232,.078,.078,0,-.003,.063],[-.17,.088,.084,0,-.002,.062],[-.08,.098,.094,0,0,.027],[.03,.095,.096],[.075,.049,.053]],p.jacket,i,{cat:ss?3:0,shape:ss?v=>{v.x*=.90;v.z*=.94}:undefined,blend:jointBlend(i,i+1,jointWorld[i+1].y,true)});
    shape([[-.275,.051,.055,0,0,.01],[-.242,.058,.060,0,0,.056],[-.17,.066,.067,0,-.004,.074],[-.095,.070,.070,0,-.009,.055],[.02,.070,.070]],p.jacket,i+1,{cat:ss?3:0,blend:jointBlend(i+1,i,jointWorld[i+1].y,false)});
    shape([[-.277,.054,.057],[-.243,.060,.062],[-.228,.057,.060]],ss?p.jacket:p.trim,i+1,{cat:ss?3:0});
    ell(ss?.041:.048,ss?.060:.067,ss?.034:.040,p.skin,i+2,0,-.032,0,1);
    ell(ss?.021:.026,ss?.030:.036,ss?.021:.025,p.skin,i+2,sign*.032,-.022,.024,1,[0,0,sign*.45]);
    for(let k=0;k<3;k++)ell(ss?.010:.012,ss?.021:.026,ss?.020:.023,p.skin,i+2,-.026+k*.021,-.061,.017,1);
  }
  // Face: sculpted chin / cheek / brow / cranium, small ears and feature meshes.
  // Front is +Z; eyes and nose are recessed/raised modestly, without a visor.
  shape([
    [.002,.045,.042,0,.017],[.019,.063,.065,0,.014],[.050,.093,.083,0,.012],
    [.083,.105,.091,0,.007],[.120,.108,.096,0,.003],[.156,.105,.099,0,0],
    [.194,.101,.095],[.224,.085,.081],[.247,.050,.052],[.255,.003,.003]
  ],p.skin,2,{cat:1,segments:faceSegments,shape:(v,a,j)=>{
    const front=Math.max(0,Math.sin(a));if(j===4)v.z-=front*.005;if(j===5)v.z-=front*.009;if(j===6)v.z+=front*.004;
    if(ss){v.x*=j<3?.90:.94;v.z+=front*(j===2?.003:j===3?.006:j===5?-.006:0);}

  }});
  for(const side of [-1,1]){
    ell(ss?.014:.019,ss?.033:.039,.022,0xa4856d,2,side*(ss?.096:.104),.109,-.005,1);
    ell(.008,ss?.018:.023,.012,0x8d7059,2,side*(ss?.106:.116),.108,.001,1);
    ell(ss?.022:.025,ss?.006:.009,.008,0x80705f,2,side*.050,.147,.087,1,[0,side*.27,side*.06]);
    ell(ss?.012:.015,ss?.0035:.0055,.006,ss?0x918b79:0xb6b1a2,2,side*.049,.144,.096,1,[0,side*.22,0]);
    ell(ss?.003:.0045,ss?.003:.0045,.0045,0x383c34,2,side*.049,.144,.102,1);
    ell(ss?.024:.032,ss?.004:.007,.009,0x594e41,2,side*.05,.159,.087,1,[0,side*.2,-side*.035]);
    ell(ss?.026:.032,ss?.018:.025,ss?.006:.015,p.skin,2,side*.061,.106,.075,1);
  }
  ell(ss?.014:.018,ss?.038:.043,ss?.015:.022,p.skin,2,0,.125,.099,1,[-.16,0,0]);
  ell(ss?.017:.023,ss?.012:.017,ss?.014:.022,p.skin,2,0,.103,ss?.110:.116,1);
  ell(ss?.024:.034,ss?.003:.009,.005,ss?0x795d4e:0x886a58,2,0,.070,.094,1);
  ell(ss?.023:.026,ss?.003:.006,ss?.003:.009,ss?0xb68f79:0xcdac92,2,0,.059,.092,1);
  if(ss){
    shape([[.071,.070,.069,0,-.025],[.106,.103,.089,0,-.011],[.156,.106,.099,0,-.004],[.183,.098,.097,0,-.003]],0x514437,2,{cat:1,segments:faceSegments,shape:(v,a)=>{if(Math.sin(a)>-.2)v.z-=.08*(Math.sin(a)+.2)}});
  }
  // Distinct steel helmet silhouettes, brim, chin straps and scuffed rim.
  const helmetRings=ally?[
    [.164,.133,.146,0,.004],[.175,.151,.165,0,.006],[.190,.151,.162,0,.002],[.214,.139,.147],
    [.254,.124,.133],[.288,.094,.099],[.310,.058,.064],[.319,.003,.003]
  ]:[
    [.116,.148,.151,0,-.004],[.127,.166,.167,0,-.007],[.165,.151,.155],[.197,.132,.141],
    [.224,.131,.137],[.264,.112,.118],[.292,.075,.084],[.311,.003,.003]
  ];
  const helmetProfile=(v,a,j)=>{if(!ally&&j<3){const f=Math.sin(a);v.y+=(ss?.038:.064)*Math.max(0,f)-.018*Math.max(0,-f)}if(ally&&j<2)v.y+=.011*Math.sin(a)};
  shape(helmetRings,p.helmet,2,{cat:2,shape:helmetProfile,segments:faceSegments});
  if(covered){
    const cover=helmetRings.slice(1).map(([y,rx,rz,x,z])=>[y+.003,rx+.003,rz+.003,x,z,.012]);
    shape(cover,p.jacket,2,{cat:3,shape:(v,a,j)=>helmetProfile(v,a,j+1),segments:faceSegments});
    for(const sign of [-1,1])for(let j=0;j<3;j++){const y=.18+j*.041;box(.022,.027,.007,.003,p.jacket,2,sign*(.151-j*.018),y,-.024,.1,sign*1.52,0,3);}
  }
  shape(helmetRings.slice(0,2).map(([y,rx,rz,x,z])=>[y+.001,rx+.002,rz+.002,x,z]),ally?0x595c44:0x343e39,2,{cat:2,shape:helmetProfile,segments:faceSegments});
  if(ss&&!covered)for(const side of [-1,1]){
    ell(.006,.009,.009,0x303832,2,side*.132,.219,-.020,2);
    ell(.006,.004,.004,0x1d2520,2,side*.137,.219,-.020,2);
  }
  if(worn&&ally&&quality!=='performance'){
    const pts=helmetRings.slice(2,7).map(([y,rx,rz,cx=0,cz=0])=>Array.from({length:10},(_,k)=>{const a=k*TAU/10;return [cx+Math.cos(a)*(rx+.002),y+.002,cz+Math.sin(a)*(rz+.002)]}));
    // Thin mesh segments conform to the existing dome, batched into its metal group.
    const net=(a,b)=>{const from=V(...a),to=V(...b),dir=to.clone().sub(from),mid=from.clone().add(to).multiplyScalar(.5),r=new THREE.Euler().setFromQuaternion(Q().setFromUnitVectors(V(0,1,0),dir.clone().normalize()));add(new THREE.BoxGeometry(.0035,dir.length()+.002,.0035),2,0x80735c,2,at(2,...mid.toArray()),r.toArray().slice(0,3));};
    for(let j=0;j<pts.length;j++)for(let k=0;k<10;k++){net(pts[j][k],pts[j][(k+1)%10]);if(j<pts.length-1)net(pts[j][k],pts[j+1][k]);}
  }
  for(const sign of [-1,1]){
    link([sign*.113,.166,.025],[sign*.075,.039,.056],.012,.008,p.leather,2,2);
    ell(.009,.012,.005,0x797664,2,sign*.137,.175,.009,2);
  }
  link([-.075,.039,.056],[.075,.039,.056],.011,.008,p.leather,2,2);
  // Stylized long-arm visual silhouette held across the body; game mechanics unchanged.
  // This is not a functional/engineering model.
  const stock=V(.238,.025,.200),front=V(-.435,.160,.395),direction=front.clone().sub(stock).normalize();
  const grot=new THREE.Euler().setFromQuaternion(Q().setFromUnitVectors(V(0,0,1),direction));
  function propAt(t,w,h,l,color,cat){const pt=stock.clone().addScaledVector(direction,t);add(roundedBox(w,h,l,Math.min(w,h,l)*.25,3),cat,color,15,at(1,...pt.toArray()),grot.toArray().slice(0,3));}
  // Distinct nonfunctional carried silhouettes for game classes.
  if(ss&&role==='mg42'){
    propAt(.11,.075,.10,.24,0x66503c,1);propAt(.34,.083,.10,.30,0x3b403b,2);
    propAt(.60,.071,.065,.35,0x4c5047,2);propAt(.79,.032,.033,.20,0x333934,2);
    propAt(.39,.14,.105,.10,0x665b44,1);
  }else if(ss&&role==='launcher'){
    propAt(.32,.092,.092,.72,0x59614d,2);propAt(.68,.12,.12,.09,0x3e443b,2);
    propAt(.05,.12,.12,.08,0x3e443b,2);
  }else if(ss&&role==='mortar'){
    propAt(.28,.13,.13,.52,0x626853,2);propAt(.12,.20,.07,.17,0x4a5044,2);
    box(.17,.31,.14,.022,0x6e6e52,1,-.13,.075,-.24,0,0,.13,0);
  }else{
    propAt(.115,.071,.092,.245,0x745139,1);propAt(.283,.062,.061,.193,0x3d4140,2);
    propAt(.464,.053,.060,.258,0x765438,1);propAt(.672,.023,.024,.230,0x383e3b,2);
    propAt(.535,.065,.063,.022,0x454846,2);propAt(.775,.029,.036,.024,0x414642,2);
  }
  // Merge pieces into 3 draw groups so even a wave of animated soldiers stays bounded.
  const parts=batches.map(b=>{const joined=mergeGeometries(b,false);for(const g of b)g.dispose();return joined});
  const geometry=mergeGeometries(parts,true);for(const g of parts)g.dispose();
  geometry.computeBoundingSphere();geometry.computeBoundingBox();
  const asset={geometry,triangles:geometry.index.count/3,faction:ss?'Waffen SS M42-inspired':ally?'US-style':'German-style',groups:geometry.groups.length,uniform:cut,rank,helmet:ss?uniform.helmet:null,role:ss?role:'infantry'};
  cache.set(key,asset);return asset;
}
function makeSkeleton(){
  const bones=specs.map(([name,parent,x,y,z])=>{const b=new THREE.Bone();b.name=name;b.position.set(x,y,z);return b});
  for(let i=0;i<bones.length;i++){const parent=specs[i][1];if(parent>=0)bones[parent].add(bones[i])}
  return bones;
}
function ik(bones,index,goal,upper,lower,bias){
  // Two-bone animation IK for visible feet and hands; pure rendering.
  const a=bones[index],b=bones[index+1],target=goal.clone().sub(a.position),d=clamp(target.length(),.035,upper+lower-.002),dir=target.normalize();
  let along=(upper*upper-lower*lower+d*d)/(2*d),off=Math.sqrt(Math.max(0,upper*upper-along*along));
  const ortho=bias.clone().addScaledVector(dir,-bias.dot(dir)).normalize();
  const joint=dir.clone().multiplyScalar(along).addScaledVector(ortho,off),end=dir.clone().multiplyScalar(d);
  a.quaternion.setFromUnitVectors(DOWN,joint.clone().normalize());
  const lowerQ=Q().setFromUnitVectors(DOWN,end.sub(joint).normalize());
  b.quaternion.copy(a.quaternion).invert().multiply(lowerQ);
  return a.quaternion.clone().multiply(b.quaternion);
}
// Campaign enemies use world-space feet, not a sine cycle independent of
// movement. A planted boot stays in world coordinates until its swing starts.
const ease=t=>t*t*(3-2*t);
const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const ankleHeight=.121;
function footWorld(root,side,forward=0){
 const yaw=root.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw),x=side*.137;
 return V(root.position.x+x*c+forward*s,ankleHeight,root.position.z-x*s+forward*c);
}
function resetLocomotion(actor,rig){
 const p=actor.mesh.position,yaw=actor.mesh.rotation.y;
 return {lastX:p.x,lastZ:p.z,lastYaw:yaw,vx:0,vz:0,time:0,next:(actor.squadIndex||0)%2,
  feet:[-1,1].map((side,i)=>({side,point:footWorld(actor.mesh,side,i===0?.035:-.035),yaw:yaw+side*.07,swing:null})),
  steps:0,turn:0};
}
function poseCampaignEnemy(actor,delta,moving,speed,aiming){
 const r=actor.periodRig,b=r.bones,root=actor.mesh,p=root.position,yaw=root.rotation.y,dt=clamp(delta,0,.12);
 if(!r.locomotion||Math.hypot(p.x-r.locomotion.lastX,p.z-r.locomotion.lastZ)>1.35||Math.abs(angleDiff(r.locomotion.lastYaw,yaw))>1.8)r.locomotion=resetLocomotion(actor,r);
 const m=r.locomotion,dx=p.x-m.lastX,dz=p.z-m.lastZ,turn=angleDiff(m.lastYaw,yaw);
 m.lastX=p.x;m.lastZ=p.z;m.lastYaw=yaw;m.time+=dt;
 const alpha=1-Math.exp(-dt*11),raw=dt>0?Math.hypot(dx,dz)/dt:0;
 if(dt>0){m.vx+=(dx/dt-m.vx)*alpha;m.vz+=(dz/dt-m.vz)*alpha;m.turn+=(turn/dt-m.turn)*alpha;}
 const v=Math.min(2.6,Math.hypot(m.vx,m.vz)),walking=raw>.045||v>.13;
 r.gait+=(clamp(v/1.75,0,1)-r.gait)*alpha;
 r.aim+=((aiming?1:0)-r.aim)*(1-Math.exp(-dt*(aiming?6.8:8.5)));
 r.recoil=Math.max(0,r.recoil-dt*6.2);r.hit=Math.max(0,(r.hit||0)-dt*4.2);
 r.phase+=(raw>.045?Math.min(.18,Math.hypot(dx,dz))*TAU/.95:0);
 const c=Math.cos(yaw),sn=Math.sin(yaw),localForward=m.vx*sn+m.vz*c,localSide=m.vx*c-m.vz*sn;
 const stepDuration=walking?clamp(.35-v*.055,.21,.30):.28;
 const desired=m.feet.map((f,i)=>{
   const target=footWorld(root,f.side,(i===0?.055:-.055)*(1-r.gait)+r.aim*(i===0?.10:-.10));
   if(walking){const lead=stepDuration+.13;target.x+=m.vx*lead;target.z+=m.vz*lead;}
   return target;
 });
 // A swing has an immutable landing point. The other foot bears the body weight.
 for(const f of m.feet){
  if(!f.swing)continue;const sw=f.swing;sw.t=Math.min(sw.duration,sw.t+dt);const u=sw.t/sw.duration,t=ease(u);
  f.point.copy(sw.start).lerp(sw.end,t);f.point.y=ankleHeight+Math.sin(Math.PI*u)**1.4*sw.lift;
  f.yaw=sw.yaw+angleDiff(sw.yaw,sw.endYaw)*t;
  if(u>=1){f.point.copy(sw.end);f.point.y=ankleHeight;f.yaw=sw.endYaw;f.swing=null;m.steps++;}
 }
 const errors=m.feet.map((f,i)=>Math.hypot(f.point.x-desired[i].x,f.point.z-desired[i].z)+.12*Math.abs(angleDiff(f.yaw,yaw+f.side*.07)));
 if(dt>0){
  const options=[m.next,1-m.next];
  for(const i of options){
   const f=m.feet[i],other=m.feet[1-i],remaining=other.swing?1-other.swing.t/other.swing.duration:0;
   const threshold=walking?.27:.085;
   if(f.swing||errors[i]<threshold||remaining>0)continue;
   // Prefer alternating feet; a sharp turn may need the more displaced foot first.
   if(i!==m.next&&errors[m.next]>threshold&&errors[i]<errors[m.next]*1.45)continue;
   const duration=stepDuration;
   f.swing={start:f.point.clone(),end:desired[i].clone(),yaw:f.yaw,endYaw:yaw+f.side*.07,t:0,duration,lift:walking?.072+.035*r.gait:.048};
   m.next=1-i;break;
  }
 }
 const swing=m.feet.findIndex(f=>f.swing),support=swing<0?0:m.feet[1-swing].side;
 const sw=swing<0?0:Math.sin(Math.PI*m.feet[swing].swing.t/m.feet[swing].swing.duration);
 const sideShift=support*.023*sw;
 const breath=Math.sin(m.time*2.5+(actor.squadIndex||0)*.57)*.006;
 const pelvisX=sideShift+clamp(-localSide*.013,-.028,.028),pelvisZ=clamp(localForward*.020,-.035,.045);
 let hipY=.982-.047*r.gait-.035*r.aim+breath-.012*sw;
 // Lower the hip just enough to keep both legs within their actual reach.
 for(const f of m.feet){
   const wx=f.point.x-p.x,wz=f.point.z-p.z,lx=wx*c-wz*sn,lz=wx*sn+wz*c;
   const horizontal=Math.hypot(lx-f.side*.137-pelvisX,lz-pelvisZ);
   hipY=Math.min(hipY,f.point.y+.025+Math.sqrt(Math.max(.51,.838*.838-horizontal*horizontal))-.005);
 }
 b[0].position.set(pelvisX,hipY,pelvisZ);
 b[0].rotation.set(-.016*r.gait,clamp(m.turn*.022,-.075,.075),-support*.018*sw);
 b[1].rotation.set(.045+r.gait*.095+r.aim*.085+r.recoil*.07+r.hit*.14+breath,clamp(-m.turn*.025,-.08,.08)-support*.035*sw,support*.031*sw+r.hit*.10);
 b[2].rotation.set(-b[1].rotation.x*.62+breath*2,clamp(-m.turn*.055,-.15,.15),-b[1].rotation.z*.45);
 const invPelvis=b[0].quaternion.clone().invert();;
 for(const [i,index] of [[0,3],[1,6]]){
   const f=m.feet[i],wx=f.point.x-p.x,wz=f.point.z-p.z;
   const target=V(wx*c-wz*sn,f.point.y,wz*c+wx*sn).sub(b[0].position).applyQuaternion(invPelvis);
   const q=ik(b,index,target,.440,.405,V(f.side*.07,0,1));
   let toe=0;if(f.swing){const u=f.swing.t/f.swing.duration;toe=Math.sin(Math.PI*u)*.22*Math.cos(Math.PI*u);}
   const ankle=Q().setFromEuler(new THREE.Euler(toe,angleDiff(yaw,f.yaw),0,'YXZ'));
   b[index+2].quaternion.copy(q).invert().multiply(invPelvis).multiply(ankle);
 }
 // The carried prop and hands are one pose: a low moving carry progresses
 // into the raised pose, while the body absorbs recoil independently.
 const role=r.asset.role,aim=r.aim,weight=role==='mg42'||role==='mortar'?1.2:1;
 const carry=V(.238,.025-.045*r.gait*weight,.200+.024*r.gait);
 const raised=V(.17,.214,.075);if(role==='launcher')raised.y+=.026;
 b[15].position.copy(carry).lerp(raised,aim);b[15].position.y+=breath*1.2+sw*.012*r.gait;b[15].position.z-=r.recoil*.025;
 const propRot=Q().setFromEuler(new THREE.Euler(-.10*r.gait+.10*r.recoil,.12*r.gait+1.27*aim,-.08*r.gait*(1-aim),'YXZ'));
 b[15].quaternion.copy(propRot);
 const ends=[[9,V(-.224,.125,.337),V(-.32,-1,-.18)],[12,V(.107,.052,.248),V(.28,-1,-.22)]];
 for(const [index,end,bias] of ends){
   const target=end.clone().sub(rest[15]).applyQuaternion(propRot).add(b[15].position);
   const q=ik(b,index,target,.285,.275,bias);
   b[index+2].quaternion.copy(q).invert().multiply(propRot).multiply(Q().setFromEuler(new THREE.Euler(-1.32,0,index===9?-.20:.20)));
 }
 r.pose=walking||m.feet.some(f=>f.swing)?'walk':'idle';

}
export function poseNormandyInfantry(actor,delta,moving,speed=0,aiming=false){
  const rig=actor.periodRig;if(!rig)return;
  if(rig.asset.uniform==='spring-smock'){poseCampaignEnemy(actor,delta,moving,speed,aiming);return;}
  const smooth=1-Math.exp(-Math.max(0,delta)*10);
  rig.gait+=( (moving?clamp(speed/1.8,.35,1):0)-rig.gait)*smooth;
  rig.aim+=((aiming?1:0)-rig.aim)*smooth;
  rig.phase+=Math.max(0,delta)*(3.2+Math.min(speed,2.5)*2.5);
  rig.recoil=Math.max(0,rig.recoil-delta*4.5);
  rig.hit=Math.max(0,(rig.hit||0)-delta*4.2);
  const b=rig.bones,amp=rig.gait,t=rig.phase;
  b[0].position.set(.017*Math.sin(t)*amp,.995-.018*amp+Math.cos(t*2)*.012*amp,0);
  b[0].rotation.set(-.015*amp,0,.017*Math.sin(t)*amp);
  b[1].rotation.set(-.08*amp+rig.recoil*.08+rig.hit*.15+Math.sin(t*2)*.006,.025*Math.sin(t)*amp,-.018*Math.sin(t)*amp+rig.hit*.12);
  b[2].rotation.set(.015*Math.sin(t*1.3)-b[1].rotation.x*.45,.024*Math.sin(t*.7),.012*Math.cos(t*.8));
  for(const [index,side,offset] of [[3,-1,0],[6,1,Math.PI]]){
    const cycle=t+offset,z=Math.cos(cycle)*.21*amp,lift=Math.max(0,Math.sin(cycle))*.115*amp;
    const goal=V(side*.137,.125-b[0].position.y+lift,z);
    const q=ik(b,index,goal,.440,.405,V(0,0,1));
    b[index+2].quaternion.copy(q).invert().multiply(Q().setFromAxisAngle(V(1,0,0),Math.sin(cycle)*.16*amp));
  }
  const armSway=.008*Math.sin(t*2)*amp,aimYaw=1.27*rig.aim,propRot=Q().setFromAxisAngle(V(0,1,0),aimYaw);
  b[15].position.copy(V(.238,.025,.200)).lerp(V(.17,.235,.065),rig.aim);b[15].quaternion.copy(propRot);
  const ends=[[9,V(-.224,.125+armSway,.337),V(-.36,-1,-.16)],[12,V(.107,.052+armSway,.248),V(.36,-1,-.16)]];
  for(const [index,end,bias] of ends){
    const target=end.clone().sub(rest[15]).applyQuaternion(propRot).add(b[15].position);
    const q=ik(b,index,target,.285,.275,bias);
    b[index+2].quaternion.copy(q).invert().multiply(propRot).multiply(Q().setFromEuler(new THREE.Euler(-1.32,0,index===9?-.25:.25)));
  }
  rig.pose=rig.gait>.1?'walk':'idle';
  // Boxes retained for the same head/body scoring semantics, attached to posed bones.
  actor.mesh.updateMatrixWorld(true);
}
// Non-gory staged collapse: upper body reacts, knees give way, then weight settles.
export function poseCampaignInfantryFall(actor,time,side){
 const r=actor.periodRig;if(!r||r.asset.uniform!=='spring-smock')return false;
 const b=r.bones;if(!r.fallStart)r.fallStart={quats:b.map(x=>x.quaternion.clone()),pelvis:b[0].position.clone()};
 const start=r.fallStart,drop=ease(clamp(time/.26,0,1)),roll=ease(clamp((time-.12)/.52,0,1));
 const settle=ease(clamp((time-.60)/.32,0,1)),bend=drop*(1-.38*settle);
 b[0].position.copy(start.pelvis);b[0].position.y-=.24*bend;b[0].position.z+=.08*drop;
 const targets={0:[.12,0,0],1:[.30,side*.09,side*.12],2:[-.16,side*.15,-side*.07],3:[-.45,0,-.08],4:[.92,0,0],5:[-.30,0,0],6:[-.31,0,.09],7:[.72,0,0],8:[-.27,0,0]};
 for(const [i,rot] of Object.entries(targets))b[i].quaternion.copy(start.quats[i]).slerp(Q().setFromEuler(new THREE.Euler(...rot)),bend);
 actor.mesh.rotation.z=side*1.48*roll;actor.mesh.position.y=.29*roll;actor.mesh.updateMatrixWorld(true);return true;
}
export function createNormandyInfantry(ally,quality='balanced',campaignEnemy=false,role='infantry',worn=campaignEnemy,index=-1){
  const ss=!ally&&campaignEnemy,uniform=normandyUniform(index,role),asset=buildGeometry(ally,quality==='performance'?'performance':'balanced',ss,role,worn,uniform),bones=makeSkeleton();
  const root=new THREE.Group(),body=new THREE.SkinnedMesh(asset.geometry,ss?uniformMaterials(uniform.cut):worn?wornCampaignMaterials(false):materials());body.name=ally?'Normandy allied infantry':'Normandy enemy infantry';
  body.frustumCulled=false;body.add(bones[0]);root.add(body);root.updateMatrixWorld(true);body.bind(new THREE.Skeleton(bones));
  const proxy=(bone,w,h,d,x,y,z,name,round=false)=>{
    const geometry=round?new THREE.SphereGeometry(1,12,8):new THREE.BoxGeometry(w,h,d);
    const mesh=new THREE.Mesh(geometry,proxyMaterial);if(round)mesh.scale.set(w/2,h/2,d/2);mesh.position.set(x,y,z);mesh.name=name;mesh.visible=false;mesh.userData.hitProxy=true;bones[bone].add(mesh);return mesh;
  };
  const head=proxy(2,.216,.256,.212,0,.124,.006,'infantry head',true),helmet=proxy(2,.30,.19,.30,0,.224,0,'infantry helmet',true);
  proxy(1,.53,.55,.34,0,.06,0,'chest');proxy(0,.43,.29,.32,0,.006,0,'waist');for(const i of [3,6]){proxy(i,.22,.43,.21,0,-.20,0,'thigh');proxy(i+1,.16,.40,.17,0,-.20,0,'shin');proxy(i+2,.16,.14,.25,0,-.04,.05,'boot')}for(const i of [9,12]){proxy(i,.18,.28,.18,0,-.12,0,'sleeve');proxy(i+1,.14,.27,.14,0,-.14,0,'forearm')}
  const shadow=new THREE.Mesh(shadowGeometry,shadowMaterial);shadow.rotation.x=-Math.PI/2;shadow.position.y=.038;shadow.scale.y=.80;root.add(shadow);
  const periodRig={body,bones,asset,gait:0,phase:0,recoil:0,aim:0,pose:'idle'};
  const actor={mesh:root,head,helmet,periodRig};poseNormandyInfantry(actor,0,false);
  return actor;
}
export function disposeNormandyInfantry(actor){
  const rig=actor.periodRig;if(!rig)return;
  actor.mesh.traverse(o=>{if(o.userData.hitProxy)o.geometry.dispose()});
  rig.body.skeleton.dispose();actor.periodRig=null;
}
