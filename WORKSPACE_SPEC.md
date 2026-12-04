# GACP 最小工作区契约

2026-12-04，规范草案 0.2.0-draft；Phase 1-C **本轮新交付，待最终批准**。不是过去 Phase 1-B 验收记录。wire 仍为 gacp/v1、Schema 1.0.0；路径布局修订记 workspace-layout=1，由未来工具的本地 binding 记录，不给 project wire 增加字段。

## W01 受跟踪文件与权威

| 路径 | 内容/权威 | 写入规则 |
|---|---|---|
| .gacp/project.json | 既有 project 对象：repo ID、版本、审核分支、审批/执行策略 | 用户确认后经审查启用；不自动信任模板作者 |
| .gacp/context.md | context Front Matter 与背景正文，含固定 policy_ref | 经审查更新；正文不能扩大批准权限 |
| .gacp/decisions/<uuid>.md | 既有 decision 对象与说明 | 审查合入，外部引用固定 commit |
| .gacp/results/<uuid>.md | 既有 result 对象与真实证据 | 独立分支发布，Issue 有效 result.published 引用后成为结果 |
| .gacp/definitions/<task-uuid>/<hash>.json | Issue 定义的历史证据副本 | task.created 固定 SHA 链接；不可编辑的证据，不保存 status/executor，不扫描导入为待办 |
| .gacp/README.md | 短导航入口 | 链接 context/decisions/results/远程 Issues 和摘要，不复制任务状态表为权威 |
| .gacp/STATUS.md | 可重建派生摘要 | 标 generated、source URLs、context commit、comment 水位、时间与 partial/stale；可删除重建 |

uuid 路径为小写 UUIDv4、不带 urn:uuid:。尚无内容时不必创建空 decisions/results/definitions 文件。导航及摘要不能暗中增加任务、批准或状态。实例文件属于各自项目仓库，公共 GACP 只放通用规范/虚构样例；不把私人项目快照集中到协议仓库。

## W02 机器本地数据与绑定

默认根：git rev-parse --git-common-dir 的绝对解析结果下 gacp-local/github.com/<repository-id>/<worktree-key>/。worktree-key 为规范化绝对 Git 工作树管理目录标识的 SHA-256，不是用户输入目录名；Windows 比较遵从真实文件系统大小写，遇到别名歧义拒绝绑定。该目录位于 Git 元数据外部可写区时也必须保证不受跟踪；不假设 .git 是目录。元数据不可写则允许显式用户缓存目录 override，但必须在仓库外且保留同样命名空间。

| 相对本地路径 | 内容 | 恢复/隐私规则 |
|---|---|---|
| binding.json | local_format=1、workspace-layout=1、规范修订、host/repo ID、工作树标识、remote 定位、确认的审核分支与信任锚点 | 不存 token；启动比对远程 ID/本地根；目录搬迁需显式重新绑定 |
| outbox/<operation-uuid>.json | 最小 payload/digest、task/attempt、阶段、远程回执、重试原因 | 非权威待发操作；不可盲目删除重建；丢失时从已知远程回执 reconcile，不重复副作用 |
| cache/ | 远程只读副本与 fetched_at/commit/comment 水位 | 可删除重取；断网标 stale，不能用于新批准/claim |
| index/ | 允许文件的路径/标题/关系索引与源 SHA | 可删除重建；不能保存另一份可编辑任务状态 |
| checkpoints/、locks/ | 本机执行 checkpoint、进程排他信息 | 不可证明其他主机已停止；锁过期不能自动接管；不上传 |

所有记录至少绑定 host、repo ID、worktree-key；outbox 再绑定 operation/task/attempt。repo 改名用稳定 ID 保持身份，但先核实新定位；fork/切换 remote 指向不同 ID 必须隔离初始化。不同 worktree 不共享队列或执行锁；共享 Git refs 仍需要真实 claim 校验。同一仓库不同克隆也不能靠本地锁避免双活。

复制仓库不得带走机器队列。检测绑定变化时旧 outbox 隔离为只读、列出待人工核对项；不自动改 repo ID 重放。损坏文件保留原件并报告 INTEGRITY_ERROR；缓存/索引可清理，outbox/checkpoint 必须人工确认后才处置。原子临时写+替换与本机进程锁属于未来实现要求，本轮不创建这些目录。

## W03 init 非覆盖与激活

先检查 Git 根、脏工作区、多 remote 和当前仓库 ID。未选定仓库不猜测；无 GitHub/空仓库没有基准 commit 时报告前提缺失，不自动建远程。dry-run 展示将创建的路径和信任确认项；非交互缺必需参数直接非零退出。无远程时可预览模板，但不可输出“项目已启用”。

