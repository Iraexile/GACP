# GACP P2.2 加固与 P2.3-A 提案发布报告

审核基线：`62f86f64c934d5f0a0216951fcbf9b40033e3306`。实施分支：`codex/p23a-proposal`。2026-12-05（Asia/Tokyo）。本次没有远程 Issue/评论/Ref/文件写入，没有 claim、执行、自动批准、后台调度、合并或 npm 公开发布。ADR-0002 仍为 proposed。

## 模块与边界

| 模块 | 本次实际交付 | 验收边界 |
|---|---|---|
| `src/safe-file.ts`、`workspace.ts` | 逐段真实路径、链接/reparse 检查，`wx` 新文件保护；持久 `binding.json` 绑定 host、repo ID、remote、根与 worktree key；离线只用唯一匹配的旧绑定 | Node 路径检查与写入之间无法原子持有所有祖先目录句柄；对抗恶意并发替换的竞态安全未验收，见风险 R1 |
| `src/init-full.ts` | 两阶段生成待审 README/project，然后以固定 policy commit 生成 Context；预检冲突、重复 init 不改现有字节；固定远程 policy/Context 对象核验后可在本机记录审查锚点 | 本地 `reviewed` 是显式本机确认记录，**不是**跨机器可验证的 Approval 或执行许可；策略审查链的真实端到端验证未做 |
| `src/readonly.ts`、`projection.ts` | 默认从绑定的固定 Git commit 搜索，`--local` 显式查看工作树；路径前缀、正文、标题、显式关系、limit/offset、跳过原因、source SHA/blob ID；任务提取后核对 Issue、实际作者、task.created、固定定义与 policy/Context，调用核心重放得到已验证 `proposed` | 后续批准/执行事件尚未接入可信证据适配；它们显示为未核验声明，所有对象 `executable:false`；本次没有真实 GACP 任务可远程验证投影 |
| `src/github-write.ts`、`publish.ts` | 显式任务草稿、哈希预览；`--publish` 需仓库 ID/定义 H 双确认、当次 token 身份与本机已审锚点；Issue→回读→固定定义分支/blob→task.created 评论→回读；本地 outbox 分段记录与不确定操作 intent | 远程发布未获独立测试仓库与具体写入授权，**仅本地模拟通过**。不确定且远端查不到时停下人工核实，不自动重做副作用。没有结果写入或任务执行 |
| `src/state.ts` | H4：作者可信但具体事件未经独立授权时，异定义哈希事件留 audit，不进入 fatal 扫描；可信合法异 H 仍 fatal | 回归为本地 fixture；真实远程事件授权适配未验收 |

## 复现命令与实际结果

在 Node `v26.14.0`、Windows `win32`：

```powershell
npm run build
npm test
npm pack --pack-destination .p2-smoke --json
npm install --prefix .p2-smoke/install --no-audit --no-fund .p2-smoke/gacp-protocol-0.1.0.tgz
& .p2-smoke/install/node_modules/.bin/gacp.cmd --version
node .p2-smoke/install/node_modules/gacp-protocol/dist/cli.js doctor --json
npm uninstall --prefix .p2-smoke/install --no-audit --no-fund gacp-protocol
```

`npm run build` 通过；`npm test` **47/47 测试组通过**，含原固定 Schema **50** 例、哈希 **24 正例 + 7 负例**，以及既有核心回归。Windows junction 测试需允许在临时目录创建 junction，因此完整测试在获授权的扩展本地环境运行。`npm pack` 仅含 README、package.json、`dist/` 和 `schemas/gacp-v1.schema.json`；没有 `.git`、outbox、token、样本数据或私有文件。隔离安装创建 `gacp.cmd`，版本返回 `0.1.0`，doctor 返回协议 `gacp/v1`、Node 支持、`execution_enabled:false`；卸载成功。Linux/macOS 未运行。

