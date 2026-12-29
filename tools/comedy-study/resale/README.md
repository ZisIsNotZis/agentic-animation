# 现捡现卖

Only the disposable thermos uses a stage width of 180 to raise the handle and reduce the shopkeeper’s lean. The finder’s front knees open toward the toes. Keep the grounded cup visible in front of the leading shin during pickup.

The clerk opens holding the thermos. At release sound.drop subscribes to the landing and the finder starts walking while the cup falls. Keep release, pickup and handover in one continuous scene. Allow three silent beats for the stock insert. Keep the handoff in view until the
cup sits between them. Cut in on the finder at the transfer and keep the full cup visible through release. On the second note, a paper slip shows the shop paid nothing for the cup. The finder looks down at “进货价 ¥0” with raised inner brows and a bead of sweat. His silent question “你掉的你还卖？” points back to the shopkeeper’s dropped cup.

The two speakers have [caption names](../../../docs/7_DSL.md) so the one-word handoff stays attributable. Remove both `captionName` entries for the unlabelled cut.

## 自录 K 版

按下方步骤准备，命令改用 `node tools/comedy-study/prepare.mjs "$draft" --resale --reply --record`。按录音表分四段。红衣人依次说“你的保温杯，”“掉地上了。”“给。”，店员说“谢了。”。首句分成两个文件，分别跟随近景和拾杯镜头。按表中路径放好后继续制作。

## 旧版自录三段对白

不用原片的录音。在仓库根目录执行以下命令。

```sh
export ANIM_RENDER_DEVICE=cpu RHUBARB_PATH="$PWD/vendor/rhubarb/rhubarb"
draft="$(mktemp -d)/film"
node tools/comedy-study/prepare.mjs "$draft" --resale --record
episode=episodes/resale/episode.yml
npm run anim -- --cwd "$draft" check "$episode" --recording-sheet
printf '%s\n' "$draft/episodes/resale/voice"
```

开头两拍无对白。普通版首句用 yaml-props.2.0.wav，简短版（--thanks、--owner、--pass）自录首句用 yaml-props.2.interrupt.wav，后两句均用 yaml-props.3.0.wav 和 yaml-props.4.0.wav。旧工程保留原编号，迁移请先按台词核对。将清单中的单声道 WAV 放入打印出的目录，文件名不再加 `voice/`。
红衣人 lin 录前两段，店员 awei 录第三段。“给”独立录，避免把它带进店员的对白。
尽量让第一段接近 2.8 秒，“给”含尾部停顿约 0.5 秒，留约 0.25 秒让店员接杯再回答，最后一句约 1.55 秒，预览时看交接和放杯。

在同一终端继续。自录工程默认按录音原速播放，同一角色的所有录音共用一个增益。请保持麦克风距离和录音音量一致，轻声和重音由表演控制。改词后重新核对清单。

```sh
(
set -e
for step in make preview render-yaml
do
  npm run anim -- --cwd "$draft" "$step" "$episode"
done
printf '%s\n' "$draft/episodes/resale/dist/resale.mp4"
)
```

## 复现旧录音版本

如果原剧集音频不在仓库，可从[放映备份](../../../evidence/tickets/SCREENING-SOURCES.md)读取。给下面的准备命令追加 `--takes "$takes"`，其中 takes 指向包含 WAV 和 SHA256SUMS 的目录。

The study needs three local WAV takes under `episodes/showcase-props/audio/`
(`yaml-props.0.0.wav` through `yaml-props.2.0.wav`), FFmpeg with rubberband,
and Rhubarb. It lowers the shopkeeper’s pitch without changing that take’s duration.
Only the verified original “给” gets a lighter, quieter delivery with a short lead-in and a quarter-second pause before the reply. At 24 fps the caption stays up for twelve frames.
Replacement takes for that line pass through unchanged.
Recordings are local and excluded from Git.
Preparation checks all three recordings before creating the draft. Replace missing
or unreadable files and retry with the same destination.

```sh
export ANIM_RENDER_DEVICE=cpu RHUBARB_PATH="$PWD/vendor/rhubarb/rhubarb"
draft="$(mktemp -d)/film"
(
set -e
node tools/comedy-study/prepare.mjs "$draft" --resale
for step in check make preview render-yaml
do
  npm run anim -- --cwd "$draft" "$step" episodes/resale/episode.yml
done
)
```

