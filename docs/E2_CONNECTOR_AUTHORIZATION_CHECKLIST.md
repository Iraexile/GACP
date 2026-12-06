# E2 Connector publication authorization checklist

Fixed input: `E2_FROZEN_TASK_DRAFT.json`; repository `Iraexile/GACP-Sandbox` (`1484449768`, private); actor `github:user:259805972`. Definition SHA-256: `e0b4db7ce0c1569ff860d5a22f96c93ddc803647801b5587eab92726de7d8931`. The draft passed the existing Schema validator and `definitionHash` locally. It is not published.

## Required Connector sequence

1. Read repository ID, current reviewed policy/context commit, actor, and whether this task ID or operation ID already exists. Freeze these receipts before writing.
2. `create_issue`: title and proposal body contain the entire frozen draft and operation ID. The created Issue number, URL, node ID, actual author and server time are dynamic receipts, not prefilled values.
3. `edit_issue`: replace only the new Issue's task block with the same frozen 15-field definition plus actual `issue_url` and `issue_node_id`. Recompute the definition hash and require it remain identical. Read back the Issue.
4. `create_ref`: `refs/heads/gacp/definitions/4ad7a4a7-9e71-4675-8e40-0eb82cc978bf`, initially at the reviewed Context commit. Require the Ref to be absent beforehand; no force update.
5. `put_file`: `.gacp/definitions/4ad7a4a7-9e71-4675-8e40-0eb82cc978bf/e0b4db7ce0c1569ff860d5a22f96c93ddc803647801b5587eab92726de7d8931.json` on that branch. File bytes are the finalized complete Task JSON. Read back fixed commit, raw blob and Ref tip.
6. `add_comment_to_issue`: one Schema-valid `task.created` event, revision/attempt `0`, state `proposed`, with actual Issue identity, archive fixed URL, reviewed policy/context fixed URLs and actual actor. Generate event ID and operation ID once, after earlier receipts; record them. Read back comment ID, author, timestamp and event body. Independently run `projectIssue`/replay. No Approval, Claim or completion event.

**Feasibility gate:** prior E0 evidence verified Connector `create_issue`, `fetch_issue`, `fetch_issue_comments`, and `add_comment_to_issue`. Connector capability for Issue edit, Git Ref creation and fixed file write has **not** been demonstrated. If any is absent, stop at the last verified stage and label the Issue a partial/plain proposal; do not claim full GACP publication or substitute Codex writes without separate authorization. Check available Connector operations before calling `create_issue` to avoid an orphan proposal.

## Separate budgets and scope

| Caller | Preparatory reads | Writes | Scope |
| --- | ---: | ---: | --- |
| ChatGPT Connector | Up to 30 tool/HTTP read calls | At most 5 calls: Issue create, Issue edit, Ref create, file put, event comment | Only the new Issue and definition branch above |
| Codex REST read | Up to 40 GET attempts | 0 | Repo ID, Issue/comments, exact Ref, fixed policy/context/archive |
| Codex ordinary artifact | Up to 20 GET attempts for preflight/readback | 1 restricted Git push plus 1 POST ordinary Issue comment | `refs/heads/gacp/experiments/e2/e2-bc4b52f49500666a/artifact` and `.gacp/experiments/e2/e2-bc4b52f49500666a/ARTIFACT.md` |
| ChatGPT Connector artifact check | Up to 15 read calls | 0 | Issue comment and fixed artifact bytes |

Codex REST GET counts include every actual HTTP attempt, including failed requests. Git push is separately counted. PUT/PATCH/DELETE by Codex: zero. Connector calls must be counted separately; its internal HTTP request count may not be exposed and must not be silently equated with Codex REST attempts. These are proposed authorization ceilings, **not** permission to execute.

Codex reads the formal proposal independently. Only after a separate direct user instruction may it produce the ordinary five-entry glossary; the artifact comment uses `<!-- gacp:e2-ordinary-artifact -->`, task ID, definition hash, commit, path and raw SHA-256. ChatGPT and a fresh Agent independently retrieve and hash that fixed blob. The Issue remains `proposed`; the artifact is not a formal Result. Stop on identity mismatch, unavailable Connector step, uncertain response, unexpected extra object or budget exhaustion. Do not retry uncertain writes blindly.
