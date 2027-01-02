// Iron Front: one original fictional Normandy mission, separate from Survival.
// All coordinates belong to the invented procedural game village.
export const MISSION={id:'crossroads',name:'HOLD THE CROSSROADS',brief:'Reach the village crossroads, hold it against the approaching enemy force, then move to the evacuation point.',stages:[
 {id:'approach',title:'Reach the crossroads',point:{x:0,z:-21},radius:3.2},
 {id:'defend',title:'Defend the crossroads',point:{x:0,z:-21},radius:3.2},
 {id:'evacuate',title:'Reach evacuation',point:{x:28,z:-21},radius:3.2}
]};
export const RIVER_MISSION={id:'river-town',name:'THE STONE CROSSING',brief:'Advance through a ruined Norman river town, defend the bridge against scattered infantry and active armour, then cross to the far-bank evacuation square. Enemy tanks are optional targets.',stages:[
 {id:'approach',title:'Reach the bridge',point:{x:0,z:-15},radius:3.2},
 {id:'defend',title:'Defend the bridge',point:{x:0,z:-15},radius:3.2},
 {id:'evacuate',title:'Cross the bridge to evacuation',point:{x:0,z:-44},radius:3.2}
]};
export const MISSIONS={crossroads:MISSION,'river-town':RIVER_MISSION};
export function missionDefinition(id){return MISSIONS[id]||MISSION}
export const DIFFICULTIES={recruit:{name:'Recruit',opponents:8,tempo:1.5,pressure:.65},standard:{name:'Standard',opponents:20,tempo:1,pressure:1},veteran:{name:'Veteran',opponents:20,tempo:.85,pressure:1.2}};
// River Town scales independently of the original Crossroads encounter.
export const RIVER_FORCES={recruit:{infantry:12,tanks:1},standard:{infantry:30,tanks:2},veteran:{infantry:36,tanks:3}};
export function missionForces(difficulty='standard',mission='crossroads'){
  return mission==='river-town'?(RIVER_FORCES[difficulty]||RIVER_FORCES.standard):{infantry:DIFFICULTIES[difficulty]?.opponents||20,tanks:0};
}
export function squadRoster(difficulty='standard',mission='crossroads'){
  const count=missionForces(difficulty,mission).infantry;
  if(mission==='river-town'){
    const roles=Array(count).fill('infantry');
    for(const [i,role] of [[3,'mg42'],[7,'mortar'],[11,'launcher'],[15,'mg42'],[19,'mortar'],[23,'launcher'],[27,'mg42'],[31,'mortar'],[35,'mg42']])if(i<count)roles[i]=role;
    return roles;
  }
  const specialists=count===8?['mortar','launcher','mg42']:['mortar','launcher','mg42','mortar','mg42'];
  return [...Array(count-specialists.length).fill('infantry'),...specialists];
}
export const CAMPAIGN_SAVE='iron-front-campaign-v1';
export function createCampaign(difficulty='standard',mission='crossroads'){
 if(!Object.hasOwn(DIFFICULTIES,difficulty))difficulty='standard';
 return {difficulty,mission:missionDefinition(mission).id,stage:0,pending:0,spawnWait:0,spawned:0,group:0,groupLimit:0,squadReady:false,pressureWait:0,armourFireWait:0,outcome:null};
}
export function missionObjective(c){const m=missionDefinition(c.mission);return m.stages[c.stage]||m.stages[2]}
export function objectiveDistance(c,position){const {point}=missionObjective(c);return Math.hypot(point.x-position.x,point.z-position.z)}
// Game-loop-only state transition. A failed spawn never consumes an opponent.
export function stepCampaign(c,dt,position,alive,spawn){
 if(!c||c.outcome)return null;
 if(c.stage===0&&objectiveDistance(c,position)<=missionObjective(c).radius){
  c.stage=1;c.pending=missionForces(c.difficulty,c.mission).infantry;c.group=1;c.groupLimit=c.pending;c.spawnWait=.05;return 'contact';
 }
 if(c.stage===1){
  if(c.pending>0){
   c.spawnWait-=dt;
   if(c.spawnWait<=0){
    // Bounded staging batches; the whole group activates together.
    for(let i=0;i<4&&c.pending>0;i++){
     if(!spawn(c.spawned)){c.spawnWait=.35;return null}
     c.pending--;c.spawned++;
    }
    c.spawnWait=.04;
    if(c.pending===0){c.squadReady=true;return 'squadReady'}
   }
   return null;
  }
  if(alive===0){c.stage=2;return 'clear';}
 }
 if(c.stage===2&&objectiveDistance(c,position)<=missionObjective(c).radius){c.outcome='victory';return 'victory'}
 return null;
}
const emptyResults=()=>({completed:0,defeated:0,best:{},last:null});
export function loadCampaignResults(storage,mission='crossroads'){
 try{
  storage??=globalThis.localStorage;
  const r=JSON.parse(storage.getItem(mission==='river-town'?CAMPAIGN_SAVE+'-river-town':CAMPAIGN_SAVE)||'{}'),out=emptyResults();
  for(const n of ['completed','defeated'])out[n]=Number.isFinite(r[n])?Math.max(0,Math.floor(r[n])):0;
  for(const d of Object.keys(DIFFICULTIES))if(Number.isFinite(r.best?.[d])&&r.best[d]>=0)out.best[d]=r.best[d];
  if(r.last&&['victory','defeat'].includes(r.last.outcome)&&Object.hasOwn(DIFFICULTIES,r.last.difficulty)&&Number.isFinite(r.last.seconds)&&r.last.seconds>=0&&Number.isFinite(r.last.kills)&&r.last.kills>=0)out.last={outcome:r.last.outcome,difficulty:r.last.difficulty,seconds:r.last.seconds,kills:r.last.kills};
  return out;
 }catch(_){return emptyResults()}
}
export function saveCampaignResult(results,run,outcome,seconds,kills,storage){
 if(run.recorded||!['victory','defeat'].includes(outcome))return false;
 run.recorded=true;run.outcome=outcome;const d=run.difficulty;
 seconds=Math.max(0,Math.floor(seconds));kills=Math.max(0,Math.floor(kills));
 if(outcome==='victory'){results.completed++;if(results.best[d]===undefined||seconds<results.best[d])results.best[d]=seconds;}
 else results.defeated++;
 results.last={outcome,difficulty:d,seconds,kills};
 try{(storage??globalThis.localStorage).setItem(run.mission==='river-town'?CAMPAIGN_SAVE+'-river-town':CAMPAIGN_SAVE,JSON.stringify(results))}catch(_){}
 return true;
}
export function durationLabel(seconds){return Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')}
