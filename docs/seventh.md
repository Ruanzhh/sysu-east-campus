# 不存在的第七排

雨剧社有五个人。毕业那天，他们头一回给自己留了五个观众席。

这是《东校漫游》的一个可独立完成的剧场章节。三饭楼上的学生活动中心沿用已有模型，右幕暗门、排练室、人物与演出均为虚构。游戏里的留夜灯传说也是剧社故事的一部分。游玩方法见[项目首页](../README.md)。

## 取材思路

- 参考[《纸嫁衣 5》官方介绍](https://store.steampowered.com/app/2600570/Paper_Bride_5_Two_Lifetimes/?l=schinese)对角色、场景与操作的设计，以及[机核的实机分析](https://www.gcores.com/articles/187296)。本章把“同一件旧物在另一处有用”落到了拿起、翻转、对光和安装上。换场景时，玩家保有看过的证物。
- [中国非遗网的皮影戏资料](https://www.ihchina.cn/project_details/18619/)和[联合国教科文组织的条目](https://ich.unesco.org/en/RL/chinese-shadow-puppetry-00421)介绍了灯、幕与操纵影人的方法。这里把幕前和幕后看到的方向差异做成推理条件。五景和三道纸影是学生自编的校园戏。
- [Molly’s Game 的现场体验记录](https://roomescapeartist.com/2023/12/23/down-hatch-mollys-game-review/)启发了回到原处后察觉变化的设计。[The Show Must Go On 的体验记录](https://roomescapeartist.com/2024/05/15/next-level-escape-show-must-go-on-review/)提供了演出与解谜交替的参照。玩家得亲手走完一次演出，声光提示可以等待，错过也允许重试。
- [The Room Three 制作复盘](https://mcvuk.com/development-news/the-develop-post-mortem-the-room-three/)讨论了物件交互和反复试做。检票时可以回头重数，工作台允许反复摆放，纸影和名牌有拖动与点按两套操作。每次错误尽量让玩家知道该检查哪件东西。

以下含场景和剧情信息。第一次玩建议先收起本文。

## 设计与维护

| 位置 | 玩家能做什么 | 需要保留的反馈 |
| --- | --- | --- |
| 观众席和右幕 | 翻票、观察座椅、转动透光票根、盖印 | 透光孔顺序随旋转改变，进门后有可通行的实体门洞 |
| 排练室 | 接分机，调查桌面，移动随身物 | 电话、纸鸟和灯的画面位置对应实际点击区，提示可手动开启 |
| 两张工作台 | 转镜追光、辨别声源、接好断带 | 两路可交换先后，听不见也能从声响记录判断 |
| 幕前与观众席 | 安装影箱、操杆、找座、挂名牌 | 此前拿到的票、影像和声音继续有用，椅子可留空、换位和撤回 |
| 水纹匣、音控台 | 对照手稿、对齐声轨、选择送出的声音 | 听不同声轨时降低环境雨声，波形和文字始终可读 |
| 谢幕 | 按剧本控灯、推声、落幕 | 四种错误各有不同原因，原地重来。可选的录雨会改变尾声 |
| 重访 | 翻看回票、重看谢幕、去排练室 | 票背和礼堂随通关改变，入场雨声停下。重开不丢掉排练室 |

### 代码入口

- [场景调度](../src/seventh.js)管理入口、摄像机、走位、键盘、暂存和夹页。[礼堂与暗门](../src/thirdRooms.js)使用三饭自己的局部坐标。[剧场布景](../src/seventhSet.js)在第一次入场时构建，退出后恢复校园灯光、碰撞和相机。
- [剧本与提示](../src/seventhScript.js)提供正文。[规则](../src/seventhRules.js)包含进度前置关系、谜面和输入验证。[工作台](../src/seventhPlay.js)处理尝试和演出时序。[票根与仪器](../src/seventhProps.js)、[证物与舞台](../src/seventhObjects.js)和[样式](../src/seventh.css)负责近景。改动铭文时同步核对实物图案、声音抄本与提示。
- [声音](../src/seventhSound.js)在本机用 Web Audio 合成。部分读白可以使用浏览器已有的本地普通话声线。录雨是剧情动作，不读取麦克风。
- 单人存档用 localStorage 的 `east_seventh_v1`，与校园打卡和计时赛分开。若存储不可用，入口会提示本轮无法跨刷新保存。临时拖动、实时演出和摄像机姿态不保存。
- 组队用[房间协议](../src/room-client.js)传送已完成的主线步骤。[服务端](../online/room.js)只在已入房成员的新同步帧上合并进度，未完成的试摆留在本机。进入房间时暂存个人调查，离房恢复。房间内通关也解锁个人排练室。随服务端升级要应用[进度字段迁移](../online/drizzle/0001_theatre.sql)。

### 回归方法

在仓库根目录执行 `npm test`、`npm run build`、`npm run test:online`、`npm run test:theatre` 和 `npm run build:online`。本机联调时不要设置外部测试地址 `CAMPUS_URL`。

[规则测试](../test/seventh.test.js)枚举检票 4,000 种完整输入、镜面 256 种朝向组合、断带 120 种排列、纸影 125 种落点、座位 120 种排列和备带 7 个起点。其中每道题分别只有一个解。枚举只证明规则内部的唯一性，无法代替真人对题面可读性的判断。[校园回归](../test/scenarios.js)检查门洞与通道。[房间测试](../test/room.test.js)和[双窗口实测](../test/theatre.js)覆盖两人分别推进、共享主线和离场后的个人存档。

试玩时建议由第一次接触剧本的人独立走一遍。记录首次求助前的行为、没看清的物件、误判依据和是否知道如何撤回。先修正可见性和因果提示，再评估难度。不同谜题的操作耗时不要直接累加成预计游玩时长。

## 美术记录

以下六张插画用内置图像生成工具制作并转为 WebP，随构建内嵌到游戏。每项保留文件位置和当时的英文原始提示词，便于继续制作同组道具。立体礼堂、角色动作、灯、幕、镜面光路和仪器均由游戏代码绘制或驱动。合影中人物均为虚构成年人。

<details>
<summary>开场的雨夜礼堂</summary>

[rain.webp](../src/theatre/rain.webp)

```text
Use case: stylized-concept
Asset type: edge-to-edge environmental illustration for an original Chinese suspense point-and-click game about a university theatre.
Primary request: Create one masterfully atmospheric hand-painted 16:9 landscape wallpaper with no writing. From the back aisle of a small modern Chinese university auditorium built in the 1990s, look between empty rows of desaturated navy blue fold-up theatre chairs at a distant tiny lone amber ghost light on the wooden stage. Petrol blue shadows, peeling sea-green plaster side walls, tall pleated oxblood curtains, amber wall sconces and a little wet glimmer on the parquet aisle. In the near right foreground the back of ONE crimson upholstered chair is out of place, a closed, dripping scarlet umbrella with a crooked wooden handle leans against it, a tiny folded paper bird on the seat. Through a tall narrow side window streaks of southern Chinese summer rain and distant banyan leaves. In the far left periphery a hint of an elongated human shadow cast on the wall without a person. Uneasy beauty, elegant and tactile. Make the rust red curtains and red umbrella carry the composition, with enough legible atmosphere around the unoccupied central aisle.
Style: sophisticated Chinese supernatural mystery illustration, painterly realistic architectural draftsmanship, layered opaque gouache, hand-brushed highlights, fine softly distressed grain, dramatic pools of blue and gold light. Rich art direction like an illustrated modern Chinese ghost story book cover. No typography, no visible letters, no faces, no people, no symbols, no logos, no UI. No wedding imagery, no temple, no horror cliches, no blood, no photo, no 3D render, no existing game characters. Keep the left and right edges evocative, the center calm and dark enough for a separate in-game ticket overlay.
```

</details>

<details>
<summary>分机桌近景</summary>

[desk.webp](../src/theatre/desk.webp)

```text
Use case: stylized-concept
Asset type: interactive point-and-click puzzle setting, full bleed 16:9 landscape. No words. This is a close-up of a practical props table from a fictitious southern Chinese university theatre club at midnight, June 2016.
Primary request: Paint a first-person intimate view slightly from above of a worn dark polished wooden desk backed by a decaying peacock green plaster wall under a jade banker's desk lamp. It is a still life of objects left by a band of five friends. A large old-fashioned red Chinese rotary dial telephone takes up the left third (center 19% across, 55% down); its black coiled cord trails down the front. At the center around 50% across and 58% down, an intricately carved aged dark wooden hinged box with one flat brass keyhole clasp, closed, wide enough for letters, with a shallow carved Chinese opera water-wave pattern. Upper center behind the box a faded paper cutout silhouette of a girl in black pinned to the crumbling plaster casting an unnaturally long shadow; the girl's hand points towards the lamp. Right third: a brass desk lamp with dark green glass shade above, and below it a stained ceramic jar with a large folded scarlet oil-paper umbrella tucked vertically leaning on the wall (its wooden handle visible at upper right) and a narrow long red cord wrapped around the red umbrella. On table in the lower right third in front of the vase, a sheet of worn blank yellow stationery with an origami paper bird resting on it. Leave visible space around each object. No other dominant objects.
Style: extremely high-end hand painted 2D Chinese supernatural mystery game art. Masterful cinematic ochre chiaroscuro, wet teal shadows, sharp vermilion accents and old brass, warm desk-lamp glow on the wood, crisp contour detail in objects, subtle gouache brush strokes, dirt and patina. Rich, unsettling, tactile. Clear enough to click each object. No people, no real humans, no extra props, no written characters, no typography, no UI, no labels, no frames or watermark. No existing game assets or characters, no modern smartphones, no wedding elements.
```

</details>

<details>
<summary>五景影幕</summary>

[screen.webp](../src/theatre/screen.webp)

```text
Use case: stylized-concept
Asset type: original interactive puzzle background for a Southern Chinese student theatre shadow play. Landscape, panoramic 16:9. No words. Straight-on, symmetrical, no perspective distortion, no outside border or people.
Primary request: A real old paper shadow puppet theatre as seen from the audience. Close-up edge-to-edge image of a rectangular backlit yellowed silk screen, a single surface. Narrow dark red cloth valance with embroidered little gilt scallops and tassels running across the very top 8%, slender dark wooden side strips with small red drapery on the far left and right edges ONLY. Translucent mottled golden rice paper surface with a glowy central amber oil-lamp light, muted dark gold shadows at edges. Top half is luminous bare parchment with soft, sparse washed ink horizontal distant rain-cloud wisps. Bottom third of this golden silk screen depicts a delicate miniature southern China riverscape entirely in sepia and indigo-black monochromatic shadow-puppet silhouettes with intricate traditional Chinese paper-cut lattice details, flowing continuously across from left to right. Along the bottom, FIVE distinct landmarks evenly spaced like a continuous panorama, with no panel dividers: at 10% from left a tiny unoccupied covered ferry boat in the river, at 30% an arched stone footbridge with a single big arch, at the exact center an isolated square traditional lattice WINDOW frame, at 70% a single luxuriant bent banyan tree, at 90% a solitary slender three-storey Chinese pagoda. Order matters. These silhouettes stay LOW in the picture, only the bottom third of the frame. Let the top half remain EMPTY so interactive puppets can be placed there later. The lowest edge has a thin strip of dark wood.
Style: extremely tactile hand-painted high-end puzzle game environment, hand-cut paper and backlit ink wash, patina, exquisite negative space. Warm antique gold and oxblood, minimal palette, magical and melancholic.
Constraints: Absolutely no writing, characters of any language, no panels, numbers, borders, text, watermark, or UI. No people, no actor or animal figures anywhere. No birds, no bells, no umbrellas.
```

</details>

<details>
<summary>雨剧社合影</summary>

[cast.webp](../src/theatre/cast.webp)

```text
Use case: stylized-concept
Asset type: a found photograph prop for an original illustrated Chinese suspense game, landscape 3:2. The image itself fills the frame, no outside paper border.
Primary request: A bittersweet candid, shoulder-to-shoulder backstage group portrait of exactly FIVE young Chinese adult university graduates around age 22 in Guangzhou, June 2016, taken the afternoon before their student theatre performance. All are close friends, ordinary believable people with individual expressions. Two young men and three young women. Across the middle, from left to right: a slim young man with wire frame glasses wearing an ivory button-down shirt and studio headphones around his neck, glancing sidelong at the next friend; a young woman sound effects artist with short straight black chin-length bob hair and bangs, pale mint cotton blouse and a narrow red string bracelet, warm eyes and a closed-mouth smile; a young woman stage manager with long ponytail and round glasses in a muted red overshirt holding a plain script binder; a young woman in an olive green utility jacket with tied-up hair; a tall young man with short hair in a navy crewneck. Each has a distinct face, no twins. Tight waist-up composition but show all five faces fully, lit from one side by light through a high window. Background worn jade teal plaster backstage with an old stage light, timber framed transom and dark red stage curtain. Muted sepia colors like a slightly faded summer print. A single soft water stain near an edge.
Style: polished hand-painted Chinese ghost story book illustration, subtle gouache and ink, emotionally realistic portrait anatomy, 2010s Chinese youth film sensibility, sensitively painted skin, fine brushwork, soft analog grain. Quiet, nostalgic and tender, not yet scary.
Constraints: Only 5 fictional adults, completely clothed, no extra people, no signage or characters of any language, no type, no logos, no frame, no collage, no number, no inappropriate body contact, no anime proportions, no photorealism. No existing game character.
```

</details>

<details>
<summary>谢幕特写</summary>

[bell.webp](../src/theatre/bell.webp)。参照本作的[剧社合影](../src/theatre/cast.webp)，保持同一人物的衣着和轮廓。

```text
Use case: stylized-concept
Asset type: a richly detailed, wordless, hand-painted narrative illustration for an original Southern Chinese campus supernatural mystery. Landscape 16:9 full bleed. Use the existing painting as a character design reference: preserve the look and costume ONLY of the black bob-haired young adult woman in pale mint, second from left. Use the same painterly gouache visual style, create a wholly new scene.
Image: A single young adult woman, only this character, peers from between massive dark red velvet curtains into a shadowy empty auditorium on a rainy night. Her face is on the right-hand third, side view in half-light, short black bob with bangs, vulnerable kind eyes and an expression of concentration, looking left and slightly down. Her pale mint cotton blouse and narrow red string bracelet have to match the reference. Her raised hand holds a tiny beautifully polished brass handbell by a short wooden handle at about shoulder height, in a shaft of soft warm light in the center of the image. Her face and hand are realistically and elegantly painted with restrained brushwork. At the far left the dark petrol-blue rain and auditorium are softly out of focus. On the rear wall a very long shadow with just one difference — the shadow hand holds nothing. A delicate sense of loss, a breath before the curtain goes up. Fine grain, jewel-toned, deep velvety red and blue, antique brass. No text, no other people, no frame, no watermark, no blood or grimace, no modern digital devices. Art direction like a beautiful haunting hand-illustrated Chinese novella. This is an in-game narrative image; not a poster or photographic image.
```

</details>

<details>
<summary>雨后礼堂</summary>

[dawn.webp](../src/theatre/dawn.webp)。以本作的[雨夜礼堂](../src/theatre/rain.webp)为输入图，保留取景和陈设。

```text
Use case: stylized-concept
Asset type: illustrated game artwork, 16:9 horizontal, environmental narrative coda. Edit the supplied original painting of an empty Chinese university auditorium. The same camera position, same architecture and seat positions, same velvety red curtains and old teal wall, same gouache brushwork, same empty stage, now the following morning just after the monsoon has stopped.
The sunlight through the large right hand window is rich soft gold, the branches outside lush soft luminous jade. Long warm morning rays and leafy shadows reach across the foreground seats and the smooth, newly dry herringbone wood floor. A few drifting dust motes and damp glints remain. Please preserve that out-of-place red velvet seat in the lower right, but the red umbrella AND its handle AND its puddle are gone, as though someone just took them. Leave the one little ivory folded paper bird on the chair in a bright patch of sunlight, and put a single small aged brass key next to it. Absolutely no people or human-shaped shadows. The theatre's wall sconces are switched off. The lone lamp on the distant stage is not glowing anymore.
The eye goes to the empty red chair and paper bird at the far right, while the middle stays quiet and in soft shade, suitable for an overlaid ticket. Quiet, bittersweet, mysterious and genuinely hopeful. Delicate painterly details. Do not crop the image. No writing, letters, captions, logos, UI, borders, no rain, no umbrella.
```

</details>
