# 需求—协议—实现模块—验收追踪矩阵

2026-12-04；Phase 1-C 新交付，待批准。模块名表示未来职责，不代表已有代码。PR/WS/SEM 场景均是验收契约；只有固定 Schema/哈希与静态文档检查在本轮运行。

来源：[PRODUCT_REQUIREMENTS](../PRODUCT_REQUIREMENTS.md)、[WORKSPACE_SPEC](../WORKSPACE_SPEC.md)、[SPEC](../SPEC.md)、[语义附录](PROTOCOL_SEMANTICS.md)、[实施计划](PHASE_2_IMPLEMENTATION_PLAN.md)。

| 需求 | 协议/契约位置 | 未来模块 | 可操作验收场景 | 当前证据 |
|---|---|---|---|---|
| PR01 安装诊断 | workspace W02/W03；实施计划 §6 | package/distribution、doctor | 干净 Windows 安装/卸载；缺认证明确诊断；保留 outbox | 未实现 |
| PR02 初始化 | SPEC §1/2；W01–W03 | workspace/binding、CLI init | WS01–WS03；重复运行不改字节、冲突零覆盖 | 未实现 |
| PR03 发布 | SPEC §2/7；S02 | task publisher、GitHub transport、outbox | SEM03；创建成功响应丢失回读原 Issue；草稿不授权 | 未实现 |
| PR04 审批 | SPEC §5/10；S01–S05 | authorization、trust、state reducer | SEM01/02/05/08/13/14；真实用户批准、过期拒绝 | 未实现 |
| PR05 执行回传 | SPEC §4/6/7；S03/S06 | claim、result publisher、Agent adapter | SEM04/05/09；C01–C13；真实 commit/测试/结果回读 | 未实现 |
| PR06 导航恢复 | SPEC §8；W04 | navigation/index、context loader | WS05；全新会话仅 repo 定位找回背景/决策/任务/结果 | 未实现 |
| PR07 同步触发 | SPEC §7/8；W02/W04 | sync coordinator、CLI、optional Skill | WS04/05；断网 stale/partial；显式同步后新来源水位 | 未实现 |
| PR08 故障幂等 | SPEC §6/7；S03/S04 | outbox/reconcile、state reducer、transport | SEM04–SEM07；C03/04/06/07/09/11/13；401/403/429/超时 | 未实现 |
| PR09 多项目 | SPEC §1/3；W02 | repository resolver、workspace | WS01/03/04；C12；A Python/B C++ 同工具无源码修改 | 未实现 |
| PR10 一致性 | Schema、DEFINITION_HASH、S01–S08 | parser/schema/hash、state reducer | 50 Schema 例、24/7 哈希例；SEM01–SEM14 | 固定例本轮重跑；运行语义未实现 |
| PR11 隐私安全 | SPEC §5；S06/S07；W05 | path/scope、artifact reader、redaction | SEM09–SEM12、WS06；无私人上下文进 Public GACP | 未实现 |
| PR12 ChatGPT 通信 | CHATGPT_WRITE_EXPERIMENT E0.0–E0.6 | 现成 GitHub 插件；未来 transport adapter | 真实写 Issue→Codex 独立读/评论→ChatGPT 新 nonce 回读；授权另判 | 核心 round_trip 与本次 freshness passed；本次讨论不发布负例 passed；原生批准来源 blocked，完整协议批准未运行，见 [实验归档](experiments/E0/GACP-E0-001.md) |
| PR13 全局适配 | ARCHITECTURE；S09；PR 产品流程 | global Skill installer、Agent adapter | A/B 一次安装复用；未装 Skill 仍 CLI 可用；第三方不改 core | 未实现 |
| OPT01 可选触发 | ARCHITECTURE 同步层次；SPEC §5 | 可选 Hooks/Actions | 独立触发/失败/权限验收；无配置不影响 MVP | 未启用，不是准入硬依赖 |
| OPT02 高级导航 | W04/PR 非目标 | 可选检索 adapter | 另行批准才实现；不能改变任务权威 | 非 MVP |
| OPT03 Research Studio | S09 | 外部 Research Studio adapter | 读取既有对象/引用；未确认 Idea 不创建任务；无新 wire kind | 兼容边界已定义，未实现 |
| NG01/NG02/NG03 | PR 非目标；ARCHITECTURE | 无 | 交付审查：无独立数据库/商业系统/Work 依赖/隐式执行/项目硬编码 | 本轮文档符合；产品未来验收 |

## C01–C05 与 D04/D05 的闭合映射

| 收口项 | 交付 | 必需场景与门槛 |
|---|---|---|
| C01 新需求与阶段证据 | PRODUCT_REQUIREMENTS；PHASE_1_C_REVIEW 的来源与新旧交付区分 | PR01–PR13；不补签 1-A/1-B |
| C02 工作区契约 | WORKSPACE_SPEC W01–W06 | WS01–WS06 + SEM10–SEM12 |
| C03 状态/授权/恢复 | PROTOCOL_SEMANTICS S01–S05；ADR-0001 | SEM01–SEM08、SEM13/14；真实并发 C01–C13 |
| C04 上下文/证据/哈希 | S02/S05–S07；DEFINITION_HASH；SPEC §11 | SEM03/08–SEM13；旧固定哈希正负例保持原期望 |
| C05 完整追踪 | 本矩阵，PR/WS/SEM 每项有对应模块与验收 | 所有 MUST 需求被映射；未测项显式保留 |

本轮是文档层闭合，不是 C06 最终批准，也不是工程验收。SEM 表每行“允许、拒绝、恢复”三列都需实现测试；不允许只测 happy path。Windows 路径适用原文全部拒绝类，而非仅表中的少数示例。实现时把表转为测试数据，不在设计阶段提前开发同步程序。
