# #4622 — 让"起初在左手"真的发生在画面里

**页首限制(未变,仍是未答的问题)**:杯子轮廓在 1280 上是 **59 px**,等比 **~29.5 @640 / ~14.8 @320**。
320 宽下能不能看懂这一段,**没有测**,本文所有读数都在 1280×720 上。

**从克隆怎么看到它**:本目录的 `readable-clip-4622.mp4` 用任意播放器直接打开即可 —— 不需要浏览器、不需要构建、不需要跑代码。

**怎么重验**:`bash verify.sh`(与本文件同目录)。A 层 = 产物完整性(sha256/249 197 B/135 帧全解码,需 `sha256sum`+`ffmpeg`);B 层 = 判词重算(需 `python3`,无 Pillow/node/浏览器/网络)。**C 层(重渲 + 重读像素)不从克隆跑**:需要渲染树、Chromium 二进制、独占槽位和未提交的 `evaluate.ts` 改动,授权机上实测 **331.6 s**;`README.md` 写清了为什么它不被声称可复现。

**本文件下方的复现命令写的是授权机器的 `.scratch/` 路径,在克隆里不存在** —— 那不是公开入口,是这台机器上的重演记录。

**回执入口:两份并存,只有一份是判词依据**
- `receipt-cup-owner-135.json` = **量具原样输出**(`cup-owner.py` 发出的字节,含**已确认缺陷**)。缺陷:sole-hand 分支没有距离门,把 f16–f22(手离杯 107→62 px、杯还在台上)读成 `giver`。**不要拿这份做判词。**
- `receipt-states-135.json` = **修正后的判词依据**。同一批像素数字,经 `derive-states.py` 把两臂分支早有的 `near ≤ 55 px` 门也施加到 sole-hand 分支后重算(f16–f22 由 `giver` 变 `none`/`sole-hand-far`)。
- 两份只差 f16–f22 这 7 帧(`derivedSwitchCount 3` vs `shippedSwitchCount 2`)。**本文契约读数 `none f16–f22 / giver f23–f60 / neither f61–f118 / receiver f119–f150` 出自修正后那份。**

产物: `readable-clip-4622.mp4`(249 197 B,sha256 `f9fb6917…`,5.62 s,24 fps,1280×720,**135 帧 = f16–f150**)。
配套: `contact-strip-4622.png`(f16/f27/f49/f119/f132), `reader-pair-4.png`(**f40 | f132**,无标注),
`receipt-cup-owner-135.json`(不改量具的原始像素读数), `receipt-states-135.json`(修正后按帧状态),
`receipt-first-owner.json`(零渲染意图窗口), `receipt-first-owner-clip.json`(渲染回执)。

## 一、为什么是窗口,不是剧本

监督者看完 `#4616` 说:能看懂右边最后拿走了杯子,但**起初是谁拿着还得猜**。

零渲染先查(`first-owner.py`,只读 baked motor,断言 `camera.zoom == 1` 且无 `punch`,否则拒绝报数):

| 量 | 结果 |
|---|---|
| 烘焙 `holds=giver/cup` | **f27–f118** |
| 换手 | **f119**,一次 |
| 受物者 `reach` 轨道起点 | **f49** |
| 可分「送物者独自持杯」(motor,不连续) | **f13–f61 · f66 · f80–f84** |

**受物者在 f49 就把手伸过去了,而旧片从 f100 起。** 旧片 f100–f118 是 `neither`,不是量具坏了,是**开场那一整段被窗口切掉了**。
这是取景决定: 新窗口 **f16–f150**。f13–f15 是手臂刚离静止位的 3 帧(手离杯子 107→96 px),弃掉;
f16 起手离杯子 107 px、**只有这一条臂在动**;像素上到 **f23**(dg 53.96 px)才进 55 px 门,才开始叫 `giver`。
注意 motor 侧的可分段**并不连续**(f62–f65、f67–f79 掉到 1.5 以下),所以它只是"意图上存在",不是"整段都清楚"。

## 二、意图窗口 ≠ 像素可判(两个数分开放)

`first-owner.py` 用的是 motor 的 **`reach` 瞄点**,不是画出来的手。它在已渲窗口里与像素读数**不一致**:

| 帧 | motor-cup 比 | 像素-cup 比 | 结论 |
|---|---|---|---|
| f107 | **1.93** | **1.12** | motor 说可分,像素说是平局 |
| f110 | 1.93 | 1.14 | 同上 |
| f118 | 1.93 | 1.13 | 同上 |

差 0.8 的比值 ⇒ **"f13–f61 在意图上存在"不能替代"在像素上可见"**。下表全部是渲染帧上的读数。

## 三、逐帧读数(渲染后)

量具 `cup-owner.py` **未改动**,在 135 帧上重跑(它的第四个缺陷见下,不影响判词):

