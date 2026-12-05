import {randomUUID} from 'node:crypto';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {GacpError,requireThat} from './errors.js';
import {parseJsonObject,validateObject} from './parse.js';
import {definitionHash,objectSha256,sha256} from './hash.js';
import {safeWriteNew,assertSafePath} from './safe-file.js';
import {privatePath,type Workspace} from './workspace.js';
import {validWirePath} from './path.js';
import type {GithubRead,GithubIssue,GithubComment} from './github-read.js';

type Obj=Record<string,any>;
export type PublishApi=Pick<GithubRead,'auth'|'issues'|'issue'|'ref'|'commitParents'|'fixedBlob'|'comments'>&{
  createIssue:(owner:string,repo:string,title:string,body:string)=>Promise<any>;
  updateIssue:(owner:string,repo:string,number:number,body:string)=>Promise<any>;
  createRef:(owner:string,repo:string,ref:string,sha:string)=>Promise<any>;
  putNewFile:(owner:string,repo:string,path:string,branch:string,content:Uint8Array)=>Promise<any>;
  addComment:(owner:string,repo:string,issue:number,body:string)=>Promise<any>;
};
type Journal={format:2;stage:number;host:'github.com';repo_id:number;remote_url:string;worktree_key:string;task_id:string;project_id:string;definition_sha256:string;operation_id:string;event_id:string;event_operation_id:string;event_created_at:string|null;actor:string;policy_commit:string;context_commit:string;draft_digest:string;payload_digest:string;issue_number?:number;issue_node_id?:string;issue_url?:string;branch?:string;archive_commit?:string;comment_id?:number};
type Scan={journal:Journal|null;issue:GithubIssue|null;finalTask:Obj|null;finalBody:string|null;branch:string;branchTip:string|null;archiveCommit:string|null;comment:GithubComment|null;event:Obj|null;eventBody:string|null};
const uuid=()=>`urn:uuid:${randomUUID()}`;
const marker=(operationId:string)=>`<!-- gacp:publish:${operationId} -->`;
const eventMarker=(operationId:string)=>`<!-- gacp:publication:${operationId} -->`;
const proposal=(task:Obj)=>`<!-- gacp:task -->\n\n\`\`\`json\n${JSON.stringify(task,null,2)}\n\`\`\`\n`;
const eventComment=(event:Obj,operationId:string)=>`${eventMarker(operationId)}\n\n<!-- gacp:event -->\n\n\`\`\`json\n${JSON.stringify(event,null,2)}\n\`\`\``;
const journalDir=(w:Workspace,taskId:string)=>join(w.localDir,'outbox',taskId.slice(9));
const stageFile=(w:Workspace,taskId:string,stage:number)=>join(journalDir(w,taskId),`${String(stage).padStart(2,'0')}.json`);
const intentFile=(w:Workspace,taskId:string,name:'issue'|'ref'|'archive'|'comment')=>join(journalDir(w,taskId),`${name}.intent`);
const archiveBranch=(taskId:string)=>`gacp/definitions/${taskId.slice(9)}`;
const archivePath=(taskId:string,h:string)=>`.gacp/definitions/${taskId.slice(9)}/${h}.json`;

