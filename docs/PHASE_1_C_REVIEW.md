# Phase 1-C 最小设计收口与冻结候选

2026-12-04（Asia/Tokyo）。审核输入基线：585d162dcf9fd44a17a34ba0b025770ce40c7d87。当前交付是 **0.2.0-draft 冻结候选，等待最终批准**；未启动 Phase 2，未自动合并，未创建测试仓库或通信 Issue。

## 来源与已认可方向

用户本轮最终审核已认可：gacp/v1/Schema 基线、GitHub 共享持久层、Issue 定义与有效事件权威、TypeScript + Node LTS/单 npm 包、Agent-neutral core 与边缘适配、全局 Skill/独立项目配置、Git Ref claim 及 C01–C13 门槛、可重建 STATUS/index、无独立任务库/Work/默认自建 MCP、Hooks/后台调度非 MVP 必需。本文不重启这些讨论，也没有重复 Phase 0 调研。

再次检查当前本地树和可见 Git 分支历史，未找到旧 PRODUCT_REQUIREMENTS/WORKSPACE_SPEC。按用户明确指示本轮新建最小版本；不把当前交付追认成 Phase 1-A/1-B 曾验收。旧 [PHASE_1_FINALIZATION](PHASE_1_FINALIZATION.md) 与 [PHASE_0_1_REVIEW](../PHASE_0_1_REVIEW.md) 保留历史证据并标注后继报告。

## C01–C05 交付结果

| 项 | 本轮完成的设计交付 | 状态 |
|---|---|---|
| C01 | [PRODUCT_REQUIREMENTS](../PRODUCT_REQUIREMENTS.md)：实际用户流程、13 项 MUST 的操作验收、可选与非目标；本报告提供阶段证据索引 | 文档完成，待最终批准 |
| C02 | [WORKSPACE_SPEC](../WORKSPACE_SPEC.md)：受跟踪/机器路径、repo/worktree 绑定、非覆盖 init、恢复、导航及隐私 | 文档完成，待最终批准 |
| C03 | [PROTOCOL_SEMANTICS](PROTOCOL_SEMANTICS.md) S01–S05：历史与门禁、到期/变更/接管/冲突确定算法 | 文档完成，ADR 取舍待批准 |
| C04 | S02/S05–S07：固定定义、受审 policy/context、raw blob、路径/glob/Windows 拒绝边界 | 文档完成，语义场景待实现 |
| C05 | [TRACEABILITY](TRACEABILITY.md)：需求→协议→模块→允许/拒绝/恢复场景 | 文档完成；没有将场景标为运行通过 |

## D01–D08 的处理结果

| 决策 | 处理结果 | 是否仍需用户批准 |
|---|---|---|
| D01 缺失文档/阶段证据 | 本轮新建两文档；历史阶段验收仍不补签 | 新交付随冻结候选审核 |
| D02 产品范围 | 已认可方向，PR01–PR13/OPT/NG 转成可操作契约 | 不重开架构；本轮细化验收待批准 |
| D03 工作区 | W01–W06 明确路径、目录绑定、非覆盖、隔离、查询预算和失败恢复 | 本轮候选契约待批准 |
| D04 到期/定义/恢复/冲突 | 既有状态机保持；见 ADR-0001；同 attempt 恢复不发新 started；裁决固定首个有效选择、输家后代永久失效 | **需确认后继任务取舍与冲突算法** |
| D05 固定证据/信任/路径 | task.created 固定定义档案；来源 pin+审查链；原始 blob；保守 glob 子集和 Windows 拒绝规则 | 本轮语义收紧待批准 |
| D06 E0 | 候选时仅文件读取；后续 E0.1–E0.4 核心双向通信 passed，见文末补充 | freshness / approval_provenance 仍待专项验证，完整执行未放行 |
| D07 栈与分发 | 用户已认可 TypeScript/Node LTS/单 npm 包，不再比较替代栈 | 具体受支持 Node/依赖版本实施时核实固定 |
| D08 许可/发布主体 | 本轮不发布包、不选商业系统 | 公开发行前所有者确认许可、包名/主体与发布权限；不阻塞设计审查 |

### 最重要的待批取舍

[ADR-0001](adr/0001-preserve-v1-recovery.md) 选择不扩展 ready→ready 或定义修订事件。ready 批准过期：取消旧任务，新建关联后继任务并明确批准。进入 task.created 后修改定义：过去事件按固定档案验证，当前门禁关闭，改动进入后继任务；done/cancelled 历史不重写。同定义 blocked/failed/done 仍用原 reapproved，attempt+1。

代价是某些续批需要一个新 Issue；未来 CLI 可提供显式多步引导，但不隐瞒旧任务取消或自动继承批准。此方案明确不支持“同一个 ready Issue 原地续期”。如最终审核不接受该体验，应在设计阶段另批窄版本变更，而非让实现者绕过状态机。新增档案需要 Contents write 的受信发布者；只有 Issues write 的 ChatGPT 入口可发布草稿，补齐档案/created 前不能执行。

## 版本与一致性