```
frames 135  cup found in 135 (1.0)   cup area 208-854 px   max side 45-60
CONTROL (杯子平移 260 px,无手): anyNamedOwner False  maxRatio 1.68  minNearPx 155.95
```

| 段 | 帧 | 时长 | 近手距 | 比值 | 判定 |
|---|---|---|---|---|---|
| 手在路上,杯在台上 | f16–f22 | 0.29 s | dg 107.4→62.4 | — | **none**(单臂且未到手) |
| **送物者持杯(可分)** | **f23–f48** | **1.08 s** | dg 54.0→25.7,受物者无 reach | — | **giver / sole-hand** |
| **送物者持杯(可分,两手都在)** | **f49–f60** | **0.50 s** | dg 25.6,dr 113→43 | **4.41→1.66** | **giver / separable** |
| 两手都在杯子(平局) | f61–f118 | 2.42 s | dg 24.6, dr 35.4→21.6 | 1.44→1.13 | **neither** |
| **受物者持杯** | **f119–f150** | 1.33 s | dr 10.3–11.3 | 2.16→11.85 | **receiver** |

**切换点(修正后)**: `none→giver f23` · `giver→neither f61` · `neither→receiver f119`。
**烘焙真值换手**: `giver→receiver` **恰好一次 @ f119** —— 与像素判定同帧。
**保护的不变量成立**:受物者**在 f119 之前从未被命名**,f119 之后**从未**被改判;旧片 f100–f118 平局、f119 换手这两条在本窗口内**重新量出**,不是继承。

### 第五个缺陷(量具的,不影响判词)

`cup-owner.py` 在多个杯子尺寸的分量里选"离两手中点最近"的那个。135 帧里有 **2 帧(f64、f96)** 它选到了台沿上的另一个深色分量
(bbox `[554,245,603,267]`,h=23),而不是杯子(`[544,225,593,242]`,h=18),面积因此掉到 208/210 px ——
那 2 帧的"杯子轮廓面积"量的是**另一个物体**。
判词不受影响:f64 比 1.31、f96 比 1.21,两帧都落在 f61–f118 的平局段,相邻帧(f63 1.13、f65 1.20)用正确分量也判 `neither`。
所以 **"135/135 帧检出"是真的,但它不等于"135/135 帧选中的是杯子"** —— 这两句要一起读。

### 我修掉的第四个自伤(量具规则,已修;留在记录里)

出货的量具 `cup-owner.py` 的 sole-hand 分支**没有距离门**,直接把"唯一在场的手"命名为主人。在旧窗口无害(那段唯一的手确实在杯上 10 px);
在新窗口它把 **f16–f22** 命名成 `giver sole-hand`,而那些帧里手离杯子 **107→62 px**、杯子还放在台上(`holds=None`)。
`derive-states.py` 把两臂分支已有的绝对门 `near ≤ 55 px` 也施加到 sole-hand 分支,然后**用同一份像素数字重算**(不重读像素、不改门限值)。
两张表都在回执里;出货的那份 `receipt-cup-owner-135.json` **原样保留**,没有改写。

修正带来的唯一实质变化:开场多一个 `none` 段(f16–f22),拾起发生在 **f23** —— 与烘焙 `holds` 的 f27 差 4 帧,
原因是 `reach` 瞄点比画出来的手先到、且 `holds` 在 f27 才置位。这 4 帧差**不影响结论**(都在 giver 段内)。
**推论**:这个镜头里,像素可判的起始时刻 = "手真正到达杯子"(f23),而**不是**"手臂开始抬起"(f16)。
所以未来选窗口时,"只有一只手在动"不足以使开头可判,还需要**那只手已经在杯子上**。

## 四、我自己看了四帧(不是读者)

`f022`/`f027`/`f040`/`f132` 的局部裁剪我逐张看过:**f40 杯子明显在左边那人的手里**(右手握着杯柄,右边那人两臂在体侧);
**f132 杯子明显在右边那人手里**(左边那人两臂在体侧)。这是**我自己的读数**,不是真人读数 ——
`reader-pair-4.png`(**f40 | f132**)没有标注,可以直接给人看,但**我还没有找人**。

**第一版配对是错的,而且是我自己看图才发现的**:`reader-pair-3.png` 用了 f22 —— 那一帧杯子**还在台上**,手离杯子 62 px 还在接近。
把它当"起初在左手"给人看,等于让读者对比"没人拿"和"右边拿着" —— 而那正是监督者已经说他能看懂的部分。
正确的开头帧是 **f40**(杯子已在手里、右边那人两臂垂在体侧)。第一版已删,以免被误当成可交付件。

## 五、一句话(按你的要求,只能做到哪个就写哪个)

**现在观众能说出"起初在左边那人手里、后来到了右边那人手里"吗 —— 像素证据支持"能",但没人读过它。**
可以确切说的是:**"起初在左手"现在是画面上一个被像素量到的状态(f23–f60,共 1.58 s,其中 0.50 s 两手同时在场仍以 4.41 倍比值判给送物者)**,
而不是本片只在结尾才可判。是否因此**读者**能说出这句话,仍未测。

