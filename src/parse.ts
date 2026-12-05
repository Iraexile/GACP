import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import YAML from 'yaml';
import { GacpError, attempt, requireThat, type Outcome } from './errors.js';

export const DRAFT_REVISION = '0.2.0-draft';
type Obj = Record<string, unknown>;
const schema = JSON.parse(readFileSync(fileURLToPath(new URL('../schemas/gacp-v1.schema.json', import.meta.url)), 'utf8'));
const require = createRequire(import.meta.url);
const Ajv2020 = require('ajv/dist/2020.js').default;
const addFormats = require('ajv-formats').default;
const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: true });
addFormats(ajv, { mode: 'full' });
const validate = ajv.compile(schema);

// A small recursive scanner preserves key tokens before JSON.parse would collapse duplicates.
export function parseJsonStrict(text: string): unknown {
  requireThat(!text.startsWith('\uFEFF'), 'INVALID_JSON', 'JSON BOM is forbidden');
  let p = 0;
  const ws = () => { while (/\s/.test(text[p] ?? '') && p < text.length) p++; };
  const str = (): string => {
    const start = p; requireThat(text[p] === '"', 'INVALID_JSON', 'Expected string'); p++;
    while (p < text.length) {
      if (text[p] === '"') { p++; const value = JSON.parse(text.slice(start,p)) as string; assertUnicode(value); return value; }
      if (text[p] === '\\') { p++; requireThat(p < text.length, 'INVALID_JSON', 'Bad escape'); p++; continue; }
      p++;
    }
    throw new GacpError('INVALID_JSON', 'Unterminated string');
  };
  const value = (): void => {
    ws(); const c = text[p];
    if (c === '{') { p++; ws(); const seen = new Set<string>(); if (text[p] === '}') { p++; return; }
      for (;;) { ws(); const k = str(); requireThat(!seen.has(k), 'DUPLICATE_KEY', `Duplicate JSON key: ${k}`); seen.add(k); ws(); requireThat(text[p++] === ':', 'INVALID_JSON', 'Expected colon'); value(); ws(); const x = text[p++]; if (x === '}') return; requireThat(x === ',', 'INVALID_JSON', 'Expected comma'); }
    }
    if (c === '[') { p++; ws(); if (text[p] === ']') { p++; return; } for (;;) { value(); ws(); const x=text[p++]; if(x===']') return; requireThat(x===',','INVALID_JSON','Expected comma'); } }
    if (c === '"') { str(); return; }
    const rest=text.slice(p); const m=/^(?:-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(rest); requireThat(m,'INVALID_JSON','Invalid JSON token'); p+=m[0].length;
    if (/^-?\d/.test(m[0])) { const n=Number(m[0]); requireThat(Number.isFinite(n),'INVALID_JSON','Non-finite number'); if (Number.isInteger(n)) requireThat(Number.isSafeInteger(n),'UNSAFE_INTEGER','Unsafe JSON integer'); }
  };
  try { value(); ws(); requireThat(p===text.length,'INVALID_JSON','Trailing JSON'); return JSON.parse(text) as unknown; }
  catch(e) { if(e instanceof GacpError) throw e; throw new GacpError('INVALID_JSON',String(e)); }
}
function assertUnicode(s: string): void { for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c>=0xD800&&c<=0xDBFF){requireThat(i+1<s.length&&s.charCodeAt(i+1)>=0xDC00&&s.charCodeAt(i+1)<=0xDFFF,'INVALID_UNICODE','Unpaired surrogate');i++;}else requireThat(c<0xDC00||c>0xDFFF,'INVALID_UNICODE','Unpaired surrogate');} }
function walk(x: unknown): void { if(typeof x==='string') assertUnicode(x); else if(Array.isArray(x)) x.forEach(walk); else if(x&&typeof x==='object') for(const [k,v] of Object.entries(x)) { assertUnicode(k); walk(v); } }
export function validateObject(x: unknown): Obj {
  requireThat(x && typeof x==='object' && !Array.isArray(x),'SCHEMA_INVALID','Expected object');
  const o=x as Obj;
  requireThat(o.protocol==='gacp/v1'&&o.schema_version==='1.0.0','VERSION_UNSUPPORTED','Unsupported protocol or schema version');
  walk(o);
  requireThat(validate(o),'SCHEMA_INVALID',ajv.errorsText(validate.errors,{separator:'; '}));
  return o;
}
export function parseJsonObject(text:string): Outcome<Obj> { return attempt(()=>validateObject(parseJsonStrict(text))); }
export function parseYamlObject(text:string): Outcome<Obj> { return attempt(()=>{
  requireThat(!text.startsWith('\uFEFF'),'SCHEMA_INVALID','YAML BOM forbidden');
  const doc=YAML.parseDocument(text,{uniqueKeys:true,version:'1.2',schema:'core',strict:true});
  requireThat(doc.errors.length===0,'SCHEMA_INVALID',doc.errors.map(e=>e.message).join('; '));
  requireThat(!/(^|\s)![!\w]/m.test(text),'SCHEMA_INVALID','Custom YAML tags forbidden');
  return validateObject(doc.toJS());
}); }
export function parseContextBlob(bytes:Uint8Array):Obj {
  const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  requireThat(!text.startsWith('\uFEFF'),'SCHEMA_INVALID','Context BOM forbidden');
  const match=/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  requireThat(match,'SCHEMA_INVALID','Context requires one leading YAML Front Matter block');
  const parsed=parseYamlObject(match[1]!);
  requireThat(parsed.ok,'SCHEMA_INVALID',parsed.ok?'':parsed.error.message);
  requireThat(parsed.value.kind==='context','SCHEMA_INVALID','Expected context Front Matter');
  return parsed.value;
}
export function assertDraftRevision(revision:string): void { requireThat(revision===DRAFT_REVISION,'VERSION_UNSUPPORTED',`Unsupported spec revision: ${revision}`); }
