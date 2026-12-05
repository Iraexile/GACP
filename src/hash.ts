import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { attempt, requireThat, type Outcome } from './errors.js';
import { parseJsonStrict, validateObject } from './parse.js';
const canonicalize = createRequire(import.meta.url)('canonicalize') as (x:unknown)=>string|undefined;

export const DEFINITION_FIELDS = ['protocol','schema_version','kind','id','project_id','created_at','source_agent','actor','title','description','priority','acceptance','related_files','dependencies','extensions'] as const;
export const DEFINITION_EXCLUDED = ['issue_url','issue_node_id','operation_id','definition_sha256','links'] as const;
export function definitionBytes(task: Record<string,unknown>): Buffer {
  validateObject(task);
  requireThat(task.kind==='task','SCHEMA_INVALID','Expected task');
  const selected: Record<string,unknown> = {};
  for(const field of DEFINITION_FIELDS) selected[field]=field==='extensions'?(task[field]??{}):task[field];
  const json=canonicalize(selected); requireThat(typeof json==='string','INVALID_JSON','JCS serialization failed');
  return Buffer.from(json,'utf8');
}
export function definitionHash(task:Record<string,unknown>): string { return sha256(definitionBytes(task)); }
export function hashJsonTask(text:string): Outcome<{sha256:string;canonical_utf8:string;utf8_hex:string}> { return attempt(()=>{const task=validateObject(parseJsonStrict(text));const b=definitionBytes(task);return {sha256:sha256(b),canonical_utf8:b.toString('utf8'),utf8_hex:b.toString('hex')};}); }
export function sha256(bytes: Uint8Array):string { return createHash('sha256').update(bytes).digest('hex'); }
export function objectSha256(value:unknown):string { const json=canonicalize(value);requireThat(typeof json==='string','INVALID_JSON','JCS serialization failed');return sha256(Buffer.from(json,'utf8')); }
export function verifyBlob(bytes: Uint8Array, expected:string): boolean { return sha256(bytes)===expected; }
