import { lstat, realpath } from 'node:fs/promises';
import path from 'node:path';
import { requireThat } from './errors.js';

const reserved=/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i;
export function validWirePath(input:string,glob=false): boolean {
  if(!input||input.startsWith('/')||/[\\:\x00-\x1f<>"|?]/.test(input))return false;
  for(const seg of input.split('/')) {
    if(!seg||seg==='.'||seg==='..'||/[. ]$/.test(seg)||reserved.test(seg))return false;
    if(glob){if(/[\[\]{}!]/.test(seg)||seg.includes('**')&&seg!=='**')return false;}else if(seg.includes('*'))return false;
  }
  return true;
}
export function matchGlob(glob:string,file:string):boolean {
  requireThat(validWirePath(glob,true)&&validWirePath(file),'INVALID_PATH','Invalid glob or file path');
  const g=glob.split('/'),f=file.split('/');
  const memo=new Map<string,boolean>();
  const test=(i:number,j:number):boolean=>{const key=`${i}:${j}`;if(memo.has(key))return memo.get(key)!;
    let out=false;if(i===g.length)out=j===f.length;else if(g[i]==='**')out=test(i+1,j)||(j<f.length&&test(i,j+1));else if(j<f.length){const re=new RegExp('^'+g[i]!.split('*').map(escape).join('.*')+'$','u');out=re.test(f[j]! )&&test(i+1,j+1);}memo.set(key,out);return out;};
  return test(0,0);
}
function escape(s:string):string{return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
export type Scope={project_id:string;operations:string[];paths:string[]};
export function scopeSubset(approval:Scope,policy:Scope):boolean {
  if(approval.project_id!==policy.project_id||!approval.operations.every(x=>policy.operations.includes(x)))return false;
  return approval.paths.every(p=>validWirePath(p,true)&&policy.paths.some(q=>p===q||(!p.includes('*')&&validWirePath(q,true)&&matchGlob(q,p))));
}
export function pathAllowed(file:string,approval:Scope,oldPolicy:Scope,currentPolicy:Scope):boolean {
  requireThat(validWirePath(file),'INVALID_PATH','Invalid wire path');
  return scopeSubset(approval,oldPolicy)&&scopeSubset(approval,currentPolicy)&&[approval,oldPolicy,currentPolicy].every(s=>s.paths.some(p=>matchGlob(p,file)));
}
export async function safeLocalPath(root:string,relative:string):Promise<string> {
  requireThat(validWirePath(relative),'INVALID_PATH','Invalid wire path');
  const base=await realpath(root);let current=base;
  for(const segment of relative.split('/')) { current=path.join(current,segment);try{const st=await lstat(current);requireThat(!st.isSymbolicLink()&&!((st as unknown as {isReparsePoint?:()=>boolean}).isReparsePoint?.()),'INVALID_PATH','Symlink/reparse point rejected');}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}}
  const rel=path.relative(base,current);requireThat(rel!==''&&!rel.startsWith('..')&&!path.isAbsolute(rel),'INVALID_PATH','Escapes repository');return current;
}
