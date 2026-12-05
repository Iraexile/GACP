# P2.3-B first prototype review

Baseline: `f8e30699c5790888ac0d201a650a4120a8924b0e`. Local archive branch `codex/p23a-archive` points at `713155d` (baseline code plus sanitized P23A_FREEZE.md). Implementation branch: `codex/p23b-coordination`. No remote push or GitHub claim experiment was performed. Final review commit is the commit containing this report; obtain it with `git rev-parse HEAD`.

## Delivered

| Requirement | Result | Evidence |
|---|---|---|
| P2.3-A freeze | Local archive prepared | P23A_FREEZE.md; J1–J3 baseline retained; original private report SHA-256 values unchanged |
| B1 create-only coordination | Local simulation implemented | Exact candidate/readback identity, different execution identities, 409/422 classification, duplicate/uncertain response tests |
| B2 cross-process exclusion | Windows local process test PASS | Two independent Node children contend behind an IPC barrier; one wins even with identical execution ID; killed holder remains blocked; other repo isolated |
| B3 Journal/recovery | Local simulation implemented | Prepared/intent/confirmed stages, response loss, pre-intent interruption, event pending, stale attempt, modified/deleted Ref tests |
| Missing trusted Approval | Real path closed | `gacp claim` rejects; only explicitly named simulation command exists; every successful simulated outcome is non-executable |
| E1.6 residual regression | Local mock PASS | Delete event with archive Ref intact; specific deleted-event error, no comment/Issue recreation |
| Approval options | Proposed comparison | P23B_APPROVAL_OPTIONS.md; E0.6 blocked and ADR-0002 proposed unchanged |
| C01–C13 | Preparation only | P23B_CONCURRENCY_READINESS.md and no-network manifest generator; all real GitHub cases NOT_RUN |

## Actual verification

Environment: Windows; Node v26.14.0 and the existing pinned TypeScript/dependency lockfile. `npm run build` passed. Final full `npm test` passed 74/74 groups, including the original 61 groups and 81 fixed Schema/hash cases. `node --test test/p23b-*.test.mjs` passed 12/12. This includes the last fixture Ref race and attempt-advance-during-create regression. No Linux/macOS or real GitHub concurrency result is claimed.

The first local lock test failed before its module existed. Subsequent coordination tests exposed Windows path-length failure in the long Journal filename; hashing the composite identity to one bounded filename fixed that observed failure. No vector, Schema, hash projection or existing state transition was changed. Windows junction checks require the environment permissions already used by earlier suites.

Commands:

```text
npm run build
npm test
node --test test/p23b-*.test.mjs
node scripts/claim-experiment-plan.mjs --repo-id 7 --ref-prefix refs/heads/gacp/claims/SV8x/ --out <new-local-plan.json>
gacp claim-prototype --simulation --local-state <existing-directory> --file <synthetic-candidate.json> --state <simulation-state.json> --json
```

The prototype CLI is exercised twice by the integration test using a local filesystem Ref transport; the real `claim` command is separately checked to fail closed. No existing GitHub publishing permission or E1 authorization is consumed.

## Risks, deliberate limits and next gates

- The local lock only coordinates cooperating processes using the same machine directory. Cross-host duplicate identity and arbitrary alternative lock roots remain outside its guarantee. No automatic abandoned-lock reclaim is supplied; operator review is required. PID/start metadata is audit information, not liveness proof.
- Journals flush each file but do not claim power-loss-atomic directory persistence. A torn record blocks. Existing non-atomic filesystem TOCTOU limits remain.
- Simulation state includes an explicitly untrusted fixture approval flag. It is never consumed by a production claim adapter and does not replace a signed Approval or the core execution gate. Trusted approval enrollment, signature verification/revocation and ready-state activation remain unimplemented pending owner selection/review.
- The confirmed prototype result remains `event_pending:true`; no claimed event, executor, scheduler, takeover or external fencing is implemented. The protocol attempt check does not stop external side effects from an already-running old process.
- The experiment driver prepares bounded manifests and refuses execution. A real HTTP race runner, verified candidate commit uploader, barrier/budget enforcement and real C01–C13 evidence collection remain future reviewed work. No remote concurrency acceptance is claimed from the filesystem simulator.
- E1.6 remains PARTIAL as a real experiment. Its isolated comment-loss regression now passes locally; a new real destructive experiment still needs explicit authorization.

Next decision: review this local prototype and the signer threat model. Separate remote experiment authorization must specify repository, exact Ref namespace/candidate commits, request counts and destructive cases; E1 authorization must not be reused. P2.3-C and all real execution modes remain closed.
