# GACP URL-first bootstrap guide

## Install and initialize

Install the package from a reviewed checkout with `npm install -g .`. Install the Codex Skill once in the global Codex skills directory (`%USERPROFILE%\.codex\skills\gacp-sync` on Windows) by copying `skills/gacp-sync/SKILL.md`; this is a separate user-controlled setup step. For a new project, copy the reviewed `.gacp/bootstrap.json` and `.gacp/README.md` templates, replace every placeholder with numeric repo IDs, full fixed commits and raw-byte SHA-256 digests, then review them through the project's normal Git process. The template is deliberately incomplete and cannot verify until filled. Existing `.gacp/project.json` and `.gacp/context.md` remain policy/context sources.

## Codex CLI

`gacp bootstrap --repo https://github.com/OWNER/REPO --json` validates project and fixed protocol source. `gacp doctor --repo URL --json` provides the same source diagnostic. `gacp recover --repo URL --json` returns tasks and ordinary artifacts using read-only GitHub transport. A partial or unverified result exits with code 3; execution remains disabled. Existing `gacp publish-task` requires a bound worktree and explicit publish confirmation. The CLI currently **reads** ordinary artifact comments; publication uses a separately authorized GitHub path.

## ChatGPT Connector

Given only the project URL, read repository numeric ID, reviewed `.gacp/bootstrap.json`, its fixed protocol commit and raw file digests, then project policy/context, Issue task definitions and all comments. Use the pinned Schema, hash and replay rules if accessible. A source 404 yields a partial result; do not substitute memory or Codex's local Skill. For proposals, distinguish discussion from confirmed publication and verify the Connector actually exposes all required write operations before starting. For ordinary artifacts, parse the comment marker, check actual comment author and repo/task identity, fetch the fixed regular Git blob, and hash raw bytes. Report artifact integrity separately from formal task state.

## Read-only acceptance checklist

Test two unrelated project repositories with distinct numeric IDs and pinned files, including wrong-repo and 404 cases. In a fresh ChatGPT session, provide only a repository URL and ask for project recovery; require independent protocol-source, task and ordinary-artifact evidence. Remote writes and new repositories need separate owner authorization. E2.6 remains PARTIAL PASS until a fresh ChatGPT session actually verifies the pinned Schema and Definition Hash algorithm.
