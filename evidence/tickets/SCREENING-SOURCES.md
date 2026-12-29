# 放映版的八条原始对白

浏览器自动化记录指页面播放状态，不能证明扬声器出声。详见[播放对照](PLAYBACK-CLOCK.md)。

师徒片用五条旧录音，柜台片用三条。它们是本机文件，未随 Git 分发。
把仓库旁的 `agentic-animation-evidence/1db55d65e6623c9f` 整个目录
一起备份。只含八条未做本轮剪辑的 WAV 和一份 SHA256SUMS，约 1.3 MiB。
清单本身的 SHA-256 应为
`1db55d65e6623c9f55158d3f5869b6493092771c2fcc5408fc25863c82586824`。
保留仓库源码、剧本、库和依赖。仅有录音不能还原工程。

## 从备份制作

在安装好依赖的仓库根目录，用 Bash 运行。需要支持 rubberband 的
FFmpeg、ffprobe 和 Rhubarb。移动录音目录后只需改第一行。

```sh
takes="$PWD/../agentic-animation-evidence/1db55d65e6623c9f"
(
  set -e
  export ANIM_RENDER_DEVICE=cpu RHUBARB_PATH="$PWD/vendor/rhubarb/rhubarb"
  (cd "$takes" && sha256sum -c SHA256SUMS)
  for pair in cast:comedy-voices resale:resale
  do
    draft="$(mktemp -d)/film"
    episode="${pair#*:}"
    node tools/comedy-study/prepare.mjs "$draft" "--${pair%:*}" --takes "$takes"
    for step in check make preview render-yaml
    do
      npm run anim -- --cwd "$draft" "$step" "episodes/$episode/episode.yml"
    done
    printf '%s\n' "$draft/episodes/$episode/dist/$episode.mp4"
  done
)
```

单做一支时只准备相应文件即可。师徒用 yaml-loophole.0.0.wav 至
yaml-loophole.4.0.wav，柜台用 yaml-props.0.0.wav 至 yaml-props.2.0.wav。
每个文件在 SHA256SUMS 内占一行，依次为小写十六进制 SHA-256、两个空格、
文件名。脚本只校验选中影片要用的文件，缺失、校验不符或解码失败均在
建目录前报告。不要把自录版的八段师徒对白当作旧版五句输入。

没有备份时，可按[师徒自录](../../tools/comedy-study/cast/README.md)
或[柜台自录](../../tools/comedy-study/resale/README.md)重新表演。
第三支[全场免费](../../tools/club-study/README.md)没有对白，不依赖这些录音。

## 恢复核对

隔离测试仓库不含原剧集音频。先改坏一条同时拿掉另一条，两个文件名
都出现在报错中，草稿没有创建。补回测试文件后两个模板均可准备。
再用上面的真实备份在本机新建两份工程。逐字节比较两份剧本、十一条处理后
的对白和两份混音，均与对应的放映工程一致。统一临时根路径后分别比对
总时长、场景轨道和表演轨道，也全部相同。

## 成片差异

两组均通过 check、make、preview、render-yaml。用 FFmpeg 解码为
s16le，和各自放映版逐字节比较，音轨相同。视频解码为原尺寸的 YUV，
按 framemd5 比较每帧，再用 SSIM 定位差异。帧从零起算。

| 影片 | 放映版 | 备份重做 | 完全相同的帧 | 最低 SSIM |
|---|---|---|---|---|
| 师徒 | ab5945e55b198dc2 | 5559bd13f8e3a797 | 189 / 283 | 0.997579，第 241 帧 |
| 柜台 | fda77c73754812b8 | 3023e6bbf38092e6 | 175 / 228 | 0.993815，第 80 帧 |

实听两片，查看举手、训话、求教、落杯、交接和反转。并排放大上述两帧，
未看出师父嘴形和探身、红衣人握杯位置的变化。MP4 哈希不同，不能保证
精确重现像素。此处对比最终输出，未分离[光栅化和编码](CAMERA-RASTER.md)。
表中哈希前缀也是本机证据目录下的文件夹名。重做目录保留成片、预览和
SHA256SUMS，放映页仍指向原版。

## 从空目录重做当前 CPU 参考版

[软件合成](CAMERA-RASTER.md)启用后，重新建三个目录，依次运行 check、
make、preview、render-yaml。两支对白片用上面的备份，联片按自己的
制作说明准备。Linux、Node 24.22.3、FFmpeg 9.0.2、Remotion 4.0.547、
Chrome for Testing 151.0.7922.34、Rhubarb 1.14.0，单工作进程。

| 工程 | 参考 MP4 的 SHA-256 前缀 | 逐帧相同数 |
|---|---|---|
| comedy-voices | d282922bae1bee45 | 283 / 283 |
| resale | 130a49f574878140 | 228 / 228 |
| club | ce12b03ad2e0b8e2 | 490 / 490 |

与 comparisons.zip 里的 prodcast1、prodresale1、prodclub1 比，
三份剧本和原工程一致，重编的场景、表演、素材记录、时长与输入哈希一致。
三个 MP4 分别逐字节相同，解码音频也和各自旧放映版相同。检查了五秒
预览的举手、落杯、接杯、回球和单杠切换。联片仍有八条高速位移警告。
预览哈希仅记录这次结果，未做重复性断言。

