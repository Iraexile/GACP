# P2.3-A 发布完整性加固复审报告

基线 `cb5f0f2f714dbb090ba4a530422cae44c9546532`；分支 `codex/p23a-hardening`。2026-12-05（Asia/Tokyo）。本轮没有远程写入、测试仓库创建、claim、执行、自动批准、合并或公开发行；ADR-0002 仍为 proposed。

## I1–I5 处理结果

| 项 | 实际修改 | 证据边界 |
|---|---|---|
| I1 | `reconcilePublication` 在每次调用和 stage=5 返回前重新读取完整 Issue 集合与对象、精确 body/身份、定义分支来源、固定 raw blob、完整评论及真实作者；已记录阶段的对象缺失/变化直接拒绝，不补造事件 | 本地模拟覆盖 Issue/评论/档案/Ref 损坏及各阶段响应丢失；真实 GitHub 写入未运行 |
| I2 | 用草稿 `operation_id` 固定发布 marker，绑定 project/task/H；无本地 Journal 的第二工作树从完整远程对象恢复原发布回执；Journal 再绑定 worktree | 顺序跨工作树模拟通过。并发模拟能检测重复 Issue 并报 `CONFLICT`，但仍可能先产生重复对象；单一发布者串行是 E1 前提，**不宣称 exactly-once** |
| I3 | outbox format 2 冻结 repo/remote/worktree、操作者、policy/context commit、原始草稿 SHA-256、完整规范任务摘要、operation/event 身份；阶段链逐项检查；定义 commit 必须直接以受审 Context commit 为父、branch tip 与固定档案字节一致 | 缺失的旧格式队列 fail closed，需人工核对；真实 commit parent API 写路径未验收。GitHub [Git commit REST](https://docs.github.com/en/rest/git/commits) 提供 parent SHA 字段 |
| I4 | 事件链接的固定 policy/context pair 可由当前或已记录历史锚点信任；固定 archive commit 必须可读且由任务 branch 保留；缓存记录事件评论 body 哈希、updated_at、水位并比较后续读取，异常降为未核验 | 历史锚点只是本机审查记录。删除本地缓存后无法证明过去编辑/删除；GitHub 评论不提供密码学不可篡改保证。`verified_task_created` 仅覆盖任务创建根，不批准后续事件，`executable:false` |
| I5 | `init --dry-run --json` 生成含完整字节、目标路径、现存文件摘要及 `plan_sha256` 的固定计划；`init --apply --plan FILE` 验证计划、repo/工作树绑定及文件现状后写入；预览时不创建本地 binding | 计划文件由操作者保存并审核；apply 可创建本机 binding，追踪文件仍 `wx` 非覆盖。路径 TOCTOU 未解决 |

本轮首先在固定基线运行新增 I1–I5 回归：5 项预期失败（完成重验、跨工作树、锚点漂移、历史 Context、固定计划）；修复后通过。之后补充评论水位、各阶段响应丢失、档案来源、并发冲突和真正无 binding 的预览测试。

## 测试与可复现命令

```powershell
npm ci
npm test
npm pack --dry-run --json
node dist/cli.js doctor --json
node scripts/e1-preflight.mjs --cwd <TEST_WORKTREE> --draft <SYNTHETIC_TASK.json> --repo-id <ID>
```

Windows Node `v26.14.0` 上，`npm test` **58/58 测试组通过**，包括固定 Schema 50 例与哈希 24 正例、7 负例（共 81），以及原有 47 组回归。Windows junction 测试使用临时目录并在已获授权的扩展本地环境运行。新增发布测试使用模拟 GitHub transport；init/worktree/路径测试使用本地真实 Git 和文件系统。没有把模拟结果标成远程写入通过。Linux/macOS 未执行。

`npm pack --dry-run --json` 用于检查包内容；不发布 npm。E1 的可运行只读预检和人工操作顺序见 [E1_EXPERIMENT_PLAN](E1_EXPERIMENT_PLAN.md)。E1.1–E1.7 均 **not_run**，需先取得独立测试仓库和精确远程写入范围授权。

## 仍需审核的限制

1. **R1 路径竞态**：逐段检查、`O_EXCL`/`O_NOFOLLOW` 和写后复核不是原子祖先目录保护。对无法可靠验证的环境必须保守拒绝；真实 E1 仅在用户控制的独立测试目录进行。本轮未宣称 R1 已解决。
2. **跨机器并发**：GitHub Issue 创建没有已验证的原生幂等键。远端重复可检测并停机，不能保证在并发出现前阻止创建。E1 限单一发布者；并发唯一性仍未验收。
3. **历史审计**：水位检测依赖保留的本机缓存；首次读取或缓存删除后无法追溯早期评论编辑。固定档案缺失和保留分支缺失会 fail closed。
4. **批准来源**：E0.6 仍 blocked；本机锚点确认不等于 wire Approval，所有投影继续 `executable:false`。P2.3-B/C 不开放。
5. **真实远程写入**：Issue、Ref、Contents 与评论恢复尚未在授权测试仓库执行，不能把 58 组本地测试等同于 E1 通过。
