# E0：真实 ChatGPT 写 GitHub 的独立早期实验

状态：**E0.1–E0.4 核心双向通信及 E0.5 本次按需 freshness 已通过；本次 discussion_non_publish passed；native_confirmation_provenance blocked，approval_probe 未运行**。完整证据与保留的 403 失败记录见 [GACP-E0-001](experiments/E0/GACP-E0-001.md)，下一步见 [E0.5/E0.6 最小方案](experiments/E0/E0_5_6_PLAN.md)。这是可在 Phase 1-C 经单独授权开展的早期准入实验，应先于 CLI/Skill/Hooks 开发投入；不延后到工具链完成后才发现产品入口不可用。本轮保留方案并记录用户提供的新证据；不把工具清单当写入成功。

## 目标与边界

证明实际用户 ChatGPT 会话能通过受支持、已授权入口创建远程 GitHub Issue，且 Codex 能独立读取该对象。它不证明完整 GACP 任务执行闭环、实时同步、未来账号资格或自动触发。

不使用本地 mock、Codex 代写、浏览器 Cookie、抓取聊天、非公开接口或粘贴令牌。不为实验预先实现自定义 MCP 适配器；先测现成 GitHub 插件，再测适用工作区的 GitHub 官方托管 MCP。若账号没有写 MCP 资格，增加本地 server 也不能证明已解决。

## 前置条件

用户指定一个允许创建无害测试 Issue 的仓库和可见性；不默认创建新仓库或在 Public GACP 上传任何个人背景。用户在 ChatGPT 实际入口完成连接/选库，必要时由管理员批准。记录产品入口（web/desktop）、套餐/工作区策略、工具名/版本、时间和授权仓库 ID；不把本 Codex 连接的权限当作 ChatGPT 连接。

## 操作和证据

1. 用户在真实 ChatGPT 新会话发现可用 GitHub 工具，确认是否存在实际创建 Issue 的写工具。仅出现搜索/fetch 就判定该入口未证明可写，不能套用 Codex 的 create_issue。
2. 在该 ChatGPT 会话内生成一条无害 proposed 任务和新随机公开 nonce；显示准确目标仓库、标题、描述和公开内容。用户明确确认“发布这条测试 Issue”；普通讨论不能代替确认。
3. 由 ChatGPT 通过现成已授权工具实际执行写入，保留脱敏工具回执、Issue URL/node ID、GitHub 实际作者、nonce 与时间。正文写明仅验证发布，不授权代码执行。当前 wire task 需要真实哈希时按已批准规范填写；尚无工具时可先做入口探针，明确该探针不是 GACP schema 一致性测试。
4. 用户仅提供定位 URL 给 Codex；Codex 使用独立 GitHub 连接真实回读 Issue，而不是仅相信聊天截图/复制的回执，核对仓库 ID、标题、nonce、作者及时间。
5. 由已授权 Codex 在同一测试 Issue 添加另一条公开随机回读标记（需实验范围事先授权）；ChatGPT 再次通过实际工具读回。若其入口只能检索代码、不能读 Issue/评论，记录准确限制，不把缓存命中当最新读取。
6. 人工记录 write_path_verified/read_back_verified、产品入口、连接、仓库 ID、工具回执/URL、实际身份、fresh nonce 与 fetched_at。测试 Issue 是否关闭/清理由用户决定，不自动删除证据。

## 成功与失败判定

写入口通过要求步骤 1–4 证据齐全；步骤 5 另行证明双向取数，不能与写入混为一个布尔值。若工具使用共享 App 身份，只证明发布可用；用户执行批准的可信 provenance 必须另测，不以 approved_by 字符串自认证。

无写工具、套餐/管理员限制、OAuth 不兼容、权限不足、写调用被拒绝或 Codex 远程未读到，都记录为 failed/blocked/unverified 及原因；不得标记 passed。GitHub 页面人工提交和用户让 Codex 代写是明确人工降级，不算 ChatGPT 写入口通过。

本地离线 Schema/哈希检查、当前设计分支 git push、官方 MCP README、工具清单均不能作为本实验通过证据。

## 准入决定

