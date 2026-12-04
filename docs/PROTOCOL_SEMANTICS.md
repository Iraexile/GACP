# GACP v1 恢复、历史与信任语义

规范草案 0.2.0-draft，2026-12-04；Phase 1-C 冻结候选，未获最终批准。本文是 [SPEC](../SPEC.md) 的规范性附录。结构仍以原 Schema 1.0.0 为准；不新增状态或 wire 字段。[ADR-0001](adr/0001-preserve-v1-recovery.md) 说明取舍。本文的场景是未来执行器的验收要求，不是已经运行通过的测试。

## S01 历史与当前门禁分离

重放返回两个独立结果：最后有效状态/attempt，以及当前执行门禁（允许或错误原因）；门禁不是第二套任务状态。批准时效按远程事件评论的 created_at 判断历史，开始/恢复时按可信 UTC 当前时间判断；边界为 approved_at <= t < expires_at，等于到期时间即拒绝。批准的 approved_at 不得晚于承载它的 GitHub 评论时间；客户端时钟无法可靠校准或远程数据不完整时拒绝执行。

过期不逆向删除曾合法的 approved/claimed/started/result 事件。当前修改/取消、权限和策略撤销在阶段边界阻止新副作用，但不承诺停止已经运行的命令。旧结果的审查可在执行批准过期后完成：reviewer 使用当前受信审查权限，核对 result.published 当时有效；这不重新授予执行权。

task.cancelled、停止性的 task.blocked、task.failed 及冲突裁决不是新增执行授权：即使旧批准到期也可由当前有权主体记录停止/失败。它们仍绑定历史 task/hash/attempt，不能借此 publish_result 或执行新命令。任何无法验证的历史都标 INTEGRITY_ERROR；不得当作普通过期自动忽略。

## S02 固定定义与历史档案

task.created 前可编辑未授权草稿。发布流程为：创建 Issue 并回读 node ID/URL → 保存完全相同的 task JSON 到固定 commit → 远程回读 → 追加 task.created；中途失败保留 outbox，不建立有效待办链。task.created 的 links 必须有且仅有一个 relation=gacp.definition 的链接，project_id 等于本项目，target 为固定 commit 的 GitHub blob URL，路径为 .gacp/definitions/<task-uuid>/<definition_sha256>.json（文件名 UUID 不带 urn:uuid:）。它是受控导航指针，不能独立授权。

读取该副本：校验 Schema、task/project/Issue 身份，按原 15 字段计算 H，要求 H 等于路径末段、对象和 task.created.definition_sha256。其后全部事件的定义哈希必须等于 H；不能改用当前 Issue 正文来验证过去。快照不包含自身 SHA，不维护状态，不能从快照导入或启动任务。相同 H 的回执字段由原 task.created 固定链接确定，不能任意换一份快照。严格解析单个 task 定义块；多个块、链接歧义或档案缺失均失败关闭。

固定文件链接统一为 https://github.com/<owner>/<repo>/blob/<40位小写commit>/<逐段URL编码路径>，不接受 query/fragment、branch/tag 或其他主机。路径只解码一次到 UTF-8；拒绝畸形转义、编码的 / 或反斜杠，再按 S07 校验。owner/repo 只作定位，远程 repository ID 必须等于链接的 project_id；改名可经 GitHub 身份核实重新定位，不能跟随到另一个项目。gacp.definition/policy/context 必须各自唯一，不允许把另一链接当 fallback。

发布者必须保持档案 commit 从持久证据分支或已合入分支可达；不能依赖短期悬空 Git 对象。删除归档所在分支前须确认该 commit 已有其他持久引用，默认不自动清理。GitHub 无权访问或证据丢失仍按不可验证处理，不承诺永久外部托管。

每次执行同时读取当前 Issue 定义：须与归档的纳入字段等价且 title 与 GitHub 标题相等；Issue URL/node ID/id/project_id 不可换绑。links 可作非授权导航更新，但不得改变原事件中的定义指针。事件评论的编辑/删除、相同 event ID 内容不一致均 INTEGRITY_ERROR；检查 updated_at 与 created_at、持久回执及完整前序链。服务端可能无法证明已删终端评论曾存在，故不宣称防管理员篡改；证据不足时不能“修复”出历史。

定义变更后的旧链仍可审计，但门禁为 APPROVAL_INVALID。包括把定义改回原值在内，已观察到的变更必须保留停机记录，不能自动恢复。审批者按归档 H 取消非终态旧任务，创建新 UUID/Issue/operation_id 的后继任务；新 task.links 以 relation=gacp.supersedes 指向旧 Issue（同项目）。done/cancelled 保持原终态。后继 task.created 和 task.approved 全新生成，attempt 从 1 开始；无批准继承。已失去正文但归档/链完整时仍可取消，不能领取。历史档案缺失时只有人工恢复可核验的原证据或弃用并另建任务，禁止按当前正文捏造旧定义。

