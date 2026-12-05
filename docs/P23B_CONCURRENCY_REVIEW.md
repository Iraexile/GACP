# P2.3-B local concurrency review

Base: `b6d0138ae244cac3ec1fa1f4b851c3d84cf7c0ed`. Branch: `codex/p23b-race-driver`. Fixed implementation SHA is the commit containing this report (`git rev-parse HEAD`). Existing core, Approval interface, ADR-0002 and wire Schema remain unchanged.

The B2-A audit and I1–I9 coverage are in `P23B_INVARIANTS.md`. B2-B adds a test-only GitHub HTTP race driver, IPC worker barrier, pinned repo/commit/tree/blob checks, exact Ref readback, per-candidate durable intent, bounded requests and GET-only recovery. It cannot emit task events or execute work. The production `gacp claim` still rejects.

Verification commands: `npm run build`; `node --test test/p23b-race-runner.test.mjs`; `npm test`. The complete suite passed **76/76** groups, including the original 74 groups and all fixed 81 Schema/hash cases. The loopback test uses a local HTTP server, two real Node child processes and a response-loss injection. GitHub C01–C04 remain NOT_RUN.

Limitations: a local authorization JSON file is an operator gate, not cryptographic confirmation; candidate commits must already exist; the runner has no commit uploader. C02 existing-Ref probe, C03 response loss and C04 pre-send failure have loopback coverage, but no real GitHub evidence. C02 does not intentionally repeat POST to an existing Ref. One exact Ref read after POST can be temporarily unavailable, so the result stops and requires recovery. Journals are not a distributed lock. The old process can still cause external side effects; no executor is wired. Do not treat Ref exclusivity alone as permission to execute. C05–C13 and load testing remain planned only.

Remote authorization is pending. No GitHub write, source push, branch merge, test Ref creation or cleanup occurred in this implementation round.