- protocol 仍 gacp/v1，wire schema_version 仍 1.0.0；原 Schema 与三份固定向量均保持原字节。Schema 标题 0.1.0-draft 是结构来源，当前规范草案为 0.2.0-draft，区分记录，不伪造结构升级。
- task 哈希仍固定 15 个纳入字段、5 个排除字段；没有默默把 policy/context/links 纳入哈希。新增固定链接仅定位可核验证据，不可独立授权或扩大 scope。
- 8 类对象、15 类事件、11 行状态机不变。增加的“门禁/初始化进度”不是 task.status；definitions、STATUS、index、outbox 均不是第二任务库。
- 旧结构样例缺语义证据仍可 Schema-valid，但不能执行；0.1 草案数据不能静默升级为满足 0.2。缺档案/信任链明确拒绝并人工恢复原证据。
- SPEC、哈希说明、Schema README、架构、实施计划、验收计划、能力矩阵及首页已同步指向当前契约；旧历史检查报告保留原日期/结果，不伪装重跑。
- Research Studio 通过外部 Adapter 读取既有对象与 artifact_ref；未确认 Idea 不扩展 wire，也不变成任务授权。

## 实际检查与限制

实际离线结果见 [PHASE_1_C_CHECK_RESULTS.json](PHASE_1_C_CHECK_RESULTS.json)：Schema meta-schema、50 个结构正反例、24 个哈希正例和 7 个拒绝例；独立 Node 字节/摘要交叉核对及文档/追踪/版本检查另记录具体计数。使用固定版本临时校验库，没有加入运行依赖、CLI、Skill、Hooks、同步脚本或自动化。

SEM01–SEM14、WS01–WS06 只定义输入/允许/拒绝/恢复预期，尚无生产执行器，不能记通过。Git Ref C01–C13、双项目、全新会话、故障恢复、安装分发仍未实测。设计分支推送不计协议运行或 ChatGPT 写入验证。

## E0 在冻结候选提交时的事实与停止条件（历史）

用户报告真实 ChatGPT GitHub 插件读取本仓库指定提交的文档，repo ID=1469509149、Public、pull=true、push=true；并报告可用 create_issue/fetch_issue/fetch_issue_comments/add_comment_to_issue。来源为本轮审核消息，未提供原始调用回执，Codex 不冒充自行见证该 ChatGPT 调用。

**E0 未通过**：尚未得到真实 ChatGPT 创建的实验 Issue URL，也无独立 Codex 回读/评论及 ChatGPT 新标记回读。已请求用户在原 ChatGPT 明确授权公开通信探针并提供 URL/评论权限；不要求新仓库，不由 Codex 代写首个探针。方案及分项状态见 [CHATGPT_WRITE_EXPERIMENT](CHATGPT_WRITE_EXPERIMENT.md)。

本轮交付后停止，等待对固定候选 commit 的 C06 最终确认及真实 E0 结果。进入 Phase 2 还需明确实施授权；E0 无法通过时人工降级必须由用户接受。真实 Ref C01–C13 在开放执行写路径前完成，不能提前声明通过。不自动合并或公开发行。候选 commit SHA 由最终交付及 Git 历史确定，本文不写自身 SHA，避免自引用。

## 候选提交后的 E0 补充证据

2026-12-04：E0.1–E0.4 已取得真实核心双向通信证据，write_chatgpt/read_codex/write_codex/read_chatgpt/round_trip 均 passed；freshness 待 E0.5，approval_provenance=not_run。此前 403 与用户安装官方 ChatGPT Codex Connector 后成功的报告均保留，未知失败元数据不补造。见 [GACP-E0-001 归档](experiments/E0/GACP-E0-001.md) 及 [后续最小方案](experiments/E0/E0_5_6_PLAN.md)。

本补充仅更新实验事实，不更改 bcc798bef5130c9f8ef9f607e49df5afda5cdfa5 中的协议设计取舍或其未获最终批准的状态。原离线检查 JSON 的 not_run 是检查当时的记录，不改写为曾执行。本轮没有运行新的协议/Schema/哈希测试，也没有批准完整 GACP 执行或启动 Phase 2。

2026-12-05 补充：E0.5 新标记在原 ChatGPT 会话按需读取后，由 Codex 与原始随机值、远程评论 ID/URL/作者精确对拍一致，`freshness=passed` 仅限本次探针。时间字段按入口分列，不计算传输延迟；discussion_non_publish 与 E0.6 approval_provenance 未运行。详情见 [实验归档](experiments/E0/GACP-E0-001.md)。

2026-12-05 只读后续：用户报告原 ChatGPT 会话完成不发布负例（零写入工具调用），Codex 对 Issues/评论集合复核未见测试标识；完整 Issues 实验前基线缺失，结论仅限本次会话。E0.6 当前入口无可独立核验用户确认回执，native_confirmation_provenance=blocked；批准探针和完整协议批准未运行。固定冻结审核问题见 [PHASE_1_FREEZE_REVIEW](PHASE_1_FREEZE_REVIEW.md)。