## S03 到期、重批与恢复表

| 输入 | 允许 | 拒绝 | 恢复动作 |
|---|---|---|---|
| ready 批准到期，无 claim | 审批者取消旧任务；后继任务重新展示并批准 | ready→ready reapproved；改 expires_at；伪造 orphan_claim | 新任务 attempt=1，旧 ready 历史保留 |
| ready 有孤儿 claim | 审批者核实旧执行者停止并以真实 orphan_claim 记录 blocked | 无证据冻结/重领、删除 ref | 同定义可 reapproved attempt+1；定义变更用后继 |
| claimed/running，批准仍有效且定义/策略未变 | 同一 holder、operation/execution ID、唯一进程及 checkpoint 均确定时继续该 attempt | 再发 started、换进程身份冒充、重跑已完成副作用 | 回读远程和本地回执；不确定步骤要求人工核实 |
| claimed/running，批准到期 | holder 记录 blocked 停止；running 可记录真实 failed | 继续执行或以旧批准发布有效结果 | holder 已停止，审批者同定义 reapproved attempt+1 |
| holder 不可达、无法证明停止 | 当前审批者取消；结果仅保留孤立证据 | 自动接管/自动过期 lease/强推 claim | 证明旧执行者停止后才允许后继执行；否则保持停机 |
| blocked/failed/done，同定义 | 当前审批者新批准、新 approval ID、previous_attempt=旧 attempt、attempt+1 | running→ready；同 attempt 续期；修改旧 approval | previous_executor_stopped 为当前审批者可核验停机回执，不能自报 URL |
| 新 attempt 已生效，旧 holder 回来 | 保存脱敏 orphan evidence | 旧 attempt 推动状态/覆盖结果/重领 | 人工审阅残留工作，新 attempt 重新明确采用范围 |

停机回执须为同仓库可读取的用户确认评论或受信审查记录，确认 holder/execution ID、attempt、停止证据和时间；URL 存在本身不证明停止。reapproved 的 receipt 与批准展示还必须明确哪些旧副作用已完成、是否允许重复。接管不是服务端 fencing，C01–C13 仍为真实写路径门槛。

## S04 确定性冲突恢复

1. 获取全部分页评论和固定证据，按数值 comment ID 排序；以 (project_id, operation_id) 去重完全相同的逻辑事件。相同操作不同内容或相同 event ID 不同内容是 INTEGRITY_ERROR，不能用 conflict.resolved 消除。
2. 独立验证候选的 Schema、真实作者、历史定义/策略/批准、前序、revision、attempt、claim 和引用。未授权候选只进入审计，不参与冲突。task.created 去重后必须唯一；多个根或缺失根不能用观测事件处理（它不允许 null 前序），保持冻结，人工选择另建后继任务。
3. 沿有效链从根走起。某个前序 P 存在两个以上合法直接后继时，在 P 冻结；P 是观测到的无歧义链头。停止执行、领取和生成“已确定”投影，可展示冻结原因。对嵌套分叉由根向叶逐个处理。
4. conflict.resolved.previous_event_id=P.id，revision/attempt/from_state/to_state/hash/approval_id 均复制 P（from_state=to_state=P.to_state）。当前受信审批者实际身份必须等于 resolved_by。payload.candidates 是在该裁决 comment ID 之前所有合法直接后继 ID 的完整集合（不含后代，至少两个）；selected_event_id 必须属于该集合。漏候选、引用后代、错水位或非审批者裁决无效。
5. 对同一 P 的首个完整且授权有效裁决，按 comment ID 取最早者，其选择永久固定；后来的相同选择可作重复观察，不同选择无效并审计，不按最后写入获胜。裁决没有重新选举权。要改变业务决定必须在选定链上取消/后继任务，不能重写已执行历史。
6. 裁决后新出现的合法 P 直接后继再次冻结执行，要求审批者发布包含全部已见直接候选、且仍选择原 selected_event_id 的补充裁决。不能用迟到分支推翻已确认链。重复读取时按评论序列重放上述裁决水位，最终有未覆盖合法候选则保持冻结。迟到未授权垃圾不冻结。
7. 未选中分支及其全部后代永久不参与状态推进，保留审计。任何后续事件以前述后代为前序均无效，不可“嫁接”。选中分支的既有后代按同样验证算法继续；冲突中若任何候选涉及活跃执行，恢复执行前必须证实所有旧执行停止，选定链经 holder blocked→新 attempt 或审批者 cancelled→后继任务。不能以裁决本身恢复运行。

若选定的 holder 消失且不能记录 blocked，使用取消/后继流程；若仍无法证明旧执行已停，后继也不启动。裁决回执中 links 的 relation=gacp.stop-receipt 引用同仓库的停机确认（S03）；不影响 task 哈希。多审批者并发裁决由上述首个有效裁决规则确定，不形成递归“裁决的裁决”。这是候选规范算法，未宣称已由执行器验证。

