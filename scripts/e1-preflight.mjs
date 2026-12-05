#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {GithubRead,resolveWorkspace,previewTask,parseJsonObject,parseContextBlob} from '../dist/index.js';

const args=process.argv.slice(2);
const arg=name=>{const i=args.indexOf(name);return i<0?undefined:args[i+1]};
try{
  const cwd=arg('--cwd')??process.cwd(),draft=arg('--draft'),expected=Number(arg('--repo-id')),actorId=Number(arg('--actor-id')),repository=arg('--repository');
  if(!draft||!Number.isSafeInteger(expected)||!Number.isSafeInteger(actorId)||!repository)throw new Error('Usage: node scripts/e1-preflight.mjs --cwd DIR --draft TASK.json --repo-id ID --repository owner/repo --actor-id ID');
  const api=new GithubRead(),w=await resolveWorkspace(cwd,arg('--remote'),api,{persistBinding:false});
  if(w.repoId!==expected||!w.identityFresh)throw new Error('Target repository identity not freshly verified');
  const [repo,auth]=await Promise.all([api.repo(w.owner,w.repo),api.auth()]);
  if(repo.id!==expected||repo.full_name!==repository||repo.private!==true||repo.default_branch!=='main')throw new Error('Target repository identity, private visibility or expected branch mismatch');
  if(!auth.verified||auth.id!==actorId||auth.login!==repo.full_name.split('/')[0])throw new Error('Authenticated GitHub actor mismatch');
  if(!w.binding.reviewed||!w.binding.policy_commit||!w.binding.context_commit)throw new Error('Fixed policy and Context must be reviewed before publication');
  const [policyBlob,contextBlob]=await Promise.all([api.fixedBlob(w.owner,w.repo,w.binding.policy_commit,'.gacp/project.json'),api.fixedBlob(w.owner,w.repo,w.binding.context_commit,'.gacp/context.md')]);
  if(policyBlob.mode!=='100644'||contextBlob.mode!=='100644')throw new Error('Fixed policy or Context is not a regular nonexecutable blob');
  const policy=parseJsonObject(policyBlob.bytes.toString('utf8'));
  if(!policy.ok)throw new Error('Fixed policy JSON invalid');
  const context=parseContextBlob(contextBlob.bytes),projectId=`github:${expected}`,url=`https://github.com/${repository}`;
  if(policy.value.kind!=='project'||policy.value.project_id!==projectId||policy.value.repository!==url||context.kind!=='context'||context.project_id!==projectId||context.repository!==url||context.policy_ref!==w.binding.policy_commit)throw new Error('Fixed policy/Context identity or anchor mismatch');
  const preview=previewTask(w,readFileSync(draft,'utf8'));
  if(preview.task.actor!==`github:user:${actorId}`||preview.task.project_id!==projectId)throw new Error('Draft actor or project identity mismatch');
  console.log(JSON.stringify({target:repo.full_name,repo_id:w.repoId,private:repo.private,authenticated_actor:{login:auth.login,id:auth.id},definition_sha256:preview.definition_sha256,task_id:preview.task.id,policy_commit:w.binding.policy_commit,context_commit:w.binding.context_commit,reviewed_anchor:true,remote_writes:false,executable:false,allowed_remote_operations:['one Issue','one fixed definition archive','one task.created comment']},null,2));
}catch(e){console.error(JSON.stringify({error:e.message,remote_writes:false}));process.exitCode=1;}
