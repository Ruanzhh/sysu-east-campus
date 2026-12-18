# 仓库协作约定

本仓库默认将每次验证通过的改动直接合入 `main`，并尽可能在本次任务结束前推送到 GitHub 的 `origin/main`。无需另行确认或创建 Pull Request。用户对本次任务另有要求时，以用户要求为准。

1. 检查 `git status` 和差异，同步 `origin/main`。优先在最新的 `main` 上工作，只暂存本次任务的改动，保留其他人的未提交内容。
2. 运行 `git diff --cached --check`。修改游戏代码、依赖或构建流程时，再运行 `npm test` 和 `npm run build`。修复本次修改引入的问题后再提交。
3. 用清晰的提交信息执行 `git commit`。若在其他分支完成，只将本次任务的提交合入 `main`，优先快进合并。执行 `git push origin main`。
4. 核对 `origin/main` 是否包含本次提交。若远端已有新提交，先同步并整合改动，重新验证后再推送。不强推，不覆盖他人的提交。
5. 回复中说明分支、提交短哈希和推送结果。若仍未推送，明确说明阻塞原因及本地提交状态。
6. 拉取或推送游戏更新后，默认在同一次任务内将验证通过的 `origin/main` 部署到亚太公网，无需另行提醒。运行 `npm run build:online`，使用亚太配置 `dist/online/apac.toml`，核对 Worker `sysu-east-campus-apac` 和 D1 `sysu-east-campus-db-apac`，检查迁移并试部署。只更新亚太站，不操作原站。发布后验证 https://sysu-east-campus-apac.sysu-east-campus.workers.dev/ 和本次更新内容，报告结果或阻塞原因。
