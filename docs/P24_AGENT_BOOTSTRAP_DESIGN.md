# P2.4 Agent Skill and protocol bootstrapping — design candidate

Scope: product interface and minimal implementation plan. No new wire schema, database, daemon, automatic execution or remote write.

## Discovery contract

The user supplies a GitHub repository URL once per new chat. Both agents resolve the **numeric repository ID** and default/reviewed branch, then read the repository's audited `.gacp/project.json`, `.gacp/context.md` and a small proposed `.gacp/bootstrap.json`. The bootstrap file is *tool configuration*, not a new `gacp/v1` wire object or task authority. It records `bootstrap_format`, project repo ID, `gacp/v1`, Schema `1.0.0`, workspace layout revision, protocol source repository ID/URL, **full immutable protocol commit**, exact paths and SHA-256 values for `SPEC.md`, Schema, `DEFINITION_HASH.md` and state/replay rules, plus the approved project policy/context commit anchors. Resolve and compare every actual repository ID and digest; do not trust a URL or branch name alone. Review bootstrap changes through the project's normal Git review process. A pointer cannot grant Approval or execution authority.

Primary protocol source is the public GACP repository at the pinned commit. The E2.6 HTTP 404 is an observed connector limitation; next implementation must first diagnose source-repository installation/permission in a new ChatGPT session. If an authorized connector still cannot read the pinned source, mark formal Schema/hash/replay checks **unverified**. An optional reviewed, byte-identical project-local protocol snapshot may be evaluated later, pinned to the same hashes; it would be a cache of the authoritative version, not a second protocol authority. No silent fallback to a different version or model memory.

After loading fixed protocol inputs, read the current Issue and all comments, task definition archive, reviewed policy/context, selected event chain and fixed artifact refs. Incomplete pagination, edited comments, absent fixed blobs, source 404 or identity conflict yields `partial`/`stale` with explicit errors and `executable:false`. Issue/effective events remain task authority; `STATUS.md` and indexes remain rebuildable projections.

## Entry-point responsibilities

| Surface | Responsibility |
| --- | --- |
| Global Codex `gacp-sync` Skill (`SKILL.md`) | Teaches when to invoke the installed CLI, how to distinguish discussion, proposal, ordinary artifact and formal execution, and how to report failures. It is an instruction layer, not an automatic completion hook. A global installation avoids copying it into every project. |
| GACP CLI/core | Executes deterministic repository binding, bootstrap/source verification, task discovery, fixed blob/hash checks, replay, ordinary artifact discovery and safe publication preparation. Noninteractive JSON output includes source URLs/SHAs, freshness, partial status and `executable:false` while Claim/Approval gates remain closed. |
| Project `.gacp/bootstrap.json` and `.gacp/README.md` | Machine-readable version/source lock and brief human entry point. Existing project/context objects retain authority for policy and background. |
| Project `AGENTS.md` | Optional short pointer to the bootstrap and safe CLI commands for repository-aware agents. It cannot substitute for fixed protocol evidence or authorize an action. Do not modify unrelated project guidance automatically. |
| ChatGPT Connector | Reads project and pinned protocol objects through its authorized GitHub access; uses supported write tools only for an explicitly confirmed proposal. It cannot access Codex's local Skill. A concise repository bootstrap guide gives ChatGPT the same discovery sequence. Connector-specific operations stay at the edge. |

Expected files for the next batch: project `.gacp/bootstrap.json` and `.gacp/README.md`; optional project `AGENTS.md` pointer; package `src/bootstrap.ts` and `src/ordinary-artifact.ts` with focused tests; globally installed `skills/gacp-sync/SKILL.md`; `docs/BOOTSTRAP_GUIDE.md` for connector users. These are planned locations, not implemented files.

## Common short user intents

These are interface phrases, not claims of automatic natural-language routing. The Codex Skill maps them to CLI calls; ChatGPT follows the repository bootstrap guide with Connector calls. In a new chat, include only the repository URL plus intent.

1. “恢复项目 `<repo-url>`”：report project ID, fixed context/policy, protocol source status, latest verified task/event state, ordinary artifacts, partial/stale causes. Never infer approval from the chat.
2. “为 `<repo-url>` 发布任务提案：…”：prepare full task definition and privacy preview; publish only after explicit user confirmation through an actually supported write path; remain `proposed`.
3. “查看 `<repo-url>` 待办任务”：query Issues and effective events, distinguish verified proposal, unverified claims and executable eligibility.
4. “同步 `<repo-url>` 的普通成果”：after separate authorization for the work and GitHub writes, record fixed commit/path/raw SHA-256 and task identity in an ordinary Issue comment. Do not emit `result.published` or advance task state.

## Ordinary artifact convention

Use a distinct comment marker such as `<!-- gacp:ordinary-artifact/v1 -->`, separate from `<!-- gacp:event -->`. Its small advisory payload identifies repository ID, task ID, definition hash, fixed commit, POSIX path, raw SHA-256, author and optional source branch. Readers discover it from the task Issue, verify actual comment author, resolve repo ID, fetch the fixed regular Git blob, hash raw bytes and check task identity. Output `ordinary_artifact_verified` separately from formal `Result` and effective task state. The convention is a proposed product-layer format; changing it requires review, and existing E2 marker remains readable for compatibility. Do not treat comment text as trusted Approval.

## Next minimal development batch

1. Add reviewed bootstrap template and read-only `gacp bootstrap/doctor` verification of pinned protocol files, including source 404 and wrong-repo tests; keep project init non-overwriting.
2. Add CLI JSON project recovery from repository URL, using existing Workspace, `GithubRead`, `projectIssue` and replay. Avoid a second task store.
3. Add read-only ordinary artifact parser/verifier for E2's marker and the reviewed convention, with raw blob and metadata negative tests.
4. Write the global Codex Skill and short project bootstrap guide; test two unrelated projects and a fresh ChatGPT Connector session. Do not claim automatic Skill triggering.
5. Only after a separate write review, add publication UX for ordinary artifact comments and proposal publishing; preserve all Claim/Approval/auto-execution gates.

Acceptance for this batch is a new chat recovering project/task/ordinary artifact with only the repo URL, correct fixed-source verification or an explicit 404/partial result, and no unauthorized protocol state advancement. E2.6 remains PARTIAL PASS until a fresh ChatGPT session actually validates Schema and hash rules from an accessible pinned source.
