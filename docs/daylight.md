# 校园日景与画面对比

这版日景以校园常见的散射天光、偏暖的直射光和较深的树荫为基调。图书馆外观参考[中山大学管理学院的校园图集](https://bus.sysu.edu.cn/PhotoGallery/Campus)以及仓库原有的[图书馆取景记录](library-video.md)。玻璃的反射、树种与公教楼东侧的竖向窗带采用视觉估计。没有导入照片贴图，窗户也不会实时反射经过的玩家。

## 试玩

在仓库根目录执行 `npm run build`，打开 `dist/东校漫游.html`。开发时执行 `npm run dev`，在 [本机预览](http://127.0.0.1:5173/) 按 M 打开地图与取景。建议沿逸仙道、公教楼林荫道、公教楼东侧、湖边弯道各骑一段，再看图书馆北门。新版学生与室内场景的模型和回归方法见[室内与人物](indoor-style.md)。地图、载具玩法与联机协议沿用原版。

在「操作设置 → 画质档位」选择自动、流畅、均衡或高清。每位玩家的选择只保存在当前浏览器，不影响同房间的队友。默认自动从均衡开始，连续约 4 秒低于 35 FPS 降一档，连续约 10 秒达到 54 FPS 升一档。手动选档后保持固定。恢复默认会重新选择自动。

流畅与均衡降低 3D 渲染分辨率，简化远景，保留界面清晰度。高清保留原有渲染精度。「增强光影」仅在高清档的白天漫游中生效，包括自动升到高清时。关闭后仍保留日光、树冠、路面、墙面和玻璃材质。战局和有独立相机的小游戏沿用各自的渲染路径。

如果拉取仓库后旧服务还在监听端口，首页返回 503 并提示 JPG 或 WebP 缺少 loader，先核实监听进程来自本项目，再重启 `node scripts/build.js --dev`。长时间运行的 esbuild 进程不会重新加载启动时读取的 `scripts/bundle.js` 配置。复查首页和 `/game.js` 都能成功加载。

## 用固定机位比较两个版本

使用相同版本的 Chrome、Edge 或 Playwright Chromium，浏览器需要支持 WebGL 2。脚本使用游戏实际的静态场景、日照、远近景切换和地表纹理，隐藏界面与会移动的角色，输出 17 个机位及每帧统计。对比页从两组数据中选取最多 9 个带试玩入口的机位。分界线可以拖动，也可用「原版」和「新版」分别全幅查看。

以下 PowerShell 命令将旧源码解包到忽略目录中，保留当前工作区。基准提交可以换为另一个兼容版本。使用已安装的项目依赖即可。

```powershell
New-Item -Type Directory -Force -Path dist/views/original | Out-Null
git archive --format=zip --output=dist/views/original.zip 51ad4c3 src games
tar.exe -xf dist/views/original.zip -C dist/views/original
$env:VIEW_WIDTH = '1600'
$env:VIEW_ROOT = 'dist/views/original'
node test/streetscape.js originalHD
$env:VIEW_ROOT = '.'
node test/streetscape.js daylight
node test/compareViews.js originalHD daylight
npm.cmd run build
```

打开 `dist/校园日景对比.html`。所有截图都内嵌在文件中。「进入漫游」会打开同目录的 `东校漫游.html`，并定位到附近的游戏取景点。实际骑行使用第三人称相机，因此构图与固定镜头不同。

只复查一处时可执行 `node test/streetscape.js check arch library avenue`，结果位于 `dist/views/check/`。环境变量 `VIEW_LIGHT=1` 可关闭增强光影。`stats.json` 的 calls 和 triangles 包含主画面及启用的两个全屏通道，不含阴影贴图的绘制。面数无法单独代表帧率，仍需观察目标设备上的着色和带宽开销。

## 后续修改注意事项

- `src/canopy.js` 使用有透明裁剪的弯曲叶簇、棕榈羽叶和两档树冠几何体。树皮的涂白由着色器完成，避免叠加两层同半径的圆柱。
- `src/outdoorMaterials.js` 负责程序材质、地面遮蔽图与天空。`src/daylight.js` 复用主绘制的对数深度，以半宽半高估算遮蔽。不要在每扇窗或每丛叶子上分配独立材质。
- `src/terrain.js` 绘制路面时分别处理可见纹理、小地图和通行掩码。道路观感调整只进入可见纹理，保持交叉口、坡道和导航判定一致。
- 固定路人生成时的随机数起点，避免改变天空或树木后连带改变行人速度。日景纹理使用独立随机序列。
- 回归时执行 `npm test`、`npm run test:online`、`npm run build` 和 `npm run build:online`。修改天空、遮挡或材质切换后再复查 `npm run test:sky` 和 `npm run test:shift`。联机测试默认使用本地模拟服务，运行前确认没有设置指向公网的 `CAMPUS_URL`。
