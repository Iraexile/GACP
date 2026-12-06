# P2.3-B freeze and P2.3-C local lifecycle handoff

Baseline: `e18a615f1f9ab09d118640727ffd7537421cd3f0`. Local branch only; no source push or remote protocol write.

## P2.3-B source and archive check

Checked 24 locally reachable commits for tracked path names suggesting credentials, tokens, authorization JSON, Journals, JSONL, private experiment directories, and personal paths: no matches. A targeted content scan for GitHub token prefixes, private-key headers, and selected absolute private paths also returned no matches. This is a targeted scan, not a proof that all content is nonsensitive. Historical raw experiment evidence remains local and unmodified. A sanitized review branch can be prepared from the tracked source, but pushing it still requires owner authorization.

The replay is a snapshot supplied before local fixture Ref coordination. Its state can change during a future real remote request; this integration has **no live remote revalidation** and must not be used as a production Claim path. The local lock spans coordination and request-attempt logging, then releases in `finally`. The claim Journal rejects phase gaps/corruption; the request-attempt Journal rejects sequence gaps and candidate changes. Pre-send records count attempted calls, but do not prove delivery to GitHub or enforce an authorized request budget. Real execution remains denied: the transport accepts only `local-fixture`, and every returned result is `executable:false`. These limits are explicit review findings, not altered historical experiment results.

Historical status remains C01 50/50 remote PASS; C02 GET-only PASS; C03 PARTIAL; C04 local PASS and remote BLOCKED; C05–C13 not remotely verified. Historical request-attempt counting gaps remain a future integration-test item.

## P2.3-C local prototype

`src/lifecycle-fixture.ts` provides an immutable local fixture ledger. Agent A initializes a synthetic task and root event; Agent B discovers the ready task, obtains fixture-only coordination, appends claimed and started transitions, and publishes a synthetic Result with raw-byte SHA-256 and regular-blob mode checks; Agent C creates a new reader from the same directory and independently replays events and reads the Result. The implementation uses existing Schema, replay, hash, artifact, and coordination functions. It creates no new wire state or background service.

Events and Result files use hashed IDs as Windows-safe file names and exclusive writes. Exact repeated reports return a duplicate outcome. A result saved before its event can be attached on retry; changed content or an old head/Attempt is rejected. Failed and blocked event paths are covered locally. The local ledger relies on caller-provided fixture evidence callbacks, and its artifact commit field is synthetic: it is **not** trusted GitHub evidence, an Approval, or permission to execute.

Verification: `npm run build` PASS; `node --test test/p23c-lifecycle.test.mjs` 6/6 PASS after follow-up; `npm test` 88/88 groups PASS after follow-up with local loopback socket access for existing HTTP tests. The fixed 81 Schema/hash vectors are preserved. All new lifecycle tests use local fixtures; no real GitHub integration is claimed.

## Focused follow-up

The generic `append()` had accepted `result.published` without `publishResult()` checking its Result bytes. It now rejects that event type. The local ledger obtains fixture coordination itself, persists a bounded identity receipt, and checks it for claimed/started transitions. Its task lock serializes append decisions and confirms the head is still ready before saving a coordination receipt. A selected result is readable only with an error-free, unconflicted replay and matching project, task, definition hash, Approval and Attempt. Concurrent writers based on one head are serialized locally; a fork or damaged history found on replay closes the read. This is local fixture behavior, not a cross-machine transaction.

Next real GitHub integration, subject to separate authorization and trust gates: (1) discover Issue tasks and independently verify current fixed definitions/events; (2) add a reviewed formal coordination transport with exact Ref readback and state recheck, without enabling execution; (3) persist Result bytes at a fixed Git commit and publish a result event only after raw blob and identity checks; (4) let another Agent fetch fixed blobs and replay the selected chain. Trusted Approval provenance and C05–C13 remain prerequisites for any real claim or execution path.
