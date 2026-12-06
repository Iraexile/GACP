# E2 staged acceptance archive

Status recorded 2026-12-06. This file preserves the observed limits; it does not replace original GitHub objects, raw experiment records, or the user's ChatGPT-side receipt.

| Step | Evidence and status |
| --- | --- |
| E2.2 Codex independent task read | PASS. Private `Iraexile/GACP-Sandbox` repository ID `1484449768`; Issue #4 ID `6821859472`; task `urn:uuid:4ad7a4a7-9e71-4675-8e40-0eb82cc978bf`; independently recomputed definition hash `e0b4db7ce0c1569ff860d5a22f96c93ddc803647801b5587eab92726de7d8931`. `projectIssue` returned `verified_task_created`, `proposed`, `executable:false`. 32/40 REST GET attempts. |
| E2.3–E2.4 ordinary artifact | PASS. Fixed commit `66fde5f11c31f90d92e2ea37e1579c619f496651`; path `.gacp/experiments/e2/e2-bc4b52f49500666a/ARTIFACT.md`; raw blob SHA-256 `261a2da1705d6f98ded0fde7616fbed1721fcaae5360d1ceeb2404ec96f0bd75`. Ordinary Issue comment ID `7451430493` was read back; 15/20 REST GET attempts, 1/1 POST, 1/1 limited non-force Git push. No formal Claim, Approval, Result or completion event. |
| E2.5 ChatGPT independent artifact read | User reports the core two-way loop passed. Keep its ChatGPT-side raw connector receipt as the evidence source; this repository archive does not claim to have rerun that read. |
| E2.6 fresh ChatGPT session | **PARTIAL PASS**, per user report: new session recovered repository, task, event, ordinary artifact and four fixed archives. Access to the GACP protocol source repository returned HTTP 404, so formal Schema and Definition Hash algorithm validation in that fresh session was **not completed**. Do not promote this to full programmatic protocol recovery. |

E2 demonstrates human-directed task handoff and ordinary artifact recovery without copying the task or result text between agents. The task remains `proposed`; the ordinary artifact is not a formal GACP Result. Trusted Approval, production Claim and automatic execution remain closed.
