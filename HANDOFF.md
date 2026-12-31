# 独立接手

先读 [AGENTS.md](AGENTS.md)。项目已暂停，由独立 Pi 或 Codex 接管。没有待接管的运行任务。不要把原片首看签收当作小模型独立创作达标。

## 看作品

当前源码在 `feature/cpu-animation-workflow`。本机在项目根目录保留 `agentic-animation-evidence/`，该目录已由 Git 忽略。打开其中的 `dashboard.html` 可离线观看。先看 `6a4bcab414665b72/quota.mp4`（《还差四块》），再看 `da016906e997678f/fare.mp4`（《别把船钱吵醒了》）。两版目录中均有原始分句录音和 SHA256SUMS，进入对应目录运行 `sha256sum -c SHA256SUMS`。保留原件。公开克隆不包含这些媒体、私人材料或试验缓存。

## 核对环境

从仓库根执行。安装与最小示例见 [中文说明](README.zh-CN.md)。安装前核对 Node 版本和本机已有依赖。原环境为 Node 24、FFmpeg、Rhubarb 与中文字体。不要在已有工程内覆盖录音。

```sh
git status -sb
node -v
npm run docs:lint
npm run typecheck
npm run smoke
```

新建工程与复建步骤见 [球馆](tools/quota-study/README.md)、[船钱](tools/fare-study/README.md)。先 check 和 make。WSL 渲染必须用明确无头的 chrome-headless-shell，清除 DISPLAY 与 WAYLAND_DISPLAY，确认 Remotion 传入 --headless 并禁 GPU，禁止回退有头。更换环境需重查依赖。模型配置从本机环境注入，不保存密钥。

## 断点

- [对白实验](evidence/tickets/AUTHORED-DIALOGUE.md)与[调度对照](evidence/tickets/CAUSAL-PROBE.md)给出已完成的比较。旧试验绑定人物和结尾，不能回答模型能否自己设计视觉反转。
- 最新实验在本机 `.scratch/pitch/`。两道新题，各比较单稿与多构思自选。四份 play 视频已完整解码。模型读自己成片的十六帧后另写四份 redo。只确认 redo0-0.mp4 已保存。其余制作在暂停时中断。safe0-1 只是程序改镜头的候选，不能算作模型成绩。
- 明确恢复后，先核查本机 `audit.py`、`*.final`、`*.mp4` 与录音。保留 play 和 redo 的请求与响应，勿重复采样。本机实验脚本已改为读取环境变量，原脚本仅在私有备份中保存。旧渲染脚本包含临时工程定位，先核路径，勿直接重跑。用上述 prepare 建新目录，沿用对应 YAML 与 voice，检查走位是否让观众看出谁在追谁，再判断是否值得继续。模型看片会脑补接触，必须对照画面。

迁移时一并保留本地证据目录和本项目被忽略的 `.scratch/`、`ref/`、本机录音与未发布资产。证据目录内的 local-handoff 存有私人旧记录，仅本地保留。临时渲染目录中独有的预览与断点已核验后归入 local-handoff/render-checkpoints.tar.gz。不要镜像推送私有历史。
