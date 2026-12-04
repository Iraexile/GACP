---
status: proposed
---
# 保留 v1 状态机，用后继任务处理到期和定义变更

日期：2026-12-04。现有 Schema 1.0.0 不允许 ready→ready 的 task.reapproved，也没有定义修订事件。Phase 1-C 候选选择保持 8 类对象、15 类事件和 11 行状态表不变：ready 批准到期后取消旧任务并新建关联后继任务重新批准；进入 task.created 历史后的定义修改也采用后继任务。blocked/failed/done 的同定义重试仍使用既有 task.reapproved 和递增 attempt。

取舍：增加一个 Issue 的操作成本，可由未来 CLI 作为明确可见的多步操作协助完成；不伪装为原子事务。替代方案是新增定义修订事件与 ready 续批转换，这会扩大 Schema、历史重放和旧客户端兼容范围，本轮不采用。如用户要求同 Issue 原地续批，必须另行批准版本化状态机修改，不能把本 ADR 当作已满足该额外体验。

历史定义使用现有 task 对象的固定 commit 副本，由 task.created 的 links 定位；它是 Issue 定义的证据档案，不是可编辑任务数据库。归档不能替代 Issue 事件授权。链接、策略锚点和确定性冲突规则见 [语义附录](../PROTOCOL_SEMANTICS.md)。这些是草案语义收紧，不是结构格式变更；旧资料缺少证据时标记不可验证，不自动补造。

兼容性：protocol=gacp/v1、schema_version=1.0.0、现有 Schema 文件及所有固定 Schema/哈希向量保持原字节；规范草案提升至 0.2.0-draft，需最终批准。definition_sha256 的 15/5 字段表、JCS 字节边界和摘要算法完全不变。新语义验收场景单列，旧 50 个结构例不能证明符合新语义。旧草案执行器不能仅凭 wire 版本相同就声称符合 0.2.0-draft；项目启用前必须核对支持的规范修订，无法核对则只读。
