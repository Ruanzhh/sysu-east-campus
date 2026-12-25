# 室内与人物

本次翻新延续[校园日景](daylight.md)的半写实风格。建筑平面、楼梯通行、人物外观编号和联机协议沿用原设定。窗外树影、家具和部分房间布置采用视觉估计，不能当作现实校园的测绘资料。食堂里的就餐者和窗口工作人员是静态模型，走动的学生与玩家使用骨骼动画。

路线和楼层入口见[楼内漫游](interiors.md)。

## 试玩与核对

运行 `npm run dev`，或执行 `npm run build` 后直接打开 `dist/东校漫游.html`。进入地图后可用「取景」切换地点。「形象库」可以拖动查看侧面，饰品随当前形象切换。

| 建议取景点 | 重点检查 |
| --- | --- |
| [草坪互动](http://127.0.0.1:5173/#view=草坪互动) | 近距离看脸、头发、镜框和眨眼。转身看背包和步态，向前走到路人身边，确认远近切换时服装颜色一致。 |
| [图书馆阅览区](http://127.0.0.1:5173/#view=图书馆阅览区) | 沿窗边走，观察窗格、桌面和地板的阴影。搭电梯换层，确认上一层的灯光不残留。 |
| [明德园阳台](http://127.0.0.1:5173/#view=明德园阳台) | 从阳台看四人间，检查床铺、桌面、衣柜及同一房型在不同楼层的光照。 |
| [三饭主厅](http://127.0.0.1:5173/#view=三饭主厅) | 比较远处与近处的坐姿、卡座和餐盘，沿楼梯切换楼层。 |
| [法学院报告厅](http://127.0.0.1:5173/#view=法学院报告厅) | 沿侧边过道走完台阶。挑高厅使用同一层灯具，旁边二层研讨室独立采光。 |

## 复现同机位对比

需要已安装的项目依赖以及支持 WebGL 2 的 Chrome、Edge 或 Playwright Chromium。下面的 PowerShell 命令把基准源码放进忽略目录，不切换当前分支。建议使用空目录作为新基准的解包位置。

```powershell
New-Item -ItemType Directory -Force -Path dist/views/base51ad4c3 | Out-Null
git archive --format=zip --output=dist/views/base51ad4c3.zip 51ad4c3 src games
tar.exe -xf dist/views/base51ad4c3.zip -C dist/views/base51ad4c3
$env:VIEW_WIDTH = '1600'
$env:VIEW_ROOT = 'dist/views/base51ad4c3'
node test/streetscape.js --inside before
node test/peopleViews.js before
$env:VIEW_ROOT = '.'
node test/streetscape.js --inside after
node test/peopleViews.js after
node test/compareViews.js before after --inside
npm.cmd run build
```

打开 `dist/室内与人物对比.html`。人物机位使用相同的中性背景与光源，室内机位使用各自版本的实机场景。分界线可拖动，左右方向键可以切换机位。若将对比页复制给别人，连同 `东校漫游.html` 放在同一文件夹里，「进入漫游」即可打开对应取景点。

交付的室内对比使用了完成校园日景、尚未改动室内和人物的中间版本作为左侧基准。使用上面的原始提交重新生成时，左侧的室外天空和后期光影会回到改造前的样子。要单独比较室内改动，可将 `VIEW_ROOT` 改为保留日景的旧版源码目录。

只复查一处时可运行 `node test/streetscape.js --inside spot seminar mockcourt` 或 `node test/peopleViews.js spot face blink rider run`。每次执行都会覆盖该标签对应的 `stats.json` 或 `people.json`，因此抽检使用单独标签。`run` 额外抽查待机和步行、慢跑、冲刺共 160 个动作帧，检查鞋底高度、待机身高、换装、眼睑、骨骼索引和远近模型切换。

## 维护约定

- `src/roomLight.js` 在校园坐标中记录灯具、玻璃、家具的实际位置。两张 512 × 512 贴图覆盖 64 米范围，每 8 米重新对齐，楼层或层高改变时重建。贴图合计 1.5 MiB，两张贴图均无多级纹理。室外及夜间战局停用室内补光。
- `src/interiorMaterials.js` 处理地面、吊顶、木纹、书脊和室内漫反射。实心窗的内侧用程序化景色表现透光，真实洞口和可通行阳台保持开放。`src/furnishings.js` 与 `src/diningPeople.js` 复用固定家具和食堂人群的几何体。变动家具外形时同时核对通道及碰撞区域。
- `src/tailoring.js` 以米为单位定义衣服、手脚、包带。`src/portraits.js` 将面部局部坐标变换到头部关节，眼睑和镜框分别绑定。`src/people.js` 按外观和运动姿势缓存骨骼网格，超过 16 米切到远景，回到 13 米内恢复近景。服装和眨眼动画保持在客户端。
- 运行 `npm test` 会执行楼层照明测试和离线场景。确认 `CAMPUS_URL` 未指向公网后，再用 `npm run test:online`、`npm run test:ride`、`npm run test:sports` 核对换装、乘车和运动姿态。联机包由 `npm run build:online` 本地构建。发布需要单独选择正确的账号和数据库。