function markIntent(w:Workspace,taskId:string,name:'issue'|'ref'|'archive'|'comment'){
  const file=intentFile(w,taskId,name);assertSafePath(w.commonDir,file);
  if(existsSync(file))throw new GacpError('EVIDENCE_UNAVAILABLE',`${name} response uncertain; remote object not found. Manual reconciliation required`);
  safeWriteNew(w.commonDir,file,JSON.stringify({task_id:taskId,operation:name,started_at:new Date().toISOString()}));
}
function readJournal(w:Workspace,taskId:string):Journal|null{
  const dir=journalDir(w,taskId);assertSafePath(w.commonDir,dir);
  if(!existsSync(dir))return null;
  const names=readdirSync(dir).filter(n=>/^0[0-5]\.json$/.test(n)).sort();
  if(!names.length)return null;
  for(let i=0;i<names.length;i++)requireThat(names[i]===`${String(i).padStart(2,'0')}.json`,'INTEGRITY_ERROR','Outbox stage gap');
  let latest:Journal|null=null,immutable:string|null=null;
  for(const name of names){
    const file=join(dir,name);assertSafePath(w.commonDir,file);
    let x:Journal;try{x=JSON.parse(readFileSync(file,'utf8')) as Journal;}catch{throw new GacpError('INTEGRITY_ERROR','Outbox stage corrupt');}
    requireThat(x.format===2&&x.stage===Number(name.slice(0,2)),'INTEGRITY_ERROR','Outbox format or stage mismatch');
    const identity=JSON.stringify([x.host,x.repo_id,x.remote_url,x.worktree_key,x.task_id,x.project_id,x.definition_sha256,x.operation_id,x.event_id,x.event_operation_id,x.actor,x.policy_commit,x.context_commit,x.draft_digest,x.payload_digest]);
    requireThat(!immutable||identity===immutable,'INTEGRITY_ERROR','Outbox immutable identity changed between stages');
    immutable=identity;latest=x;
  }
  requireThat(latest?.task_id===taskId&&latest.repo_id===w.repoId&&latest.project_id===`github:${w.repoId}`&&latest.host==='github.com'&&latest.remote_url===w.remoteUrl&&latest.worktree_key===w.worktreeKey,'INTEGRITY_ERROR','Outbox workspace identity mismatch');
  return latest;
}
function save(w:Workspace,x:Journal){safeWriteNew(w.commonDir,stageFile(w,x.task_id,x.stage),JSON.stringify(x));return x;}
function expectedLinks(w:Workspace,j:Journal,commit:string,path:string){
  const fixed=`https://github.com/${w.owner}/${w.repo}/blob/`;
  return [
    {relation:'gacp.definition',project_id:j.project_id,target:`${fixed}${commit}/${path}`},
    {relation:'gacp.policy',project_id:j.project_id,target:`${fixed}${j.policy_commit}/.gacp/project.json`},
    {relation:'gacp.context',project_id:j.project_id,target:`${fixed}${j.context_commit}/.gacp/context.md`}
  ];
}
function makeEvent(w:Workspace,j:Journal,commit:string,path:string,createdAt:string,eventId=j.event_id,eventOperationId=j.event_operation_id):Obj{
  const event={protocol:'gacp/v1',schema_version:'1.0.0',kind:'event',id:eventId,project_id:j.project_id,created_at:createdAt,source_agent:'gacp-cli',actor:j.actor,links:expectedLinks(w,j,commit,path),event_type:'task.created',task_id:j.task_id,operation_id:eventOperationId,previous_event_id:null,revision:0,attempt:0,from_state:null,to_state:'proposed',payload:{task:{project_id:j.project_id,id:j.task_id}},definition_sha256:j.definition_sha256,approval_id:null};
  validateObject(event);return event;
}
function parseEventComment(body:string,operationId:string):Obj{
  requireThat(body.startsWith(`${eventMarker(operationId)}\n\n<!-- gacp:event -->\n\n`),'INTEGRITY_ERROR','Publication marker or event block missing');
  const blocks=[...body.matchAll(/<!-- gacp:event -->\s*```json\r?\n([\s\S]*?)\r?\n```/g)];
  requireThat(blocks.length===1&&body.split('<!-- gacp:event -->').length===2,'INTEGRITY_ERROR','Ambiguous event comment');
  const parsed=parseJsonObject(blocks[0]![1]!);
  if(!parsed.ok)throw new GacpError(parsed.error.code,parsed.error.message);
  requireThat(parsed.value.kind==='event','INTEGRITY_ERROR','Publication comment is not an event');
  return parsed.value;
}

