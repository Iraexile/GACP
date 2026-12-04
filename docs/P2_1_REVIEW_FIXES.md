# P2.1 固定基点复审修复与证据

基点 `3b3090bdb6bf3f1267628a82ec76a6aa604e0947`；分支 `codex/p2-core`。本次只改协议核心、测试和报告；不开放任务领取、执行、自动批准、公开发行或合并。ADR-0002 仍为 `proposed`，`conditional` / `autonomous` 门禁仍拒绝。日期：2026-12-05（Asia/Tokyo）。

## 五项修复与先红后绿

新增 `test/p21-regressions.test.mjs` 中 R1–R5。先在固定基点代码上运行 `npm test`：既有 13 组通过，R1–R5 **全部失败**；修复后 `npm test`：18 组通过、0 失败。固定 Schema 50 例、哈希 24 个正例和 7 个负例未修改且通过。

| 用例 | 基点失败现象 | 修复后可执行断言 | 范围 |
|---|---|---|---|
| R1 | 同任务异 H 事件被过滤，错误列表为空 | 重放前保留已解析事件；同 project/task 异 H 报 `INTEGRITY_ERROR`，执行门禁拒绝错误历史 | 本地重放；远程评论未测 |
| R2 | 固定档案 URL 仅和调用方传入的 repo ID 比较 | URL owner/repo 由受信解析器解析为实际 repo ID，并与 task.project_id、Issue URL 坐标核对 | 解析器的真实 GitHub 数据来源未接通 |
| R3 | `verifyRawArtifact` 可绕过 project/path | 删除弱入口；唯一 `verifyArtifactRef` 必须给出预期 project/path，校验普通文件 mode、原始字节 SHA-256，拒绝 LFS pointer | 实际 Git tree/blob 读取未接通 |
| R4 | 取消事件即使独立授权检查失败仍推进 | 对 task.created/approved/reapproved/cancelled、verification.*、conflict.resolved 强制调用受信授权判定；固定 policy/context 链接检查项目、commit、路径、仓库身份、真实作者及策略角色 | 可信回执和真实作者由未来 transport 提供，尚未远程验收 |
| R5 | 仅比较 commit 标签，当前 raw blob 改变仍放行 | 必须传入固定与当前的 policy/context 原始字节；任一字节变化拒绝。内容相同但 commit 变化时还要求新 commit 已受信 | 停机与重新批准真实流程未实现 |

R4 的 `verifyAuthorizationEvent` 是证据接口，传 `()=>true` 的本地测试只验证重放算法，**不证明**实际作者、GitHub 审核链或授权回执可信。生产适配器须核对并提供这三类独立证据；缺失时 fail closed。`verifyPolicyContextLinks` 验证固定来源和主体，但不自行证明授权回执。R5 的 raw bytes 也须由受信 Git blob 读取器取得，不能由 Issue 自报。当前测试用显式字节输入测试门禁函数，不冒充远程证据。

本次改变的是尚未发布的 TypeScript 核心调用契约：档案读取需传入可信仓库 ID 解析器，artifact 校验需传入预期路径，重放需独立授权判定，门禁需固定及当前 raw blobs 和新 commit 信任结论。wire Schema 1.0.0、定义哈希 15/5、状态机转移及 ADR-0002 均未改动；对固定基点的旧调用方属于显式不兼容，后续 transport 必须适配，不能把缺省证据当通过。

## 实际本机命令与回执

Windows 11 PowerShell、Node `v26.14.0`、npm `11.21.3`。

| 命令 | 实际结果 |
|---|---|
| `npm test` | TypeScript 构建成功；18/18 测试组通过。固定 50 + 24 + 7 向量全部通过 |
| `git diff --check` | exit 0；Git 仅提示本机 LF/CRLF 转换 |
| `npm pack --json` | 最终代码重打包成功；`gacp-protocol-0.1.0.tgz`，20,221 bytes，12 项；仅 README、package.json、dist JS 与 Schema；包清单无凭证文件、`.git`、`node_modules`、测试或私人科研文件 |
| `npm install --no-audit --no-fund --prefix .p2-smoke --ignore-scripts ./gacp-protocol-0.1.0.tgz` | 隔离本地安装成功，added 9 packages；首次受限网络尝试停滞，离线尝试报 `ENOTCACHED`，获网络访问后成功 |
| `.p2-smoke\node_modules\.bin\gacp.cmd --version` | `0.1.0` |
| `.p2-smoke\node_modules\.bin\gacp.cmd doctor --json` | `node_supported:true`、`platform:"win32"`、`execution_enabled:false`、`spec_revision:"0.2.0-draft"` |
| `npm uninstall --prefix .p2-smoke gacp-protocol` | removed 9 packages；入口路径随后不存在 |
| `wsl --list --quiet` | `WSL/E_ACCESSDENIED`；Linux smoke 未执行 |
| macOS smoke | 本机无 macOS 环境，未执行 |

