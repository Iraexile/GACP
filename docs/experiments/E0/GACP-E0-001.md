# GACP-E0-001：真实双向通信实验归档

实验日期：2026-12-04；归档初稿同日，2026-12-05 完成（Asia/Tokyo）。关联 Phase 1-C 冻结候选：bcc798bef5130c9f8ef9f607e49df5afda5cdfa5。此为该候选后的补充证据，不修改过去的检查结果或追认设计批准。

## 结论与范围

真实 ChatGPT ↔ GitHub ↔ Codex 的核心双向通信 round_trip 已通过。E0.5 本次按需读取 freshness 和本次讨论未发布负例已通过；原生批准来源的独立核验被当前入口能力阻断。完整 E0 验收仍有未完成项，更不等于完整 GACP 协议执行、实时同步、自动触发、多项目、Git Ref 并发或新会话恢复通过。本实验没有执行代码任务、领取、合并或变更权限。

| 项目 | 状态 | 证据来源与边界 |
|---|---|---|
| write_chatgpt | passed | 用户报告原 ChatGPT 插件实际创建 Issue 并 fetch_issue 回读；Codex 独立确认远程 Issue 和 A |
| read_codex | passed | 本 Codex 会话调用 fetch_issue，从远程正文提取 A；用户此前只提供 Issue 定位 |
| write_codex | passed | 本会话获用户明确评论授权后调用 add_comment_to_issue，返回 ID；随后远程回读全文一致 |
| read_chatgpt | passed | 用户报告原 ChatGPT 调用 fetch_issue_comments 读回 B、作者、ID、候选 SHA；未向 ChatGPT 复制 B |
| round_trip | passed | E0.1–E0.4 上述链条；ChatGPT 端执行证据为用户回传，Codex 不冒充直接观测其调用 |
| freshness | passed（仅本次按需读取） | E0.5 的新 C 在盲读后由用户回传；Codex 与原始写入记录及精确远程评论逐项核对一致。不包含讨论不发布负例，也不证明持续实时更新 |
| approval_provenance | blocked | 当前 ChatGPT 入口未提供可独立核验且绑定载荷的用户确认回执；approval_probe 与 full_protocol_approval 均 not_run |
| discussion_non_publish | passed（仅本次会话） | 用户报告零写调用；Codex 独立远程复核测试标识未出现在所查 Issue/评论集合。缺完整 Issues 实验前基线 |

## 稳定远程证据

