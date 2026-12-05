#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {GithubRead,resolveWorkspace,previewTask} from '../dist/index.js';

const args=process.argv.slice(2);
const arg=name=>{const i=args.indexOf(name);return i<0?undefined:args[i+1]};
try{
  const cwd=arg('--cwd')??process.cwd(),draft=arg('--draft'),expected=Number(arg('--repo-id'));
  if(!draft||!Number.isSafeInteger(expected))throw new Error('Usage: node scripts/e1-preflight.mjs --cwd DIR --draft TASK.json --repo-id ID');
  const api=new GithubRead(),w=await resolveWorkspace(cwd,arg('--remote'),api,{persistBinding:false});
  if(w.repoId!==expected||!w.identityFresh)throw new Error('Target repository identity not freshly verified');
  const repo=await api.repo(w.owner,w.repo),preview=previewTask(w,readFileSync(draft,'utf8'));
  console.log(JSON.stringify({target:repo.full_name,repo_id:w.repoId,private:repo.private,definition_sha256:preview.definition_sha256,task_id:preview.task.id,policy_commit:w.binding.policy_commit,context_commit:w.binding.context_commit,reviewed_anchor:w.binding.reviewed,remote_writes:false,executable:false,approval_required:'Target repository and exact remote write scope must be authorized before E1.2'},null,2));
}catch(e){console.error(JSON.stringify({error:e.message,remote_writes:false}));process.exitCode=1;}
