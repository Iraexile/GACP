# P2.1 第二轮复审修复记录

固定基点 `0b3a3ef9a36484f85630fc42947d2389aa8e1e9e`；独立分支 `codex/p2-core`。2026-12-05（Asia/Tokyo）。仅修复核心与测试，不启动 P2.2/P2.3、远程写入、真实领取或执行。

## 先红后绿证据

在基点增加 F1–F4 四组测试后运行 `npm test`：既有 18 组通过，F1–F4 **4 组失败**。修复后增加旧 Approval 分支及未授权坏格式回归，运行 `npm test`：**24/24 组通过**，包含原固定 Schema 50 例、哈希 24 正例和 7 负例，固定向量未修改。`git diff --check` 应为 0；完整可复现命令为 `npm ci`、`npm test`、`git diff --check`。本轮未执行真实 GitHub 读取或执行器测试。

| 项 | 本地修复 | 尚缺证据 |
|---|---|---|
| F1 | Replay 输出 project/task/H/当前 approval_id；门禁逐项核对；新 attempt 拒绝旧 Approval | 真实事件评论与批准来源 |
| F2 | Context raw blob 必须是单个 YAML Front Matter；严格解析并与门禁对象比较，固定/当前原始字节继续比较 | Git blob 读取器实际回读 |
| F3 | task.created、档案、payload.task 三方身份核对；policy 项目身份及 Approval/event/实际作者完整关联 | 实际 GitHub repo ID、评论作者和审核证据 |
| F4 | 无权事件及无效候选进入 audit；可信事件重复 ID/操作冲突、同任务异 H 和合法分叉仍关闭执行门禁 | 完整分页、真实评论作者和并发场景 |

S04 本地错误优先级：先由受信传输元数据判断作者；无法验证或无权的候选只记录 audit，不参与状态及冲突。若同任务异 H、可信对象结构损坏、可信 ID/operation 重用不同内容、无效状态链，则进入致命 errors。合法分叉进入 conflict；即使 audit 为空，conflict 也拒绝执行。若同时存在多类问题，致命 errors 与 conflict 均保留，门禁统一拒绝，不因后来裁决抹除完整性错误。未授权候选不能冻结合法链。此分类只在受信元数据确实提供时成立；本地回调不证明远程身份。F1 Replay 的 Approval 来自选中状态链，不从相同 attempt 推断。

## SEM01–SEM14 分列覆盖

表中“本地”只表示单元测试；“部分”表示仅该列的一部分已测试；“未验收”需要真实 transport/执行器或完整恢复流程。

| ID | 允许 | 拒绝 | 恢复 |
|---|---|---|---|
| SEM01 | 部分：有效期内门禁 | 本地：到期拒绝 | 未验收：取消/后继 |
| SEM02 | 部分：固定 H 档案 | 本地：定义变化、异 H 拒绝 | 未验收：新 UUID/H 后继 |
| SEM03 | 部分：档案身份及 payload.task | 本地：错 H、错项目/任务/URL 拒绝 | 未验收：远程原 blob 找回 |
| SEM04 | 未验收：holder/checkpoint | 部分：无可信批准拒绝 | 未验收：副作用恢复 |
| SEM05 | 部分：新 attempt Approval 绑定 | 本地：旧 Approval/attempt 拒绝 | 未验收：停机回执与接管 |
| SEM06 | 本地：合法分叉完整裁决 | 部分：无权候选不参与、遗漏候选冻结 | 本地：同选择补充裁决；远程未验收 |
| SEM07 | 本地：首裁决固定 | 本地：后来改选无效 | 未验收：后继业务流程 |
| SEM08 | 部分：固定来源与对象关联 | 本地：替换 policy/approval/作者拒绝 | 未验收：可信审查链重建 |
| SEM09 | 部分：raw bytes/mode 本地 | 本地：CRLF、symlink、LFS、摘要拒绝 | 未验收：远程 blob 回读 |
| SEM10 | 本地：wire 合法路径 | 本地：越界/Windows 非法路径 | 未验收：用户重新确认 |
| SEM11 | 本地：保守 glob | 本地：跨段及猜子集拒绝 | 未验收：scope 重确认 |
| SEM12 | 未验收：真实 worktree | 部分：wire 层拒绝 | 未验收：安全工作树切换 |
| SEM13 | 本地：Context Front Matter/当前 raw 一致 | 本地：伪造 Context 与 blob 变化拒绝 | 未验收：停止与重新批准 |
| SEM14 | 未验收：旧结果 reviewer | 部分：超时新执行拒绝 | 未验收：孤立证据采用 |

## WS01–WS06 分列覆盖

| ID | 允许 | 拒绝 | 恢复 |
|---|---|---|---|
| WS01 | 未验收：双项目初始化 | 部分：核心 project_id 关联拒绝 | 未验收：独立配置隔离 |
| WS02 | 未验收：init dry-run/幂等 | 未验收：冲突零覆盖 | 未验收：审查差异重试 |
| WS03 | 未验收：worktree 绑定 | 未验收：本地目录/别名拒绝 | 未验收：安全本地根重绑 |
| WS04 | 未验收：cache/index 重建 | 未验收：outbox 损坏隔离 | 未验收：远程回读 |
| WS05 | 未验收：新会话恢复 | 未验收：不全分页/stale | 未验收：继续分页更新 |
| WS06 | 未验收：小文本预览 | 部分：核心路径/symlink mode 拒绝 | 未验收：替代安全文件 |

## P2.2 只读准备与门槛

建议按用户列出的顺序：受信 GitHub 只读 transport、repo ID 解析、Issues/评论完整分页并排除 PR、固定 commit/tree/raw blob、项目 worktree 绑定、init dry-run、status/tasks/sync 只读投影、导航及 stale/partial 错误分类、真实只读集成测试。**这只是准备清单，尚未实施或验收。** 展示状态须区分“事件声称批准”和“可信批准已核验”；缺可信批准来源时一律不得标为可执行。不得自动创建测试仓库、claim、执行、自动批准、结果写入或后台调度。

ADR-0002 仍为 `proposed`：本地监督确认不生成 wire Approval，也不能把任务推进 ready；可执行门禁仍需可信的链上批准与附加本地确认。conditional/autonomous 保持 fail closed。