## S05 policy_ref、上下文与信任锚点

context.policy_ref 是同项目完整 40 位 commit，精确读取该提交的 .gacp/project.json；不能解析 branch/tag/HEAD。首次启用须由用户确认 repo ID、审核分支、该分支上的已审查 policy commit 和 context commit；不能由 Issue、未经审查 PR 或待执行任务自封审批者。分支改名/默认分支变化不能自动换信任根，必须重新确认。文件“位于默认分支”只说明位置，不能替代所有者认可或可核验 PR 审核。

task.created、task.approved、task.reapproved、task.cancelled、verification.*、conflict.resolved 等独立授权事件的 links 必须包含唯一 gacp.policy 和 gacp.context 指针。target 为固定 commit blob URL，分别定位 .gacp/project.json 与 .gacp/context.md；其 context.policy_ref 必须等于该 policy commit，project_id 一致。approval.links 使用与承载事件完全相同的两指针；authorization_receipt 的实际确认须覆盖 task/H/attempt/scope/expiry 及这两个固定来源。执行事件继承该 attempt 批准的来源。links 只定位证据，不能携带另一套 scope 或替代签署/作者核验。

有效信任来源为已确认锚点，或从该锚点连续经旧策略审批者审核合入的策略更新；审批者自新增不能反向授权自己的那次变更。每次更新要能核实旧审批者的 PR 审核/显式确认；强推断链或不能读取审核证据时要求所有者重新确认，不默认信任最新文件。历史按事件固定来源和当时可核验审查关系重放，不能因为用户后来移出 allowlist 就否认其过去事件。

执行门禁同时检查当前已审策略和批准时策略：operations 均允许，具体路径须被两者及 approval 同时允许。为避免猜测上下文语义，MVP 对 .gacp/project.json 或 context.md 的原始 blob 内容变化一律停止旧批准执行；其他文件变化不影响此比较。需以当前来源重新确认：ready 用后继；blocked/failed/done 同定义可 reapproved；running 先安全停止。当前撤销者可使用当前策略取消旧链；不要求旧批准未过期。离线缓存不能作为新批准/领取的依据。

## S06 artifact_ref 的字节边界

按 project_id 解析已授权仓库，再在完整 commit 的 Git tree 中精确查找 path；要求普通文件 blob（mode 100644/100755），拒绝 symlink 120000、submodule 160000、目录、LFS pointer 冒充实际附件。读取原始 blob 内容，SHA-256 为全部字节，包括实际存在的 BOM、CRLF 和末尾换行；不包含 Git 的 blob header，不是 Git object ID。不得从 checkout、渲染 Markdown、HTTP 解码文本或 LFS 自动下载文件计算替代哈希。零长度也按真实字节计算。

核对 artifact_ref 的 id/project 与解析对象或明确关联的证据对象；claim/result/decision 的结构与调用处语义必须匹配；引用自身 commit 不写入其文件。纯证据文件的 id 由承载引用绑定，不自动冒充 result ID。404、无权读取、hash 不符都不能忽略；跨项目只展示链接，不隐式授权读取。文件大于项目批准的发布预算时拒绝自动下载/发布。原始字节校验通过不等于内容可信或测试真实。

## S07 路径与 glob

wire 中所有文件路径须已是项目相对 POSIX 路径，严格区分大小写和 Unicode 字节，不执行 trim、NFC、解码 %xx 或替换反斜杠。拒绝空路径、/ 起始、反斜杠、盘符/UNC/设备路径、冒号、NUL/控制字符、空段、.、..、尾斜杠、段末点或空格；拒绝 Windows 保留名 CON/PRN/AUX/NUL/COM1–9/LPT1–9（忽略大小写、包括扩展名），以及 < > " | ?。常规路径还拒绝 *；glob 仅允许下述 *。

glob 语法：/ 分段；段内 * 匹配零或多个非 / 字符；整段 ** 匹配零或多个完整路径段；不支持 ?、[]、{}、!、转义、extglob，** 不得嵌入普通段。按全路径锚定、大小写敏感，点文件与其他文件同样匹配，但仍受不可绕过的隐私拒绝表约束。src/** 匹配 src/a.ts 和 src/x/a.ts；src/* 不匹配 src/x/a.ts；**/*.md 匹配 README.md。不从现有目录推断 future files 的授权。

