---
status: proposed
---
# 项目级执行策略与可信授权分离

2026-12-05。用户认可三种项目级目标模式：supervised（默认，逐任务人工确认）、conditional（仅可信预授权范围内自动执行）、autonomous（仅明确、可信的项目级范围内无人值守）。模式是项目策略选择，不是执行许可；Agent 不能自行放宽模式或策略。任何模式都受范围、路径、有效期、并发、撤销和真实执行器能力门禁约束，自动触发机制另行安装/授权。

MVP 只实现 supervised 的无副作用授权判断；真实领取和执行入口本批关闭。执行端确认必须绑定 repo、task ID、definition_sha256、attempt、operations/paths、risk、expires_at 与用户主体，保存脱敏的本地审计回执及精确内容摘要。本地监督确认只允许同一受控执行会话消费，不构成可跨机器独立验证的 wire Approval。其他 Agent 只能把它看作“该执行端报告有人监督”，不能据此自动执行。共享 GitHub 作者、自报 approved_by、Skill 文本或工具写许可均不能提升为协议批准。

`ready` 是共享事件链中经核验的 `task.approved` / `task.reapproved` 状态；本地监督确认只是执行端的附加门禁，不能创建、替换或追认 wire Approval，也不能把 `proposed` 本地改写为 `ready`。执行端须同时有同一 task/H/attempt/approval_id 的有效 Replay、可信的批准事件及本地确认；缺任何一项均拒绝领取/执行。E0.6 尚无可跨机器核验的原生用户确认回执，因而仅有本地确认时不能对其他 Agent 宣称已获协议批准。这一语义是本 ADR 的待审取舍，当前写路径始终关闭；未来若引入受信本地批准发布机制，必须另行明确 wire 回执、审计及跨机器验证方式，不以本 ADR 自动放行。

当前 E0.6 native_confirmation_provenance=blocked。conditional/autonomous 的项目配置即使出现也必须 fail closed，直至可信项目级授权来源、范围/时效证明、撤销复查和真实运行时验收分别完成。先由旧受信审批者审查策略变更；自增审批者不得追认本次放宽。未来可在 project.extensions 的反向域名命名空间承载策略选择，但本 ADR 不规定其生产字段，也不改变 Schema 1.0.0、哈希 15/5、SPEC §5 或 S05 的 wire 语义。确需标准字段时先修订规范/Schema 与兼容测试，旧客户端未知配置拒写。本批的核心库只接受显式传入的受信模式与能力证据，不从字符串推导授权。

此 ADR 待代码审核前单独确认，真实执行写路径启用前必须获批准；P2.0/P2.1 不因此扩展到调度、Hooks、领取或无人值守执行。
