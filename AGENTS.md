# agentic-animation · 接管入口

新会话、压缩恢复、换 Agent 或 Harness 时重读本文件，核对用户最新要求、工作树、实物和活动进程。无需历史对话或 Goal Mode。项目负责人随决策、状态、风险和下一步变化改写相应段落，删掉失效内容。这里唯一维护当前全局判断和执行顺序。细节只在所属文档维护，证据只存一份。

## 终点

交付可反复制作 B 站商业水准中文沙雕动画的本地工具和原创成片。观众原速能看懂动机，反转时觉得好笑，愿意接着看。换故事、角色、场景、录音仍能做到。引擎、研究和看板服务于此。

- 整片优先。铺垫自然，意外回看合理，表情、动作、对白、音效和切镜共同送出包袱。题材不同也有独立观看价值。保护已有笑点。不能靠解释、暂停或回放补救。
- 交付有声师徒、柜台、串联羽球对打/单杠/倒茶的喜剧和迁移样片。运动规则、尺度、投影、受力、旁人反应可信。拍面击球、绕杠轴转、持物不穿手不似洒出、茶流与杯中变化一致。允许服务笑点的夸张。
- 手机和桌面原速实看实听。人物音色语气分明，关键语句可辨，口型/声音/动作/字幕同步，主次清晰。非核心够用即可，全片不能有明显短板、严重退化或破坏沉浸的瑕疵。
- 真人无提示先自由复述，再问笑点、时刻、追看意愿。记录版本、设备、播放条件、首看/回看及反例。综合真人、独立审查、同节拍对照与技术证据。单人喜欢、模型复述、丢帧数或绿测均不能判定达标。人工裁决归用户。用户没空时自行判断、继续可做的工作，不催、不代签。
- 在新目录从单一 episode.yml 制作，复用 library/ 版本资产、代码驱动动作、Remotion 渲染编译后的表演清单。唯一正式路径 check → make → preview → render-yaml。须可换录音、改稿、定位失败、恢复重做。禁旁路、并行 DSL、手修成片依赖。留存原作、授权、版本关系和可核查证据。

## 现在 · 整片验收未通过

已有完整 CPU 制作路径和四片候选。最近交付基线 595 项测试、类型检查、标准冒烟、差异检查通过。WSL 高并发读盘报内存不足时，使用 taskset 将 npm test 限在 3 个可用 CPU 上，不删测试。累计多版试剪和数百万 token。停止把零散微调、重复抽帧或扩建周边工具当成主要进展。旧技术里程碑和演示不等于商业成片。

