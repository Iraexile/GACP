# GACP — GitHub Agent Collaboration Protocol

<p align="center">
  <strong>A Shared Protocol for AI Agent Collaboration</strong>
  <br />
  Let AI agents collaborate, share context, coordinate tasks, and preserve project knowledge through GitHub.
</p>

<p align="center">
  <a href="https://github.com/Iraexile/GACP">
    <img src="https://img.shields.io/badge/Project-GACP-blue" alt="Project" />
  </a>
  <a href="https://github.com/Iraexile/GACP/blob/design/phase-0-1/SPEC.md">
    <img src="https://img.shields.io/badge/Protocol-gacp%2Fv1-blueviolet" alt="Protocol" />
  </a>
  <a href="https://json-schema.org/draft/2020-12">
    <img src="https://img.shields.io/badge/Schema-JSON_Schema_2020--12-green" alt="JSON Schema" />
  </a>
  <img src="https://img.shields.io/badge/Status-Design_Draft-orange" alt="Design Draft" />
</p>

**GACP (GitHub Agent Collaboration Protocol)** is an open, GitHub-backed protocol designed to enable multiple AI agents to collaborate on the same software project.

It provides a shared structure for project context, task management, user authorization, technical decisions, execution results, and synchronization.

Instead of relying on isolated conversations or agent-specific memory, GACP uses GitHub as a persistent collaboration layer.

**Agents may change. Project knowledge should persist.**

> **Project Status:** P2.3-A local implementation preview
>
> The protocol core and installable CLI are implemented. Task proposal publishing has local simulated coverage but no authorized real GitHub write test. Agent Skills, claim, execution, results, and automatic scheduling are not available.

---

## 📦 What's Included

GACP is designed around six core collaboration concepts:

| Component | Purpose |
|---|---|
| **Project Context** | Shared project background, goals, constraints, and technical knowledge |
| **Task** | Structured tasks with dependencies, acceptance criteria, and lifecycle management |
| **Approval** | Explicit, verifiable user authorization before execution |
| **Decision** | Persistent technical decisions and their rationale |
| **Result** | Structured execution reports, code references, tests, and evidence |
| **Event** | Append-oriented records of task lifecycle transitions and observations |

The current protocol schema defines **8 object kinds and 15 event types**, including state-transition and observational events.

The repository currently includes:

- Protocol specification and data model.
- JSON Schema definitions and validation examples.
- Task lifecycle and authorization rules.
- Definition hashing and integrity specifications.
- GitHub-based concurrency and synchronization design.
- Agent integration architecture and technical research.
- Independent experiments and end-to-end acceptance plans.

---

## 📋 Table of Contents

