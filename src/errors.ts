export type ErrorCode = 'INVALID_JSON'|'DUPLICATE_KEY'|'INVALID_UNICODE'|'UNSAFE_INTEGER'|'SCHEMA_INVALID'|'VERSION_UNSUPPORTED'|'APPROVAL_INVALID'|'INTEGRITY_ERROR'|'CONFLICT'|'STALE_ATTEMPT'|'INVALID_PATH'|'INVALID_SCOPE'|'EVIDENCE_UNAVAILABLE';
export class GacpError extends Error {
  constructor(readonly code: ErrorCode, message: string) { super(message); this.name = 'GacpError'; }
}
export type Outcome<T> = { ok: true; value: T } | { ok: false; error: { code: ErrorCode; message: string } };
export function attempt<T>(fn: () => T): Outcome<T> {
  try { return { ok: true, value: fn() }; }
  catch (e) { const x = e instanceof GacpError ? e : new GacpError('INTEGRITY_ERROR', String(e)); return { ok: false, error: { code: x.code, message: x.message } }; }
}
export function requireThat(ok: unknown, code: ErrorCode, message: string): asserts ok { if (!ok) throw new GacpError(code, message); }