`node dist/cli.js init --dry-run --actor github:user:259805972 --json` 在当前 GACP 工作树仅输出三个待审路径：README/project `create`、Context `pending_policy_review`，未写受跟踪文件。`publish-task --new-draft ...` 实际在 `.git/gacp-local/.../outbox/drafts/` 创建**合成的本机草稿**，随后 `publish-task --file <草稿路径> --json` 返回 repo ID `1469509149`、定义 H `0582bc152867c72c7fcb33c1291c0fe3992a892084ba74b9a5ba22722de6157b`、`remote_writes:false`、`proposed_only:true`。没有运行 `--publish`。

本地模拟测试核对：重复调用仅一条 Issue/一条 task.created 评论；创建成功但响应丢失时先从远端列表找已有 marker；列表仍不可见时停止并要求人工核实；固定定义与事件再由只读投影核对；错误作者被拒。模拟不代表真实 GitHub 写入通过。H4 回归在修复前失败、修复后通过。H1–H3 与 P2.3-A 的新增测试均已通过；没有保存全部新增测试的修复前红测回执，不追认“先红后绿”证据。

真实只读 GitHub REST：`node dist/cli.js status --json` 返回 `Iraexile/GACP` 数值 ID **1469509149**、`identity_fresh:true`、`stale:false`、`partial:false`；Issue #2 ID **6790417597**，评论 ID **7409287002**、**7416434429**，真实作者 **Iraexile**（ID **259805972**），服务端 `created_at` 分别为 `2026-12-04T10:51:33Z` 和 `2026-12-04T15:48:34Z`。Issue #2 没有 GACP task marker，因此正确显示为未核验通信 Issue，`executable:false`。固定提交 `62f86f64...` 的 `SPEC.md` 经 GitHub commit→tree→raw blob 读取：mode `100644`、blob SHA `6eda999d4c28f425d99adf512f45056528f2c9c2`、17,709 字节、SHA-256 `c94dbc4a8da6b1312863066d7d888ad3732f12616c1030e2773742da626a6c6f`。

将 CLI 的代理故意指向 `127.0.0.1:9` 后，实际 CLI 从本机绑定和缓存返回同一 repo ID，但 `identity_fresh:false`、`stale:true`、`partial:true`、`executable:false`，错误含 `LIVE_READ_FAILED: NETWORK_UNAVAILABLE`；不是实时 GitHub 新证据。

## 覆盖矩阵

`本地` 为 fixture、临时 Git 工作树或 Windows 文件系统测试；`真实只读` 为本次 GitHub REST；`未验收` 不得被 mock 替代。完整允许/拒绝/恢复场景定义见 `docs/PROTOCOL_SEMANTICS.md` 和 `WORKSPACE_SPEC.md`。

| ID | 允许 | 拒绝 | 恢复 |
|---|---|---|---|
| SEM01 | 本地：历史时效门禁 | 本地：到期拒绝 | 未验收：后继真实任务 |
| SEM02 | 本地：固定 H | 本地：可信异 H fatal、未授权异 H audit | 未验收：远程历史恢复 |
| SEM03 | 本地：Issue/档案/事件投影；真实只读：raw blob | 本地：错 repo/作者/H 拒绝 | 未验收：远程任务档案补取 |
| SEM04 | 未验收：执行器 checkpoint | 本地：无批准拒绝 | 未验收：真实执行恢复 |
| SEM05 | 本地：attempt/Approval 内容 | 本地：旧 Approval 拒绝 | 未验收：真实接管 |
| SEM06 | 本地：合法分叉裁决 | 本地：垃圾隔离、遗漏冻结 | 本地：同选择补充；远程未验收 |
| SEM07 | 本地：首裁决固定 | 本地：改选无效 | 未验收 |
| SEM08 | 本地：固定来源链接与本机锚点 | 本地：伪造对象拒绝 | 未验收：可信授权链重建 |
| SEM09 | 真实只读：Git raw blob | 本地：mode/CRLF/LFS 拒绝 | 未验收 |
| SEM10 | 本地：合法 wire 路径 | 本地：非法路径拒绝 | 未验收 |
| SEM11 | 本地：保守 glob | 本地：跨段拒绝 | 未验收 |
| SEM12 | 本地：普通 worktree | 本地：junction/cache 越界拒绝 | 未验收：恶意竞态/大小写别名全覆盖 |
| SEM13 | 本地：raw 一致门禁 | 本地：policy/context 变化拒绝 | 未验收 |
| SEM14 | 未验收：真实 reviewer | 本地：过期执行拒绝 | 未验收 |

