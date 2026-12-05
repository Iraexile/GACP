# P2.3-A conditional acceptance freeze

Code baseline: `f8e30699c5790888ac0d201a650a4120a8924b0e`. J1 persistent history alerts, J2 remote identity collision checks, J3 authenticated fixed-source preflight are included in this commit. This archive deliberately contains no private sandbox identifiers, raw experiment payloads, local paths or credentials.

| Gate | Owner-reviewed result | Scope |
|---|---|---|
| E1.1–E1.3 | PASS | Initialization, real proposal publication, independent ChatGPT read and comparison |
| E1.4 | PASS | Serial repeats in two worktrees; zero mutation requests observed |
| E1.5 | PASS | Five actual successful GitHub writes with client response loss; bounded client visibility fault; no duplicate publication |
| E1.6 | PARTIAL | Edit/ref-loss/missing-comment detection; missing-ref failure masked the later publisher comment check |
| E1.7 | PASS for independent read-only recovery | Two fresh agent chats; not full CLI/Schema/hash verification |
| Local baseline | PASS | 61 test groups including original 50 Schema and 31 hash vectors |

Original local report SHA-256 anchors (raw reports stay local):

- E1.1–E1.2: `3bb8252071f63f292cf789ad99d4d87c3cca9c8f9a3ded95e76bf5411873eeaa`
- E1.3 comparison: `1de65dc04a74a8740f6df893b2f1acef1121b0dcb81f77970a16f08967ee5ada`

Evidence index by method: fixed-plan digests and Git blob reads; Issues/comments service identity and timestamps; exact archive Ref reads; client transport request counters and success-response suppression; filesystem outbox stages; consecutive history projections; independent new-chat read receipts. Public review can use this index and the source tests; raw private records require separate review before disclosure.

Remaining limits: path checks are not atomic protection against a hostile filesystem writer; single publisher only; local reviewed binding is not wire Approval; native confirmation provenance remains blocked; fresh clients cannot reconstruct deleted history without a retained ledger; full Schema/hash discovery is not provided by the sandbox entry files. E1.6 needs an isolated comment-loss regression (local simulation first, separate remote authorization if later required). Main and execution features remain outside this freeze.
