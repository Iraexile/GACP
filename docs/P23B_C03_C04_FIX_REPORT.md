# C03/C04 local repair review

Base: `972f56696119b7f931fd09bc10e292d6be50cce8`. Review branch: `codex/p23b-c03-c04-fix`; fixed repair commit is the commit containing this report (`git rev-parse HEAD`). The original Run `r4b43a6afc5e9744c`, its remote Refs, four plans, raw JSONL/Journals and PASS/PARTIAL/BLOCKED labels remain unchanged.

The test-only worker now writes an exclusive, fsynced `intent.jsonl.observer.json` receipt with the actual HTTP status and GitHub Request ID **before** injecting response loss. The masked result passed to the coordination path still has `status:null` and `request_id:null`; GET-only recovery never reads the observer file. A deterministic loopback HTTP 201 regression confirms the separate evidence and masked client view.

The runner now reserves zero POST when the frozen C04 plan has `fail_before_send_round`, yet checks the POST budget before releasing children for every ordinary race. With `max_post:0`, both C04 children record the planned pre-send failure, the parent reads the absent Ref, records zero winner/zero POST/`executable:false`, and returns successfully. An ordinary C03 race with `max_post:0` is rejected. Loopback tests verify these cases and that recovery makes no second POST.

Verification: `node --test test/p23b-race-runner.test.mjs`, `node --test test/p23b-response-observer.test.mjs`, then one final `npm test`: **77/77 groups PASS**, retaining the original 76 groups and all fixed 81 Schema/hash cases. These are local loopback and fixture results, not a new GitHub result.

An independent local supplement Run with only C03 and C04 candidates is prepared separately in an ignored local directory. It has fresh IDs, fresh Refs and fixed local candidate commits, and no remote upload. Its local manifest records exact plan hashes and a request budget. A later remote test requires owner review of that exact Run, candidate upload and request limits. C01 is not rerun and the old Run receives no further writes.
