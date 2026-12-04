# Phase 1 冻结审查与 Phase 2 准入报告

> 历史审查记录：本文描述当时基线，不随本轮改写过去的验收。2026-12-04 Phase 1-C 新交付及当前决策见 [PHASE_1_C_REVIEW](PHASE_1_C_REVIEW.md)。

日期：2026-12-04（Asia/Tokyo）；初稿始于 2026-11-27。结论：既有协议设计可保留；Phase 1 目前**有条件可冻结，尚不能声明 1-A/1-B 全部验收或 Phase 2 已获授权**。本轮不新增运行实现。

## 1. 本次审查基线及证据

- 11-27 初始本地 HEAD：889cda4be3d93283f28b933437758a940a73fe76，design/phase-0-1，工作区干净。
- 远程设计基线：eb030a545deccee60f80d0ceebbf03cbe292cf9f；本轮 fetch 后从该提交创建 review/phase-1-finalization-20261127，未覆盖原分支。
- [PR #1](https://github.com/Iraexile/GACP/pull/1) 已由既有仓库历史合并，仅修订 README；不能据此推断协议最终批准。
- GitHub 分支列表只返回 design/phase-0-1 与 docs/readme-ultimate；对远程设计 HEAD 递归读取的文件树未截断，共 18 个文件。git fetch 同时带回另一个分支；12-04 重新查询远程，两个分支 HEAD 均未变化；两分支文件名检查见本轮审计记录。
- 根目录没有 .codegraph，不进行索引，也不使用 CodeGraph；本轮无源代码需要导航。
- 没有找到 PRODUCT_REQUIREMENTS、WORKSPACE_SPEC（含任意大小写/扩展名对应的受跟踪文档），也没有明确命名 Phase 1-A/1-B 的交付说明。已向用户询问其他位置，截至本报告写入未收到补充。
- 本轮不重复开源竞品或平台能力调研。旧研究与能力矩阵保留原调查日期，不当作 12-04 新一轮平台核验。

旧协议交付在 [889cda4](https://github.com/Iraexile/GACP/commit/889cda4be3d93283f28b933437758a940a73fe76)，既有设计意见见 [PHASE_0_1_REVIEW](../PHASE_0_1_REVIEW.md)。本轮报告不是把聊天里可能讨论过的文档补写为“早已完成”。

## 2. 实际阶段状态

| 阶段/成果 | 可核实完成项 | 缺口 | 当前判断 |
|---|---|---|---|
| Phase 0 | 能力矩阵、复用调研、环境记录已提交 | ChatGPT 实际读写与并发未实测 | 调研设计已交付；不等于全部能力通过 |
| Phase 1 协议基线 | SPEC、8 类对象 Schema、15 类事件、哈希规范及向量、架构与审核报告 | 最终批准和产品/工作区契约缺失 | 文档存在，等待冻结 |
| Phase 1-A | 仓库存在相关协议/产品愿景材料 | 没有 1-A 的明确范围、验收记录及 PRODUCT_REQUIREMENTS | 无法独立确认整个阶段完成；不得代为补签 |
| Phase 1-B | 存在 Schema、哈希及通信/并发方案 | 没有 1-B 的明确范围、验收记录及 WORKSPACE_SPEC | 同上，既有成果可复用但阶段验收未证实 |
| 既有修订 | 11-24 审核补充与 README PR 修订有 commit 证据 | 不能据 README 合并认为全部设计批准 | 已交付的修订保留 |
| Phase 1-C | 本报告给出最小清单、E0 与工程计划 | 下节冻结项待用户确认/补齐 | 尚未完成，不以本报告代替批准 |
| Phase 2 | 无 CLI、Skill、同步工具或工作区实现 | 准入条件未满足 | 不启动大规模编码 |

## 3. 一致性矩阵

| 对照项 | 结果 | 处置 |
|---|---|---|
| PRODUCT_REQUIREMENTS ↔ 其他规范 | **无法检查：文档缺失** | 1-C 补齐或取得其真实所在位置；不能标一致 |
| WORKSPACE_SPEC ↔ 协议/架构 | **无法检查：文档缺失** | 1-C 固定最小工作区契约，不新建任务真相 |
| SPEC ↔ Schema | 8 类对象、15 事件、11 条状态转换一致；跨字段与历史语义明确留给核心库 | 本轮做结构/文本对照，不声称执行器通过 |
| task ↔ 哈希规范 | 15 个纳入字段、5 个排除字段与 Schema task 字段集合一致；extensions 缺省 {} | 保持 gacp/v1、schema 1.0.0、草案 0.1.0-draft；本轮不改线格式 |
| SPEC ↔ ARCHITECTURE | GitHub Issue/事件权威、仓库上下文/固定 SHA 结果、摘要可重建一致 | 将 Work 入口从目标执行方案移除，保留历史研究记录 |
| README ↔ SPEC | README 曾把 Current status 的权威写成 snapshot | 本轮改为有效 Issue 事件+结果/决策；snapshot 仅派生 |
| SPEC 领取 ref 路径 | §6 遗留 <issue-node-id>，与 §2 和并发方案 <issue-key> 不一致 | 本轮统一为已规定的 base64url issue-key，不改领取机制 |
| Agent-neutral ↔ adapter | source_agent 为开放字符串、core 不规定模型；actor/project 的 github 前缀是存储身份 | Codex/ChatGPT 仅首批适配器，不引入固定产品角色 |
| 新用户体验 ↔ 现有架构 | 无替代聊天应用；主动请求取数，不自动复制聊天 | 写入/批准/执行必须独立；global Skill 不等于保证触发 |
| 产品导航 ↔ 现有规范 | README 提及 Navigation，尚无路径/索引/检索契约 | 仅在 1-C 定义最小范围；不凭 README 宣称已设计完整 |

准确的本轮结构/链接/哈希向量字节检查见 [PHASE_1_READINESS_CHECKS.json](PHASE_1_READINESS_CHECKS.json)。旧 50 个 Schema 正反例及 24/7 个哈希用例是 11-24 既有离线记录，不能把它们改日期后当本轮新的运行验证。

## 4. 尚待确认的决策（不重新打开已认可架构）

| ID | 需要确认的最小决定 | 推荐处理 | 门槛 |
|---|---|---|---|
| D01 | 1-A/1-B 的范围与验收证据、缺失两文档的位置 | 提供真实文档/记录；否则按 C01 补写待审版 | Phase 1 冻结前 |
| D02 | 产品最小交付范围 | 一套可安装 core/CLI、项目工作区、可替换 Skills；无 SaaS/付费系统/模型运行时 | 冻结前 |
| D03 | 工作区最小存储与导航契约 | .gacp 受审文件+GitHub 任务；本地缓存/索引/outbox 分离，见工程计划 | 冻结前 |
| D04 | 批准续期、改定义后的状态恢复、取消与接管边界 | 补短语义表，避免实现者自行放宽状态机；必要 wire 改动另作显式草案修订 | 冻结前 |
| D05 | 受信上下文/证据引用的固定规则 | policy_ref/context 来源水位、artifact 按 Git blob 字节核对；路径/glob/冲突恢复写确定算法 | 冻结前 |
| D06 | E0 的实际账号/入口/仓库及失败降级 | 用户指定；若写入口失败仅用户明确接受人工降级后限定范围进入开发 | Phase 2 准入前 |
| D07 | TypeScript/Node 与发行载体 | 保持已提议技术栈；选定一个受支持 Node LTS、单 npm 分发包，版本核实放实施开始 | 栈方向冻结；具体依赖实施时固定 |
| D08 | 开源许可、包名/发布主体、发布权限 | 许可/命名由所有者确认；开发可先本地 tarball 安装，公开发布另授权 | 许可和发布策略不拖延协议冻结；公开发行前必须确认 |

D04 的具体问题：ready 的批准到期如何续期；已批准任务修改定义后如何再批准；running 是否可恢复或只能 failed/blocked 后新 attempt；conflict.resolved 如何唯一恢复分叉链且防止再次引用失效分支。当前 SPEC 部分规则存在，但还未构成上述所有输入下确定的实现算法。不得借本轮修改直接放松审批或静默扩展状态机。

## 5. Phase 1-C 最小范围

| ID | 必须完成的交付/修改 | 最小验收 |
|---|---|---|
| C01 | 获取/补齐 PRODUCT_REQUIREMENTS.md、WORKSPACE_SPEC.md 与 1-A/1-B 证据索引 | 每项需求有稳定 ID、must/optional、非目标、验收映射；明确“待批准”与“已存在” |
| C02 | 工作区短契约 | 路径、版本、GitHub repo ID 绑定；init 不覆盖文件；受审数据与本地缓存/outbox/index 的权威/隐私/重建规则 |
| C03 | 状态/授权/恢复语义补页 | D04 每个分支给允许/拒绝及恢复动作；有效 actor/approval/claim、冲突处理与路径匹配规则可直接写测试 |
| C04 | 证据/上下文与哈希边界补页 | 明确 raw Git blob 与 checkout 换行差异、policy_ref 解析位置、上下文变更再检查；不改变现有 15 字段哈希 |
| C05 | 需求→协议→模块→验收追踪表 | 没有第二套任务状态；文档缺失不得 marked complete；E0 独立列项 |
| C06 | 用户最终冻结回执 | 固定待批准 commit、上列决策处理结果、E0 范围和降级条件；不得从“准备实现”推断批准 |

本轮已修复 README 权威表述和 SPEC 领取路径占位符，移除目标架构对 Work 的引用并完善 E0/实施计划；不把它们称为 C01–C06 已全部完成。不重写协议、不另造 Schema、不重新研究 Beads/Gas City，不提前建工具骨架。

## 6. 进入 Phase 2 的条件

1. C01–C05 闭合，缺失来源可追溯，用户对具体冻结 commit 明确确认。
2. E0 在真实 ChatGPT 与独立 Codex 会话完成已授权实验；结果分别记录 read/write/round_trip/approval_provenance，不用一个布尔值掩盖缺口。失败时经用户接受的最小人工降级写入需求与验收。
3. 允许实施的模块、测试仓库可见性、必要远程写/费用权限明确；协议数据不流向公共 GACP 仓库。
4. 先开始可审查的小批次 core/只读 CLI；任务执行写路径开放前，语义检查及真实 Ref 并发 C01–C13 必须完成。并发套件是写路径放行门槛，不要求未实现 CLI 时假装已测全部故障场景。
5. 未通过的 ChatGPT 能力、自动触发、多项目/新会话验收始终保留未验证状态。

本次只提交报告、E0 方案与最小表述修订；实施顺序和详细验收见 [PHASE_2_IMPLEMENTATION_PLAN](PHASE_2_IMPLEMENTATION_PLAN.md)。不自动合并，不发布 npm 包、不创建测试仓库或远程测试任务。
