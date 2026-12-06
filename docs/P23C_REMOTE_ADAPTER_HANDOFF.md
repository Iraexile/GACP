# P2.3-C remote adapter handoff

Baseline: `30f60abff3454d4af39342736dad2a2f47667b4f`. This branch is local and has made no remote write.

## Implemented seam

- `discoverRemoteTasks` reuses `GithubRead` Issues/comment pagination and the existing `projectIssue` fixed definition/archive verifier. It checks repository numeric ID and Issue task identity, replays only a verified `task.created`, and leaves all later declarations unverified. It never yields an executable task.
- `closedClaimTransport` provides an exact Git Ref read on the formal namespace and rejects creation through `denyRealClaim`. It has no production Claim grant or executor connection.
- `stageMockResultArchive` writes to a mock immutable-object port, reads back raw bytes from the returned fixed commit, and checks the regular Git blob mode and SHA-256. `readRemoteResultChain` checks claimed/started/published structural linkage, including Task, Attempt, Claim Ref, execution ID and Approval ID, then uses `GithubRead.fixedBlob` to independently fetch the Result. It reports `formal_state_verified:false` and `claim_identity.verified:false` because structural links do not establish a legal remote Claim or independently authorized event chain.

## Manual-control collaboration MVP

ChatGPT may publish a task proposal using the previously verified Issue path. A user may separately instruct Codex to work outside GACP's formal execution protocol. Codex can publish an ordinary reviewed commit or PR artifact through an independently authorized workflow; ChatGPT can read that artifact through GitHub. Such an artifact is **not** a formal GACP Result, and the Issue must remain `proposed` until valid Claim, Approval, and result events can be verified. No current adapter labels manually arranged work as a completed protocol task.

## Remaining integration gates

Multi-Attempt receipt isolation; atomicity across Result archive, readback, and event publication; live state recheck around remote coordination; cross-machine event append conflict handling; C03/C04 follow-up and C05–C13 real verification. Trusted Approval provenance remains unresolved. Real Result writes and formal Claim creation are closed. The mock port tests do not constitute a GitHub write test.

Minimum real GitHub experiment checklist: owner-approved private target repository and exact write scope; repo ID/auth actor check; reviewed task definition and fixed policy/context; a harmless Result blob and fixed commit; exact raw-byte readback from a second agent; separate confirmation that no formal state advances without a legal Claim. Request budget, stop conditions, and retention must be approved before any write. Do not reuse prior E1 or concurrency authorization.

Local verification: `npm run build`, `node --test test/p23c-remote-adapters.test.mjs` (3/3), and full `npm test` (91/91, including the existing fixed 81 protocol vectors). All new adapter tests use mock transport; no real GitHub write or cross-agent remote recovery was performed.
