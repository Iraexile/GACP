# P2.4-C recovery-chain repair

Base: `ac9f8e29aaad8e2d1bf3c261f13c0c9ebb31901e`. Local-only change; no source push, global install or Sandbox write.

`src/bootstrap.ts` now retrieves fixed `.gacp/project.json` and `.gacp/context.md` after Bootstrap verification. It checks full commit/path, regular Git blob mode, strict JSON/Context Front Matter Schema, project repository identity and `context.policy_ref`. Output includes Policy object, complete Context Markdown, raw SHA-256 and Git blob source. Content integrity is reported separately from independent review trust; Bootstrap's self-declared anchors never become trusted approval evidence. Missing or wrong Policy leaves valid Context, tasks and ordinary artifacts in the output with `partial:true` and `executable:false`.

`gacp recover --repo https://github.com/OWNER/REPO --json` returns one document with `repository`, `bootstrap`, `project`, `tasks[*].projection`, `tasks[*].ordinary_artifacts`, `fetched_at`, `stale`, `partial`, `errors` and `executable:false`. A normal mock response excerpt from the CLI integration test has this shape:

```json
{"repository":{"repo_id":123456,"owner":"example","repo":"project"},"bootstrap":{"status":"verified"},"project":{"policy":{"value":{"kind":"project"},"content_integrity":"verified"},"context":{"front_matter":{"kind":"context"},"markdown":"---\n...\n---\nContext body\n","content_integrity":"verified"},"integrity":"verified","review_trust":"not_independently_verified"},"tasks":[{"history_state":"unverified","ordinary_artifacts":{"items":[{"kind":"ordinary_artifact","formal_result":false}]}}],"partial":true,"executable":false}
```

The excerpt omits source hashes and nonessential fields; the actual CLI JSON includes them. Task history remains unverified when a URL-only invocation lacks an independently reviewed policy/context anchor, even though the fixed content passes integrity checks.

`test/p24c-cli-recover.test.mjs` starts the actual CLI once per scenario behind a mock HTTP transport. It covers complete content restoration and missing/cross-project/wrong-host Policy while retaining Context, task and ordinary artifact evidence. Final `npm test`: **96/96 groups passed**, preserving the prior 95 groups and fixed 81 protocol vectors.

## Installation and remote acceptance authorization checklist

1. Review/push only `codex/p24c-recovery-chain` to the public GACP source repository, with no main update or tag. Verify the four protocol files at the fixed source commit and their raw SHA-256 values before installing.
2. Install the reviewed npm package locally, install the global `gacp-sync` Skill after checking for same-name files, then run `gacp --version` and `gacp recover --repo https://github.com/Iraexile/GACP-Sandbox --json`. No global installation occurred in this batch.
3. In `GACP-Sandbox` (repo ID `1484449768`), prepare a reviewed `.gacp/bootstrap.json` on a separately authorized branch/PR. Pin the public source commit and file digests plus the existing reviewed Policy/Context commits. Do not treat those fields as independent approval. Sandbox write scope and request budget need owner authorization.
4. In a fresh ChatGPT session, read that Bootstrap and four pinned protocol files through Connector and independently recover Issue #4 and its ordinary artifact. If protocol source still returns HTTP 404, keep formal validation partial. A second unrelated project requires separate target and authorization.

The next remote check must distinguish protocol file integrity, repository review trust, task event validity and execution authority. Formal Claim, trusted Approval and execution remain closed.
