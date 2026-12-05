# P2.3-B coordination prototype

This implementation has no GitHub claim adapter, event writer or executor. `claim` rejects with APPROVAL_INVALID. `claim-prototype --simulation` accepts explicit synthetic candidate/state files and writes only a local fixture Ref and Journal. Its output is always `executable:false`. Simulation state is not trusted Approval evidence.

Modules:

- `process-lock.ts`: OS-exclusive `wx` file creation, owner nonce/PID/host/start estimate, exact ownership checks and explicit release. Lock identity hashes repo ID/task ID/attempt. All processes on a machine must use the same dedicated directory across worktrees; distinct directories or hosts are not coordinated. No heartbeat expiry, PID-only takeover or automatic deletion. An interrupted/partial owner file blocks acquisition until an operator verifies the original process has stopped. Start time is audit metadata, not an OS-authenticated process identity.
- `claim-coordination.ts`: schema-valid candidate, exact repo/Ref/task/attempt/hash/Approval matching, immutable candidate digest, journal stages prepared → intent → Ref-confirmed/event-pending. Intent is flushed before the request; confirmed stage is flushed after readback. A previous intent plus absent remote evidence is uncertain and never blindly recreated. Confirmed Ref deletion/change is an integrity failure. Event publication is not implemented. No successful simulation result grants execution.
- `claim-simulation.ts`: local file fixture transport uses exclusive creation to emulate create-only Ref storage. It is not proof of GitHub concurrency behavior.

Ref naming preserves SPEC: `refs/heads/gacp/claims/<base64url(issue_node_id UTF-8)>/<attempt>`. Repository ID scopes transport calls; task identity is validated in the candidate and evidence. Candidate commit construction/upload and independent GitHub repository/Issue resolution are not implemented in this simulation. Those must be verified before the future real adapter is enabled.

Error classification after an exact read: valid different holder → HELD_BY_OTHER; 401/403 → PERMISSION_DENIED unless explicit rate-limit evidence; 429 → RATE_LIMITED; 400/422 → INPUT_OR_RULE_REJECTED; unresolved 409 → CONFLICT_UNCONFIRMED; network/unknown result → RESPONSE_UNCERTAIN. A malformed/cross-project exact response is never treated as a legitimate winner. Read transport failures propagate and do not permit execution.

Example (local fixture inputs only):

```text
gacp claim-prototype --simulation --local-state <existing-controlled-directory> --file <candidate.json> --state <simulation-state.json> --json
```

Candidate has `repoId`, `issueNodeId`, fixed synthetic `commit` and a Schema-valid `claim`. State has `taskId`, `attempt`, `definitionSha256`, `approvalId`, `approvalValid`; the last flag is explicitly a simulation input, not an authorization callback in the real core. The CLI test creates these fixtures from the existing fixed Schema claim vector and runs twice with real child processes.

Limits: no automatic dead-owner recovery; operator deletion of a stale local lock requires separately verified process termination. Filesystem checks have the existing non-atomic TOCTOU boundary and assume a user-controlled local directory. A torn journal fails closed; fsync files do not establish a power-loss guarantee for directory metadata. OS crash/power-loss, shared network filesystems, cross-host duplicate execution identities and hostile local writers remain unverified. Old attempt rejection is protocol isolation, not fencing of external side effects. Semaphores are not task locks and are deferred.