已有同内容文件保持字节不变；已有不同内容文件返回 CONFLICT 和差异建议，整个初始化不落部分覆盖。缺失文件只在预检全部成功后创建，写失败留明确本地回执；重复运行检查既有内容，不重新分配项目对象 UUID。不得覆盖/改写用户 AGENTS.md、.gitignore、已有 context/README、密钥配置或历史数据；需要迁移时另提供审核变更。

初始化只生成待审项目文件，Git 分支/提交由用户明确操作或已授权执行；远程未审策略不能激活。因为 context.policy_ref 指向固定已有提交，初次须先审查 project.json 取得 commit，再提交引用该 SHA 的 context.md；不能用同次提交的未知 SHA 自引用。工具必须展示“待策略审查/待上下文审查/已启用”三种初始化进度；这不是任务状态机。

## W04 导航与检索契约

入口为受审 .gacp/README.md→context→decisions/results 和 GitHub Issue 列表；README 只是导航，缺失可从约定文件恢复。返回每条命中的 project_id、路径或 GitHub URL、对象 ID（若有）、固定 commit/评论 ID、fetched_at、snippet、stale/partial。无权限、分页未完、索引失败和无匹配必须区分；不得把检索不到当“不存在任务”。“最新任务状态”必须读 Issue 及完整事件链，文件搜索不能替代。

首版只支持路径前缀、标题/正文的文字查询、显式关系查询。文字匹配采用原 Unicode 字符序列的包含关系、默认大小写敏感；排序按路径的 UTF-16 序，文件内按行号；用户可指定 limit，默认 20，必须返回截断标记及可继续位置。导航范围只含受跟踪 .gacp 小型文本及 context.important_files 明确列出的普通文本文件；本地未提交变更只能显式选择并标 local/uncommitted，不能配远程 SHA。

默认单文件最多 1 MiB、单次读取总量 10 MiB；超限返回 partial 与跳过原因，不静默少查。超限内容可由用户改用固定引用人工查看，不自动下载大文件。索引以源 commit/blob ID 更新，未变文件可复用；INDEX 不是权威数据库。缓存删除后，同源输入和查询应返回相同排序及引用。

## W05 隐私与路径

遵守 [语义附录 S07](docs/PROTOCOL_SEMANTICS.md)：wire 路径不自动修复，真实路径逐段检查，所有 symlink/junction/reparse point 均拒绝跟随。不解析仓库外链接为本地读取请求；URL 仅显式授权工具可访问。符号链接即使 Git 跟踪也不加入导航。

导航/自动发布必须排除：.git、全部机器目录、.env 与 .env.*、.ssh、.aws、.azure、.kube、.npmrc、.pypirc、id_rsa/id_ed25519、*.pem/*.key/*.p12/*.pfx，以及模型/数据/二进制（包括 *.pt/*.pth/*.onnx/*.safetensors、原始实验目录）。匹配凭证拒绝项时使用大小写不敏感检查防 Windows 绕过；公开样例确需展示只能单独审查发布，不放宽自动执行器。额外项目 denylist 可收紧，不能放宽上述默认自动发布边界。

即使是普通文本也要预览范围并脱敏；字符串检测不能保证零泄漏。不得复制完整环境、聊天、用户目录到日志或 outbox。私有项目对象/错误/路径不得流入 Public GACP；本地诊断只输出所需仓库定位和脱敏错误。

## W06 最小工作区验收

| ID | 允许场景 | 拒绝/故障场景 | 恢复期望 |
|---|---|---|---|
| WS01 | A/B 新项目使用相同模板与工具 | fork ID/remote 身份错绑 | 新配置、旧队列隔离，不改源码 |
| WS02 | dry-run、重复 init 字节不变 | 现有文件冲突或预检失败 | 不覆盖；用户审查差异后重试 |
| WS03 | worktree 的 .git 为文件 | 本地目录落受跟踪路径/别名歧义 | 选明确安全本地根并重新绑定 |
| WS04 | 删除 cache/index 后从固定来源重建 | outbox 损坏/复制到其他工作树 | 保留损坏证据、回读远程；不重跑任务 |
| WS05 | 新会话恢复/确定排序与来源引用 | 分页不全、断网、超限 | 标 partial/stale，继续读取后更新 |
| WS06 | allowlist 小文本预览发布 | credentials、模型、symlink、越界 | 拒绝并说明文件，不自动放宽 |

这些是待实现验收，不是已通过测试。机器本地格式无需进入 wire Schema；未来格式升级必须可诊断、备份及显式迁移，不能覆盖未知版本队列。