export function createTaskDraft(w:Workspace,opts:{actor:string;title:string;description:string;acceptance:string[];relatedFiles:string[];priority?:'P0'|'P1'|'P2'|'P3'}){
  requireThat(/^github:user:[1-9][0-9]*$/.test(opts.actor),'SCHEMA_INVALID','GitHub actor required');
  requireThat(opts.title.trim().length>0&&opts.description.trim().length>0&&opts.acceptance.length>0,'SCHEMA_INVALID','Title, description and acceptance are required');
  for(const path of opts.relatedFiles)requireThat(validWirePath(path)&&!privatePath(path),'INVALID_PATH',`Related file is outside allowed publication paths: ${path}`);
  const task={protocol:'gacp/v1',schema_version:'1.0.0',kind:'task',id:uuid(),project_id:`github:${w.repoId}`,created_at:new Date().toISOString(),source_agent:'gacp-cli',actor:opts.actor,links:[],issue_url:null,issue_node_id:null,title:opts.title,description:opts.description,priority:opts.priority??'P2',acceptance:opts.acceptance,related_files:opts.relatedFiles,dependencies:[],definition_sha256:'0'.repeat(64),operation_id:uuid()};
  validateObject(task);task.definition_sha256=definitionHash(task);
  const path=join(w.localDir,'outbox','drafts',`${task.id.slice(9)}.json`);
  safeWriteNew(w.commonDir,path,JSON.stringify(task,null,2)+'\n');
  return {path,task_id:task.id,definition_sha256:task.definition_sha256,repo_id:w.repoId,remote_writes:false,proposed_only:true};
}
export function previewTask(w:Workspace,input:string){
  const parsed=parseJsonObject(input);if(!parsed.ok)throw new GacpError(parsed.error.code,parsed.error.message);
  const task=parsed.value as Obj;
  requireThat(task.kind==='task'&&task.project_id===`github:${w.repoId}`&&task.issue_url===null&&task.issue_node_id===null,'INTEGRITY_ERROR','Expected unpublished task for selected repository');
  for(const path of task.related_files as string[])requireThat(validWirePath(path)&&!privatePath(path),'INVALID_PATH',`Related file is outside allowed publication paths: ${path}`);
  const h=definitionHash(task);requireThat(task.definition_sha256==='0'.repeat(64)||task.definition_sha256===h,'INTEGRITY_ERROR','Draft definition hash differs from canonical hash');
  return {repo_id:w.repoId,repository:`${w.owner}/${w.repo}`,task:{...task,definition_sha256:h},definition_sha256:h,related_files:task.related_files,proposed_only:true,remote_writes:false,privacy_review_required:true};
}
function prepare(w:Workspace,input:string){
  requireThat(w.identityFresh&&w.binding.reviewed&&!!w.binding.policy_commit&&!!w.binding.context_commit,'APPROVAL_INVALID','Fresh repository identity and reviewed policy/context anchors required');
  const preview=previewTask(w,input),draft=preview.task as Obj;
  return {draft,h:preview.definition_sha256,taskId:String(draft.id),digest:sha256(Buffer.from(input,'utf8')),payloadDigest:objectSha256(draft),operationId:String(draft.operation_id)};
}
function initialJournal(w:Workspace,p:ReturnType<typeof prepare>,actorId:number,remoteEvent?:Obj):Journal{
  return {format:2,stage:0,host:'github.com',repo_id:w.repoId,remote_url:w.remoteUrl,worktree_key:w.worktreeKey,task_id:p.taskId,project_id:`github:${w.repoId}`,definition_sha256:p.h,operation_id:p.operationId,event_id:String(remoteEvent?.id??uuid()),event_operation_id:String(remoteEvent?.operation_id??uuid()),event_created_at:null,actor:`github:user:${actorId}`,policy_commit:w.binding.policy_commit!,context_commit:w.binding.context_commit!,draft_digest:p.digest,payload_digest:p.payloadDigest};
}
function assertJournal(w:Workspace,p:ReturnType<typeof prepare>,j:Journal,actorId:number){
  requireThat(j.operation_id===p.operationId&&j.definition_sha256===p.h&&j.draft_digest===p.digest&&j.payload_digest===p.payloadDigest&&j.actor===`github:user:${actorId}`,'CONFLICT','Task payload or author differs from outbox');
  requireThat(j.policy_commit===w.binding.policy_commit&&j.context_commit===w.binding.context_commit,'CONFLICT','Reviewed policy/Context anchor changed during publication');
}

