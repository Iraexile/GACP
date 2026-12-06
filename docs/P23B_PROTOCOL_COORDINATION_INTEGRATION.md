# P2.3-B formal coordination integration

Source base: `b5375ddf6654d6c6067dd75140c6bfbcaa69525c`. This is a local-only integration. No GitHub Claim Ref was created or modified.

## Integration

- `src/protocol-coordination.ts` connects the existing protocol replay, fixed task definition, effective Approval content digest, repository/Issue/task/attempt identity, local process lock, and `coordinateSimulation` Journal recovery. It accepts only a `local-fixture` transport and always returns `executable:false`.
- `CoordinationTransport` exposes exact Ref read and create operations. The current public entry rejects a non-fixture transport. This is a seam for future reviewed integration, not a production GitHub Claim adapter.
- Request-attempt records are written with exclusive creation and file sync before each fixture GET or POST call. Recovery verifies contiguous stages and candidate digest, then includes prior attempts in counts. A missing or corrupt stage closes the operation. These are **attempt counts**, not proof that a remote server received a request.
- The existing claim Journal still persists prepared/intent/confirmed phases and avoids blind re-creation after an uncertain response. The existing cross-process lock holds through replay-bound local coordination and is released on exit; it never automatically reclaims a live or uncertain owner.

## Local verification

Run `npm test` from the repository root. The new tests in `test/p23b-protocol-coordination.test.mjs` cover a ready replay with matching effective Approval, rejected stale attempt and substituted Approval, rejected cross-project candidate and non-fixture transport, first-read uncertainty, uncertain create recovery without another POST, and a missing request-attempt Journal stage. They use local fixtures and controlled in-memory transport only.

Observed: `npm run build` passed; `node --test test/p23b-protocol-coordination.test.mjs` passed 5/5; `npm test` passed 82/82 test groups, including the fixed 81 protocol Schema/hash vectors and all 77 prior groups. A first sandboxed `npm test` run failed in the pre-existing loopback HTTP observer test (`NETWORK_UNAVAILABLE` instead of injected response loss); the suite passed when run with local loopback socket permission. No remote GitHub result is inferred from these local tests.

## Frozen evidence and limits

- Historical C01: 50/50 real GitHub races PASS. C02: GET-only PASS. C03: PARTIAL. C04: local PASS, remote supplement BLOCKED. C05–C13: no complete real validation. These findings were not changed.
- The historical race runner's early request-attempt count gap remains a separate regression item. The new pre-send records apply only to the integrated local entry and do not revise historical budget accounting.
- Trusted wire Approval provenance is unresolved. Local fixture evidence callbacks are not real authorization. Production Claim publication, execution, event writes, takeover, and external side-effect fencing remain disabled.
- No production remote transport, persistent cross-machine lock liveness proof, or real GitHub Claim state-machine integration was verified here. Those require separate review and authorization.
