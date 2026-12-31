# agentic-animation

[独立接手与本机作品 / Handoff and local screenings](HANDOFF.md)

[English](README.md) | **简体中文** | [项目看板](dashboard.html) | [重建 K 版四片](evidence/tickets/SCREENING-D.md#在本机从空目录重建) | [恢复本地素材（维护者）](docs/9_REPOSITORY_MAINTENANCE.md#recovering-the-k-working-set)

**本地首看**　用浏览器打开仓库旁的 `../agentic-animation-evidence/screening-k.html`，四支约 54 秒。先看片再读下文。可携带同目录的 `screening-k-offline.zip`，解压后也能直接播放 MP4。公开仓库不含这个证据目录。

![agentic-animation](assets/logo.svg)

一个由智能代理操作的工具链：把写好的故事变成带旁白的、确定性的 2D 动画 MP4。

目标是让 AI 制作 **B 站商业水准的沙雕动画**：剧情有吸引力，表演、夸张、声音与剪辑一起让观众愿意看下去。现有演示已证明部分技术基础，还没有达到这个观看质量目标。[当前进度](AGENTS.md)与[原创喜剧试作记录](docs/0_ROADMAP.md)。

**画面里的每一个动作都是代码——分层木偶骨架、类型化的表演调用和关键帧，最后交给 Remotion 渲染——动作由随机种子驱动、可以重放，全程不碰生成式视频。** 跨会话的渲染逐帧一致性仍有待解决。生成式静态图只允许用来做资产；动作从不交给模型。故事源、图像生成、TTS、口型同步、音乐和渲染器都是可替换的适配器，在 `anim.config.json` 里选；设置 `ANIM_CORPUS_ROOT` 可以额外启用印度神话语料库。

## 效果展示

下面都是仓库里真实存在的成片，可直接在 GitHub 上播放：

<video controls preload="metadata" width="640" src="https://media.githubusercontent.com/media/ZisIsNotZis/agentic-animation/main/episodes/ai-work-adventure/dist/ai-work-adventure.mp4"></video>
[观看《AI 打工奇遇记》](https://media.githubusercontent.com/media/ZisIsNotZis/agentic-animation/main/episodes/ai-work-adventure/dist/ai-work-adventure.mp4)

<video controls preload="metadata" width="640" src="https://media.githubusercontent.com/media/ZisIsNotZis/agentic-animation/main/episodes/bailan-system/dist/bailan-system.mp4"></video>
[观看 Bailan System](https://media.githubusercontent.com/media/ZisIsNotZis/agentic-animation/main/episodes/bailan-system/dist/bailan-system.mp4)

<video controls preload="metadata" width="640" src="https://media.githubusercontent.com/media/ZisIsNotZis/agentic-animation/main/episodes/liu-secret/dist/liu-secret.mp4"></video>
[观看 Liu Secret](https://media.githubusercontent.com/media/ZisIsNotZis/agentic-animation/main/episodes/liu-secret/dist/liu-secret.mp4)

引擎实际画出来的角色和场景，出自那份临时版选角评审（见 [`evidence/media/`](evidence/media/README.md)）：

![athlete_a、gymnast_b 两个角色与羽毛球馆场景，按渲染尺寸呈现](evidence/media/cast-review-2026-10-23/cast-sheet.png)

## 快速开始

需要 Node 20+、npm、`ffmpeg` 和一个 POSIX shell。ComfyUI、Kokoro、Rhubarb 都是可选的，`anim doctor` 会报告它们的状态，但 smoke 流程不需要——它用的是仓库里自带的 `_placeholder` 木偶。

```sh
git submodule update --init # 文档检查需要固定版本的技能
npm ci                      # 整个 workspace 装一次就够
bash tools/setup.sh         # 校验工具链，装 uv、取 rhubarb，并列出可选服务
npm run typecheck           # 跨包 tsc --noEmit
npm test                    # 自足的单元测试（core + studio + stage lock）
npm run anim -- doctor      # 可执行的预检：系统 + 每个适配器
npm run smoke               # 在 /tmp 的隔离工程里跑规范 YAML 的 check + make
```

`npm run smoke` 会在 `/tmp` 里造一个最小的规范 `episode.yml`，跑 `check` 和 `make`，并断言生成的 performance 与音频清单；它不会碰仓库里的任何 episode。预检中的 FAIL 需要处理，WARN 请按本集需要的适配器核对。自写剧本无需外部故事库。第一次出片可以先拍一段无对白的倒茶镜头，预览只放前五秒，完整结尾请看 tea.mp4。准备脚本会在临时工程内补齐缺失的音效。制作只用 CPU，不需要语音账号。有本地录音后可以试[有声喜剧](episodes/comedy-checkin/README.md)。

```sh
export ANIM_RENDER_DEVICE=cpu
draft="$(mktemp -d)/film"
(
set -e
node tools/tea-study/prepare.mjs "$draft"
for step in check make preview render-yaml
do
  npm run anim -- --cwd "$draft" "$step" episodes/tea/episode.yml
done
printf '%s\n' "$draft/episodes/tea/dist/tea.mp4"
)
```

想看同一角色跨场景表演，可以试[《全场免费》](tools/club-study/README.md)。一份剧本串起羽球、单杠和倒茶。

### 用自己的录音拍一集

没有旧录音也可以直接用喜剧样片的角色、场景和剧本。[师父的原则](tools/comedy-study/cast/README.md)需要八段录音，[柜台片](tools/comedy-study/resale/README.md)的 K 版需要四段，旧版需要三段。

在新建的剧集目录里放一份 `episode.yml`。下面以 `episodes/my-story` 为例，先查看录音清单，再按清单中的相对路径放入单声道 WAV。

```sh
episode=episodes/my-story/episode.yml
npm run anim -- check "$episode" --recording-sheet
```

导入只有 `audio/` 的旧工程时，请先用原剧本构建并试听，保留 `audio/yaml-audio.json`。改词、换人、换音色或调语速后，如果提示 `stale`，请恢复匹配的剧本和设置，或按录音清单在 `voice/` 提供整套新录音。首次导入无法从文件名判断录音内容。

只要剧集下有 `voice/` 目录，dir 就要求清单里的录音齐全。替换录音后重新执行即可。缺失、无法解码或静音的录音会在改写音频前逐条列出角色和台词。不同角色或台词使用完全相同的录音文件时会提醒，请核对是否误复制。保留上次构建的音频清单时，改词或换角色后沿用同名同内容的录音会收到提醒。移走 voice/ 后，未更换的归档 WAV 也会沿用这条提醒。恢复 voice/ 并换上新录音后重新构建。仍需试听核对台词。既有锁定音色的示范片请复制剧本到新目录再配音。

```sh
(
set -e
export ANIM_RENDER_DEVICE=cpu RHUBARB_PATH="$PWD/vendor/rhubarb/rhubarb"
for step in make preview render-yaml
do
  npm run anim -- "$step" "$episode" --provider dir --voice-speed 1
done
)
```

`npm run anim -- --help` 会打印完整命令树。环境没问题时 `anim doctor` 全绿；在你自行安装之前，它会把 ComfyUI 和 Kokoro 标成 **未就绪**（`tools/setup-comfyui.sh`、`tools/setup-kokoro.sh`）。

## 现在能做什么

- **`episode.yml` 全链路打通。** 每集一份由代理编写的脚本；`check`、`make`、`preview`、`render-yaml` 就是全部公开接口。
- **类型化的内联调用。** 过程调用就放在台词里的同步点上——它会从语音音频和字幕里被切掉，所以表演和对白不会跑偏。
- **带物理的运动模型。** 骨架、可达范围、道具几何、支撑面和全身提案都在明确的不变量下求解；道具只会在几何允许的地方被拿、被击打或被放下。
- **双手持有道具。** 主手负责放置、递出和击打，副手负责绑定、携带、插槽和收回。
- **镜头也是一个调用。** `camera.follow(target, {sec, zoom})` 输出逐帧关键帧，并夹在舞台范围内。
- **确定性是契约。** 带种子的 PRNG、每个验收产物都绑内容哈希，外加一个 180 秒基准作为回归检查。
- **可替换的适配器。** `tts-edge`、`tts-kokoro`、`tts-espeak`、`tts-say`、`tts-dir`、`lipsync-rhubarb`、`imagegen-comfyui`、`music-raga`、`corpus-hindu-timeline`、`renderer-remotion`。
- **按类别装插件的资产库。** `library/<category>/plugin.js` 拥有这一类的语义，`library/<category>/<name>/` 放单个不可变资产；身份就是路径（`action.slam`、`figure/athlete_a`）。
- **给操作它的代理用的技能。** `.agents/skills/` 里是本地流程（做一集、造角色、QA 静帧、音频 QA、镜头调度、生产管线）；`tools/skill-audit.mjs` 负责审计。

## 架构

一份作者输入，一份编译产物，一个渲染器；下游不会再去读故事。

```text
episode.yml -> 校验后的源码 -> 插件发现 + 实测音频时序
  -> performance IR -> Remotion 帧 -> QA -> MP4
```

```text
packages/
  core/        schema（zod + 导出的 JSON Schema）、适配器接口、配置加载、
               产物存储、带种子 PRNG、运动模型、调用、插件
  cli/         `anim` CLI：check、make、preview、render-yaml、doctor、char
  adapters/    一个能力一个包：tts、lipsync、imagegen、music、corpus、renderer
  studio/      Remotion 工程：木偶运行时、构图、占位演员
library/       类别插件与不可变资产（figure、set、prop、voice……）
episodes/      每集一个工作区：episode.yml、素材源、交付 MP4
py/            uv 管理的 Python 边车（Kokoro TTS、部件切分）
tools/         安装、doctor、重任务锁、QA 与测量脚本
docs/          真相来源：问题、目标、需求、契约、管线
```

`packages/core` 是契约，`packages/cli` 是唯一入口，`packages/studio` 只消费编译后的 performance IR。坐标、骨架机制、过程配方和默认时长归资产与编译器契约管，永远不写进 episode 脚本；旧的 authoring 写法直接拒绝，而不是帮你翻译。

文档优先级归 [`docs/INDEX.md`](docs/INDEX.md)：层级越低越靠近目的，冲突时以它为准；[`docs/6_ARCHITECTURE.md`](docs/6_ARCHITECTURE.md) 是总设计，[`docs/9_PIPELINE.md`](docs/9_PIPELINE.md) 是操作顺序。

## 开发

```sh
npm run typecheck           # tsc --noEmit
npm test                    # 文档 lint + core、studio、stage-lock 单元测试
npm run test:all            # 再加上 packages/adapters/* 下的测试
npm run docs:lint           # 文档结构与来源分区检查
npm run schemas             # 从 zod schema 重新生成 docs/schemas/*.json
npm run validate:episode-yaml -- episodes/<slug>/episode.yml
node tools/prop-track.mjs episodes/a-badminton/performance.json shuttle 2.8 3.7
```

这里没有 CI：闸门就是改完树的这台机器上跑一遍 `npm run typecheck && npm test && npm run smoke`。动资产或契约，就要在同一个改动里更新拥有它的那份文档。

## 参与贡献

可复现的 bug 和设计问题走 Issue；改变了公开行为的 PR 要同步更新 `docs/` 里对应的文档，并带上针对性的测试或实测证据。见 [CONTRIBUTING.md](CONTRIBUTING.md) 和 [`docs/9_REPOSITORY_MAINTENANCE.md`](docs/9_REPOSITORY_MAINTENANCE.md)。

## 路线图

[AGENTS.md](AGENTS.md) 维护当前优先级，[路线图](docs/0_ROADMAP.md) 记录分项验收和技术待办。早期引擎与美术里程碑证明了限定范围内的技术能力，不代表喜剧吸引力或商业质量已经成立。[原创喜剧试作](episodes/comedy-checkin/README.md) 通过现有引擎组合剧本、表演和直接切镜；美术在隔离草稿库里试验，技术审查与审美判断分别记录。

诚实的边界：仓库里的 episode 是演示，不是产品，也不是成片；DSL、schema 和 IR 都还会破坏性变化；跨会话的渲染不确定性仍未关票。完整记录在 [`docs/0_ROADMAP.md`](docs/0_ROADMAP.md)。

## 许可

GNU Affero 通用公共许可证第 3 版（仅此版）——见 [LICENSE](LICENSE)。
