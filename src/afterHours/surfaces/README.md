# 《图书馆 · 闭馆后》材质

两张图集只用于闭馆后的室内。素材取自 [Poly Haven](https://polyhaven.com/license)，按 CC0 发布。以下是通用表面材质，未在中大现场采样。

| 图集位置（从图片左上角起） | 原始素材 | 法线 XY 放大系数 |
| --- | --- | --- |
| 左上 | [水磨石](https://polyhaven.com/a/terrazzo_tiles) | 7 |
| 右上 | [橡木饰面](https://polyhaven.com/a/oak_veneer_01) | 5 |
| 左下 | [粉刷墙](https://polyhaven.com/a/painted_plaster_wall) | 2.9 |
| 右下 | [漆面钢板](https://polyhaven.com/a/blue_metal_plate) | 5 |

## 替换单个材质

1. 取同一素材的 1K JPG 版 Diffuse、nor_gl、Rough 三张图。按上表放在相同位置，保持朝向一致。使用 Lanczos 重采样。
2. `surface.webp` 为 2048 × 2048。每格中间 992 × 992 放原始颜色，四边各留 16 像素。着色器按该格的 RGB 均值归一化后叠加到模型颜色上，换素材时同步更新 [surface.js](../surface.js) 的 `scanTile` 参数。
3. `finish.webp` 为 1024 × 1024。每格中间 496 × 496，四边各留 8 像素。R、G 分别取 OpenGL 法线的 X、Y 通道，按 `round(128 + (原值 - 128) × 放大系数)` 处理，限制在 0 至 255。B 存粗糙度，白色最粗糙。
4. 每格边缘都从该格对边循环填充，四角同理。用 cwebp 的 `-m 6 -sharp_yuv -metadata none` 压缩，颜色和表面参数的质量值分别为 86 和 91。两张都按原始数值采样，避免对法线做 sRGB 解码。

离线 HTML 内嵌这两张图。联机构建时由 [bundle.js](../../../scripts/bundle.js) 按内容散列输出到 `/library-surfaces/`。进入闭馆后再加载，若任一张缺失，会保留模型本色、原有印刷贴图和灯光。紧凑模式在上传到显卡前将宽高各减半。

在「高架书库」观察地砖接缝、层板边缘和归架车，再到「317 室」转动手电观察木纹、白板和隔窗。调光或更换贴图后，同时检查开灯和断电状态。
