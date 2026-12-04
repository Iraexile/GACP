# P2.0/P2.1 首批实现与验证报告

日期：2026-12-05（Asia/Tokyo）。基线 14b90b9c244a0ac4989956b1ee7d8539f96f01a7；本报告记录首批实现时的证据。固定提交 `3b3090bdb6bf3f1267628a82ec76a6aa604e0947` 之后的复审修复、更新后的覆盖矩阵及安装证据见 [P2.1 复审修复报告](P2_1_REVIEW_FIXES.md)。软件包是可构建、可本地安装的**审核预览**，不是 P2.1 全部验收完成声明。没有开放 claim、执行、发布或后台触发。

## 运行方法与版本

选定 Node.js 26 LTS；本机验证版本 v26.14.0。Node 官方将 v26 列为 LTS：[发布周期](https://nodejs.org/en/about/previous-releases)。`package.json` 的 `engines` 固定为 `>=26.0.0 <27`；锁文件精确锁定 npm 依赖版本。本轮 npm registry 读取版本后固定：ajv 8.20.0、ajv-formats 3.0.1、canonicalize 2.1.0、yaml 2.9.1、TypeScript 7.0.2、@types/node 26.6.11。后续版本升级另行测试，不能自动接受未知主版本。

在仓库根目录：

```text
npm ci
npm test
npm pack
npm install --prefix .p2-smoke --ignore-scripts ./gacp-protocol-0.1.0.tgz
.p2-smoke\node_modules\.bin\gacp.cmd --version
.p2-smoke\node_modules\.bin\gacp.cmd doctor --json
npm uninstall --prefix .p2-smoke gacp-protocol
```

这是 Windows PowerShell 上的本地验证命令；全局安装可对 tarball 使用 `npm install --global`，本轮为避免改用户全局环境只测试隔离前缀。CLI 当前仅 `--version`、`doctor [--json]`，doctor 明确返回 `execution_enabled:false`；其他命令退出 2，不伪装可用。

## 文件与模块职责

| 文件 | 已实现职责 |
|---|---|
| package.json、package-lock.json、tsconfig.json | 单 npm 包、精确依赖、Node 26 限定、可构建入口与测试 |
| src/cli.ts | 版本与只读 doctor 基础诊断 |
| src/errors.ts | 类型化 Outcome/GacpError 与统一错误码 |
| src/parse.ts | JSON 词法扫描重复键与 Unicode/整数边界、安全 YAML、Schema 2020-12 与 format assertion、规范修订拒写 |
| src/hash.ts | 15/5 字段选择、JCS、SHA-256、raw bytes |
| src/state.ts | 状态事件重放、观测不推进、attempt/revision 前序、操作去重、分叉及首个裁决与迟到分支冻结 |
| src/trust.ts | task/archive/approval/claim/result 关联、policy/context commit 门禁、时效、scope、supervised/自动模式拒绝 |
| src/references.ts | 固定 blob URL、定义档案、policy/context 链接、原始 blob SHA/文件模式 |
| src/path.ts | POSIX wire 路径、Windows 保留名、保守 glob/scope、独立本地路径检查适配 |
| test/core.test.mjs | 固定向量与已实现语义的可执行回归 |
| docs/adr/0002-execution-policy-levels.md | 项目级 supervised/conditional/autonomous 设计及与可信授权的分离；待审核 |

网络证据由调用方输入；core 不调用 GitHub API。该接口目前需要可信调用方提供真实作者、评论 ID、固定 commit、授权回执真实性等事实；不存在生产 transport，因此不能据本地布尔值称远程信任验收通过。

## 实际测试结果

本机 Windows、Node v26.14.0：`npm test` 构建成功，13 个测试组通过、0 失败。固定数据未改：50 个 Schema 正反例、24 个哈希正例（规范化 UTF-8 字节/十六进制/摘要）、7 个负例全部由新库消费。新增测试覆盖重复 JSON/YAML 键、版本拒绝、路径/glob、CRLF/raw blob、状态链/观测事件、完整裁决与迟到分支、到期/上下文变更/旧 attempt/自动模式拒绝、固定档案、symlink blob 模式拒绝，以及同 operation 不同载荷/无效前序事件显式错误。

`npm pack` 实际生成 gacp-protocol-0.1.0.tgz。包清单 12 项：README、package.json、9 个 dist JS 文件、Schema JSON；无源码之外的个人项目材料、token、测试目录、node_modules 或 git 元数据。包大小约 18 KB，具体以 npm pack 回执为准。隔离目录 `npm install --prefix` 成功，Windows `.cmd` 入口实际返回版本 0.1.0 和 doctor JSON（node_supported=true、platform=win32、execution_enabled=false），`npm uninstall` 后命令入口不存在。`npm install` audit 报 0 vulnerability；这不是安全完备证明。Linux/macOS smoke **未执行**，本机仅 Windows。

## PR01–PR13 覆盖

| ID | 本批状态 | 实际边界 |
|---|---|---|
| PR01 | 部分实现并验证 | 本地 tarball Windows 安装/doctor/卸载；公开发行、跨平台、升级未测 |
| PR02 | 未实现 | init 与工作区属于 P2.2 |
| PR03 | 未实现 | Issue 发布属于后续写路径 |
| PR04 | 部分核心 | 批准字段/时效/scope 门禁；可信 GitHub provenance 与本地审计持久化未实现 |
| PR05 | 未实现产品闭环 | 无执行器、claim 或结果发布；仅核心关联函数 |
| PR06 | 未实现 | 导航/新会话恢复属于 P2.2+验收 |
| PR07 | 未实现 | sync/触发未开放 |
| PR08 | 部分核心 | 重放操作去重/冲突；真实 outbox、断网恢复未实现 |
| PR09 | 未验证 | project_id 检查存在；两项目实测未运行 |
| PR10 | 部分实现并验证 | 固定 50/31 通过；SEM 全矩阵未通过 |
| PR11 | 部分核心 | 路径/blob/scope 校验；完整隐私发布预览与文件系统竞态未验证 |
| PR12 | 设计阶段实测 | E0 通信见独立归档；本包不改变 ChatGPT 连接能力 |
| PR13 | 未实现 | Skill/适配安装属于后续批次 |

## SEM01–SEM14 覆盖与缺口

“部分”表示至少一个真实核心函数被测试；不代表该行的允许/拒绝/恢复三列全通过。所有需要真实远程证据或执行器的列仍待实施/验收。

| ID | 本批覆盖 | 未满足的关键列 |
|---|---|---|
| SEM01 | 到期边界拒绝 | ready 取消→后继真实流程未测 |
| SEM02 | 定义哈希变更门禁核心 | 历史 result 重放/后继工作流未测 |
| SEM03 | 固定档案与 SHA/身份的本地样例 | GitHub 实际固定 blob 可达性、恢复旧证据未测 |
| SEM04 | 无可信确认时 fail closed | holder 唯一进程/checkpoint/副作用恢复未实现 |
| SEM05 | 旧 attempt 拒绝 | 停机回执/blocked→reapproved 端到端未测 |
| SEM06 | 分叉冻结、完整裁决、迟到分支本地测试 | 真实评论作者/时间水位与并发未测 |
| SEM07 | 首选裁决不得改选的本地测试 | 取消/后继业务恢复未测 |
| SEM08 | 固定 commit 与信任锚点局部判断 | 已审核 PR 链与独立授权回执未验证 |
| SEM09 | raw blob CRLF/模式/摘要测试 | 远程 Git blob 读取与真实补发未测 |
| SEM10 | 典型路径拒绝与 scope 子集 | 完整 Windows 别名/ADS/文件系统边界仍需强化 |
| SEM11 | **、*、保守 scope 测试 | 全语法负例/重确认流程未完成 |
| SEM12 | 本地路径适配函数存在 | junction/大小写碰撞/TOCTOU 实测未完成 |
| SEM13 | policy/context commit 变化拒绝 | 安全停止及 reapproved/后继真实流程未测 |
| SEM14 | 超时门禁拒绝 | 旧有效结果的 reviewer 审查及孤立证据未实现 |

因此 P2.1 尚不能按用户要求判定“全量通过”。尤其 `state.ts` 的证据接口依赖可信 transport，`trust.ts` 的本地监督确认仍需持久审计记录和受信执行主机核验；尚未建真实执行器。ADR-0002 为待审设计，不自动改变 wire 格式或授权门槛。当前禁止开启 P2.3 写路径。

## 设计偏差与待办

运行时选 Node 26 LTS，非上一份计划中的未指定 LTS；Node 官方已将其列为 LTS。本机 Node 26.14.0，未在 Node 24 做兼容测试，包明确拒绝 24。`canonicalize`、Ajv、YAML 用成熟包而非自写通用序列化/Schema 引擎。JSON 重复键预扫描为本仓库实现，需更多 Unicode/数字/模糊输入测试。

下一次代码审核需重点检查：严格解析边界、state 重放对非法/缺失事件的处理、裁决候选水位、策略审核链、固定定义档案可达性、Windows 真实路径安全、监督确认审计与 core 证据接口。P2.1 剩余缺口完成且 ADR-0002 获批后才可考虑 P2.2；本轮不开始 P2.2。