| ID | 允许 | 拒绝 | 恢复 |
|---|---|---|---|
| WS01 | 本地：repo/worktree 绑定 | 本地：多 remote 歧义拒绝 | 未验收：两个真实项目 |
| WS02 | 本地：两阶段 init、重复字节不变 | 本地：不同内容冲突 | 本地：人工审查后再试 |
| WS03 | 本地：文件式 `.git` worktree 隔离 | 本地：junction 越界 | 未验收：路径竞态与别名全覆盖 |
| WS04 | 本地：缓存离线降级、outbox intent | 本地：损坏/错身份缓存拒绝、响应不明停止 | 本地：远端可见后继续；真实写恢复未验收 |
| WS05 | 真实只读：Issue/评论；本地：固定导航 | 本地：分页 partial、断网 stale、超限跳过 | 本地：offset 继续；新会话全协议未验收 |
| WS06 | 本地：任务草稿与完整预览 | 本地：敏感路径、链接、越界拒绝 | 未验收：真实发布隐私审核 |

| PR | 当前状态 |
|---|---|
| PR01 | Windows pack/install/bin/doctor/uninstall 通过；Linux/macOS 未测 |
| PR02 | 两阶段待审 init、dry-run、非覆盖本地通过；真实项目激活未验收 |
| PR03 | 发布协议本地模拟通过；真实 Issue/档案/事件写入未验收 |
| PR04 | 核心 fail-closed；E0.6 provenance blocked，真实可信 Approval 路径未实现 |
| PR05 | 未实现：claim、执行、结果回传 |
| PR06 | 固定 SHA 导航、来源/关系查询本地通过；跨会话完整恢复未验收 |
| PR07 | 按需只读 sync；无自动触发 |
| PR08 | outbox/intent 本地模拟，离线回退真实 CLI；真实写故障未验收 |
| PR09 | 本地多 remote/worktree 隔离；双真实项目未验收 |
| PR10 | 原 81 固定用例及 47 测试组通过；完整 SEM 远程/执行列未验收 |
| PR11 | 敏感路径拒绝、包内容检查本地通过；发布内容人工隐私审查仍需完成 |
| PR12 | 沿用已归档 E0 通信证据；本批无新 ChatGPT 写实验 |
| PR13 | 未实现 Agent Skill；本批不启动 |

## 复审前的剩余问题

1. **R1 路径竞态**：现有逐段检查、`O_EXCL`/`O_NOFOLLOW` 与写后复核能拒绝已存在链接；Node 不能对所有祖先目录进行原子 handle-relative 写入。并发恶意替换的严格保证未通过，不能把 H1 判为完全验收；真实写路径开放前需平台能力验证或更保守地禁用受影响操作。
2. **R2 远程写入**：用户没有授权独立测试仓库，本批没有运行 GitHub create/update/ref/comment；真实 API 行为、权限、最终一致性与恢复未验收。当前公共 GACP 仓库未被用作发布测试目标。
3. **R3 信任**：本机锚点确认只授权提案工具访问已审输入，不证明跨 Agent 用户批准。E0.6 仍 blocked，ADR-0002 proposed，supervised 执行的 wire Approval 路径仍待解决。任何任务都不可执行。
4. **R4 初始 dry-run**：对尚未生成的 project/context，预览会生成临时 UUID/时间；再次 `--apply` 将生成不同值。它展示路径与策略草案，不是逐字节可复现的冻结计划。完整“先审具体字节再应用”流程仍待补强。
5. **R5 审查与覆盖**：本地模拟通过不等于两个真实项目、私有仓库、远程发布、真实执行或无人值守通过。多机器并发 outbox 和分支裁决未验收；真实 401/403/429/超时仅本地分支模拟。

后续代码审核应先核对 R1/R4 和发布语义，再由所有者指定独立测试仓库与具体写入范围开展真实 P2.3-A 测试。P2.3-B/C 保持关闭。