- [Why GACP?](#-why-gacp)
- [How It Works](#-how-it-works)
- [Getting Started](#-getting-started)
- [Security and Trust Model](#-security-and-trust-model)
- [Quick Examples](#-quick-examples)
- [Use Cases](#-use-cases)
- [Protocol Overview](#-protocol-overview)
- [Architecture](#-architecture)
- [Project Status](#-project-status)
- [Repository Structure](#-repository-structure)
- [Contributing](#-contributing)
- [FAQ](#-faq)
- [License](#-license)

---

## 🚀 Why GACP?

### The Problem: Isolated AI Agents

Modern AI agents are increasingly capable of handling different parts of software development.

For example:

- ChatGPT can research, analyze requirements, design architectures, and review code.
- Codex can implement features, debug problems, run tests, and modify repositories.
- Other agents can specialize in documentation, data analysis, testing, or research.

However, these agents often operate independently.

This creates several problems:

- **Context Fragmentation** — Project knowledge is scattered across conversations, files, and tools.
- **Repeated Handoffs** — Users must manually transfer tasks and execution results between agents.
- **Lost Decisions** — Important technical decisions disappear into conversation history.
- **Unreliable State** — Agents cannot reliably determine what has already been completed.
- **Limited Traceability** — Task descriptions, code changes, and validation evidence are disconnected.
- **Session Dependency** — Starting a new conversation often means reconstructing the entire project context.

The problem is not that individual agents cannot perform tasks.

The problem is that they lack a common collaboration protocol.

### The Solution: A Shared Collaboration Layer

GACP introduces a common protocol that allows different agents to work around the same GitHub project.

<pre>
       ChatGPT                 Codex
   Research & Design       Coding & Testing
          │                     │
          └──────────┬──────────┘
                     │
                     ▼
          GitHub Agent Collaboration
                  Protocol
                     │
          ┌──────────┴──────────┐
          │                     │
      Project Context       Task Management
          │                     │
      Decisions             Approvals
          │                     │
          └──────────┬──────────┘
                     │
                     ▼
             Persistent Results
             & Execution History
</pre>

GACP aims to make collaboration:

- **Persistent** — Project knowledge survives individual conversations and agent sessions.
- **Interoperable** — Different agents can exchange information through a common protocol.
- **Traceable** — Tasks, decisions, approvals, code changes, and results remain linked.
- **Controlled** — Users retain authority over task approval and execution.
- **Extensible** — New agents and tools can join without redesigning the entire system.

### Core Design Principles

| Principle | Description |
|---|---|
| Agent-neutral | No dependency on a particular model or agent vendor |
| GitHub-backed | Reuse GitHub Issues, Git, Commits, PRs, and Actions |
| Single source of truth | Every important data category has a defined authoritative source |
| User-controlled | Agents cannot independently grant themselves execution permission |
| Persistent context | Project knowledge is independent of chat history |
| Verifiable results | Execution reports retain links to actual evidence |
| Minimal infrastructure | Avoid introducing an unnecessary independent database or platform |

---

## 🎯 How It Works

GACP is designed around a simple collaboration lifecycle:

1. An agent reads the project's context and previous work.
2. An agent proposes a task with its rationale, scope, and acceptance criteria.
3. The user reviews and explicitly approves the task.
4. An execution agent retrieves the authorized task.
5. The agent performs the work and produces code changes and test evidence.
6. The result is published to GitHub and associated with the original task.
7. Other agents retrieve the latest project state and continue working.

### User Authorization

GACP distinguishes between proposing a task and authorizing its execution.

Users should be able to:

- **Approve** — Authorize the task within its specified scope.
- **Defer** — Postpone execution without granting permission.
- **Explore** — Discuss the task further, examine alternatives, and clarify risks.

Exploring a task does not constitute approval.

An agent must not interpret a conversation, an informal suggestion, or its own task proposal as execution authorization.

---

## 🎯 Getting Started

**Current limitation:** GACP is not yet available as an installable product. The following steps describe how to explore and review the current design.

### Step 1. Understand the Protocol

Start with the core specification:

- [SPEC.md](SPEC.md) — Protocol objects, authority, state machine, authorization, synchronization, and error handling.

### Step 2. Explore the Architecture

Read the system design:

- [ARCHITECTURE.md](docs/ARCHITECTURE.md) — Components, technology choices, and integration boundaries.
- [RESEARCH.md](docs/RESEARCH.md) — Technical research and existing project comparisons.

### Step 3. Inspect the Data Model

Explore the protocol schema:

- [JSON Schema](schemas/gacp-v1.schema.json)
- [Schema Documentation](schemas/README.md)
- [Definition Hash Specification](docs/DEFINITION_HASH.md)
- [Protocol Examples](docs/PROTOCOL_EXAMPLE.md)

### Step 4. Review Current Capabilities

- [Capability Matrix](CAPABILITY_MATRIX.md)
- [Verification Records](docs/VERIFICATION.md)
- [Design Check Results](docs/DESIGN_CHECK_RESULTS.json)

These documents distinguish implemented or verified capabilities from theoretical feasibility and pending experiments.

### Step 5. Follow Development

- [Phase 1-C Freeze Candidate](docs/PHASE_1_C_REVIEW.md) — current decisions, evidence, and remaining approval gates.
- [Product Requirements](PRODUCT_REQUIREMENTS.md) and [Workspace Specification](WORKSPACE_SPEC.md) — newly delivered Phase 1-C contracts.
- [Protocol Semantics](docs/PROTOCOL_SEMANTICS.md) and [Traceability](docs/TRACEABILITY.md) — recovery rules and acceptance mapping.
- [Phase 1 Finalization and Readiness](docs/PHASE_1_FINALIZATION.md) — historical audit at the previous baseline.
- [Phase 2 Implementation Plan](docs/PHASE_2_IMPLEMENTATION_PLAN.md) — proposed engineering batches and acceptance gates.
- [Phase 0/1 Review](PHASE_0_1_REVIEW.md)
- [Acceptance Plan](docs/ACCEPTANCE_PLAN.md)

---

## ⚠️ Security and Trust Model

Security is a fundamental part of GACP's design.

AI agents should not automatically receive unrestricted access to a project simply because they participate in its collaboration workflow.

### User Authorization

- Task execution requires explicit authorization.
- Approval is bound to a specific task definition, attempt, and execution scope.
- Changes to approved task definitions invalidate previous approvals.
- High-risk operations require separate authorization.
- Agents must verify authorization before execution and recovery.

### Data Protection

GACP follows a minimal-data principle.

It does not require automatically uploading:

- API keys, access tokens, or credentials.
- Model weights or private datasets.
- Entire conversation histories.
- Unnecessary environment variables or private files.

### Untrusted Inputs

External Issues, comments, logs, and other agent-generated content must be treated as untrusted input.

They must not automatically become executable commands or trusted instructions.

### Integrity and Traceability

GACP uses structured events, unique identifiers, definition hashes, fixed Git references, and execution evidence to improve consistency and traceability.

GitHub is not an immutable audit system, and GACP does not claim cryptographic protection against repository administrators or an unconditional zero-leak guarantee.

---

## 💡 Quick Examples

The following are conceptual workflows illustrating the intended experience. They are not currently executable integrations.

### Example 1. ChatGPT → GitHub → Codex

**Research and planning followed by implementation.**

```text
User:
  Discusses a feature with ChatGPT.

ChatGPT:
  Analyzes the project.
  Proposes a structured implementation task.

User:
  Reviews and approves the task.

GitHub:
  Stores the task and authorization.

Codex:
  Retrieves the authorized task.
  Implements the feature.
  Runs tests and publishes evidence.

GitHub:
  Stores the result and code references.
```

### Example 2. Codex → GitHub → ChatGPT

**Execution results become shared project knowledge.**

```text
Codex:
  Completes a task.
  Publishes commits, tests, and results.

GitHub:
  Preserves the execution history.

ChatGPT:
  Retrieves the latest project state.
  Reviews the changes.
  Identifies remaining issues.
  Proposes the next task.
```

### Example 3. New Session Recovery

**Continue a project without reconstructing old conversations.**

```text
New ChatGPT Session
        │
        ▼
  Locate GitHub Project
        │
        ▼
  Read Project Context
        │
        ▼
  Retrieve Decisions
        │
        ▼
  Inspect Tasks and Events
        │
        ▼
  Retrieve Latest Results
        │
        ▼
  Continue Collaboration
```

The goal is to make GitHub project data sufficient to reconstruct the relevant working state, without depending on the original conversation transcript.

---

## 🔬 Use Cases

### Software Development

Coordinate architecture discussions, implementation tasks, debugging, testing, and code reviews across multiple agents.

### AI Research Projects

Preserve research context, experimental decisions, implementation details, and reproducibility evidence across different agents and sessions.

### Multi-Agent Workflows

Allow specialized agents to collaborate through shared tasks and results without requiring all agents to use the same model or execution environment.

### Long-Term Projects

Maintain project knowledge and execution history even when individual agents, models, or conversations change.

### Multi-Repository Development

Support independent GACP workspaces for multiple projects, with separate identities, tasks, permissions, and synchronization state.

---

## 🧩 Protocol Overview

GACP separates collaboration data into several object types.

| Object | Main responsibility |
|---|---|
| Project | Stable project identity and authorization policy |
| Context | Background, goals, constraints, and technical knowledge |
| Task | Work definition and acceptance criteria |
| Approval | Verifiable authorization |
| Decision | Confirmed technical decisions |
| Result | Execution report and supporting evidence |
| Claim | Execution ownership and attempt information |
| Event | Task lifecycle and observational records |

### GitHub as the Shared Source of Truth

Different data categories have different authoritative locations.

| Data | Authoritative source |
|---|---|
| Project identity and context | Reviewed project repository files |
| Task definitions and lifecycle | GitHub Issues and valid event comments |
| Technical decisions | Reviewed Git commits |
| Execution results | Fixed result references in Git commits |
| Source code changes | Commits and Pull Requests |
| Current status | Valid Issue events, referenced results, and confirmed decisions; snapshots are rebuildable projections |

GACP does not treat a chat transcript or an independently maintained task database as the authoritative project state.

---

## 🏗️ Architecture

GACP uses a layered architecture to separate protocol rules from agent-specific integrations.

```mermaid
flowchart TB
    U["User"]
    A["AI Agents<br/>ChatGPT / Codex / Other Agents"]
    I["Agent Integrations<br/>Skills / Connectors / Optional Hooks"]
    P["GACP Protocol<br/>Context / Task / Approval / Decision / Result / Event"]
    C["GACP Core & CLI<br/>Validation / Sync / Recovery / Navigation"]
    G["GitHub<br/>Issues / Commits / PRs / Git Refs / Actions"]

    U --> A
    A --> I
    I --> P
    P --> C
    C --> G
    G --> C
    C --> P
    P --> A
```

*Target architecture; implementation and integration validation are still pending.*

### Architecture Layers

**1. Agent Layer**

Existing AI agents handle research, planning, coding, testing, and review.

**2. Integration Layer**

Agent-specific Skills, connectors, and optional hooks provide access to GACP workflows.

**3. Protocol Layer**

Defines the shared data structures, authorization rules, task lifecycle, and synchronization semantics.

**4. Core and CLI Layer**

Provides reusable validation, repository navigation, synchronization, error handling, and recovery mechanisms.

**5. GitHub Layer**

Provides persistent storage and native collaboration primitives.

The protocol itself should not depend on a specific CLI, Skill, model, or IDE.

---

## 📈 Project Status

**Current stage: P2.3-A proposal implementation review**

Phase 1-C now supplies new PRODUCT_REQUIREMENTS and WORKSPACE_SPEC documents; these do not retroactively certify Phase 1-A/1-B acceptance. The architecture is accepted; the 0.2.0-draft semantic and workspace candidate awaits final approval. GACP does not require ChatGPT Work; users keep their existing ChatGPT and Codex workflows.

| Phase | Description | Status |
|---|---|---|
| Phase 0 | Feasibility research and technology selection | Completed design work |
| Phase 1 | Protocol, Schema, and architecture design | Design published; final review pending |
| E0 | Independent ChatGPT write experiment | Core round trip, one freshness probe and discussion negative passed; approval provenance blocked |
| Phase 2 | Core CLI and local proposal implementation | P2.0–P2.2 preview built; P2.3-A under review; Agent Skill not started |
| Phase 3 | Multi-project and reliability validation | Not started |
| Phase 4 | End-to-end cross-agent acceptance testing | Not started |

### Current Limitations

- Installable CLI is a local preview; no npm public release or real proposal write acceptance yet.
- No released GACP Skill.
- No synchronization daemon or service.
- No implemented GitHub Actions workflow.
- Core on-demand ChatGPT ↔ GitHub ↔ Codex communication is verified in [GACP-E0-001](docs/experiments/E0/GACP-E0-001.md); automatic synchronization and full protocol execution remain unverified.
- No completed two-project isolation or fault-recovery tests.
- No completed fresh-session recovery test.

See the [Capability Matrix](CAPABILITY_MATRIX.md) for detailed evidence and limitations.

---

## 📂 Repository Structure

```text
GACP/
│
├── README.md
├── SPEC.md
├── CAPABILITY_MATRIX.md
├── PHASE_0_1_REVIEW.md
│
├── schemas/
│   ├── README.md
│   ├── gacp-v1.schema.json
│   └── vectors/
│
└── docs/
    ├── ARCHITECTURE.md
    ├── RESEARCH.md
    ├── VERIFICATION.md
    ├── ACCEPTANCE_PLAN.md
    ├── CHATGPT_WRITE_EXPERIMENT.md
    ├── DEFINITION_HASH.md
    ├── GIT_REF_CONCURRENCY_PLAN.md
    ├── PROTOCOL_EXAMPLE.md
    └── DESIGN_CHECK_RESULTS.json
```

---

## 🤝 Contributing

GACP is currently in the design stage.

Contributions and discussions are welcome, especially in the following areas:

- Agent-neutral protocol design.
- GitHub-based collaboration and synchronization.
- Task authorization and lifecycle management.
- Data integrity and concurrency control.
- Cross-agent interoperability.
- Multi-project isolation and recovery.
- Security and permission boundaries.

### How to Contribute

1. Read the [protocol specification](SPEC.md).
2. Review the [architecture](docs/ARCHITECTURE.md).
3. Check existing design discussions and known limitations.
4. Open a GitHub Issue to propose changes or discuss an idea.
5. Submit a Pull Request for changes that have been discussed and agreed upon.

Please distinguish proposed features from implemented and verified capabilities.

---

## ❓ FAQ

### Is GACP an AI agent?

No. GACP is a collaboration protocol and supporting tool architecture. It does not provide its own AI model or agent runtime.

### Does GACP replace GitHub Issues?

No. GitHub Issues are part of the underlying task management and lifecycle infrastructure.

### Does GACP require ChatGPT and Codex?

No. They are representative examples. GACP is designed to be agent-neutral.

### Does GACP automatically synchronize every agent?

Not currently. Automatic synchronization is a design goal, not an implemented capability. Actual behavior will depend on available integrations, permissions, and validated execution mechanisms.

### Does GACP require a separate database?

The current design prioritizes GitHub as the shared persistence layer and avoids introducing an independent task database.

### Can I install GACP today?

An unreleased P2.0/P2.1 preview can be built locally with `npm ci`, `npm test`, and `npm pack`. Install the resulting tarball in a separate directory and run `gacp doctor`. It is not publicly published, and task execution is disabled. See [first-batch report](docs/P2_FIRST_BATCH_REPORT.md).

### Are the JSON examples real tasks?

No. The protocol examples and schema vectors contain fictional test fixtures. Structural validity does not imply real authorization or execution.

---

## 📄 License

The project license has not yet been finalized.

A license will be selected and published before the first public implementation release.

---

<p align="center">
  <strong>GACP</strong>
  <br />
  A shared protocol for agents.
  <br />
  Persistent knowledge for projects.
  <br />
  Control in the hands of users.
</p>
# P2.2 只读预览记录（历史基线）

此分支提供可安装的只读预览。Node.js 26 LTS：`npm ci && npm run build`；本地包可用 `npm pack` 后 `npm install --prefix <隔离目录> ./gacp-protocol-0.1.0.tgz` 安装。Windows 在隔离目录运行 `node_modules/.bin/gacp.cmd`；macOS/Linux 使用 `node_modules/.bin/gacp`。尚未公开发布 npm 包。

命令：`gacp doctor --json`、`gacp status --json`、`gacp tasks --json`、`gacp sync --json`、`gacp init --dry-run --json`、`gacp find <文字或路径> --json`。可加 `--cwd <Git 工作树>`、`--remote <名称>`；多个 remote 必须显式选择。`init --apply` 仅创建缺失的通用 `.gacp/README.md` 导航入口，已有不同内容时拒绝覆盖；不会创建或激活项目策略。`GITHUB_TOKEN` 或 `GH_TOKEN` 可用于只读 REST 请求；无令牌时仅匿名读取公开仓库。doctor 显示认证检测状态，永不输出令牌。

CLI 输出的 Issue、评论、固定 Git blob 读取结果是来源证据；`evidence_state: unverified` 和 `executable: false` 表示尚未取得可信执行批准。只读 `sync` 可在 Git 元数据下保存隔离缓存；断网时旧缓存标 `stale`、`partial`。不要把公开 Issue 作者或评论正文当成用户批准。当前不会领取、执行或发布结果。详细验收边界在源码仓库的 `docs/P2_2_READONLY_REPORT.md`。

## P2.3-A 本地提案预览

当前实现增加两阶段待审初始化和非执行型任务提案发布。下面的 `--publish` 仅用于经所有者明确授权的目标仓库；本分支尚未做真实远程发布验收。所有命令均不领取或执行任务。

```powershell
gacp init --dry-run --actor github:user:123 --json > plan-policy.json
gacp init --apply --plan plan-policy.json --json
# 审查并提交 project.json 后，再以其固定 commit 生成 Context：
gacp init --dry-run --actor github:user:123 --policy-commit <POLICY_SHA> --json > plan-context.json
gacp init --apply --plan plan-context.json --json
# 审查并提交 Context 后，在本机核验两个固定远程 blob 并记录锚点：
gacp review-anchors --policy-commit <POLICY_SHA> --context-commit <CONTEXT_SHA> --confirm-repo-id <REPO_ID> --json
gacp find 'path:.gacp/' --limit 20 --offset 0 --json
gacp find 'relation:<TASK_OR_POLICY_ID>' --json
gacp find 'keyword' --local --json
gacp publish-task --new-draft --title 'Example' --description 'Review a file' --acceptance 'Record the result' --actor github:user:123 --json
gacp publish-task --file <LOCAL_DRAFT_JSON> --json
# 仅在明确授权的测试仓库：
gacp publish-task --file <LOCAL_DRAFT_JSON> --publish --confirm-repo-id <REPO_ID> --confirm-definition-hash <SHA256> --json
```

新草稿保存在 Git 元数据下的隔离 outbox，预览不进行远程写入。`review-anchors` 的本地确认不等于可跨机器验证的 Approval；`status/tasks` 中任何对象仍为 `executable:false`。发布不确定时会停下并要求人工核对远程对象。实际覆盖、复现和未验收项见 [P2.3-A 报告](docs/P2_3A_IMPLEMENTATION_REPORT.md)。
