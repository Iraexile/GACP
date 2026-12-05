# P2.2 只读实施与验收报告

基点 `90b0693f0149263a8b8a6aa01d173d70b53dd225`；分支 `codex/p2-readonly`。日期 2026-12-05（Asia/Tokyo）。本批没有远程写入、claim、任务执行、自动批准、后台调度、公开发行或合并。ADR-0002 保持 proposed。

## G1–G3 核心收口

新增 `test/p22-core-gates.test.mjs` 与调整旧 R1 后，基点运行 `npm test`：G1 异哈希垃圾、G2 批准内容及裁决关联、旧 R1 分类共 4 项失败；修复后全套通过。G1 只让可信事件进入异 H 致命错误扫描；无权异 H 或复用 ID 留 audit，不污染有效链。G2 Replay 记录从选中批准事件导出的完整 Approval JCS SHA-256；门禁核对整个对象，包括 scope、risk、expires_at、authorization_receipt。冲突裁决还要匹配当前 approval_id。G3 在 supervised 模式下要求**可信 wire 批准且绑定的本地确认**，四种组合中仅两者都有时本地门禁允许；本地确认不能生成 ready 或替代 wire Approval。

目前 E0.6 原生批准来源仍 blocked。尚无经实际验证、可跨机器核验的链上批准发布路径，因此门禁的本地正例只是输入已受信时的逻辑测试；真实领取和执行仍关闭。`authorizationReceiptVerified` / `verifyLocal` 由未来受信适配器提供，布尔自报不是证据。

## P2.2 模块与运行

| 模块 | 已实现 | 边界 |
|---|---|---|
| `src/github-read.ts` | GitHub REST 只读、令牌/匿名检测、repo 数值 ID、Issue/评论分页、PR 排除、真实作者及时间、固定 commit→tree→raw blob | 未验证私有仓库 token；429/超时由本地模拟分支覆盖，真实故障未触发 |
| `src/workspace.ts` | Git 根、remote、repo ID、worktree key、本地隔离目录；多 remote 要求显式选择；非覆盖 init dry-run/apply | 初版 apply 只写待审导航入口，不生成未批准 project/context |
| `src/readonly.ts` | status/tasks/sync 快照、真实来源水位、stale/partial 缓存；受跟踪小文本导航查询及本地可重建查询索引 | 仅提取唯一任务 JSON 块和 Schema/Issue 身份；不宣称完整事件链已验证；索引仅为本地查询投影 |
| `src/cli.ts` | doctor、status、tasks、sync、init、find；`--json`、`--cwd`、`--remote` | 全部 `executable:false`；无写任务命令 |

复现：`npm ci`、`npm test`、`npm pack --json`；在 Git 工作树中 `node dist/cli.js doctor --json`、`status --json`、`tasks --json`、`sync --json`、`init --dry-run --json`、`find <query> --json`。Windows 隔离安装：`npm install --prefix .p2-smoke --ignore-scripts ./gacp-protocol-0.1.0.tgz`，执行 `.p2-smoke\node_modules\.bin\gacp.cmd --version` 和 `doctor --json`，再 `npm uninstall --prefix .p2-smoke gacp-protocol`。`init --apply` 只在用户选定的目标项目中运行；本报告未对公共 GACP 仓库运行。

## 实际结果与证据等级

`npm ci --no-audit --no-fund` 从锁文件干净安装成功；随后 `npm test` 构建和 **33/33 测试组通过**，原固定 50 个 Schema、24 个哈希正例、7 个负例未改。新增单元测试使用显式 fake fetch；临时本地 Git 工作区实际验证多 remote、`.git` 文件式 worktree、非覆盖及幂等；缓存断网分支是本地模拟。最终 `npm pack --json` 生成 15 项本地包，仅 README、package.json、dist 和 Schema；隔离 Windows 安装、版本、doctor、卸载成功。Linux/macOS smoke 未执行。

真实只读 GitHub REST（匿名公开读取）返回 `Iraexile/GACP` repo ID **1469509149**。CLI status 完整读取时 `partial:false`、`stale:false`，Issue 集合排除 PR #1，保留 Issue #2：Issue ID 6790417597，评论水位 7416434429，评论数 2。远程评论作者均为 Iraexile（用户 ID 259805972），评论 ID 7409287002、7416434429，服务端 `created_at` 分别是 `2026-12-04T10:51:33Z`、`2026-12-04T15:48:34Z`。这里是 REST 返回，不替换先前插件曾返回的 null。