export async function reconcilePublication(w:Workspace,input:string,api:PublishApi):Promise<Scan>{
  const p=prepare(w,input),auth=await api.auth();
  requireThat(auth.verified&&typeof auth.id==='number'&&p.draft.actor===`github:user:${auth.id}`,'APPROVAL_INVALID','Authenticated GitHub author differs from task actor');
  const j=readJournal(w,p.taskId);if(j)assertJournal(w,p,j,auth.id);
  const branch=archiveBranch(p.taskId),path=archivePath(p.taskId,p.h);
  const listed=await api.issues(w.owner,w.repo);
  requireThat(!listed.partial,'EVIDENCE_UNAVAILABLE','Issue listing partial; publication identity cannot be reconciled');
  for(const candidate of listed.items){
    const body=candidate.body??'';
    if((body.includes(p.taskId)||body.includes(p.operationId))&&!body.includes(marker(p.operationId)))
      throw new GacpError('CONFLICT',`Task or operation identity collision in Issue #${candidate.number}; manual reconciliation required`);
  }
  const found=listed.items.filter(i=>(i.body??'').includes(marker(p.operationId)));
  requireThat(found.length<=1,'CONFLICT','Multiple Issues carry the same publication operation');
  const listedIssue=found[0];
  if(!listedIssue){
    requireThat(!j||j.stage<1,'INTEGRITY_ERROR','Recorded Issue deleted or missing from complete listing');
    const orphanRef=await api.ref(w.owner,w.repo,branch);
    requireThat(!orphanRef,'CONFLICT','Definition archive ref exists without a uniquely identified Issue; manual reconciliation required');
    return {journal:j,issue:null,finalTask:null,finalBody:null,branch,branchTip:null,archiveCommit:null,comment:null,event:null,eventBody:null};
  }
  const issue=await api.issue(w.owner,w.repo,listedIssue.number);
  requireThat(issue.number===listedIssue.number&&issue.node_id===listedIssue.node_id&&issue.html_url===listedIssue.html_url&&issue.title===p.draft.title&&issue.user.id===auth.id,'INTEGRITY_ERROR','Issue identity or actual author changed');
  requireThat(issue.html_url===`https://github.com/${w.owner}/${w.repo}/issues/${issue.number}`,'INTEGRITY_ERROR','Issue URL repository identity mismatch');
  if(j&&j.stage>=1)requireThat(j.issue_number===issue.number&&j.issue_node_id===issue.node_id&&j.issue_url===issue.html_url,'INTEGRITY_ERROR','Outbox Issue receipt differs from remote');
  const finalTask={...p.draft,issue_node_id:issue.node_id,issue_url:issue.html_url};validateObject(finalTask);
  requireThat(definitionHash(finalTask)===p.h,'INTEGRITY_ERROR','Issue identity changed definition hash');
  const initialBody=`${proposal(p.draft)}\n${marker(p.operationId)}`,finalBody=`${proposal(finalTask)}\n${marker(p.operationId)}`;
  requireThat(issue.body===initialBody||issue.body===finalBody,'INTEGRITY_ERROR','Issue definition or publication marker changed');
  if(j&&j.stage>=2)requireThat(issue.body===finalBody,'INTEGRITY_ERROR','Final Issue body edited or reverted');
  const branchTip=await api.ref(w.owner,w.repo,branch);
  if(j&&j.stage>=3)requireThat(!!branchTip,'INTEGRITY_ERROR','Recorded archive branch deleted');
  let archiveCommit:string|null=null;
  if(branchTip){
    requireThat(/^[0-9a-f]{40}$/.test(branchTip),'INTEGRITY_ERROR','Archive branch tip malformed');
    if(branchTip!==w.binding.context_commit){
      const parents=await api.commitParents(w.owner,w.repo,branchTip);
      requireThat(parents.length===1&&parents[0]===w.binding.context_commit,'INTEGRITY_ERROR','Definition archive commit does not descend directly from reviewed Context');
      const blob=await api.fixedBlob(w.owner,w.repo,branchTip,path);
      requireThat(blob.mode==='100644'&&blob.bytes.equals(Buffer.from(JSON.stringify(finalTask))),'INTEGRITY_ERROR','Definition archive raw bytes or mode changed');
      archiveCommit=branchTip;
    }
  }
  if(j&&j.stage>=4)requireThat(archiveCommit===j.archive_commit,'INTEGRITY_ERROR','Recorded fixed archive missing or branch moved');
  const comments=await api.comments(w.owner,w.repo,issue.number);
  requireThat(!comments.partial,'EVIDENCE_UNAVAILABLE','Comment listing partial; event cannot be reconciled');
  const matches=comments.items.filter(c=>c.body.includes(eventMarker(p.operationId)));
  requireThat(matches.length<=1,'CONFLICT','Multiple comments carry the same publication operation');
  const comment=matches[0]??null;
  let event:Obj|null=null,eventBody:string|null=null;
  if(comment){
    requireThat(!!archiveCommit&&issue.body===finalBody,'INTEGRITY_ERROR','Event exists without final Issue and fixed archive');
    event=parseEventComment(comment.body,p.operationId);
    const expected=makeEvent(w,j??initialJournal(w,p,auth.id,event),archiveCommit,path,issue.created_at,String(event.id),String(event.operation_id));
    eventBody=eventComment(expected,p.operationId);
    requireThat(comment.body===eventBody&&objectSha256(event)===objectSha256(expected),'INTEGRITY_ERROR','Published event content changed');
    requireThat(comment.user.id===auth.id&&comment.html_url===`${issue.html_url}#issuecomment-${comment.id}`,'INTEGRITY_ERROR','Event actual author or URL changed');
    requireThat(comment.updated_at===comment.created_at,'INTEGRITY_ERROR','Published event comment was edited');
    if(j&&j.stage>=1)requireThat(j.event_id===event.id&&j.event_operation_id===event.operation_id,'INTEGRITY_ERROR','Outbox event identity differs from remote');
  }
  if(j&&j.stage>=5)requireThat(!!comment&&comment.id===j.comment_id,'INTEGRITY_ERROR','Recorded task.created event deleted or replaced');
  if(!j&&issue&&(!archiveCommit||!comment))throw new GacpError('EVIDENCE_UNAVAILABLE','Remote publication is incomplete without local Journal; manual anchor review required');
  return {journal:j,issue,finalTask,finalBody,branch,branchTip,archiveCommit,comment,event,eventBody};
}

