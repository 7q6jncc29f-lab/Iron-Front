// Shared grid routing for NPCs in the original fictional village.
// One lazy grid, one distance field per target cell; no per-actor A* allocations.
export function createNavigation(blocked,{extent=130,step=2}={}){
 const width=Math.floor(extent*2/step)+1,total=width*width;
 const walkable=new Uint8Array(total),links=new Uint8Array(total),distance=new Int32Array(total),queue=new Int32Array(total);
 const x=i=>(i%width)*step-extent,z=i=>Math.floor(i/width)*step-extent;
 const point=i=>({x:x(i),z:z(i)});
 const inside=(cx,cz)=>cx>=0&&cz>=0&&cx<width&&cz<width;
 const idx=(cx,cz)=>cz*width+cx;
 const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
 const free=(ax,az,bx,bz)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/(.45*step)));
  for(let j=1;j<=n;j++)if(blocked(ax+(bx-ax)*j/n,az+(bz-az)*j/n))return false;
  return true;
 };
 for(let i=0;i<total;i++)walkable[i]=blocked(x(i),z(i))?0:1;
 for(let i=0;i<total;i++)if(walkable[i]){
  const cx=i%width,cz=Math.floor(i/width);
  for(let d=0;d<dirs.length;d++){const [dx,dz]=dirs[d],nx=cx+dx,nz=cz+dz;
   if(inside(nx,nz)){const j=idx(nx,nz);if(walkable[j]&&free(x(i),z(i),x(j),z(j)))links[i]|=1<<d}
  }
 }
 function nearest(p){
  const cx=Math.min(width-1,Math.max(0,Math.round((p.x+extent)/step))),cz=Math.min(width-1,Math.max(0,Math.round((p.z+extent)/step)));
  let best=-1,bestD=Infinity;
  for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
   if(!inside(cx+dx,cz+dz))continue;const i=idx(cx+dx,cz+dz);if(!walkable[i])continue;
   const d=Math.hypot(x(i)-p.x,z(i)-p.z);if(d<bestD&&free(p.x,p.z,x(i),z(i))){best=i;bestD=d}
  }
  return best;
 }
 let goal=-1,builds=0;
 function field(to){
  const g=nearest(to);if(g<0)return false;if(g===goal)return true;
  goal=g;builds++;distance.fill(-1);distance[g]=0;queue[0]=g;let head=0,tail=1;
  while(head<tail){const i=queue[head++],cx=i%width,cz=Math.floor(i/width);
   for(let d=0;d<4;d++)if(links[i]&(1<<d)){const j=idx(cx+dirs[d][0],cz+dirs[d][1]);if(distance[j]===-1){distance[j]=distance[i]+1;queue[tail++]=j}}
  }
  return true;
 }
 function next(from,to){
  if(free(from.x,from.z,to.x,to.z))return{x:to.x,z:to.z};
  if(!field(to))return null;const i=nearest(from);if(i<0||distance[i]<0)return null;
  if(i===goal)return point(i);
  const cx=i%width,cz=Math.floor(i/width);let best=-1,bestDist=distance[i];
  for(let d=0;d<4;d++)if(links[i]&(1<<d)){
   const j=idx(cx+dirs[d][0],cz+dirs[d][1]);if(distance[j]>=0&&distance[j]<bestDist&&free(from.x,from.z,x(j),z(j))){best=j;bestDist=distance[j]}
  }
  return point(best<0?i:best);
 }
 return {next,reachable:(from,to)=>{if(!field(to))return false;const i=nearest(from);return i>=0&&distance[i]>=0},stats:()=>({cells:total,builds})};
}
