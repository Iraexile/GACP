import { requireThat, type ErrorCode } from './errors.js';
import { validateObject } from './parse.js';
import { objectSha256 } from './hash.js';
type Obj=Record<string,any>;
export type TaskState='proposed'|'ready'|'claimed'|'running'|'blocked'|'verifying'|'done'|'failed'|'cancelled';
export type Replay={project_id:string;task_id:string;definition_sha256:string;approval_id:string|null;approval_sha256:string|null;state:TaskState;attempt:number;revision:number;head:string;selected:string[];discarded:string[];conflict?:string;errors:{id:string;code:ErrorCode;message:string}[];audit:{id:string;code:ErrorCode;message:string}[]};
const transitions:Record<string,{from:TaskState[];to:TaskState}>= {
 'task.approved':{from:['proposed'],to:'ready'},'task.claimed':{from:['ready'],to:'claimed'},'task.started':{from:['claimed'],to:'running'},'task.blocked':{from:['ready','claimed','running'],to:'blocked'},'result.published':{from:['running'],to:'verifying'},'task.failed':{from:['running'],to:'failed'},'verification.passed':{from:['verifying'],to:'done'},'verification.failed':{from:['verifying'],to:'failed'},'task.reapproved':{from:['blocked','failed','done'],to:'ready'},'task.cancelled':{from:['proposed','ready','claimed','running','blocked','verifying','failed'],to:'cancelled'}
};
const observations=new Set(['decision.updated','claim.conflict','sync.failed','conflict.resolved']);
export type ReplayEvidence={trustedActor:(event:Obj)=>boolean;verifyAuthorizationEvent:(event:Obj)=>boolean;validApproval:(event:Obj)=>boolean;validClaim:(event:Obj)=>boolean;validResult:(event:Obj)=>boolean;validResolution:(event:Obj)=>boolean;commentId:(event:Obj)=>number};
const independentlyAuthorized=new Set(['task.created','task.approved','task.reapproved','task.cancelled','verification.passed','verification.failed','conflict.resolved']);
export function replayTask(raw:unknown[],evidence:ReplayEvidence):Replay {
 const errors:Replay['errors']=[],audit:Replay['audit']=[],byId=new Map<string,Obj>(),operations=new Map<string,string>();
 const events:Obj[]=[],parsed:Obj[]=[];
 for(const item of raw){try{const e=validateObject(item);requireThat(e.kind==='event','SCHEMA_INVALID','Not event');if(!evidence.trustedActor(e)){audit.push({id:String(e.id),code:'APPROVAL_INVALID',message:'Untrusted event author'});continue;}if(independentlyAuthorized.has(String(e.event_type))&&!evidence.verifyAuthorizationEvent(e)){audit.push({id:String(e.id),code:'APPROVAL_INVALID',message:'Independent authorization source or actor invalid'});continue;}const check=e.event_type==='task.approved'||e.event_type==='task.reapproved'?evidence.validApproval:e.event_type==='task.claimed'?evidence.validClaim:e.event_type==='result.published'?evidence.validResult:e.event_type==='conflict.resolved'?evidence.validResolution:undefined;if(check&&!check(e)){audit.push({id:String(e.id),code:'APPROVAL_INVALID',message:'Event evidence invalid'});continue;}parsed.push(e);const body=JSON.stringify(e);const prev=byId.get(e.id as string);requireThat(!prev||JSON.stringify(prev)===body,'INTEGRITY_ERROR','Same event ID differs');const key=`${e.project_id}:${e.operation_id}`,old=operations.get(key);requireThat(!old||old===body,'INTEGRITY_ERROR','Operation payload differs');if(prev||old)continue;operations.set(key,body);byId.set(e.id as string,e);events.push(e);}catch(err){const x=err as {code?:ErrorCode;message:string};let trusted=false;try{trusted=!!evidence.trustedActor(item as Obj);}catch{}(trusted?errors:audit).push({id:String((item as Obj)?.id??'unknown'),code:x.code??'INTEGRITY_ERROR',message:x.message});}}
 events.sort((a,b)=>evidence.commentId(a)-evidence.commentId(b));
 const roots=events.filter(e=>e.event_type==='task.created');requireThat(roots.length===1,'INTEGRITY_ERROR','Exactly one task.created required');const root=roots[0]!;
 for(const e of parsed)if(e.task_id===root.task_id&&e.project_id===root.project_id&&e.definition_sha256!==root.definition_sha256)errors.push({id:e.id,code:'INTEGRITY_ERROR',message:'Event definition hash differs from task.created'});
 const all=events.filter(e=>e.task_id===root.task_id&&e.project_id===root.project_id&&e.definition_sha256===root.definition_sha256);
 let head=root,state:TaskState='proposed',attempt=0,revision=0,approval_id:string|null=null,approval_sha256:string|null=null;const selected=[root.id as string],discarded:string[]=[];
 const identity=()=>({project_id:String(root.project_id),task_id:String(root.task_id),definition_sha256:String(root.definition_sha256),approval_id,approval_sha256,audit});
 for(let step=0;step<all.length;step++){
  const successors=all.filter(e=>e.previous_event_id===head.id&&e.event_type!=='task.created'&&!observations.has(e.event_type)&&e.revision===revision+1&&e.from_state===state&&e.to_state===transitions[e.event_type]?.to&&transitions[e.event_type]?.from.includes(state)&& (e.event_type==='task.approved'?e.attempt===1:e.event_type==='task.reapproved'?e.attempt===attempt+1:e.attempt===attempt) && (['task.approved','task.reapproved'].includes(e.event_type)||(e.event_type==='task.cancelled'&&state==='proposed')||e.approval_id===approval_id) && (!['task.approved','task.reapproved'].includes(e.event_type)||evidence.validApproval(e)) && (e.event_type!=='task.claimed'||evidence.validClaim(e)) && (e.event_type!=='result.published'||evidence.validResult(e)) );
  if(!successors.length)break;
  let chosen=successors[0]!;
  if(successors.length>1){
   const ids=successors.map(e=>e.id).sort();
   const decisions=all.filter(e=>{if(e.event_type!=='conflict.resolved'||e.previous_event_id!==head.id||e.revision!==revision||e.attempt!==attempt||e.from_state!==state||e.to_state!==state||e.approval_id!==approval_id||!evidence.validResolution(e)||!Array.isArray(e.payload?.candidates))return false;
    const seen=successors.filter(s=>evidence.commentId(s)<evidence.commentId(e)).map(s=>s.id).sort();
    return seen.length>=2&&JSON.stringify([...e.payload.candidates].sort())===JSON.stringify(seen)&&seen.includes(e.payload.selected_event_id);
   }).sort((a,b)=>evidence.commentId(a)-evidence.commentId(b));
   if(!decisions.length)return {...identity(),state,attempt,revision,head:head.id,selected,discarded,conflict:head.id,errors};
   const first=decisions[0]!;const complete=decisions.some(d=>d.payload.selected_event_id===first.payload.selected_event_id&&ids.every(id=>d.payload.candidates.includes(id)));
   if(!complete)return {...identity(),state,attempt,revision,head:head.id,selected,discarded,conflict:head.id,errors};
   chosen=successors.find(e=>e.id===first.payload.selected_event_id)!;
   discarded.push(...successors.filter(e=>e!==chosen).map(e=>e.id));
  }
  head=chosen;state=chosen.to_state;attempt=chosen.attempt;revision=chosen.revision;if(['task.approved','task.reapproved'].includes(chosen.event_type)){approval_id=chosen.approval_id;approval_sha256=objectSha256(chosen.payload.approval);}selected.push(chosen.id);
 }
 const ignored=new Set(discarded);let changed=true;while(changed){changed=false;for(const e of all)if(e.previous_event_id&&ignored.has(e.previous_event_id)&&!ignored.has(e.id)){ignored.add(e.id);changed=true;}}
 for(const e of all)if(e.event_type!=='task.created'&&!observations.has(e.event_type)&&!selected.includes(e.id)&&!ignored.has(e.id))errors.push({id:e.id,code:'INTEGRITY_ERROR',message:'Unlinked or invalid state event'});
 return {...identity(),state,attempt,revision,head:head.id,selected,discarded,errors};
}