scope 子集采用可确定且保守的 MVP 规则：operations 必须是策略 operations 子集；每个 approval glob 必须与策略一个 glob 字符串完全相同；approval 具体文件可由策略 glob 匹配。每次真正操作路径还要同时匹配 approval 与批准时/当前策略。复杂但看似更窄的不同 glob（如策略 src/**、批准 src/*.ts）拒绝，提示改为完全相同 glob 或列出具体文件；不尝试不可靠的 glob 集合包含推断。

本地 CLI 可将操作系统输入路径解析成 wire 路径，但必须显示转换后的候选再批准，绝不改写已散列 task。先解析真实仓库根，做大小写/Unicode 别名碰撞检查，再逐段 lstat；Windows junction/reparse point 与 symlink 均不跟随，即使暂时指向仓库内。不存在的目标检查所有现存祖先及最终名称；操作前复查，无法防止路径竞态时拒绝操作而非承诺原子安全。用路径段/realpath containment，不用字符串前缀（repo2 不属于 repo）。Git tree 同时包含 Windows 无法区分的路径时可只读展示，禁止在该工作树执行。

机器本地目录、.git、凭证文件、用户目录和被策略排除的模型/数据不能因 ** 被授权上传；导航规则见 [WORKSPACE_SPEC](../WORKSPACE_SPEC.md)。命令参数作为数组处理；路径匹配不是任意测试进程的沙箱，test 仍需要单独工具权限和副作用审批。

## S08 最小允许／拒绝／恢复验收场景

下列每行的三列均是必须测试的独立断言，当前均未执行；固定 Schema/哈希测试结果另列。

| ID | 允许输入及期望 | 拒绝输入及期望 | 恢复输入及期望 |
|---|---|---|---|
| SEM01 | 事件时间在有效期内，历史有效 | 当前时间等于 expires_at，新执行 APPROVAL_INVALID | ready 取消→后继明确批准，可执行新任务 |
| SEM02 | 原归档 H 重放旧 result 不受当前正文影响 | 修改正文继续 claimed，拒绝 | 取消旧链并新 UUID/H，旧事件仍可审计 |
| SEM03 | 固定快照/task.created/Issue 身份一致 | 快照缺失、错 H、多个定义块，INTEGRITY_ERROR | 找回原 SHA 证据并核实；找不回则弃用而非伪造 |
| SEM04 | 唯一 holder 有 checkpoint，恢复同 attempt | 同 execution ID 双活或未知命令完成状态，停止 | 人工核实已完成步骤；不重复副作用 |
| SEM05 | holder blocked 后停机回执+新批准+attempt+1 | running 直接 reapproved 或旧 attempt 发布，拒绝 | holder 不可达则取消/后继，确认停止前不执行 |
| SEM06 | P 两合法子事件，完整裁决选 A，A 后代重放 | 非法作者/遗漏 B/选后代/引用输家后代，拒绝 | 迟到 C 冻结，完整 A/B/C 且仍选 A 的补充裁决恢复 |
| SEM07 | 同 P 首个完整裁决固定 A | 后续裁决改选 B，无效并审计 | 改业务选择须在 A 链取消/后继；不能改历史 |
| SEM08 | 已确认锚点+连续审查链+固定 context/policy | HEAD 链接、未审核自增审批者、伪造 receipt，拒绝 | 所有者重建可信锚点后重新批准，不回填历史 |
| SEM09 | 原 blob 字节摘要完全一致 | checkout CRLF 变化摘要、symlink、LFS pointer 冒充，拒绝 | 精确 Git blob 回读；不存在则补发新证据 |
| SEM10 | src/a.ts 在批准和双策略交集 | ../、C:/、反斜杠、ADS、CON.txt、a/./b，拒绝 | 用户给合法路径并重新确认，绝不改 task hash 输入 |
| SEM11 | src/* 匹配 src/a.ts；**/*.md 匹配 README.md | src/* 匹配 src/x/a.ts、非法 glob、不同 glob 猜子集，拒绝 | 列出具体文件或使用完全相同策略 glob |
| SEM12 | 普通文件真实根内无别名冲突 | junction/symlink、大小写碰撞、repo2 前缀越界，拒绝 | 换安全工作树并重查，不能跟随链接自动修复 |
| SEM13 | 当前 policy/context blob 与批准时相同 | 任一 blob 改变仍旧批准执行，拒绝 | 安全停止，按状态使用 reapproved 或后继重新确认 |
| SEM14 | 过期后 reviewer 以当前权限审查有效旧结果 | 过期 holder 新发 result.published，拒绝 | 保存孤立证据，新授权明确采用，不能伪造原发布时刻 |

## S09 适配边界

Research Studio 可通过 Adapter 读取既有 Context、Task、Decision、Approval、Result、Event、Claim 与 artifact_ref；project 提供身份和策略。未确认科研 Idea 属上层应用，不能因被导入或讨论变成 proposed/approved；用户明确发布才创建任务，批准仍独立。Adapter 不增设 GACP wire kind，不维护可覆盖 Issue 的任务状态，不要求 GACP 安装 Research Studio。独立应用与协议可分别演进。