固定提交 `90b0693f0149263a8b8a6aa01d173d70b53dd225` 的 `SPEC.md` 经 GitHub commit→tree→blob 读取：mode `100644`，Git blob SHA `6eda999d4c28f425d99adf512f45056528f2c9c2`，长度 17,709 字节，原始字节 SHA-256 `c94dbc4a8da6b1312863066d7d888ad3732f12616c1030e2773742da626a6c6f`；与本地 `git show <commit>:SPEC.md` 字节长度及 SHA-256 一致。这是真实远程只读证据，不是批准或执行验收。

## 覆盖矩阵

“局部”只代表该列有本地断言，“远程只读”表示本次实际 API 读取；恢复/执行流程没有进行。完整逐列预期仍以 [语义附录](PROTOCOL_SEMANTICS.md) 和 [工作区规范](../WORKSPACE_SPEC.md) 为准。

| ID | 允许 | 拒绝 | 恢复 |
|---|---|---|---|
| SEM01 | 局部：时效门禁 | 本地：到期拒绝 | 未验收 |
| SEM02 | 局部：固定 H | 本地：异 H 分类 | 未验收 |
| SEM03 | 远程只读：固定 blob；任务档案未验收 | 本地：错 repo/身份拒绝 | 未验收 |
| SEM04 | 未验收 | 局部：无批准拒绝 | 未验收 |
| SEM05 | 局部：attempt/Approval 内容 | 本地：旧 Approval 拒绝 | 未验收 |
| SEM06 | 本地：合法分叉裁决 | 本地：垃圾隔离、遗漏冻结 | 本地：同选择补充；远程未验收 |
| SEM07 | 本地：首裁决固定 | 本地：改选无效 | 未验收 |
| SEM08 | 局部：固定来源 | 本地：伪造对象拒绝 | 未验收 |
| SEM09 | 远程只读：真实 raw blob | 本地：mode/CRLF/LFS 拒绝 | 未验收 |
| SEM10 | 本地：wire 合法路径 | 本地：非法路径拒绝 | 未验收 |
| SEM11 | 本地：保守 glob | 本地：跨段拒绝 | 未验收 |
| SEM12 | 本地：普通 worktree | 局部：路径/链接拒绝 | 未验收 |
| SEM13 | 本地：raw 一致门禁 | 本地：变化拒绝 | 未验收 |
| SEM14 | 未验收 | 局部：过期新执行拒绝 | 未验收 |

| ID | 允许 | 拒绝 | 恢复 |
|---|---|---|---|
| WS01 | 局部：同 CLI 仓库绑定 | 本地：多 remote 歧义拒绝 | 未验收：双真实项目 |
| WS02 | 本地：dry-run/幂等 apply | 本地：异内容零覆盖 | 本地：人工改正后重试 |
| WS03 | 本地：`.git` 文件式 worktree 隔离 | 本地：多 remote 需选择 | 未验收：路径别名全覆盖 |
| WS04 | 本地：缓存重建/断网 stale | 未验收：outbox 损坏（写路径未启用） | 本地：再次读取可重建 |
| WS05 | 远程只读：Issue/评论分页 | 本地：分页不全标 partial、断网 stale | 未验收：新会话全协议恢复 |
| WS06 | 局部：跟踪小文本导航 | 本地：隐私路径拒绝 | 未验收：预览发布 |

| PR | 状态 |
|---|---|
| PR01 | Windows 本地包安装/执行/卸载通过；跨平台未测 |
| PR02 | 部分：dry-run、非覆盖导航 init；完整策略初始化未实现 |
| PR03 | 未实现：任务发布 |
| PR04 | 部分核心：双批准门禁；真实 provenance blocked |
| PR05 | 未实现：领取/执行/结果发布 |
| PR06 | 部分：只读导航；全新会话完整上下文恢复未验收 |
| PR07 | 部分：按需只读 sync；无自动触发 |
| PR08 | 部分：只读 stale/partial；写入 outbox 未实现 |
| PR09 | 部分：repo/worktree 隔离本地测试；双真实项目未验收 |
| PR10 | 50/31 固定向量及核心回归通过；完整 SEM 未验收 |
| PR11 | 部分：路径/敏感文件拒绝；真实发布安全未验收 |
| PR12 | 沿用独立 E0 证据；本批未做 ChatGPT 新实验 |
| PR13 | 未实现：Agent Skill |

剩余关键问题：目前只读 CLI **没有可信 Approval 来源适配器**，不会输出可执行任务；未验证真实 401/403/429、私有仓库、超时及断网服务端行为；完整项目模板、两独立真实项目、新会话恢复和全部执行/恢复场景仍待后续验收。不能把本次远程读取等同于完整协议闭环。
