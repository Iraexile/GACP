import {existsSync,readFileSync,openSync,writeFileSync,fsyncSync,closeSync} from 'node:fs';
import {join} from 'node:path';
import {assertSafePath} from './safe-file.js';
import {objectSha256} from './hash.js';
import type {Candidate,RefEvidence,SimulationTransport} from './claim-coordination.js';
/** Local filesystem fixture transport, not GitHub evidence. */
export class FileSimulationTransport implements SimulationTransport{
 readonly kind='simulation' as const;
 constructor(readonly root:string){}
 private path(repoId:number,ref:string){return assertSafePath(this.root,join(this.root,`ref-${objectSha256([repoId,ref])}.json`));}
 async readExact(repoId:number,ref:string):Promise<RefEvidence|null>{const file=this.path(repoId,ref);return existsSync(file)?JSON.parse(readFileSync(file,'utf8')):null;}
 async createExact(c:Candidate){const file=this.path(c.repoId,c.claim.claim_ref);let fd;try{fd=openSync(file,'wx',0o600);}catch(e){if((e as NodeJS.ErrnoException).code==='EEXIST')return {status:422};throw e;}try{writeFileSync(fd,JSON.stringify({repoId:c.repoId,ref:c.claim.claim_ref,commit:c.commit,claim:c.claim}));fsyncSync(fd);}finally{closeSync(fd);}return {status:201};}
}