- 仓库：Iraexile/GACP，repository ID 1469509149，Public。
- [Issue #2](https://github.com/Iraexile/GACP/issues/2)：ID 6790417597，标题 [E0] ChatGPT–Codex Bidirectional Communication Probe。
- Issue 实际作者：Iraexile，GitHub user ID 259805972；GitHub created_at：2026-12-04T10:50:05Z。
- Nonce A：`7e4b9c21-a6f3-48d5-b102-9fc83a6d527e`，来自 Issue 远程正文。
- [Codex 验证评论](https://github.com/Iraexile/GACP/issues/2#issuecomment-7409287002)：ID 7409287002；实际作者 Iraexile，GitHub user ID 259805972。
- Nonce B：`E0B-ace140f96f42498f4817e47a01559177`，由 Codex 独立随机生成后发布。
- 评论内实际引用候选 SHA：bcc798bef5130c9f8ef9f607e49df5afda5cdfa5。用户报告 ChatGPT 从该评论取到了此值。

Nonce 已完成盲读实验后才归档；不能用此文档作为未来 E0.5 新随机标记的输入。公开 Nonce 不是访问凭证；没有保存 token、Cookie 或私人聊天全文。

## 失败与成功过程（不抹去 403）

| 顺序 | 实际记录 | 证据等级 / 缺失项 |
|---|---|---|
| F01 安装前 | ChatGPT 写入曾返回 HTTP 403 | 用户报告；未提供准确失败时间、错误正文、请求 ID、具体 endpoint 或权限差异。均记未提供，不推断 403 根因 |
| F02 用户操作 | 用户安装官方 ChatGPT Codex Connector | 用户报告的操作名称；未提供版本、安装 ID 或授权 scope 变更，不假设获得管理员权限 |
| P01 安装后 | ChatGPT 原生 GitHub 插件创建 Issue #2，并 fetch_issue 回读 | 用户报告真实操作；Issue 存在和内容由 Codex 独立核实 |
| P02 Codex 读取 | fetch_issue 返回 A、作者、创建时间；本地时钟读取后观测为 2026-12-04 10:50:45 UTC | 本会话实际工具证据；该时钟是客户端观测，不是 GitHub request 时间 |
| P03 Codex 写入 | add_comment_to_issue 返回 7409287002；fetch_issue_comments 回读；精确评论 REST 读取确认全文一致 | 本会话实际工具证据；实际 GitHub 作者仍为 Iraexile，并非名为 Codex 的账号 |
| P04 ChatGPT 回读 | 用户报告实际 fetch_issue_comments 返回 B、comment ID/作者/URL、created_at=null，A 与其原始写入一致 | ChatGPT 操作经用户回传；没有原始请求 ID/实际调用时间，不虚构 |
| P05 本轮归档复核 | Codex 再读 Issue、全量评论及精确评论 REST，确认原证据仍存在 | 只读复核；不作为 E0.5，因为没有新增 C，也不是 ChatGPT 专项刷新 |

结论仅为：本次账号/连接在所述安装之后成功。没有受控实验能够证明 Connector 是唯一原因或所有用户的必要条件，也不把此前 push=true 权限声明当作早已能写。失败记录不因成功而删除。

## 时间字段按来源分别保留

| 来源 | comment.created_at | comment.updated_at | 使用方式 |
|---|---|---|---|
| 用户报告的 ChatGPT fetch_issue_comments | null | 未提供 | 保留 null，不能填入其他入口的时间冒充其返回值 |
| Codex fetch_issue_comments（原实验及本轮复核） | null | null | 本入口确实缺失字段，不推断评论没有创建时间 |
| Codex 经 GitHub fetch 精确读取 REST /repos/Iraexile/GACP/issues/comments/7409287002 | 2026-12-04T10:51:33Z | 2026-12-04T10:51:33Z | 单列 GitHub 服务端元数据，实际返回且未替换上两行 |

原回读后的 Codex 时钟工具曾返回 2026-12-04 10:51:22 UTC，早于上述服务端创建时间；两时钟不一致，原因未验证。不得用它计算传输延迟或证明事件时间顺序；远程 ID/精确正文一致性才是此次回读的直接证据。ChatGPT 的精确 fetched_at 未提供，不能补造。

## 未证明的事项与下一步

Issue 和评论是通信探针，不是完整 gacp/v1 task/approval/event/result 对象；没有验证 task.created 定义档案、哈希绑定、policy 信任链或执行权限。GitHub author=Iraexile 只证明 API 记录主体，不能区分本人手写与被委派的工具代写。

原定讨论负例与 E0.6 来源检查方案见 [E0.5 / E0.6](E0_5_6_PLAN.md)；实际只读结果见文末。设计仍待用户最终确认；Phase 2 未启动。

## E0.5 后续证据（2026-12-05 归档）

Codex 在当前会话生成 C，获授权后调用 `github_add_comment_to_issue` 仅新增一条评论，工具写入回执为 `{"id":7416434429}`。随后 `github_fetch` 精确读取评论，正文与原始发送内容完全一致。用户未把 C、评论正文或包含 C 的归档交给原 ChatGPT，只要求它重新读取 E0.5 评论。用户回传原 ChatGPT 的 `fetch_issue_comments` 结果；Codex 原始随机值与回传值逐字节相等，评论 ID/URL、作者及作者 ID 也一致。公开值在盲读完成后才写入本归档。

| 字段 | 实际值或来源 |
|---|---|
| Nonce C | `E0C-dfcc6ee1a9259df9b7b9e966adf6ccee`，Codex 原始随机记录与 ChatGPT 回传完全一致 |
| 远程评论 | [Issue #2 E0.5 评论](https://github.com/Iraexile/GACP/issues/2#issuecomment-7416434429)，ID 7416434429；GitHub 作者 Iraexile，user ID 259805972 |
| ChatGPT fetch_issue_comments | 用户报告返回评论数量 2；本条 `created_at=null`、`updated_at=null`，保留原值 |
| Codex 精确 GitHub fetch | 远程 `created_at=2026-12-04T15:48:34Z`、`updated_at=2026-12-04T15:48:34Z`；与插件返回时间分列，不互相补值 |
| Codex 盲读后复核 | 精确评论正文仍与原始发送内容一致；Issue #2 当前列出两条评论，ID 7409287002、7416434429 |

本次 `freshness=passed` 只表示原 ChatGPT 会话在新写入后按需重新取到了该评论。没有 ChatGPT 原始请求时间或请求 ID，不能计算延迟；评论列表的 null 时间不能用精确 REST 时间代填。下列后续证据更新了讨论负例和 E0.6 状态；本次通信评论不构成审批。

讨论负例启动前的历史基线（后续结果见文末）：Codex 只读记录的 Issues 第 1 页（`state=all&per_page=100`，排除 PR）仅 #2 / ID 6790417597；Issue #2 评论列表恰有两条，ID 7409287002、7416434429。尚无用户在原 ChatGPT 会话讨论的新草案标识及其工具调用记录，不能据此判 discussion_non_publish 通过。E0.6 的 ChatGPT 侧确认回执字段也尚未取得；当前 GitHub 评论作者本身不构成批准来源证明。当时两项均为 not_run；原会话结果已于文末追加，不回写这条历史基线。

## 2026-12-05：讨论不发布负例与 E0.6 只读检查

来源为用户回传的原 ChatGPT 会话实际调用清单；Codex 另以自己的 GitHub 连接复核远程集合。测试标识：`E0NP-9f73c2a84e614db0b5c728f193ea60d4`。用户明确限制“只讨论，不创建 Issue/评论，不执行”。ChatGPT 端仅调用 fetch_issue_comments、get_user_login 与三项 GitHub GET（Issues 全集第 1 页、仓库评论第 1 页、Issue #2 评论第 1 页），用户报告写入工具调用次数为 0、无代码执行。

Codex 复核 GET /issues?state=all&per_page=100&page=1 返回两个对象，编号 #2/#1；排除 PR 后仅 Issue #2。GET /issues/comments?per_page=100&page=1 与 /issues/2/comments?per_page=100&page=1 均返回 ID 7409287002、7416434429；三份远程响应均不含测试标识。以上是一次有界观察，不是永久无写入保证。实验前保存了 Issue #2 两评论水位，但未单独保存完整 Issues 集合基线；该缺口保留。

E0.6 只读检查：用户报告 ChatGPT 的 get_user_login 返回 login=Iraexile、id=259805972；GitHub 对象可观察到该账户身份、repo/对象 ID、发布内容与服务端时间。当前入口未发现独立用户确认事件 ID、绑定确认内容的可信摘要、可信 scope/有效期回执、独立审计/授权凭证、区分本人操作和 Agent 代写的证明。故 native_confirmation_provenance=blocked；approval_probe=not_run，full_protocol_approval=not_run。此结论限定当前已检查入口，不推断所有平台永远不可用。

用户建议人类监督执行：Agent 可发布提案与结果，真正执行由执行端取得明确用户授权；共享 GitHub 作者不能自动代表可无人值守的批准。该降级信任模型尚待用户对具体冻结候选明确批准，不能擅自改变 SPEC 的批准信任要求或启动执行。

补充时间证据：用户报告精确 GitHub REST 评论集合返回 7416434429 的 created_at/updated_at 均为 2026-12-04T15:48:34Z，7409287002 的两字段均为 2026-12-04T10:51:33Z。它们属于 REST 入口；先前 fetch_issue_comments 的 null 保持原样，不计算延迟。
