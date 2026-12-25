# 两个指定录音／角色的 Accent 本地实验

用户确认的对应关系：

| 关卡 | 原始目标录音 | 再现底音 |
|---|---|---|
| 女声 | Mode1 アクセント篇第三问「きんめだる」 | VOICEVOX:波音リツ，ノーマル，speaker 9 |
| 男声 | Mode1 アクセント篇第四问「けいはつかつどう」 | VOICEVOX:玄野武宏，ノーマル，speaker 11 |

入口：[本地 Mode 3](http://127.0.0.1:5181/NAMARI-app/?view=mode3)。菜单分别显示「女性の録音」「男性の録音」，同时列出词语和再现角色；原先的两个视觉实验保留。原来「かりきゅらむ／四国めたん」的静态文件作为技术验证素材保留，不再占用当前音声实验菜单。

两份原始目标录音直接引用现有关卡音频，未覆盖、转码或更改其内容；录音者性别来源于研究者的明确确认，未通过声音推断。

## 音源和处理

- 各自只生成一份完整 VOICEVOX 底音，`intonationScale=0`、`speedScale=1`、24kHz、单声道。
- 女声底音 0.800 秒，男声底音 1.066667 秒；各自三个 PSOLA 预览保持同样样本数。
- 为避免简化 JS 跟踪器对低男声的遗漏，新增离线 Praat 分析：Parselmouth 0.4.7，自相关 F0（10ms 步长、60–500Hz）及 cross-correlation 声门周期。
- 浏览器使用预生成的实测 F0 和周期位置进行完整音频 PSOLA，不在运行时安装或调用 Praat、VOICEVOX，也不重新调用语音合成服务。
- 女声平坦预览各拍约 274Hz；男声平坦预览可靠有声拍约 139–140Hz。音域按各自底音归一化，没有把女声频率硬套到男声。
- 男声的第一个「つ」在引擎中清化（vowel U、pitch 参数为 0），F0 标为 null，保留该区间原音，不编造音高。
- 「どう」在引擎音素表示中是「ドオ」。时间数据保留 `sourceLabel:お`，页面遵循现有关卡显示「ど・う」，没有改变音频或把长音拆错。

## 本地素材

配置：

- `public/content/pitch-prototype-ritsu-kinmedaru.json`
- `public/content/pitch-prototype-kurono-keihatsukatsudou.json`

每个配置都有独立的 base WAV、AudioQuery、时间/F0/周期 JSON、三个试听 WAV 和 metrics，位于 `public/assets/audio/voicevox-accent-lab/`。

`src/data/pitchLabLevels.js` 只登记上述两个实验入口；`mountPitchAudioLab` 接收独立 configPath，切关时关闭旧 AudioContext、Worker 和临时预览。目标录音／音源角色在页面分别标明，并支持中日文。

## 检查与保留限制

- 两份目标路径、原始 recordingId、研究者确认的性别及指定 speaker 通过测试核对。
- 两关均实际打开，参考与预览播放器可启动，三个预设可重算，结果页及返回菜单正常。
- 本机浏览器本轮重算约 16.7–17.0ms；这是桌面设备实测，不是实体手机基准。
- 390×844 的男声八拍预览无横向、纵向滚动；菜单两关入口均可见。
- 主观听感仍由使用者试听确认；没有宣称机械感、音色失真已全部消除。
- Praat 目前校验的是**合成底音**，并非完成了原始口音录音的人工参考分析。目标录音的逐拍时间仍为明确标记的临时等分，分数继续只用于原型，不作为正式研究判定。
- 正式关卡、原教程、Firebase 和研究数据未改动；未推送或部署。

## 单词准备脚本

`scripts/prepare-voicevox-accent-prototype.mjs` 仍是一次处理一个明确词语的本地脚本，不会扫描并批量生成正式关卡。

可指定 `--speaker`、`--word`、`--stem`、`--target-gender`；优先从现有 Mode1 关卡中选择同词原录音。也支持显式 `--target` / `--recording-id`。使用 `--praat-python` 与 `--praat-deps` 时，调用 `scripts/analyse-voicevox-praat.py` 生成真实波形的分析数据。这些依赖只用于制作者电脑；不进入浏览器部署包。
