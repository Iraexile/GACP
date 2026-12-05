import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {acquireProcessLock} from '../dist/process-lock.js';
test('B2 separate holders including identical execution identity cannot share a lock',()=>{
 const root=mkdtempSync(join(tmpdir(),'gacp-lock-'));try{
 const key={repoId:7,taskId:'urn:uuid:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',attempt:1};
 const first=acquireProcessLock(root,key,'execution-a');
 assert.throws(()=>acquireProcessLock(root,key,'execution-a'),/held|review/);
 assert.throws(()=>acquireProcessLock(root,key,'execution-b'),/held|review/);
 first.release(); const next=acquireProcessLock(root,key,'execution-b');next.release();
 }finally{rmSync(root,{recursive:true,force:true});}
});
