# Phase 1 最终冻结审核包

日期：2026-12-05（Asia/Tokyo）。本文件是待审核的冻结候选说明；固定提交以交付时 Git SHA 为准，不在文件内自引用。基线为 Phase 1-C 提交 bcc798bef5130c9f8ef9f607e49df5afda5cdfa5，后续 E0 证据见 [GACP-E0-001](experiments/E0/GACP-E0-001.md)。

## 可供审核的结论

- C01–C05 的新交付、语义收口与追踪矩阵见 [Phase 1-C 审核](PHASE_1_C_REVIEW.md)。旧 PRODUCT_REQUIREMENTS / WORKSPACE_SPEC 和 1-A/1-B 历史验收证据没有找到；两份文件是本轮新交付，不追认旧阶段。
- gacp/v1、Schema 1.0.0、原 8 类对象/15 类事件/11 行状态机和 15/5 task 哈希字段表保持；规范语义候选为 0.2.0-draft。固定 Schema 50 例、哈希 24 正/7 负例的本轮离线结果见 [检查记录](PHASE_1_C_CHECK_RESULTS.json)。新增 SEM/WS 场景未运行。
- [ADR-0001](adr/0001-preserve-v1-recovery.md) 提议 ready 批准到期或定义变化时取消旧任务并新建关联后继任务；历史定义按固定档案验证。此取舍需最终批准。
- E0.1–E0.4 核心按需双向通信通过；E0.5 新标记按需读取 freshness 及本次 discussion_non_publish 负例通过。负例没有完整仓库 Issues 实验前基线，因此只证明观察区间中的这次会话行为；不能推断平台有强制授权机制。
- E0.6 只读检查没有发现可独立核验、绑定具体确认载荷的原生用户批准回执：native_confirmation_provenance=blocked；approval_probe/full_protocol_approval=not_run。GitHub author=Iraexile 不能单独证明用户本人确认，也不授权无人值守执行。

## 仍需用户明确决定

1. 是否批准本候选的 ADR-0001 后继任务语义、固定定义档案、受审策略锚点、保守路径/glob 及工作区契约；批准须指向固定提交 SHA。
2. 是否接受 MVP 的**人类监督执行信任模型**：Agent 可创建提案和发布结果，执行端每次在展示 repo、task ID、定义哈希、attempt、操作/路径、风险和有效期后取得当前用户明确授权；不能把共享 GitHub 作者或 ChatGPT 的工具调用许可当作可独立验证的协议批准。跨会话或无人值守接管在没有可信回执时保持关闭。该模型是本轮待批产品限制，尚未修改 v1 Schema/状态机，也未验收可运行执行器。
3. 对完整 GACP approval 是否要求可供其他机器独立验证的来源凭据。若要求，现入口证据不足，必须先提出窄范围可验证方案并另审；不能自行降低 SPEC §5 的信任要求。如果接受人类监督模型，实施设计仍须说明执行端确认如何被审计及跨 Agent 读取时的限制。
4. Phase 2 的模块与测试仓库/费用授权须另行明确。设计冻结本身不自动授予编码、自动执行或远程测试仓库创建权限。

## 停止点

本次只归档已有真实证据并准备冻结审核。未追加 E0.6 评论，未执行真实 task、Ref C01–C13、两个项目或新会话验收；未合并或启动 Phase 2。若用户批准的是有条件冻结，未获批准的审批来源能力仍须维持 blocked，不得在产品报告中写成完整双向自动协作通过。