包清单不含本地隐私文件；这只是文件名与打包条目检查，不是源码内容安全审计。未公开发布 npm 包。

## SEM01–SEM14：允许、拒绝、恢复逐列证据

`本地`只表示核心单元断言通过；`部分`表示该列仅有其中一项本地断言；`未验收`表示缺真实 transport、执行器或完整恢复流程。不得将本地 fixture 当作远程验收。

| ID | 允许 | 拒绝 | 恢复 |
|---|---|---|---|
| SEM01 | 部分：有效期内 ready 门禁 | 本地：到期边界拒绝 | 未验收：取消、后继与新批准 |
| SEM02 | 部分：固定归档/H 关联 | 本地：定义改变拒绝；同任务异 H 报错 | 未验收：取消旧链与新 UUID/H |
| SEM03 | 部分：固定档案本地字节/身份；远程读取未验收 | 本地：错 H/错 repo URL 拒绝；多个定义块未测 | 未验收：找回原 Git blob |
| SEM04 | 未验收：holder/checkpoint | 部分：无授权回执门禁拒绝；双活未测 | 未验收：副作用核实与恢复 |
| SEM05 | 部分：attempt 状态链 | 部分：旧 attempt 门禁拒绝；停机回执未测 | 未验收：blocked、停机、新批准、接管 |
| SEM06 | 本地：双分支完整裁决选定 | 部分：遗漏候选、改选、迟到分支冻结；真实作者未验收 | 本地：补充同选择候选恢复；远程并发未验收 |
| SEM07 | 本地：首个完整裁决固定选择 | 本地：后续改选保持冲突 | 未验收：取消及后继业务链 |
| SEM08 | 部分：固定 policy/context 来源本地检查 | 部分：错误仓库/作者/缺链接、新 commit 未受信拒绝；真实审核链未验收 | 未验收：所有者重建锚点 |
| SEM09 | 部分：原始字节与普通文件 mode 本地检查 | 本地：CRLF、symlink mode、LFS pointer、错摘要拒绝 | 未验收：远程 Git blob 回读/补发 |
| SEM10 | 本地：合法 wire 路径与 scope | 本地：越界、盘符、反斜杠、保留名拒绝 | 未验收：用户新确认与重发布 |
| SEM11 | 本地：`src/*`、`**/*.md` 正例 | 本地：跨段、非法 glob、不同 glob 猜子集拒绝 | 未验收：重新确认 scope |
| SEM12 | 未验收：真实工作树路径适配 | 部分：wire 路径拒绝；junction/大小写/竞态实测未验收 | 未验收：换安全工作树 |
| SEM13 | 本地：当前 raw bytes 一致且来源受信 | 本地：任一 raw blob 变化或新 commit 未受信拒绝 | 未验收：安全停止、reapproved/后继 |
| SEM14 | 未验收：reviewer 旧结果审查 | 部分：到期新执行门禁拒绝；result 发布未接通 | 未验收：孤立证据后新授权采用 |

## PR01–PR13 本次覆盖变化与剩余门槛

PR01 Windows 本地 pack/install/run/uninstall 再验证；Linux/macOS 未验收。PR04 核心来源/主体检查增强，可信批准来源、本地持久审计仍未实现。PR05 仅引用核心，真实执行/发布未开放。PR08 异 H 事件完整性错误增强，真实 outbox 未实现。PR10 固定向量和 18 组本地测试通过，SEM 全矩阵未通过。PR11 artifact 入口合并、LFS pointer 与 raw 字节门禁增强，真实 Git blob/文件系统边界未验收。PR02/03/06/07/09/13 仍未实现或未实测；PR12 沿用独立 E0 证据，本批无 ChatGPT 端新实验。

进入后续写路径前仍须实现并验收：可信 GitHub 作者/仓库 ID/固定 Git blob 解析、审批及审核链回执、本地监督确认持久审计、真实并发与 claim C01–C13、路径实体竞态、真实失败恢复。尤其不能仅凭传入的布尔值或共享 GitHub 作者开放领取与执行。ADR-0002 保持待审；自动模式始终 fail closed。