The costumes, shop insert, script and audio all stay inside the disposable
project. See the [comparison](../../../evidence/tickets/COMEDY-RESALE.md).

## 价签对照

在准备命令的 `--resale` 后、录音选项前加 `--trial`。例如自录时用
`node tools/comedy-study/prepare.mjs "$draft" --resale --trial --record`。
只改临时布景的两行字，货架上写明捡杯人专享价 99 元，与最后的零进货价并置。

## 好心有好报

`--resale --coupon` 保留原来的三句录音和交接，另做谢礼结尾。空目录内运行
`node tools/comedy-study/prepare.mjs "$draft" --resale --coupon --takes "$archive"`，
其中归档为[八条原录音](../../../evidence/tickets/SCREENING-SOURCES.md)所在目录。
也可将 `--takes "$archive"` 换成 `--record` 后自录。再按上面的四步制作。
[看片记录分析](../../../evidence/tickets/SCREENING-A-RESPONSE.md)说明为什么改故事。

## 先笑再读小字

把 `--coupon` 换为 `--fine-print`。券面少停一拍，红衣人先笑一拍，
在原来的双响处眨眼，低头只看见「满一亿可用」。两版都可从相同录音准备。

`--resale --gift` 沿用先笑版的节奏。用绿袖店员递券、红袖捡杯人接券的
静态特写替代货架广告。券面写「谢你捡杯」，保持和上个镜头一致的左右位置。

## 简短递还

`--resale --thanks` 沿用递券版，拾杯者说“你的保温杯，掉地上了。”“给。”
原录音末句改成等长静音，留出拾杯时间。店员说“谢了。”，再留一拍让动作完成。只对核过摘要的原录音在静音处截短。
用 `--record` 自录时按新台词录三条，含停顿各约 2.83、0.50、0.73 秒。简短版自录首句与镜头并行，至少保留 2.83 秒拾杯。录音较长时镜头随之延长，遇到 contact cue missed 先检查手与杯子的位置。程序不截取替换录音。旧版用 `--gift`。

## 失而复得

`--resale --owner` 沿用简短递还的三句和录音。先让店员持杯入镜，
脱手时惊讶，接回后松口气。持杯切到另一只手递券，避免向顾客方向放杯造成二次交接的错觉。
对照 `--thanks` 看杯子是否跟随店员收回、红衣人的手是否退出。两版均支持 `--record`。

## 递出再接走

`--resale --pass` 沿用失而复得版。递券插画分成袖口和手掌、纸券、拇指，
同一只手的前后层共用位移。绿袖先送到中间，两手短暂共握，绿袖离开后红袖才带券离开。
动作按插入镜头的本地秒数采样，改镜头时长时核对交接和券面的可读时间。

## 退券试剪

用 `--resale --return`。沿用递券版三条对白，末尾读完门槛，切回柜台。红袖把“满一亿可用”这一面朝上推回，纸响一次，绿袖缩手躲，红袖追过去。对照递券版看店员有没有接券、谁更想甩掉它。自录加 `--record`。

## 说话人切镜

`--resale --speaker` 在落杯后切红衣人，店员瞪眼抿嘴，第二分句切回拾杯全景，店员说“谢了”时切回持杯近景。递券与结尾沿用 --pass。归档录音只在已核对的开头和句中静音处拆分。用 --record 时按清单录四段，“你的保温杯，”和“掉地上了。”分别录，开头直接出声。两段各至少占 0.88 和 1.62 秒，长录音按实长推进。

## 赠券同框

`--resale --pair` 保留 --speaker 的四段录音、切镜和反转。在递券特写中，用临时工程里的两人正面画稿组成漫画分格。店员在左，红衣人在右，视线朝向纸券。保持手、拇指和纸券共用接触段的位移。加 --record 可换录音。

## 还杯连续近景

`--resale --lift` 沿用 --pair，拾杯全景至少 1.05 秒，杯子抬起后切入双人近景，留 0.57 秒再说“给”，直到店员收回杯子才换镜。归档版把“掉地上了”末尾的静音转为画面停留。--record 的第二分句录到说完即可，超出 1.05 秒时切镜随录音后移，仍完整保留近景。

`--resale --reply` 对照 --lift，仅给已知归档的“给”加 3 dB、“谢了”加 9 dB。保留原声高和停顿。换成自录时沿用 --lift 的录音表和按演员校准，不套用这两个增益。
