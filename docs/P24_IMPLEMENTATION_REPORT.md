# P2.4 minimum implementation report

Base: `7d4660b0d9e12266d5c142bc179ed38e17d37a8b`. Local implementation only; no GitHub write or source push.

## Delivered

- `src/bootstrap.ts`: strict local bootstrap parser, URL/repository ID binding, fixed protocol source Commit and four raw-byte SHA-256 checks, read-only doctor result (`verified`, `partial`, `unverified`), URL-only recovery. Source 404 and wrong repo ID close verification. The template at `templates/project/.gacp/bootstrap.json` contains placeholders and requires review before use.
- `src/ordinary-artifact.ts`: proposed ordinary marker plus the historical E2 marker, actual comment author and task/repo/definition binding, fixed regular Git blob and raw SHA-256 readback. Output explicitly distinguishes artifact integrity from formal Result/state.
- CLI: `gacp bootstrap --repo URL --json`, `gacp doctor --repo URL --json`, and `gacp recover --repo URL --json`. Recovery uses the existing GitHub reader, `projectIssue` and replay through `discoverRemoteTasks`. Missing reviewed local policy/context anchors leave task evidence partial; the bootstrap file alone cannot authorize it. Partial/unverified CLI output exits code 3.
- `skills/gacp-sync/SKILL.md`, `docs/BOOTSTRAP_GUIDE.md`, and `templates/project/.gacp/README.md`: separate Codex and ChatGPT guidance with four user intents. The Skill is globally installable but not auto-triggered or shared with ChatGPT.
- `package.json` includes the Skill, project templates and guide in local npm package contents. `npm pack --dry-run --json` listed these files and both compiled adapter modules (32 package files); no public package was published.

## Verification and limits

`npm run build` passed. New focused tests pass 4/4: valid/invalid pins, source 404, two project IDs, legacy E2 comment, changed blob, swapped task, wrong author and mixed formal marker. Full `npm test` passed 95/95 groups, preserving the prior 91 and fixed 81 protocol vectors. The final focused run also covered the partial flag for unreviewed task evidence. Tests use mock transport and local fixtures; no real two-project or fresh ChatGPT cross-session acceptance ran in this batch.

The new URL-only recovery intentionally does not promote project bootstrap declarations to trusted policy/context anchors. A real fresh-session read may show a task identity while reporting partial/unverified formal evidence. Ordinary artifact comments currently require the expected GitHub author ID supplied by the caller; workflows with a different authorized author need an explicit reviewed identity source. No new write path, Claim, Approval, Result event, background trigger, or execution capability was opened.

Next real acceptance requires separately authorized two unrelated repositories and a fresh ChatGPT Connector session: install/review the bootstrap pointers, verify source files from a pinned Commit or observe an explicit 404, recover each repo independently, verify an ordinary artifact, and ensure no task becomes executable. E2.6 remains PARTIAL PASS until the pinned Schema/hash rules are actually recovered by that new session.