若现成入口通过，保持既定架构；若未通过，先报告实际限制及最小人工降级，请用户决定是否接受该能力缺口再投入后续工具实现。只有已证明目标 ChatGPT 账号支持写 MCP 且现成工具确有必要缺口时，才另提可选窄适配器设计，不擅自进入开发。

## 2026-12-04 冻结补充：双向通信步骤、记录与放行

本方案保持用户原有 ChatGPT 与 Codex 产品入口，不依赖 ChatGPT Work，不创建新聊天前端或后台服务。入口/套餐/工具资格必须在实验当天核实；历史官方资料只作为准备信息，不能代替真实账户证据。以下为原实验设计；执行状态以页首链接的归档为准，原先的未运行记录只描述当时基线。

### 最小实验范围与角色

实验只创建一条无害 Issue、读取和追加少量公开随机标记；不执行代码、不更改权限、不自动关闭或删除对象。用户事先指定 repo ID、可见性、允许的 Issue/评论写入范围和实际 ChatGPT 入口。每个 nonce 在产生它的端生成，不能通过复制回答传给另一端；另一端只接收定位 URL，必须真实取数。

| 步骤 | 实际操作 | 可接受证据 | 失败时 |
|---|---|---|---|
| E0.0 授权/能力发现 | 用户在原 ChatGPT 入口完成 GitHub 连接与选库；检查实际 read/write 工具 | 产品/工作区、日期、工具名、仓库 ID、允许范围 | 无写工具就记录 blocked，不换成本地代写 |
| E0.1 ChatGPT→GitHub | ChatGPT 展示无害提案；用户确认发布后，由 ChatGPT 写入带 nonce A 的 Issue | 远程 URL/node ID、实际 author、created_at、脱敏写入回执 | 超时先查询已创建对象，不盲目重复创建 |
| E0.2 GitHub→Codex | 只给 Codex Issue URL；Codex 独立 fetch，返回 nonce A/标题/作者/时间 | Codex 实际 read 回执及 GitHub 对象 | 不接受从用户粘贴正文复述 |
| E0.3 Codex→GitHub | 在预授权范围内添加新 nonce B 评论 | comment ID/URL、实际作者、created_at；不含 A 的聊天副本 | 写失败则 round_trip 不通过 |
| E0.4 GitHub→ChatGPT | 只给 ChatGPT Issue/评论定位；实际读取并返回 nonce B | ChatGPT read 工具/来源 URL/fetched_at | 仅能检索文件时说明不支持评论，不将旧摘要当最新 |
| E0.5 真实性负例 | 不提供新标记正文，追加 nonce C 后要求刷新；另讨论一条草案但不确认发布 | C 的实时读取与未授权草案没有新 Issue 的远程检查 | 旧值/无法取数记失败；讨论被发布是授权缺陷 |
| E0.6 批准来源（独立） | 检查批准操作能否关联用户本人 GitHub 身份或可验证委派回执 | 真实 author/授权范围；不能只有自报 approved_by | 共享 App 身份无法证明时，要求用户本人 GitHub 批准作为降级 |

E0.6 与代码执行解耦：通信探针不领取或执行任务；如另测完整 GACP approval，必须展示完整任务定义哈希、attempt 和 scope 并取得单独批准。通过 E0.1–E0.4 只代表传输路径可用，不等于审批 provenance、Schema 互通或生产闭环全部通过。

### 可直接交给真实会话的实验指令

给 ChatGPT（用户填入仓库，不预填 nonce）：

> 在我已授权的仓库中准备一条 GACP 通信探针。生成一个新的公开随机 nonce，展示目标仓库、标题和仅用于通信验证的正文，等待我明确确认后通过此 ChatGPT 会话实际可用的 GitHub 写工具创建 Issue。若没有写工具或授权不足，请说明具体限制，不让我用复制正文代替测试。这个探针不授权执行代码。返回远程定位与实际调用证据，不声称 GACP 实现已通过。

给 Codex（仅提供上一步的 URL）：

> 通过独立 GitHub 连接读取这个 Issue，报告实际读取的 nonce、标题、作者和创建时间。在已授权的实验评论范围内，生成一个新的公开随机 nonce 并追加评论，返回评论 URL。不要从已有聊天历史推断内容，不执行代码或领取任务。

