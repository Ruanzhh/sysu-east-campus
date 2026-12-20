# 玩家反馈

联机版自由漫游时，点击右上角「公示栏」下方的「反馈栏」。不需要创建或加入房间。选择建议、问题或其他，填写最多 1000 字，昵称可留空。昵称由用户填写，不能作为身份凭证。网络中断后可以原样重试，关闭弹窗后本页保留未提交的草稿。刷新页面会清空草稿。

## 查看记录

本地运行 `npm run online` 时，反馈保存在项目根目录的 `feedback.sqlite`，重启服务后保留。房间依旧使用内存数据库。可以在项目根目录执行以下命令查看最近 50 条记录。

```sh
sqlite3 -readonly -header -line feedback.sqlite "SELECT datetime(created_at/1000,'unixepoch','localtime') AS time, category, coalesce(nickname,'匿名') AS player, message FROM feedback ORDER BY created_at DESC LIMIT 50"
```

亚太站部署时需要先应用 `online/drizzle/0020_feedback.sql`。维护者可在 Cloudflare D1 的 `sysu-east-campus-db-apac` 控制台运行以下查询，时间使用 UTC。

```sql
SELECT datetime(created_at/1000, 'unixepoch') AS utc_time,
       category, coalesce(nickname, '匿名') AS player, message
FROM feedback
ORDER BY created_at DESC
LIMIT 50;
```

反馈表与房间独立，不随房间解散清理。当前没有自动删除期限。请勿公开数据库、反馈原文或可能包含个人信息的截图。游戏仅提供提交接口，不提供玩家读取列表的接口。

## 测试

`npm run test:online` 包含接口校验测试。`node test/feedback.js` 使用临时数据库检查三种屏幕尺寸、丢失回执后重试和跨重启保存。
