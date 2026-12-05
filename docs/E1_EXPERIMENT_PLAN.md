# E1 真实任务提案实验准备

状态：**仅准备，未获目标仓库与具体远程写入授权，未执行 E1**。基于 P2.3-A 加固分支；只使用独立、由所有者控制的合成测试仓库。公共 `Iraexile/GACP` 不作为任务发布目标。P2.3-B/C、claim、执行、批准和结果写入均关闭。

## 前提与只读预检

所有者须提供目标仓库 URL/数值 repo ID、可执行 E1.2–E1.6 的具体写入范围（Issue、评论、`gacp/definitions/<task-uuid>` Ref 与固定定义文件）、使用的 GitHub 身份和有效期。测试正文只含无敏感信息的合成任务。该授权与 GACP 任务执行批准分离。

```powershell
npm ci
npm run build
node dist/cli.js doctor --json
node scripts/e1-preflight.mjs --cwd <TEST_REPO_WORKTREE> --draft <SYNTHETIC_TASK_JSON> --repo-id <NUMERIC_REPO_ID>
```

预检只读，输出真实仓库 ID/可见性、草稿任务 ID/H、固定锚点和 `remote_writes:false`。`init --dry-run --json` 也不创建 binding；若没有受审锚点，先完成下列 E1.1，不能发布。

## 实验次序与回执

| 步骤 | 操作 | 应保存的实际证据与停止条件 |
|---|---|---|
| E1.1 | 在独立项目生成并保存 `init --dry-run --json` 固定计划；审查后 `init --apply --plan <PLAN.json>`；分两次审查/提交 project 与引用其 SHA 的 Context；`review-anchors` 回读固定 blob | 固定计划摘要、文件原始字节、repo ID、两个 commit SHA、实际 reviewer；未审或不匹配立即停止 |
| E1.2 | 所有者授权后，在明确测试仓库用 `publish-task --new-draft` 生成合成任务；预览 H；显式 `--publish --confirm-repo-id ... --confirm-definition-hash ...` | 记录 Issue 数字/node ID、实际作者、固定档案 commit/blob、task.created 评论 ID/URL/时间、outbox 阶段；任一回读缺失停止 |
| E1.3 | ChatGPT 原生 GitHub 插件独立读取 Issue 正文、固定定义 URL、task.created 评论 | 记录插件工具名、远程返回字段、任务 H/ID 与评论内容精确对拍；用户不能把本地结果复制作为读取替代 |
| E1.4 | 同草稿、同 worktree 和第二独立 worktree 顺序再次发布 | Issue/评论/档案对象数量不增加；记录远程水位；仅验证顺序幂等，不宣称并发 exactly-once |
| E1.5 | 在受控代理或测试传输中让某一次写成功但丢响应，再用同一 outbox 恢复 | 逐项验证 Issue、正文、Ref、blob、评论；无可见回执时停下人工核对，不盲目重试 |
| E1.6 | 仅在所有者授权的合成对象上编辑或删除评论/Ref/Issue，分别回读 | 已完成发布必须拒绝成功回执，保留远程损坏证据；不自动重建历史事件。不得破坏非合成对象 |
| E1.7 | 新 ChatGPT/Codex 会话只提供仓库定位，不给原聊天内容 | 记录 Context、任务、固定档案与状态的独立恢复结果及 stale/partial；不能把聊天记忆当证据 |

实验脚本只实施只读预检，不包含自动远程写入或故障注入。E1.2–E1.6 必须在目标和范围获批后手动按步骤执行；ChatGPT 侧插件安装/授权和独立读取需要用户操作。GitHub API 的 [Git commit 对象](https://docs.github.com/en/rest/git/commits) 返回 parent SHA，本地发布加固用它核对固定档案分支来源；这项结构检查尚无真实 E1 回执。
