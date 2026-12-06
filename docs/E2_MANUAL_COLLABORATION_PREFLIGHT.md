# E2 manual collaboration preflight

Status: preparation only. Suggested private target: `Iraexile/GACP-Sandbox`, repository ID `1484449768`. Proposed run ID: `e2-bc4b52f49500666a`. No E2 remote request or write has been made.

## Synthetic task

Create a five-entry Markdown glossary for **task proposal, fixed definition, ordinary artifact, formal Result, and verified state**. Each entry is one sentence. Use only public GACP terminology; include no personal project data. Acceptance: five entries, an explicit statement that the glossary is an ordinary artifact, and no claim of Approval, Claim, execution, or formal completion.

## Sequence and discovery

1. After separate owner approval, freeze a reviewed task draft and its definition hash. ChatGPT publishes **one proposed Issue** through its authorized native GitHub connector or the existing GACP proposal CLI. Codex independently reads the Issue and fixed definition using the existing read path. If ChatGPT's connector authors the Issue directly, the full GACP task publication chain must still be independently validated; otherwise label it a plain Issue proposal.
2. The user directly instructs Codex outside the GACP execution protocol. Codex writes the glossary as an ordinary artifact on a dedicated branch, then fixes its commit SHA, path, and raw-byte SHA-256. No `task.claimed`, `task.started`, `result.published`, or verification event is emitted.
3. Codex adds one ordinary Issue comment with marker `<!-- gacp:e2-ordinary-artifact -->`, repository ID, task ID, definition hash, artifact commit, POSIX path, and SHA-256. It must **not** use `<!-- gacp:event -->`. ChatGPT independently fetches the Issue comment and fixed Git blob, recomputes the raw hash, and checks the task link. A new Agent session repeats discovery using only the repository and Issue location.

The artifact path is `.gacp/experiments/e2/e2-bc4b52f49500666a/ARTIFACT.md` on `refs/heads/gacp/experiments/e2/e2-bc4b52f49500666a/artifact`. The ordinary comment is the discoverable link. The fixed commit and task ID are filled from actual receipts, never guessed. The Issue remains `proposed`; the artifact is **not** a GACP Result.

## Acceptance and requested authorization scope

Pass only if Codex independently reads the published proposal, ChatGPT independently reads the new artifact from a fixed commit and matches its raw SHA-256 and task identity, and a fresh Agent session recovers the same evidence without chat history. Record author, object IDs, source URLs, commit, path and actual server timestamps. Mark individual steps PARTIAL/NOT_RUN when evidence is unavailable.

Before any write, obtain separate owner approval for the exact draft, target repo ID, actor, branch, file and request limits. Proposed maximum: one new Issue; one fixed definition branch and archive; one `task.created` comment only if the full existing CLI publication path is used; one ordinary artifact branch and file; one ordinary linkage comment on that new Issue. Existing Issues, definition branches, Claim refs, main and old experiments are out of scope. Existing CLI publication can require up to **3 POST, 1 PATCH, 1 PUT**; the ordinary linkage adds **1 POST**; artifact upload allows **1 restricted Git push**. No DELETE or force push. Read requests and failure recovery need a separately fixed GET budget before execution. A connector-authored plain Issue uses a different write sequence and requires its own exact budget. Stop on identity mismatch, ambiguous publication, altered fixed object, unexpected write, or uncertain recovery; do not retry blindly.

## Frozen development status

No real Claim, Result write, or execution path is enabled. Remaining work: independently bind production Claim transport to repository identity; verify positive `verified_task_created` discovery; validate full event replay and formal Result; isolate multiple Attempts; handle remote event races and recovery; resolve C03/C04 and C05–C13 gates. The E2 experiment does not resolve those items.

Local source audit: all 27 currently reachable commits were checked for tracked credential, token, authorization, Journal, JSONL, Sandbox and private-path filename patterns. A targeted history content scan for GitHub token prefixes, private-key headers and selected absolute user paths returned zero matching paths. This is a targeted check, not proof of absence of every possible secret. Ignored private experiment evidence stays local. The review branch is ready for independent review but has not been pushed.