- 首看用仓库旁 ../agentic-animation-evidence/screening-k.html，四支约 54 秒。同目录 screening-k-offline.zip 是 K 的本地快照，含同一 HTML 与四个原始 MP4，已解压核验。源码分支 feature/cpu-animation-workflow 与 main 分开。原声、成片和历史证据保存在 GitHub 草稿 k-recovery，克隆后按[恢复指南](docs/9_REPOSITORY_MAINTENANCE.md#recovering-the-k-working-set)下载。不要发布草稿。建议点 Web Audio，原生播放在笑脸切入附近有[丢帧记录](evidence/tickets/PLAYBACK-CLOCK.md)。先看再打开同目录 dashboard.html（含剧透）。A–J 均保留，J 供不同观众对照。只有 [A 的一份真人记录](evidence/tickets/SCREENING-A-RESPONSE.md)，含回看。新版无真人结论。新记录查用户提供的位置，既有位置为 Windows 用户的 Documents/Downloads/看片记录*.txt。恢复时该 Downloads 路径不可见。以文件和逐片摘要去重，不轮询。
- 师徒保留“教为师一下”的轻声请求，旧版有人微笑。柜台 A 未看懂，I 的 --lift 连续还杯、店员送高门槛券，仍有归属风险。--reply 仅提亮两句，独立听审未取得。[--foley](evidence/tickets/RESALE-IMPACT.md) 保留对白，重做落杯、递券声，供同节拍对照。账房 --register 交代名册和角色，首句归属与弟子扣俸动机仍需实听判断。
- 球馆 A 看懂收费却没笑，且运动遭质疑。I 的 --cork 已换持拍、落地声、斜看杠轴、观众反应、憋气流泪。速度线、双标记及发球近景均未稳定改善复述。保留原机位。抽帧难追球不等于原速必然误读。
- 球馆保留“已暂停 → 暂停费”。--takeaway 多一层推理。主审偏向 --savor 先闻两次再笑，代价是气泡只留 13 帧。J 已整合 --reply 与 --savor。见[结尾对照](evidence/tickets/CLUB-ENDING.md)。停止逐字换梗、重复静帧投票和无依据地增设放映版。账房 --brush 用朱笔特写交代动笔并明确责任人和超期时长，独立无声读者仍误认批阅人。--nap 让长老伏案打盹。独立分段读者先疑长老拖延，未猜扣俸，结尾读懂反噬。K 仅换账房为 --nap，与 J 分人看。原速 1.1 秒开场可读性未证实。指定模型仅接收图文，不能独立听审。已核对中英文复建入口。迁移原声包后空目录重建 J，四份剧本与 16 个音频文件逐字节一致。下一步按 K 首看自由复述和独立听审定位说话人、收费因果、扣俸动机及实际笑点，先分辨听不清与听懂仍不笑。缺真实反应时保留候选，不代签。

## 恢复与验证

- [文档地图](docs/INDEX.md) → [问题](docs/1_PROBLEM.md)、[目标依据](docs/2_GOAL.md)、[要求](docs/3_REQUIREMENT.md)、[使用](docs/4_USECASE.md)。[路线图](docs/0_ROADMAP.md)保留用户原裁决、分项验收、技术依赖与未结事项，按需查，不按历史包顺序重跑。过程技能在 .agents/skills/，跨子系统先读 .agents/skills/agentic-animation/SKILL.md。第三方技能只读，长期 Agent 经验归 .agents/knowledge/。
- [放映与版本](evidence/tickets/SCREENING-D.md)、[参考片观察](evidence/tickets/LOCAL-REFERENCES.md)、[师徒](evidence/tickets/COMEDY-SPEECH.md)、[柜台](evidence/tickets/COUNTER-SPEAKER.md)、[球馆](evidence/tickets/CLUB-ENDING.md)、[账房](evidence/tickets/PAYROLL.md)、[自录](evidence/tickets/LOCAL-RECORDINGS.md)。ref/ 为用户参考，学习表达原则，勿复制作品、角色、音乐或未授权素材。
- 从仓库根运行。先查 Node 依赖、FFmpeg 含 rubberband、ffprobe、Rhubarb、Chromium 和中文字体。Linux 可设 ANIM_RENDER_DEVICE=cpu，RHUBARB_PATH 指向仓库 vendor/rhubarb/rhubarb，ANIM_BROWSER 指向可执行 Chromium。临时文件放 /tmp 或原生 Linux 临时目录，跨会话不可依赖。
- 四片重建用 `node tools/prepare-screening-d.mjs --edition-k "$root"`，root 是仓库外尚不存在的路径。需相邻证据目录 c706bc2b6572f2e7 原声包及原始 episodes/m7-transfer/dist/m7-transfer.mp4。缺失先查摘要和原件，勿覆盖。组装报错修复后重试原路径。成功后保留项目，只重做受影响步骤。
- 对 comedy-voices、resale、club、payroll 各用 `npm run anim -- --cwd "$root/$name" "$step" "episodes/$name/episode.yml"`。step 按上述四步。首次制作、换稿录音见 [中文入口](README.zh-CN.md) 和 [管线](docs/9_PIPELINE.md)。按清单、解码音频和画面比较复现性，编码字节可能不同。
- dashboard.html 是静态源，证据更新后跑 `node tools/offline-board.mjs` 打包，断网验证观看、对照与导出。面向人说明价值、原理、实物、投入、风险、未解和下一步。只呈现摘要，状态随本文件更新，禁凭据与私密原文。

## 执行边界

- 用户最新要求优先。负责人自主推进，保留工作树改动、历史、远端、许可证和既有作品。仅本地 CPU 渲染。无逐项授权不得启用本地 GPU（含训练/推理/编码）、付费、发布、向外发送、替换生产资产、破坏性清理、大规模生成或广泛改变契约。不把大训练挪到 CPU。
- 项目模型只走 用户指定的两个地址（从 ANIM_MODEL_ENDPOINTS 注入），同一服务器。沿用 tools/model_review.py，Bearer 从 ANIM_MODEL_TOKEN 注入，不入库、不打印。小时级超时，暂时故障自动切换、限幅指数退避加抖动、持续重试。永久错误及时修正。异步持久化、去重、断点续跑。子代理只用 Luna，独立任务明确边界，主 Agent 复核整合。
- 先看全部相关结果和反例，聚焦最影响整片的原因。简单问题直接解。复杂问题比较实质不同的路线，低成本辨别关键假设，集中解决已知高价值问题，检查数据采集和冒烟后完整验证。已有可信结果复用。真实持续监督任务每 30 分钟集中复核，保留进度。等待活任务时无独立高价值工作就阻塞等待。
- 修改行为先读 docs/INDEX.md 和所属文档，先改契约，再写失败测试和实现。docs/<level>_<NAME>.md 内低层优先，H1 依 EXPLICIT、CONFIRMED、INFERRED 分区。每项事实一个归属。证据、日期、散列归 evidence/。负责人维护正式文档，普通 Markdown 不超过 200 行。临时任务归 .scratch/，过渡信息归 docs/0_STAGING.md，整合后清掉。历史入口标废弃。
- 交付前跑 npm run typecheck、npm test（含 docs:lint）、npm run smoke、git diff --check。人工查看代表帧与完整音画，核对真实使用和独立复核。失败、未跑、模拟结果、未知分开报告。勿提交生成音视频、截图、缓存、生成清单或临时文件。
- 每轮按最终价值重判。核心未达标且有可行路径就继续，路线耗尽换有依据的路线。必要支撑充分即止。整体达标、剩余收益低就交付结束。确实缺不可替代外部条件时说明具体缺口、已试路径和仍可做的事。充分证明范围内不可行才与用户商量改变前提。Goal Mode 仅可选执行开关，不存项目记忆。