离线看板“同一份清单做两遍”下可下载 cpu-reference.zip，文件也在
仓库旁 agentic-animation-evidence/a0a47a7422fd3f00。解压后可用
`sha256sum -c SHA256SUMS` 自检。在新工程 episode.yml 所在目录执行
`sha256sum -c /绝对路径/对应剧名/reference.sha256`，可同时检查剧本、
预览和成片。核对包没有原始对白，仍需保留八条录音。旧放映版用于追溯
审片结论。环境、并发或剪辑不同都可能改变输出。

## 控制条与画面

390 像素宽暂停在柜台片约第 1 秒，原生控件盖住了说话人和字幕。
两个离线页面给 16∶9 画面下方留 64 CSS 像素。Chromium 在 320、390、
1200 像素宽下检查各播放器高度及页面宽度。复看手机宽度的开场、卷轴和
柜台暂停图，文字与按钮分开，底部仍有渐暗。390 和 1200 宽播放两片并
下载模拟记录。仅验证内嵌播放，未覆盖全屏、实体手机和其他浏览器。

## 片尾与丢帧

用禁用 GPU 的无头 Chromium 在 390 像素宽视口从头原速播完，播放器未静音、未拖动。
以 ended 事件等待表单出现。三片最后一次视频帧回调的媒体时间依次是
11.750、9.458333、20.375 秒，对应零起算的 282、227、489 帧。
后两片音轨先结束，最后的无声表演仍然显示。导出的首次播放统计分别为
11 / 283、8 / 228、17 / 490，与浏览器读数一致。未提供统计时另行标注，
重播不覆盖首次读数。

相同视口另一次原速播放报告 4、5、0 帧丢失。改用 Blob 地址的一次为
3、0、2 帧。三次的回调都覆盖回球提示的 61–63 帧。回调缺口可能来自
观察程序本身，不能按缺口反推播放器丢帧数。机器负载和采样开销未隔离，
这些结果不能说明哪种加载方式更好，也不能代替真人手机观看。

## 分开放映试剪版

两页使用同一份问题。核对片源请看导出记录里的哈希。
原放映页保留 ab5945e55b198dc2、fda77c73754812b8、b46cef64beb37a88 三支片。
试剪页的准备命令如下。每次选择新的工程目录，`takes` 指向上面的原始录音目录。准备后沿用原版四步。自录时把 `--takes "$takes"` 换成 `--record`，对白时长与结果以新录音为准。

```sh
root=$(mktemp -d)
node tools/comedy-study/prepare.mjs "$root/master" --cast --trial --takes "$takes"
node tools/comedy-study/prepare.mjs "$root/shop" --resale --trial --takes "$takes"
node tools/club-study/prepare.mjs "$root/club" --trial
```

托腮候选只在看板对照。新建工程时把师徒命令里的 `--trial` 换成 `--chin`。
试剪页按相同次序只放下面三支，各片从看板的对应按钮取源并核验 SHA-256。

| 试剪 | 片源前缀 | 改动 |
|---|---|---|
| [师父的原则](COMEDY-REPRIMAND.md) | b3f798d4482d4610 | 三次换人共留九帧，先盖印再解释 |
| [现捡现卖](RESALE-IMPACT.md) | ea350d7892adf0f7 | 货架改为捡杯人专享价 |
| [全场免费](CLUB.md) | a39e0fa0af6e29b3 | 回球经过发球人身前，仍用原版呼吸动作 |

在 390、1200 像素宽的 Chromium 中分别打开两页，模拟三次复述后下载。
核对六个哈希、三个追看意愿选项和全部跳过的导出内容。模拟没有观众判断。
两页不是自动随机分组，不能把不同观众的喜好差异直接归因于剪辑。

在同一无头浏览器中以 390 像素宽、原速、不静音播完整个试剪页。三次
末帧回调依次为 12.125、9.458333、20.375 秒，均到达最后一帧。
导出记录的浏览器丢帧数依次为 10 / 292、8 / 228、15 / 490。

试剪片分别从空目录按上表链接备制，沿用八条存档录音，单工作进程 CPU
依次运行 check、make、preview、render-yaml。与试剪初次渲染比较，
三部成片逐字节相同，五秒预览也分别匹配，预览 SHA-256 前缀按放映顺序为
56256cd2c3aacea0、2949b1259b28e3f4、bb71ffe7b7c44636。CPU 核对包
仍对应原剧本，不含试剪改动。上述比较只覆盖本机这一套依赖。

四个命令组合分别在空目录准备后完成 check 与 make。试剪页三支和托腮候选的剧本分别与原工程逐字节相同，柜台货架 SVG 也相同。统一工程绝对路径、忽略两处生成时间后，各自的 performance.json 全文解析值与原工程相同。按师徒、柜台、联片、托腮顺序，输入哈希前缀为 3a3e52de6bd4d6c8、35f8539a9d740521、6564377c5a1d848e、9a2c00f57c410fc6。联片仍报告八处高速移动。此项检查止于编译，完整渲染复验见各片记录。
