# C01–C13 readiness and separate authorization

The original GIT_REF_CONCURRENCY_PLAN remains authoritative. All real GitHub C01–C13 tests are NOT_RUN. E1 grants no claim-write authority. No actual executor is called by any candidate.

`node scripts/claim-experiment-plan.mjs --repo-id <ID> --ref-prefix refs/heads/gacp/claims/<approved-issue-key>/ --out <new-plan.json>` generates a reviewable no-network manifest; `--execute` is rejected. It prepares the experiment but is not a complete remote runner. Activating a GitHub transport requires a separately reviewed implementation and explicit owner authorization for repository ID, exact candidate commits/Refs, request budget, actors and mutation/deletion cases.

| Case | Current local coverage | Real experiment / remaining gate |
|---|---|---|
| C01 | Real Windows local-lock contention, synthetic Ref coordination | 50 fresh refs; barrier-release two processes, 100 create attempts; exact read all outcomes; no execution |
| C02 | Same candidate repeat and valid different holder | Same/different candidates on approved refs; count writes |
| C03 | Actual local Journal with simulated successful-create response loss | Real successful POST masked before consumption, request IDs, exact read |
| C04 | Simulated pre-send failure and hidden read | Controlled client outage; no claimed event or execution |
| C05 | Interruption before intent, immutable prepared Journal | Process kill after candidate commit upload, before Ref creation |
| C06 | Ref-confirmed/event-pending persisted | Process kill before event; manual orphan handling, no takeover |
| C07 | Two real Windows processes sharing same execution ID; killed holder stays blocked | Cross-host identity remains blocked; real event path not implemented |
| C08 | Simulation approval invalid/definition/attempt checks; existing core gates | Real signed approval/revocation source still unavailable |
| C09 | Old attempt rejected before creation | No external fencing claim; real stale event experiment gated |
| C10 | Explicit status classifier, distinct 409/422 | Real denied/rate-limit behavior requires permission profiles; no escalation |
| C11 | Simulated exact Ref deletion/content/commit alteration | Separate destructive authorization, no automatic reconstruction |
| C12 | Real local lock repo isolation and exact response identity checks | Two independently authorized repositories, no creation assumed |
| C13 | Existing core deterministic fork tests retained | Trusted event writer and approval evidence still unavailable |

Before each future run: freeze all original objects; exact repo ID/visibility and actor; fixed sources and candidate blobs; approved per-case HTTP request budget; common local lock root; request/response metadata without tokens; explicit no-executor assertion. Stop on unexpected writes, identity mismatch, ambiguous read, limit exceeded or mutation of protected objects. No automatic cleanup. Report all rounds, including failures. A complete real runner must implement barriers, per-case budgets and evidence readback before any remote activation; this batch supplies only the local prototype and preparation driver.
