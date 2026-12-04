# Phase 2 工程实施计划（待批准）

日期：2026-12-04（Asia/Tokyo）；初稿始于 2026-11-27。以现有 gacp/v1、Schema 1.0.0、TypeScript/Node 提案为基础；本文件是工程计划，不是 CLI 实现或已发布安装文档。准入见 [Phase 1 报告](PHASE_1_FINALIZATION.md)。

## 产品边界

一个可安装、可初始化、可跨项目复用的本地协议工具；GitHub 是持久协作层。core/CLI 不依赖 ChatGPT、Codex、ChatGPT Work、厂商聊天存档、特定 IDE 或模型服务。Agent 仍在原有聊天/代码工作流使用受授权工具或可选 Skill。无独立账号、第二套任务数据库、付费系统、Dashboard、常驻后台或默认多 Agent 编排。

本轮新建的 [WORKSPACE_SPEC](../WORKSPACE_SPEC.md) 已给出待批准的最小路径与检索契约；实现必须以该契约及 [PROTOCOL_SEMANTICS](PROTOCOL_SEMANTICS.md) 为准，不补造过去的验收记录。工具包用单仓、单 npm 分发包；内部按模块隔离，先不引入 monorepo 服务群。

## 工程分批与完成条件

| 批次 | 输出与边界 | 必要验证 | 后续依赖 |
|---|---|---|---|
| P2.0 | 初始化可构建包、支持版本、锁文件、测试运行器；本地 tarball 安装 | 干净 Windows 环境安装/卸载、--version/doctor；Linux/macOS 基础 smoke | 最终设计批准，E0 结论或获批降级 |
| P2.1 | 协议核心库，纯函数优先，GitHub adapter 独立 | 现有固定向量、schema 正反例、状态/批准/路径/冲突语义负例 | 1-C 的确定语义 |
| P2.2 | 只读 CLI、项目定位、工作区/导航；init 仅生成待审变更 | 空/已有/嵌套目录、多 remote、fork、缓存过期、用户文件保留 | core 与工作区契约 |
| P2.3 | publish/claim/report/sync；逐段回执和故障恢复 | 真实独立测试仓库、并发/权限/断网/超时故障；不以 mock 冒充 | E0 与写路径授权；Ref 验收门槛 |
| P2.4 | Agent-neutral 行为协议、首批 Agent Skills/适配器 | 相同 core/CLI 用于两个项目，原聊天体验保留，新会话恢复 | 无厂商逻辑进入 core |
| P2.5 | 安装/升级/发行候选、文档、全套验收报告 | 包内容审计、版本不兼容拒绝、失败恢复、多项目/跨端回归 | 用户批准公开发布、许可/包名确认 |

每批独立分支和小 PR；阶段目标是可运行成果，不以“目录已建立”判完成。不本轮开始这些批次，也不在最终批准前把实施计划转为执行授权。

## 1. 协议核心库

建议内部 src/core 包含 parsing/version/schema、definition-hash、state-reducer、authorization、references、errors。外部导出 validate/computeDefinitionHash/reduceTaskEvents/checkAuthorization 等窄接口，返回 typed result 与明确错误；不含网络、全局目录探测、模型调用或私密数据上传。

执行顺序：严格 JSON/YAML 子集解析（重复 key 拒绝）→版本→结构→引用/项目→JCS/定义哈希→GitHub 实际主体→scope/时效/依赖→完整事件链与 attempt→领取凭据。观测事件不推进状态链。结果证据和退出码与“任务验收通过”分开。

artifact_ref 验证精确 commit/path 的 Git blob 原始字节，不能用 Windows checkout 可能转换的 CRLF 字节；task 哈希仍按既有 15 字段 JCS。初始核心冻结后不自动重算新协议版本；未知版本只读显示限制并拒写。

## 2. CLI 与 transport

一层 CLI 参数/输出适配，复用 core，不把语义放在命令处理器里。拟保留 init、doctor、status、tasks、publish-task、claim、report、sync；工作区/navigation 子命令仅在 C02 后定名。所有机器输出包含版本、project_id、fetched_at、source refs、stale/partial 信息；支持 --repo、--json、--non-interactive、--dry-run。dry-run 不持有 claim、不写远程。

transport 负责 REST 分页、准确 URL/节点读取、限流/重试、权限失败与回执；只接受参数化请求。凭证由已授权 GitHub App/MCP/本机认证机制注入；CLI 不能直接调用另一个产品会话的 MCP 工具，必须检测本机真正可用的 transport，避免把 ChatGPT 连接当 CLI 凭证。

Git adapter 使用参数数组；代理只读诊断/显式进程级选项，禁止自动修改全局 Git 配置。Issues 列表排除 PR；恢复不只依赖检索索引。默认 sync 协调协议数据，不发现任务就自动运行 shell。

## 3. 项目工作区与导航检索（Phase 1-C 候选已定义）

建议受跟踪目录：

- .gacp/project.json：repo ID/版本与受审权限策略。
- .gacp/context.md、decisions/、results/：现有协议位置保持。
- .gacp/definitions/<task-uuid>/<hash>.json：固定 Issue 定义证据，仅供历史验证，不保存任务状态。
- .gacp/STATUS.md：带来源 commit/comment 水位的派生快照；可删除重建。
- .gacp/README.md：面向人和 Agent 的短导航入口，链接背景、决策、任务、最近结果；不保存另一份可编辑 task status。

