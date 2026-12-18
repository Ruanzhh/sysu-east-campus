# 黄屋奇案 · 第二声

![推理夜展的入口实机画面](yellow/cover.jpg)

教授和老雅克就在门外。呼救声、手印和撞开的门，每件事都有人作证。可那个被他们称作凶手的人，去哪儿了？

你是东校图书馆推理夜展里的报社校对。先取下房门上的《晨报》，把口供与实物对照，最后在校印台排出事件经过，取回房门钥匙。这一展只处理原著里第一次黄屋事件。轻度惊悚，涉及受伤和梦魇，无限时。

## 从校园进入

[直达黄屋](https://east-campus-ride.cloudybead131072.chatgpt.site/#view=黄屋) · 可在自由漫游时按 **Y**，或者进入「旧戏票」再点「黄屋奇案 · 第二声」。手机上也能从地图取景菜单中的「推理夜展」进入。对战、比赛、牌桌等活动期间，先回到自由漫游。

| 操作 | 鼠标或触屏 | 键盘 |
| --- | --- | --- |
| 环顾房间 | 拖动画面 | 左右方向键，空格回正 |
| 走近物件 | 点场景标记或底部的物件 | 数字键 1 到 7，顺序和下栏一致 |
| 操作机关 | 点按、滑过或长按擦拭 | Tab 选按钮，回车操作，擦拭可逐次按 |
| 查证 | 手记支持检索，展开纸页可查来源 | N |
| 获取提示 | 灯泡图标，第三层含该步解法 | H |
| 退出或返回 | 左上角回退，或右上角菜单返回校园 | Esc 逐级返回 |

双声机关默认静音，两个听音位置都有图示。声音按钮可开启合成试音。系统开启「减少动态效果」时默认省略镜头移动，游戏内也能切换。

![未解谜的房间和物件栏](yellow/room.jpg)

## 文本与图纸

案情采用加斯通·勒鲁的《黄屋奇案》（1907 年连载），从 [Pierre Lafitte 1910 年法文版](https://fr.wikisource.org/wiki/Le_Myst%C3%A8re_de_la_chambre_jaune_%28%C3%89dition_Lafitte_1910%29)节译为简体中文，配少量法文原句。游戏中的 16 段叙事标明章节，部分由同章多处摘译合并。下表按书中顺序，以便查阅。链接为完整章节，可能包含谜底。

| 原著 | 在展览中的用途 |
| --- | --- |
| [第一章](https://fr.wikisource.org/wiki/Le_Myst%C3%A8re_de_la_chambre_jaune_%28%C3%89dition_Lafitte_1910%29/I) | 《时报》晚讯、《晨报》采访、老雅克对门窗与现场的描述 |
| [第三章](https://fr.wikisource.org/wiki/Le_Myst%C3%A8re_de_la_chambre_jaune_%28%C3%89dition_Lafitte_1910%29/III) | 预审法官与记者在车上的谈话 |
| [第六章](https://fr.wikisource.org/wiki/Le_Myst%C3%A8re_de_la_chambre_jaune_%28%C3%89dition_Lafitte_1910%29/VI) | 别馆平面图和图例 |
| [第七章](https://fr.wikisource.org/wiki/Le_Myst%C3%A8re_de_la_chambre_jaune_%28%C3%89dition_Lafitte_1910%29/VII) | 房间陈设、手印与床下的查验 |
| [第十一章](https://fr.wikisource.org/wiki/Le_Myst%C3%A8re_de_la_chambre_jaune_%28%C3%89dition_Lafitte_1910%29/XI) | 书记员记录的教授和看门夫妇的证词 |
| [第二十七章](https://fr.wikisource.org/wiki/Le_Myst%C3%A8re_de_la_chambre_jaune_%28%C3%89dition_Lafitte_1910%29/XXVII) | 记者在庭上出示的物证和案情还原 |

拼图直接取自[维基共享资源的原版图纸](https://commons.wikimedia.org/wiki/File:Leroux_-_Le_Myst%C3%A8re_de_la_chambre_jaune,_1910_(page_85_crop).jpg)，源文件为 1910 版扫描件第 85 图的裁切，条目标明为公有领域。图版原样保存在 [plan-1910.jpg](../src/yellow/plan-1910.jpg)，装框、切片和旋转由程序完成。案情另与[古登堡计划所收英文版](https://www.gutenberg.org/ebooks/1685)交叉核对。

夜展是虚构场景。月牙铜尺、透光板、复原板、试音和校印装置用于交互，和原书材料分开标示。单房间内反复观察和组合证物的玩法参考了[线下密室体验记录](https://roomescapeartist.com/2015/12/01/real-escape-game-by-scrap-escape-from-the-mysterious-room-review/)。室内模型、其他材质和声音均由本项目生成。无需连接外部资料就能完成调查。

## 存档和验证

- 离线文件与联机网页均为单人调查。进度只保存在当前浏览器的 `east_yellow_v1`，与校园和旧戏票分开。切换设备或在不同网址间打开时不会自动同步。
- 菜单可从头开始，确认后仅清除本展进度。浏览器禁用存储时仍能玩完当前局，刷新会丢失进度。
- `npm run build` 生成含原图的单文件版本。打开 `dist/东校漫游.html` 后按 **Y**。`npm run build:online` 构建联机版本。
- `npm run test:yellow` 校验机关的可解性，再用桌面离线版和触屏联机预览从正常入口操作到结局。测试文件包含解法。
