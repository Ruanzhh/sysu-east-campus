# 东校漫游

一款以中山大学广州校区东校园为场景的非官方 3D 探索游戏。骑小电驴从中央草坪出发，在图书馆取书，到公教楼送书，再穿过中环路去一饭。还可以自由探索 12 个地标，挑战环校计时赛。

![图书馆北立面实机画面](docs/campus.jpg)

## 启动游戏

使用 Node.js 20 或更高版本，以及支持 WebGL 2 的浏览器。公开仓库可以直接拉取。

```sh
git clone https://github.com/Ruanzhh/sysu-east-campus.git
cd sysu-east-campus
npm ci
npm run dev
```

打开 [本地游戏](http://127.0.0.1:5173)。改动 JavaScript 后页面自动刷新，改动 HTML 或样式后手动刷新即可。

运行 `npm run build` 生成 `dist/东校漫游.html`。单独拷走这个文件，用浏览器打开就能离线玩。打卡和任务进度保存在当前浏览器中，换地址或设备后可能需要重新开始。

| 按键 | 操作 |
| --- | --- |
| WASD 或方向键 | 前进、倒车、转向 |
| F | 下车或召回小电驴 |
| Shift / 空格 | 按住前进键时加速 / 刹车 |
| 鼠标拖动 | 环视、仰视 |
| M | 打开地图，可选取景点、导航、任务或环校计时赛 |
| L | 依次切换 82 个取景点，前 7 个仍是图书馆机位 |
| G | 以步行状态到达南门近景，按住 W 进入预约书柜区 |
| P / R | 暂停 / 回到中央草坪 |

平路起步约 0.9 秒达到巡航速度。骑行平路最高 17 米/秒，加速可达 24 米/秒。草地上也可以加速。短按方向键微调时保持车速，持续转弯会减速。步行和跑步分别为 5 和 8.5 米/秒，上下台阶会自动放慢。

手机上按住「加速」就能直接向前加速，另一只手可控制方向。按住前进或加速的同时按「减速」能刹停。松开前进和加速后，单按「减速」可以倒车。

[从谷河西岸到生活区](docs/living.md) · [道路与地形影像索引](docs/road-video.md) · [图书馆周边建模对照与实拍索引](docs/surroundings.md) · [校园路网](docs/map.jpg) · [北门楼梯](docs/stairs.jpg) · [东侧下坡](docs/slope.jpg) · [南门全景](docs/south-wide.jpg) · [南门近景](docs/south.jpg) · [回望体育馆](docs/south-reverse.jpg) · [图书馆实拍索引](docs/library-video.md)

**从教学区去生活区**　按 M 选「西运动场下坡」，靠右骑行，顺着红墙左转进入双孔隧道，再向右转弯爬坡。靠河的平路通往门岗。想从坡底上到地面，按 F 下车，从一侧人行道走上「教学区侧梯」或「生活区侧梯」。出坡后到一饭门前可以按 F 下车，沿台阶走进餐厅。也可以在篮球场南侧按 F 下车，步行翻过中大天桥到明德园。骑车经过这一带时，导航会走桥旁的过街线。选择「贝岗村大街西段」看封路位置，选择「三饭西侧绕行」沿围挡往环岛和慎思园走。

**从一饭上三楼**　按 M 选「一饭门前」，按 F 下车，走左侧坡道或正门台阶进入第一食堂。要上楼，走玻璃门右侧的外梯。二楼平台通向第二食堂，沿旁边一段楼梯折返，再转一次就到三楼的第五食堂。也可直达「一饭二楼」「三楼五饭」「五饭灯墙」。[查看楼层路线和实机画面](docs/living.md#明德园-11-号的三层食堂)。

**从三饭去四饭**　按 M 选「三饭东门」，按 F 下车。进门后沿窗边长廊向右走到东侧楼梯，或向左走到靠环岛的西侧楼梯。上半层、转身接着走，二楼是第四食堂。沿同一组楼梯再上一层能到活动中心。选「环岛看三饭」可以看弧形玻璃厅。[查看三饭平面依据和实机画面](docs/living.md#至善园-11-号的三饭四饭与活动中心)。

**从图书馆出发**　按 M 选择「公教楼西入口」，穿过连廊沿院内小路骑到筱园东路。想走另一侧，选「谷河桥头」，沿湖岸经过筱园 2 号和三座人行桥。选「体育场入口」可骑到看台下，穿出后左右两边都有楼梯，按 F 下车再登上看台。取景点可以直接跳转，打卡导航则保留当前位置。

**去谷河西岸**　按 M 选「环岛进山」，沿弯路上到圆台。向东沿山脊走到水边，原路回到圆台再往南下山，经过西岸小桥回到教学区门岗。也可以直接选「西岸小桥」，从河边反向上山。三条山径按校图描线，山脊、圆台的高度和林下铺装按画面估算。

**从隧道去门诊部**　按 M 选「出坡右转掉头」，绕过红色分流岛后在靠宿舍的一侧往回骑。在生活区门岗前右转，沿「隧道顶横路」经过明德园 6 号，继续去门诊部。路线参考[校方体检指引第 2 页](https://mpa.sysu.edu.cn/sites/default/files/2023-08/%E9%99%84%E4%BB%B6%EF%BC%9A2023%E5%B9%B4%E4%B8%AD%E5%B1%B1%E5%A4%A7%E5%AD%A6MPA%E6%96%B0%E7%94%9F%E5%85%A5%E5%AD%A6%E4%BD%93%E6%A3%80%E9%A1%BB%E7%9F%A5_0.pdf#page=2)。

环校赛的两处检查点已移到西运动场引坡和天桥旁的过街线。新赛道单独计时，旧成绩仍在原存档。打卡、任务进度和声音设置沿用。

图书馆取书任务支持两条路线。可以到北门广场的金色光圈，也可以下车走进南门，到一楼预约书柜前取书。已完成的任务不会重复计数。

## 一起开发

从最新的 `main` 开始开发。建议一次只修改一个区域或一项玩法，验证通过后直接合入 `main` 并推送。详见[仓库协作约定](AGENTS.md)。

改模型时可附相同机位的前后截图，注明哪些尺寸来自资料，哪些是估算。请勿提交本地依赖、构建产物、私人照片或凭证。

| 要改的内容 | 从这里开始 |
| --- | --- |
| 道路折线、湖岸和广场边界 | [roads.js](src/roads.js) |
| 路面绘制和通行区域 | [terrain.js](src/terrain.js) |
| 图书馆北立面、楼梯、人物踩踏高度 | [library.js](src/library.js) |
| 南门台阶、柱廊、滑动门和预约书柜 | [southEntrance.js](src/southEntrance.js) |
| 公教楼、四座内院、行政会议中心及湖畔餐厅 | [academic.js](src/academic.js) |
| 筱园 1 号、2 号和谷河沿岸护栏 | [waterside.js](src/waterside.js) |
| 跑道、看台、球场和泳池 | [sports.js](src/sports.js) |
| 北门牌坊、逸仙道双桥和中轴广场 | [northAxis.js](src/northAxis.js) |
| 体育馆南北台阶、其余校园建筑 | [buildings.js](src/buildings.js) |
| 下穿隧道、顶层横路及跨路天桥 | [tunnel.js](src/tunnel.js)、[gates.js](src/gates.js)、[bridge.js](src/bridge.js) |
| 谷河西岸林道、山脊与桥头 | [westBank.js](src/westBank.js) |
| 生活区步道和宿舍组团 | [living.js](src/living.js)、[residences.js](src/residences.js) |
| 两栋食堂的轮廓、楼层、楼梯高度和小地图 | [diningPlan.js](src/diningPlan.js) |
| 一饭外立面、入口、外梯与通用餐桌、档口 | [dining.js](src/dining.js)、[diningRooms.js](src/diningRooms.js) |
| 三饭、四饭和三楼活动中心 | [thirdHall.js](src/thirdHall.js)、[thirdRooms.js](src/thirdRooms.js) |
| 2026 年施工区域、围挡和封路 | [construction.js](src/construction.js) |
| 树木、路灯、绿化 | [landscape.js](src/landscape.js) |
| 角色、行人和车辆 | [actors.js](src/actors.js) |
| 地标、任务和计时赛检查点 | [destinations.js](src/destinations.js) |
| 寻路、避障 | [navigation.js](src/navigation.js) |
| 场景、坐标转换、坡度、几何工具 | [engine.js](src/engine.js) |
| 驾驶、碰撞、相机、存档与地图交互 | [main.js](src/main.js) |
| 界面和样式 | [index.html](src/index.html) |

**地图坐标**沿用校方平面图缩放后的 1220 × 1550 画布，向右为东、向下为南。使用 `pt(u, w)` 转为世界坐标，图书馆北侧的图上点 (730, 570) 为原点。世界坐标以米为单位，X 向东、Z 向南、Y 向上。修改建筑外形时同步检查 `block()`，导航在建筑和植被创建后一次性生成通行网格。

**进度兼容**依赖地标数组下标。新增地标请追加，调整顺序时需同步迁移存档和任务。协作时可优先实测南门两段楼梯各自的级数、平台尺寸和两侧道路的高差。

### 验证改动

首次运行自动化测试前，安装 Playwright 使用的 Chromium。

```sh
npx playwright-core install chromium
npm test
npm run build
```

测试会检查道路中心线和两侧净空、全部地标、两条取书路线、环校赛、楼梯、双向坡道及离线页面操作。新增路线实测覆盖公教楼四院、谷河三桥、行政楼通道和体育场看台，也会检查每个取景点的出生位置。修改玩法后也请手动跑一遍受影响的路线。运行 `npm run format` 可统一格式。

## 参考和局限

- [中大 2024 年 3 月平面图](https://www.sysu.edu.cn/images/map-east-2024.jpg)用于手工绘制游戏路网。校内通行条件可能已变化，请勿用于现实导航。
- [图书馆正面](https://ischool.sysu.edu.cn/sites/default/files/inline-images/17_3.jpg)和[台阶上回望草坪](https://ischool.sysu.edu.cn/sites/default/files/inline-images/18_2.jpg)用于北门建模。北门 32 级台阶、4.96 米台阶总高和 5.2 米侧路高差是游戏参数，尚未实测。
- [图书馆预约服务说明](https://library.sysu.edu.cn/campus-reservation)确认东校园一楼南门设有预约书柜。南立面和门前道路参考[地面实拍及航拍](docs/library-video.md)。南门为两段宽梯，中间有平台。每段 14 级、总高 4.2 米为游戏估算，自动滑门和室内陈设按玩法设计。
- 侧路向体育馆方向下坡。铺面参考[中大总务部的道路维修公告](https://zwc.sysu.edu.cn/article/631)。

- 隧道参考[校方转载的历史照片](https://www.sysu.edu.cn/news/info/2171/640991.htm)和[改造公告](https://zwc.sysu.edu.cn/article/675)。两条引坡参考[航拍分流位置](https://www.bilibili.com/video/BV1DQ4y1Z762/?t=60)和[骑行视角](https://www.bilibili.com/video/BV1xa4y1u7Ad/?t=14)。路面比地面低约 4.9 米，教学区、生活区的模型最大纵坡分别约为 3.5% 和 4.7%。高差、纵坡、侧梯级数、柱距、顶板长度和天桥高度均为游戏估算。
- 生活区按[研究生公寓施工公告](https://zwc.sysu.edu.cn/article/943)和[至善园 10 号改造公告](https://zwc.sysu.edu.cn/article/960)调整。贝岗村大街西段封闭，围挡位置以示意图估算。宿舍和食堂参照[东校园指南](https://ischool.sysu.edu.cn/zh-hans/article/541)。一饭与三饭两栋楼的三层均可步行，入口和内装参照[分段影像](docs/road-video.md)，首层保留装修前的就餐场景。

游戏模型由代码生成。仓库内的预览图均为实机截图。Three.js 的 MIT 许可随构建产物保留。
