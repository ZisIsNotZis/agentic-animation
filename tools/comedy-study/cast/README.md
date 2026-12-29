# 师父的原则

开场徒弟喊“师父”时举手，报出修为时放下。举手与原声同时开始，不在台词前加停顿。
已核对的签到录音在逗号停顿内分段。说“每日”时只落一笔，说“改成”时再连落七笔。卷轴上“每日签到”随第二笔改成“每秒签到”，已落下的印保留。每笔配一次短促的盖印声，跟随落笔时刻。
斥责时师父压低眉毛偷瞄，停顿时露出金色瞳孔，嘴角上扬。他想到徒弟一夜多了三十年修为，才改口求教。
在临时师父正面的疑惑表情上画出「+30年」，只在这一拍出现。旧录音版沿用五句录音和求教起点，便于对照[前一剪辑](../../../evidence/tickets/COMEDY-SPEECH.md)。
末镜第一声拨弦让徒弟瞪眼，第二声闭眼再看向师父，露出开场得意的笑。
“那……”仍皱眉，从“教为师一下”的录音起点换成星形瞳孔，露出后半句字幕，同时朝徒弟一侧探身两次。自录时把犹豫的停顿留在“那……”的结尾，避免“教”的录音开头留长静音。

## 试戏

先连读整段，再按清单分录。徒弟进门就想炫耀，把“一晚上”和“三十年”说给师父听。被追问后，像在解释一件理所当然的小事，轻轻点出“每秒”，别先笑。

师父听到“三十年”就抢着算账。“你昨天才入门！”一口气说完，咬住“才”。“这等歪门邪道”开头还在训人，说到“道”时心思已经跑到那三十年上。试听时遮住画面，确认“那……”之前没提前露出讨好的笑声，最后一句仍像同一个人放低了姿态。

## 从零录音

不用原片的录音。先在仓库根目录执行以下命令。

```sh
export ANIM_RENDER_DEVICE=cpu RHUBARB_PATH="$PWD/vendor/rhubarb/rhubarb"
draft="$(mktemp -d)/film"
node tools/comedy-study/prepare.mjs "$draft" --cast --record
episode=episodes/comedy-voices/episode.yml
npm run anim -- --cwd "$draft" check "$episode" --recording-sheet
printf '%s\n' "$draft/episodes/comedy-voices/voice"
```

将清单中的单声道 WAV 放入打印出的目录，文件名不再加 `voice/`。
徒弟和师父各录四段。第一段“师父，我一晚上，”末尾留出停顿。第二段“涨了三十年修为！”起声就切近景。“我把每日签到，”末尾保留迟疑，
“改成每秒签到了。”按自然语速录。自录模板用同一组里的 `action.mark` 和 `apprentice.say` 同时起拍，等七笔（1.12 秒）和台词都结束才切回师父。“那……”的停顿录在这段末尾，
下一段直接说“教为师一下”。三处揭晓都以实际录音的分界为准。

录好后可在同一终端生成离线试听页，在浏览器打开打印的路径。逐条核对是否说对、有没有放错文件，尤其听“那”和“教”之间是否犹豫得自然。页面直接播放本地文件，不上传。改稿后重新生成。

```sh
page="$draft/episodes/comedy-voices/listen.html"
npm run anim -- --cwd "$draft" check "$episode" --recording-sheet |
  node tools/comedy-study/listen.mjs > "$page.tmp" &&
  mv "$page.tmp" "$page" && printf '%s\n' "$page"
```

在同一终端继续。自录工程默认按录音原速播放，同一角色的所有录音共用一个增益。请保持麦克风距离和录音音量一致，轻声和重音由表演控制。新版自录模板把快签单独列为一句，文件名为 `yaml-loophole.3.interrupt.wav`。旧七段工程可继续使用原剧本和录音。转用八段模板时，将原开场按台词拆成 yaml-loophole.0.0.wav 和 yaml-loophole.0.1.wav，其余六段文件名不变。跨版本转录时按台词匹配，后续台词的编号已顺延。改词后重新核对清单。

```sh
(
set -e
for step in make preview render-yaml
do
  npm run anim -- --cwd "$draft" "$step" "$episode"
done
printf '%s\n' "$draft/episodes/comedy-voices/dist/comedy-voices.mp4"
)
```

## 复现旧录音版本

如果原剧集音频不在仓库，可从[放映备份](../../../evidence/tickets/SCREENING-SOURCES.md)读取。给下面的准备命令追加 `--takes "$takes"`，其中 takes 指向包含 WAV 和 SHA256SUMS 的目录。

仅下方旧版模式会按已核对的音频分段变速。师父斥责时拉长“歪”和句尾，收紧中间的过渡。仅处理哈希匹配的录音，换录音仍按整句降调。开场从两段静音共剪去 0.36 秒，徒弟说“涨了”时切近景，字幕同时揭晓数字。其他开场录音保持整句。替换旧目录中的音频时，签到保留整句和原来的八连笔，求教整句降调，避免按旧时点切字。

需要本地 comedy-checkin 的五句录音、支持 rubberband 的 FFmpeg 和 Rhubarb。
录音放在 `episodes/comedy-checkin/audio/`，从 `yaml-loophole.0.0.wav` 到
`yaml-loophole.4.0.wav`。准备时一次列出所有缺失或无法解码的录音，
补齐后可沿用同一目标路径。没有录音时可先试[倒茶](../../../README.zh-CN.md)。

```sh
export ANIM_RENDER_DEVICE=cpu RHUBARB_PATH="$PWD/vendor/rhubarb/rhubarb"
draft="$(mktemp -d)/film"
(
set -e
node tools/comedy-study/prepare.mjs "$draft" --cast
for step in check make preview render-yaml
do
  npm run anim -- --cwd "$draft" "$step" episodes/comedy-voices/episode.yml
done
)
```

## 试剪换人说话的间隔

在准备命令的 `--cast` 后、录音选项前加 `--trial`。例如使用备份时运行

```sh
node tools/comedy-study/prepare.mjs "$draft" --cast --trial --takes "$takes"
```

师父先反应再开口，反问和训话分别等四帧、三帧。徒弟回答前等两帧。
卷轴入画就盖第一笔，避免闪出普通卷轴。要看托腮候选，用 `--chin` 替换
`--trial`，保留上述间隔。两种剪辑也都能用 `--record` 自录。