本地机器目录建议通过 git rev-parse --git-common-dir 后的独立 gacp-local/github.com/<repo-id>/<worktree-key>/ 存放 outbox/cache/index；经显式用户缓存目录 override 时仍绑定 host/repo ID/工作树。不能从假设 .git 永远是目录推导路径（worktree 的 .git 可能是文件）。state/outbox 为非权威待发回执，不能公开提交；init 不默认覆盖 AGENTS.md/.gitignore/用户文档。

导航从受审入口与 allowlisted 文件出发：路径/标题/正文文字/显式关系检索，返回引用、固定 SHA 和 freshness。第一版使用可重建 JSON 索引或直接扫描；不引入向量服务/全局任务库。Issue 实时状态仍直读 GitHub；缓存只读时标 stale，不能用于新领取/批准。排除 secrets、模型、数据集、链接越界；不跟随符号链接逃出根。每项目索引隔离，新 repo/fork 不能复用原 task/approval/outbox。

首页非覆盖生成、可重建本地索引、默认 20 条返回及读取预算已在 WORKSPACE_SPEC 定义为待审候选；当前没有实现，不声称导航完备。

## 4. Agent Skills 与适配器

一份 Agent-neutral 操作契约：定位项目→读取最新上下文→讨论/提案/批准分离→校验/领取→执行→真实证据报告→发布回执/失败原因。ChatGPT、Codex 适配说明放在各自目录；第三方 Agent 只需调用相同 CLI/transport，不改协议。

Skill 仅行为规范，不保证每次结束必触发；安装不得悄悄启用 Hooks/后台监听。全局安装一次、按项目配置发现；发现能力按目标产品当前官方机制实测。初版可以显式调用 Skill 或 CLI，无需接管用户原有聊天。禁止硬编码 Agent=planner/executor 或套用平台隐式审批。

## 5. 同步、幂等与故障恢复

outbox 以 host/repo ID/operation_id 隔离，保存最小 payload digest、阶段、remote receipt、重试信息，不存 token。采用临时文件+原子替换和同机进程排他；跨机器执行身份不明时停止/人工接管，不宣称磁盘锁解决分布式双活。

publish 流程按现 SPEC 分阶段：准备证据→脱敏→commit/push→固定 SHA 回读→追加事件→回读→更新摘要。超时先 reconcile，禁止重新执行任务来修复发布；同 operation 不同内容拒绝。cancel/改定义/批准到期/旧 attempt 在重试和阶段边界复查。

网络错误有界退避，遵守 Retry-After；401/403/404 分开说明，不自动升权或改规则；摘要失败不回滚成功结果。claim 使用已设计 Ref；[C01–C13](GIT_REF_CONCURRENCY_PLAN.md) 的真实结果是执行写路径放行门槛。产品默认无 polling daemon，Hooks/Actions/事件执行器以后单独授权验证。

## 6. 安装、升级与分发

先生成版本化本地 tarball，Windows 安装为默认验收；再选择公开 npm 包名/所有者和许可。安装包只含编译产物、Schema、必要模板和 Skill 资源，不含 .git、个人日志或测试仓库。包锁与供应链扫描、精确生产依赖版本、支持 Node 版本随 release 固定。

安装 CLI 不等于在 ChatGPT 取得写权限。CLI 安装、Skill 安装、GitHub 授权、项目 init 四步明确；Skill 可选，不每项目复制整套提示。升级显示工具/协议/工作区版本，向后不兼容时拒写；迁移先 dry-run、备份/审查，不覆盖用户文件。卸载不删项目知识与远程结果。发布不要求 GitHub 管理员/全局 token。

## 7. 单元、集成与产品验收

| 层次 | 场景 | 通过证据 |
|---|---|---|
| 单元 | 现有 50 Schema 例、24 正/7 负哈希向量；JCS 上游测试；状态转换、观测不推进、批准 provenance/时效、路径越界 | 固定版本测试报告；测试失败不能伪装 passed |
| transport 集成 | 多页、PR 排除、搜索滞后、401/403/404/429/5xx、成功但响应丢失 | 可用 mock 验证错误分支，但明确模拟；真实 GitHub smoke 单列 |
| Git/工作区集成 | worktree、多个 remote/fork、CRLF/raw blob、自有文件/脏工作区、不兼容版本、缓存重建/保密 | 临时 Git 仓库及 clean install 记录 |
| 写路径真实集成 | 独立授权仓库 Issue/claim ref/commit/结果回读、C01–C13 | 真实 URL/SHA、回执、失败轮、唯一实际执行计数 |
| 两项目产品验收 | A Python、B C++，同 CLI/Skill 无源码修改初始化/领取/报告，ID/队列/索引/权限不污染 | 两仓库记录与真实构建/测试；项目创建需授权 |
| 跨端 | 独立 E0 + 后续完整授权执行/发布/ChatGPT 回读；全新会话不用聊天历史恢复 | 真实产品入口的取数/写入回执，不能本地代替 |
| 安装/恢复 | Windows 干净安装、非交互、断网重试、升级/卸载不损数据 | 包版本、日志脱敏、复现步骤及限制 |

发布状态分开报告协议/CLI/Skill/同步/导航/ChatGPT read/write/新会话/多项目/事件驱动。不以“脚本能运行”代替闭环；E0 只证明通信、不证明执行或自动同步。测试预算和账户访问在实际启用前明确。

Phase 1-C 的 PR01–PR13、SEM01–SEM14、WS01–WS06 与模块映射见 [TRACEABILITY](TRACEABILITY.md)。ready 到期/定义变化按 ADR-0001 的后继任务机制，不能自行扩展现有状态机；同定义 blocked/failed/done 才 reapproved。以上是实现约束，不是启动授权。