## 六、成本与槽

- 135 帧 × ~2.45 s(热)+ 一次 bundle = **331.6 s wall**,一个槽,CPU,无 GPU、无 TTS、无新音频。
- **槽已释放**:`.anim/locks` 空。实测 `/proc/*/cmdline` 按可执行名逐个进程数:浏览器进程 **15**,cwd 全在 `/mnt/d/company/practice/3d-aoi` 与 `/proc/…`(别人的),**本项目 0**;`headless-shell` 存活 **0**。(先前报的 17/2 是把扫描命令自己算了进去:按 argv 文本匹配会把 shell 命令行也算成 chrome。)
- 108 MB 的 PNG 中间件已删,重建命令见下。

## 七、非声明

- `episode.yml` 未改;**没有改剧本**。唯一改变的是窗口起点 f100→f16。
- `index.ts` 仍未提交,前像 `8471db45…` 在。
- 单集单 fixture;不声称别的戏也能读。
- 320 宽仍**未答**。
- `F_offer=126` 保持 V-FALSIFIED;`propGrip.test.ts`/`PREREG.md`/已签 `receipt-*` 未动。

## 八、复现

```sh
cd /mnt/d/vibe/agentic-animation
# 1) 零渲染:意图窗口(拒绝在 zoom!=1 或有 punch 时报数)
/var/tmp/3980-fix/venv/bin/python .scratch/4622-first-owner/first-owner.py \
  .scratch/3176/offer/performance-B-offer.json .scratch/4622-first-owner/receipt-first-owner.json

# 2) 渲染 f16..f150(可恢复: 已存在的帧会复用)
TMPDIR=/var/tmp ANIM_RENDER_DEVICE=cpu \
ANIM_BROWSER=/home/z/.cache/hypermaker-chrome/chrome-headless-shell-linux64/chrome-headless-shell \
  node --import tsx .scratch/4622-first-owner/first-owner-clip.ts

# 3) 像素读数(量具未改)
/var/tmp/3980-fix/venv/bin/python .scratch/4616-handover-read/cup-owner.py \
  .scratch/4622-first-owner/frames .scratch/4616-handover-read/receipt-hand-gap.json \
  .scratch/4622-first-owner/receipt-cup-owner-135.json

# 4) 修正后的按帧状态(用同一份像素数字)
/var/tmp/3980-fix/venv/bin/python .scratch/4622-first-owner/derive-states.py \
  .scratch/4622-first-owner/receipt-cup-owner-135.json \
  .scratch/4616-handover-read/receipt-hand-gap.json \
  .scratch/4622-first-owner/receipt-states-135.json

# 5) mp4
node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg -y -framerate 24 -start_number 16 \
  -i .scratch/4622-first-owner/frames/f%03d.png -frames:v 135 \
  -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -movflags +faststart \
  .scratch/4622-first-owner/readable-clip-4622.mp4
# 解码校验: 135/135 帧
node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg -v error -i .scratch/4622-first-owner/readable-clip-4622.mp4 \
  -c:v rawvideo -f null -     # 无输出即 135 帧全部解码

# 6) 读者件(全部从交付的 mp4 里取帧,不是从已删的 PNG)
cd .scratch/4622-first-owner
F=../../node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg
$F -v error -y -i readable-clip-4622.mp4 -ss 1.0      -frames:v 1 pair-f040.png   # f40
$F -v error -y -i readable-clip-4622.mp4 -ss 4.833333 -frames:v 1 pair-f132.png   # f132
/var/tmp/3980-fix/venv/bin/python make-pair2.py pair-f040.png pair-f132.png reader-pair-4.png
$F -v error -y -i readable-clip-4622.mp4 -ss 0.000    -frames:v 1 s016.png         # f16
$F -v error -y -i readable-clip-4622.mp4 -ss 0.458333 -frames:v 1 s027.png         # f27
$F -v error -y -i readable-clip-4622.mp4 -ss 1.375000 -frames:v 1 s049.png         # f49
$F -v error -y -i readable-clip-4622.mp4 -ss 4.291667 -frames:v 1 s119.png         # f119
cp pair-f132.png s132.png                                                          # f132
/var/tmp/3980-fix/venv/bin/python make-strip.py contact-strip-4622.png s016.png s027.png s049.png s119.png s132.png

# 7) 不重渲就能看到逐帧表(只用已存回执)
/var/tmp/3980-fix/venv/bin/python -c "import json;r=json.load(open('.scratch/4622-first-owner/receipt-states-135.json'));[print(x['frame'],x['distGiver'],x['distReceiver'],x['ratio'],x['winner_derived'],x['basis']) for x in r['rows']]"
```
