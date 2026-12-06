---
name: gacp-sync
description: Recover a GACP GitHub project, inspect tasks, prepare a task proposal, or verify an ordinary artifact when the user gives a repository URL or asks for GACP synchronization. Invoke for project recovery, task discovery, proposal publishing, and ordinary result handoff; use the installed gacp CLI for evidence checks.
---

# GACP collaboration

1. **Locate.** Start from the user's GitHub repository URL. Run `gacp bootstrap --repo URL --json`, then `gacp recover --repo URL --json`. Report repository ID, fixed protocol source, verified/partial status, task evidence and ordinary artifacts. If bootstrap or remote evidence is unavailable, state the failed source and keep `executable:false`.
2. **Choose intent.** For “查看待办任务” filter the recovered Issues by verified task identity and show the effective state, not a comment's self-claimed state. For “发布任务提案” use `gacp publish-task --new-draft ...` in the bound project worktree, preview the full definition, privacy scope and hash, then use the existing authorized `--publish` path only after explicit user confirmation. A discussion alone produces a draft.
3. **Ordinary artifact.** For “同步普通成果” first obtain authorization for the work and GitHub write scope. Preserve a fixed Git commit, POSIX path and raw SHA-256. Add the reviewed ordinary-artifact comment through an authorized GitHub entry; after publication, run `gacp recover --repo URL --json` to check the independent readback. The current CLI has read-only ordinary-artifact verification; it does not publish these comments for you.
4. **Report.** Separate `ordinary_artifact` integrity from formal Result/state. Include source IDs/SHAs, stale/partial errors, and the exact operation that needs human action. Formal Claim and execution stay closed.

This Skill supplies instructions when invoked. Its presence does not guarantee automatic triggering, task completion hooks, ChatGPT access, trusted Approval, or remote synchronization. ChatGPT uses its separately authorized GitHub Connector and the project's bootstrap guide; it cannot read this local Skill by assumption.
