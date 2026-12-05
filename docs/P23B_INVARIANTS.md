# P2.3-B coordination invariants

Baseline `b6d0138ae244cac3ec1fa1f4b851c3d84cf7c0ed`. Results distinguish local fixture from GitHub. The experiment namespace is never a protocol Claim.

| Invariant | Code | Current evidence | Gap |
|---|---|---|---|
| I1 one Ref per repo/task/attempt | `claimRef`, `lockKey` in `src/claim-coordination.ts`, `src/process-lock.ts` | Existing B1/B2 fixtures | GitHub real Claim namespace untested |
| I2 distinct execution IDs cannot both hold | `coordinateSimulation` exact readback; test runner `scripts/race-runner.mjs` | Fixture race; loopback two child processes | Real GitHub 50 rounds NOT_RUN |
| I3 no automatic overwrite/delete | `FileSimulationTransport.createExact`; runner worker POST only | Fixture 201/422; loopback POST count two | GitHub rules/administrative mutation outside control |
| I4 uncertain response requires exact read | `coordinateSimulation`; runner recovery reads precise Ref and pinned candidate blobs | Response loss fixture and loopback recovery | Real GitHub response-loss NOT_RUN |
| I5 old attempt cannot advance new | `coordinateSimulation.checkState` | Attempt advances during create test | No real event executor |
| I6 identical execution ID cannot double enter local critical section | `acquireProcessLock` | Actual Windows child process race/kill test | Separate lock roots/hosts outside guarantee |
| I7 damaged/missing/conflicting evidence closes | `coordinateSimulation.inspect` and Journal; runner assert/stop | Deleted/altered fixture Ref and local journal tests | Real remote tamper NOT_RUN |
| I8 repo/task isolation | `lockKey` and Ref identity | Existing cross-repo fixture/process test | Real two-repo race NOT_RUN |
| I9 test candidate cannot execute | `denyRealClaim`; `claim-prototype --simulation`; test runner has no executor/event writer | CLI denial and all outcomes `executable:false` | Production Approval path remains closed |

Test runner uses an independent experiment Ref namespace, so its raw GitHub transport and blob verification are structurally similar to the simulation but do not call `coordinateSimulation`. No formal Claim Schema, Approval check, protocol event or execution state is created by this runner. It validates GitHub Ref exclusivity, not full protocol claim acceptance.