export async function publishTask(w:Workspace,input:string,api:PublishApi,confirmation:{repoId:number;definitionSha256:string}){
  const p=prepare(w,input);
  requireThat(confirmation.repoId===w.repoId&&confirmation.definitionSha256===p.h,'APPROVAL_INVALID','Explicit repository/hash confirmation mismatch');
  const auth=await api.auth();requireThat(auth.verified&&typeof auth.id==='number'&&p.draft.actor===`github:user:${auth.id}`,'APPROVAL_INVALID','Authenticated GitHub author differs from task actor');
  let scan=await reconcilePublication(w,input,api);
  let j=scan.journal??save(w,initialJournal(w,p,auth.id,scan.event??undefined));
  if(j.stage<1){
    if(!scan.issue){markIntent(w,p.taskId,'issue');await api.createIssue(w.owner,w.repo,p.draft.title,`${proposal(p.draft)}\n${marker(p.operationId)}`);scan=await reconcilePublication(w,input,api);}
    requireThat(!!scan.issue,'EVIDENCE_UNAVAILABLE','Issue creation not uniquely confirmed');
    j=save(w,{...j,stage:1,issue_number:scan.issue.number,issue_node_id:scan.issue.node_id,issue_url:scan.issue.html_url,event_created_at:scan.issue.created_at});
  }
  if(j.stage<2){
    if(scan.issue?.body!==scan.finalBody){await api.updateIssue(w.owner,w.repo,j.issue_number!,scan.finalBody!);scan=await reconcilePublication(w,input,api);}
    requireThat(scan.issue?.body===scan.finalBody,'EVIDENCE_UNAVAILABLE','Final Issue body not confirmed');
    j=save(w,{...j,stage:2});
  }
  if(j.stage<3){
    if(!scan.branchTip){markIntent(w,p.taskId,'ref');await api.createRef(w.owner,w.repo,`refs/heads/${scan.branch}`,j.context_commit);scan=await reconcilePublication(w,input,api);}
    requireThat(!!scan.branchTip,'EVIDENCE_UNAVAILABLE','Definition branch not confirmed');
    j=save(w,{...j,stage:3,branch:scan.branch});
  }
  if(j.stage<4){
    if(!scan.archiveCommit){markIntent(w,p.taskId,'archive');await api.putNewFile(w.owner,w.repo,archivePath(p.taskId,p.h),scan.branch,Buffer.from(JSON.stringify(scan.finalTask)));scan=await reconcilePublication(w,input,api);}
    requireThat(!!scan.archiveCommit,'EVIDENCE_UNAVAILABLE','Fixed definition archive not confirmed');
    j=save(w,{...j,stage:4,archive_commit:scan.archiveCommit});
  }
  if(j.stage<5){
    if(!scan.comment){
      const event=makeEvent(w,j,scan.archiveCommit!,archivePath(p.taskId,p.h),j.event_created_at!);
      markIntent(w,p.taskId,'comment');await api.addComment(w.owner,w.repo,j.issue_number!,eventComment(event,p.operationId));scan=await reconcilePublication(w,input,api);
    }
    requireThat(!!scan.comment,'EVIDENCE_UNAVAILABLE','task.created comment not confirmed');
    j=save(w,{...j,stage:5,comment_id:scan.comment.id});
  }
  scan=await reconcilePublication(w,input,api);
  requireThat(!!scan.issue&&!!scan.archiveCommit&&!!scan.comment&&scan.comment.id===j.comment_id,'INTEGRITY_ERROR','Completed publication did not revalidate');
  return {task_id:p.taskId,issue_url:scan.issue.html_url,definition_sha256:p.h,archive_commit:scan.archiveCommit,comment_id:scan.comment.id,state:'proposed',executable:false,operation_id:p.operationId};
}
