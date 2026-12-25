# VOICEVOX 整词底音 + PSOLA：单词可行性测试

> 当前菜单已按研究者要求改为「きんめだる／波音リツ」与「けいはつかつどう／玄野武宏」两关，见 [最新两关说明](./voicevox-two-accent-levels.md)。本页保留最初「かりきゅらむ」的技术验证记录。

入口：[本地实验](http://127.0.0.1:5181/NAMARI-app/?view=mode3) →「音声つきアクセント実験／かりきゅらむ」。未提交、推送或部署；没有改正式关卡、教程、Firebase 或研究数据。

## 当前流程

1. 制作者在本机运行 VOICEVOX Engine。
2. 单词准备脚本调用 `/audio_query`，保留原始响应；设置 `intonationScale:0`、`speedScale:1`、`pitchScale:0`、24kHz 单声道，用一次 `/synthesis` 生成完整「かりきゅらむ」。没有逐拍合成。
3. 根据 AudioQuery 子音、母音时长及前后静音建立时间轴；每个音素分别按 93.75 帧/秒作偶数舍入，处理 speedScale、pauseLength、pauseLengthScale，再累加。拗音「きゅ」为一个 mora。
4. 解析 WAV，核对总时长；从实际 PCM 检测 F0，保存每帧 F0、可靠性和每拍中位数。`queryPitchParameter` 另存为合成参数，绝不当作 Hz。
5. 玩家打开页面时，只加载静态 WAV / JSON。后台 Worker 对完整底音做 PSOLA，节点之间平滑插值；不逐拍拼接、不调用 VOICEVOX 或 SpeechSynthesis。
6. 离开实验时停止播放、终止 Worker、关闭 AudioContext、清除临时音频引用。静态底音仍作为项目素材保留。

底音署名：**VOICEVOX:四国めたん（ノーマル，speaker 2）**。本机 Engine 版本 0.26.2。

## 如何试听

- 「お手本の音声」：现有关卡的原始口音录音，保持原样。
- 「あなたが再現した音声」：当前配置的整词 PSOLA 预览。
- 「平ら」「前を高く」「後ろを高く」：应用测试配置并播放。拖拽之后也可以自行试听。
- 三种预设依次是 `[0,0,0,0,0]`、`[5,4,0,0,0]`、`[0,0,0,4,5]`，单位为相对半音操作值。

静态听感对比文件（和页面使用相同处理函数）：

- `public/assets/audio/voicevox-accent-lab/karikyuramu-base.wav`：VOICEVOX 原始整词底音。
- `karikyuramu-flat.wav`：PSOLA 平坦配置。
- `karikyuramu-front-high.wav`：前部升高。
- `karikyuramu-back-high.wav`：后部升高。

## 实际检查结果

| 项目 | 结果 |
|---|---|
| AudioQuery 预测总长 | 0.8853333333 秒 |
| WAV 实际总长 | 0.8853333333 秒，24kHz、21248 样本 |
| 时间差 | 0 样本 |
| 原始底音各拍实测 F0 | 约 333.2、347.8、340.2、334.4、330.8 Hz |
| 平坦 PSOLA 各拍实测 F0 | 约 334.7、334.2、333.9、334.0、334.2 Hz |
| 前部升高 | 前两拍约 445.0、421.5 Hz，其余约 334 Hz |
| 后部升高 | 后两拍约 422.6、442.4 Hz，前部约 334 Hz |
| 三种预览时长 | 全部保持 21248 样本，无伸缩 |
| 平坦预览有声帧半音偏差 RMS | 约 0.05 半音（本检测器估计，非 Praat 校验） |
| 浏览器重算 | 本机桌面约 5.5–8.5ms，含 Worker 往返和 AudioBuffer 建立 |
| 手机布局 | 390×844 检查中无横向或纵向滚动，拖拽与曲线更新正常 |
| 实体手机性能、主观听感 | 尚未验证，不能把桌面窄屏测试当成实体手机结果 |

`intonationScale:0` 不代表实际波形 F0 完全恒定。上面的源音检测仍有小幅变化，PSOLA 的零配置才进一步趋于平坦。

### 已发现的限制

1. **「きゅ」的母音很短。**单独增加 3 半音后，50ms／30ms 分析窗可能无法连续检测到足够高置信度的 F0；降低诊断门槛后能观察到约 391Hz 的上升，但不能把低置信度结果作为可靠声学证据。测试明确保留了这个限制，没有把缺失值补成正确答案。
2. 总时长与帧边界已核对，但各拍边界尚未经过人工听辨或 Praat TextGrid 复核。JSON 中 `humanPhoneticBoundaryReview:false`，不宣称音素边界已经人工确认。
3. PSOLA 在快速变化、大幅度移调或短母音上可能出现颤动、音色改变。当前工具无法进行主观听音评价，因此尚不能确认“无机械感、无断裂”。请重点听「きゅ」和相邻「り／ら」的过渡。
4. 原始口音录音还没有 Praat 分拍数据。目前仅将其解码时长作五等分来演示参考评分，状态明确标为 `equal-duration-placeholder-not-praat`。**相似度不能作为正式评价结果**；源底音的 VOICEVOX 时间轴与目标口音的临时分段是两份独立数据。
5. 尚未尝试修改 VOICEVOX 各 mora.pitch 的重新合成对比：先由用户试听当前三种配置，确认是否确有不满足要求的听感问题，再按要求比较第二方案。

## 核心文件

- `scripts/prepare-voicevox-accent-prototype.mjs`：只处理这个单词的离线准备脚本，不是批量工具。
- `scripts/lib/voicevoxPrototype.mjs`：AudioQuery 时间轴、WAV 读写。
- `public/content/pitch-prototype-karikyuramu.json`：独立实验配置及目标录音引用。
- `public/assets/audio/voicevox-accent-lab/karikyuramu-query.json`：原始和实际使用的 AudioQuery。
- `karikyuramu-timing.json`：五拍时间、母音起点、音高锚点、实测 F0 和无声区间。
- `karikyuramu-metrics.json`：三个样本的测量结果。
- `src/pitchAudioLab.js`、`src/audio/pitchPrototype.worker.js`、`src/audio/pitchPrototype.js`：界面及完整音频 PSOLA。
- `tests/voicevoxPrototype.test.js`：帧舍入、时长、合并拗音、三种轮廓、独立调整和数据隔离验证。

## 再生成与后续扩展

本机已安装并运行 Engine，无需额外操作。今后若出现连接失败，先打开 VOICEVOX，并在浏览器确认 `http://127.0.0.1:50021/version` 可以返回版本。无需公开端口。

在项目目录执行：

```powershell
node scripts/prepare-voicevox-accent-prototype.mjs
```

生成／覆盖的仅是这个实验的静态素材。新增 public 文件后重启本地 Vite。玩家使用时不运行这条脚本；部署静态资源后，即使玩家没有 VOICEVOX，也可以播放和编辑。

本次不批量生成。听感通过后，再把单词列表读取、批量缓存、失败报告和资源清单做成单独步骤。每个新词需要目标口音录音、拍名、经核对的目标时间/F0，以及一次性生成的底音与源时间数据；无需玩家逐次合成。

## 技术出处

- [VOICEVOX Engine HTTP API 使用说明](https://github.com/VOICEVOX/voicevox_engine#readme)：audio_query 和 synthesis。
- [引擎音素时长、语速、静音及帧舍入实现](https://github.com/VOICEVOX/voicevox_engine/blob/master/voicevox_engine/tts_pipeline/tts_engine.py)：本脚本按其 24000/256 帧率规则核对 WAV。
- [VOICEVOX 音源使用规范](https://zunko.jp/con_ongen_kiyaku.html)：四国めたん音源署名。
- [Praat overlap-add](https://praat.org/manual/overlap-add.html)：PSOLA 的方法背景。当前 JS 是简化原型，不是 Praat 等价实现。
