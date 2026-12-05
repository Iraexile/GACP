import {openSync,writeFileSync,readFileSync,closeSync,fsyncSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {hostname} from 'node:os';
import {randomUUID} from 'node:crypto';
import {assertSafePath} from './safe-file.js';
import {objectSha256} from './hash.js';
import {GacpError,requireThat} from './errors.js';
export type LockIdentity={repoId:number;taskId:string;attempt:number};
export function lockKey(k:LockIdentity){
 requireThat(Number.isSafeInteger(k.repoId)&&k.repoId>0&&Number.isSafeInteger(k.attempt)&&k.attempt>0&&/^urn:uuid:[0-9a-f-]{36}$/.test(k.taskId),'SCHEMA_INVALID','Invalid lock identity');
 return objectSha256({repoId:k.repoId,taskId:k.taskId,attempt:k.attempt});
}
/** Dedicated user-controlled common machine directory, shared by every local checkout.
 * Never reclaim by timeout/PID probe. Crashed owners require manual review. */
export function acquireProcessLock(root:string,identity:LockIdentity,executionId:string){
 const path=join(root,`${lockKey(identity)}.lock`);assertSafePath(root,path);
 const owner={format:1,identity,execution_id:executionId,pid:process.pid,host:hostname(),process_started_at:new Date(Date.now()-process.uptime()*1000).toISOString(),nonce:randomUUID(),acquired_at:new Date().toISOString()};
 let fd:number;
 try{fd=openSync(path,'wx',0o600);}catch(e){if((e as NodeJS.ErrnoException).code==='EEXIST')throw new GacpError('CONFLICT','Lock held or abandoned; explicit owner review required');throw e;}
 const bytes=JSON.stringify(owner);
 try{writeFileSync(fd,bytes);fsyncSync(fd);}finally{closeSync(fd);}
 let released=false;
 const assertHeld=()=>{requireThat(!released,'CONFLICT','Lock already released');assertSafePath(root,path);requireThat(readFileSync(path,'utf8')===bytes,'INTEGRITY_ERROR','Lock owner changed');};
 return {identity:Object.freeze({...identity}),owner:Object.freeze(owner),assertHeld,release:()=>{assertHeld();unlinkSync(path);released=true;}};
}
export type ProcessLock=ReturnType<typeof acquireProcessLock>;