再给 ChatGPT：

> 实际读取这个 Issue 最新评论，返回 Codex 添加的 nonce 及其作者、时间和来源 URL。无法读取时明确说明，不从聊天推测，不使用复制给你的评论内容作为证据。

### 回执最小格式与判定

实验记录为普通审核报告，不新增 GACP task 数据库或协议对象。保存 experiment_id、日期/时区、入口/工具/授权范围、repo ID、Issue/comment URL 与 ID、nonce 的远程来源、实际作者、各端 fetched_at、脱敏错误及用户批准范围。推荐分别记录：

- read_chatgpt、write_chatgpt、read_codex、write_codex、round_trip、freshness、approval_provenance。
- 每项 status 取 not_run / passed / failed / blocked，附 evidence_urls 与 reason。初始全部 not_run，不伪造布尔 true。
- 工具未显示原始 HTTP 回执时记录宿主实际提供的内容；不能编造 request ID、scope 或服务端时间。

E0 整体通过要求已授权的双向读写及 freshness 有远程证据；批准来源单独决定后续任务执行是否需要用户 GitHub 批准。失败时只使用预填 Issue 页面或用户明确让 Codex 发布的人工降级，并写明 ChatGPT 写路径未打通；是否接受降级由用户确认。不能以“可安装 CLI”或“本地 mock 成功”替代任何跨端项。

实验结果归档建议 docs/experiments/E0/<experiment_id>.md，仅保存允许公开的最小证据；私人测试项目的数据保存在其自身仓库，不上传到 Public GACP。现已创建 GACP-E0-001 归档，仅包含该公开探针的最小证据。授权入口与准入顺序以 [冻结报告](PHASE_1_FINALIZATION.md) 为准。

## Phase 1-C 候选提交时的证据登记（历史）

本节保留 bcc798b 交付时的未运行记录；后续 E0.1–E0.4 已运行，当前状态以页首实验归档为准。

来源：用户对审核基线 585d162dcf9fd44a17a34ba0b025770ce40c7d87 的本轮审核消息（2026-12-04 收录）。用户报告真实 ChatGPT 会话通过 GitHub 插件读取 SPEC、ARCHITECTURE、PHASE_1_FINALIZATION、PHASE_2_IMPLEMENTATION_PLAN、CHATGPT_WRITE_EXPERIMENT、GIT_REF_CONCURRENCY_PLAN、ACCEPTANCE_PLAN；repo ID=1469509149，Public，连接返回 pull=true、push=true，实际工具含 create_issue、fetch_issue、fetch_issue_comments、add_comment_to_issue。

此为用户提供的跨端读取证据，Codex 未取得该 ChatGPT 会话原始调用回执；不补造工具时间、请求 ID 或 nonce。没有提供已创建的实验 Issue URL，未调用写接口，也未完成独立 Codex 回读。

| 独立项 | 当前判定 | 证据边界 |
|---|---|---|
| 仓库文件读取 | 已验证（用户报告的真实插件读取） | 仅指定仓库/提交的文档读取，不扩展为最新评论 freshness |
| 工具与权限发现 | 已报告实际工具、pull/push 声明 | 声明不是成功写回执 |
| read_chatgpt（E0 新标记） | not_run | 仓库文档读取不等于独立新 nonce 回读 |
| write_chatgpt | not_run | 需原 ChatGPT 明确授权并创建通信 Issue |
| read_codex / write_codex | not_run | 需实际 Issue URL 及实验评论授权 |
| round_trip / freshness | not_run | 缺新标记两端远程证据 |
| approval_provenance | not_run | 工具确认不自动证明任务执行批准 |

下一步只要求用户在原 ChatGPT 入口确认公开无害通信探针，发回 Issue URL，并明确 Codex 评论权限；不用新仓库、不开发自建 MCP、不复制 nonce 正文给另一端。本轮已提出该操作请求；在未获得真实远程定位/写权限前保持未通过。真实实验若后续完成，以独立证据报告追加，不改写本轮离线检查为跨端通过。
