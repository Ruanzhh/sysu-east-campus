# 东校漫游

一款以中山大学广州校区东校园为场景的非官方 3D 探索游戏。骑小电驴从中央草坪出发，在图书馆取书，到公教楼送书，再穿过中环路去一饭。还可以自由探索 12 个地标，挑战环校计时赛。

![图书馆北立面实机画面](docs/campus.jpg)

## 启动游戏

使用 Node.js 20 或更高版本，以及支持 WebGL 2 的浏览器。首次拉取私有仓库需要先接受 GitHub 协作邀请。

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
| Shift / 空格 | 加速 / 刹车 |
| 鼠标拖动 | 环视、仰视 |
| M | 地图、导航、任务、环校计时赛 |
| L | 切换图书馆的 6 个取景点，方便核对模型 |
| P / R | 暂停 / 回到中央草坪 |

[校园路网](docs/map.jpg) · [北门楼梯](docs/stairs.jpg) · [东侧下坡](docs/slope.jpg)

## 一起开发

从最新的 `main` 开分支。建议一次只修改一个区域或一项玩法，通过 Pull Request 合入。改模型时可附相同机位的前后截图，注明哪些尺寸来自资料，哪些是估算。请勿提交本地依赖、构建产物、私人照片或凭证。

| 要改的内容 | 从这里开始 |
| --- | --- |
| 道路折线、湖岸和广场边界 | [roads.js](src/roads.js) |
| 路面绘制和通行区域 | [terrain.js](src/terrain.js) |
| 图书馆立面、楼梯、人物踩踏高度 | [library.js](src/library.js) |
| 校园建筑、隧道和桥梁 | [buildings.js](src/buildings.js) |
| 树木、路灯、绿化 | [landscape.js](src/landscape.js) |
| 角色、行人和车辆 | [actors.js](src/actors.js) |
| 地标、任务和计时赛检查点 | [destinations.js](src/destinations.js) |
| 寻路、避障 | [navigation.js](src/navigation.js) |
| 场景、坐标转换、坡度、几何工具 | [engine.js](src/engine.js) |
| 驾驶、碰撞、相机、存档与地图交互 | [main.js](src/main.js) |
| 界面和样式 | [index.html](src/index.html) |

**地图坐标**沿用校方平面图缩放后的 1220 × 1550 画布，向右为东、向下为南。使用 `pt(u, w)` 转为世界坐标，图书馆北侧的图上点 (730, 570) 为原点。世界坐标以米为单位，X 向东、Z 向南、Y 向上。修改建筑外形时同步检查 `block()`，导航在建筑和植被创建后一次性生成通行网格。

**进度兼容**依赖地标数组下标。新增地标请追加，调整顺序时需同步迁移存档和任务。首轮协作可以优先补拍或核对图书馆南立面、楼梯级数和两侧坡度。

### 验证改动

首次运行自动化测试前，安装 Playwright 使用的 Chromium。

```sh
npx playwright-core install chromium
npm test
npm run build
```

测试会检查道路中心线、全部地标、校园任务、环校赛、上下台阶、双向坡道及离线页面操作。修改玩法后也请手动跑一遍受影响的路线。运行 `npm run format` 可统一格式。

## 参考和局限

- [中大 2024 年 3 月平面图](https://www.sysu.edu.cn/images/map-east-2024.jpg)用于手工绘制游戏路网。校内通行条件可能已变化，请勿用于现实导航。
- [图书馆正面](https://ischool.sysu.edu.cn/sites/default/files/inline-images/17_3.jpg)和[台阶上回望草坪](https://ischool.sysu.edu.cn/sites/default/files/inline-images/18_2.jpg)用于北门建模。南门立面为近似设计。北门 32 级台阶、4.96 米台阶总高和 5.2 米侧路高差是游戏参数，尚未实测。
- 侧路向体育馆方向下坡。铺面参考[中大总务部的道路维修公告](https://zwc.sysu.edu.cn/article/631)。

游戏模型由代码生成。仓库内的预览图均为实机截图。Three.js 的 MIT 许可随构建产物保留。
