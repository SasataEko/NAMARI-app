# NAMARI 语音音高原型（仅本地实验）

> 当前入口已改为「かりきゅらむ」的 VOICEVOX 静态整词底音 + PSOLA。当前实现及实测结果见 [voicevox-accent-feasibility.md](./voicevox-accent-feasibility.md)。以下保留早期浏览器朗读方案和 Praat 数据格式说明，浏览器分拍朗读已不作为当前入口的播放方式。

入口：[本地 Mode 3](http://127.0.0.1:5181/NAMARI-app/?view=mode3) →「音声つきアクセント実験／からだ」。也可从开发者模式进入。

目前没有发布、提交 Firebase 或写入游玩记录。原有两个视觉实验、正式关卡、教程、判定和数据结构保持原样。

**当前音源方案：浏览器日语朗读。**按用户明确选择，`playbackMethod: "browser-speech-mora"` 使用 Web Speech API，每拍排入一个日语 SpeechSynthesisUtterance，依据字形高度设置该拍的 pitch。原录音只供「お手本」回放和参考曲线分析。新增单词不需要中性底音 WAV，只需提供目标录音、拍名及参考分析。`sourceAudioPath/sourceMoras` 是未启用的备用 PSOLA 参数，浏览器朗读不使用它们。

**方案变更记录：**经用户允许，Sound 保存了一个中性日语声音，但随后朗读片段生成被阻止，没有提供原因，也没有获得 WAV。随后用户明确要求使用浏览器自带日语朗读，才接入当前 Web Speech 方案。页面不再等待 Sound 生成文件。

**能力边界：**浏览器 pitch 是 0–2 的引擎控制值，不是精确的频率倍率。本原型把半音操作值按 `2^(value/12)` 映射到 0.5–2，但不能据此声称实际语音发生了同样半音变化。不同设备的引擎可能忽略或限制 pitch。每拍单独朗读可能带来间隙、语调重置，不能保证平滑衔接、固定时长或初始声音绝对平坦。这是交互听感测试方案，未满足精确声学重合成的全部要求。

## 临时音频的存放与清理

拖拽只修改内存中的控制值，点击播放才创建临时朗读队列；没有生成 WAV、调用 Sound 或写入 Firebase、IndexedDB、localStorage。优先选择设备内的日语声音；如果选择标为“在线”的声音，系统／浏览器语音引擎可能向自己的服务发送所朗读的文字。项目不上传原始录音。

进入另一页面、退出实验或按下一步时：取消朗读队列、移除声音列表监听、清空 utterance 引用，停止参考录音，终止分析 Worker，取消尚未完成的 fetch，关闭 AudioContext，并清空音频引用。内存随后由浏览器回收。项目不控制操作系统语音引擎自身的缓存。固定的参考录音素材和已授权保存的声音不会随玩家退出删除。

## 已实现

- 复用 `public/assets/audio/tutorial-karada.wav` 作为参考，玩家回放由浏览器日语声音朗读。
- か・ら・だ可以用鼠标或触屏上下拖拽，或聚焦后用上下方向键调整。范围 ±12 半音，步长 0.25 半音，初始三个节点全部为 0。
- 曲线、背景和字形位置即时更新；播放时使用当前控制值，没有等待服务端生成的步骤。
- 「お手本の音声」播放原录音；「あなたが再現した音声」逐拍朗读，可反复比较。提供日语声音选择、重新检测和朗读中的拍高亮；没有日语声音时明确提示，不使用英语声音冒充。
- 结果页只有玩家曲线、再现度、两种回放、继续调整和下一步；不公开参考曲线。下一步返回实验选择（目前只有一个语音关卡）。
- 原型界面有中日文显示文本。

## 技术选择

现有项目只有 HTML Audio 回放及反馈音，没有语音音高变换模块。普通 AudioBufferSource.playbackRate 会同时影响时长，不能直接满足要求。

调查了 [SoundTouchJS](https://github.com/cutterbl/SoundTouchJS)、[Praat overlap-add](https://praat.org/manual/overlap-add.html) 与 [Manipulation](https://praat.org/manual/Manipulation.html)，曾验证独立 PSOLA 模块；该备用模块保持输入样本数，在当前浏览器朗读路径不使用。当前采用 [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis)、[getVoices](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/getVoices) 和 [pitch](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisUtterance/pitch)。此 API 不返回可供 Web Audio 处理的 PCM 音频缓冲，无法直接把整句朗读拿来做精确逐拍 PSOLA。

相关的语音研究操作实例：[Tone superimposition technique in Speech Sciences: a tutorial (2024)](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2024.1439014/full)。

## 数据及 Praat 准备

替换文件：`public/content/pitch-prototype-karada.json`。新增 public 文件后需重启 Vite；编辑已有文件后刷新页面即可。

现在的分段是临时手工示例；F0 由浏览器估计，**未经 Praat 核对**。音频本身是真实录音。特别是末尾音节的周期检测可能存在倍频／半频误差，不可把当前分数用于论文的客观声学结论。

准备下列资料即可扩展或替换：

1. **同一份目标录音 WAV**，不要改变裁切起点、速度或时长；不需要额外准备玩家朗读用 WAV。
2. **TextGrid**：一个名为 mora 的 interval tier，每一拍一段，标签如「か」「り」「きゅ」「ら」「む」；拗音合为一拍。时刻以 WAV 起点为 0 秒。
3. **完整 F0 帧表**：建议每 0.01 秒一个测量点，单位 Hz。包含无声帧，不要仅导出有声的 PitchTier 点，否则无法区分间断区间。先在 Praat 中检查 Pitch 的倍频、半频及无声判定，再导出时间和 frequency。
4. 每拍的**可靠有声帧 F0 中位数**，作为代表值；可靠帧不足时为 null，`reliable:false`。不要填 0 Hz。
5. **不可靠区间**的起止秒数和原因，如无声、喉化或跟踪失败。

可以把原始 WAV、TextGrid 和 F0 CSV 交给我转换。建议 CSV 列名：

```csv
time,f0Hz,reliable
```

每行填写实际测量值；未定义 F0 的单元格留空，reliable 填 false。导入 JSON 后空值为 null，不能写 NaN 或字符串“undefined”。

完整 JSON 格式如下。这里的尖括号是说明占位符，需要用真实数字替换，不能直接保存使用；不是录音分析结果：

```text
{
  "schemaVersion": 1,
  "id": "pitch-prototype-word",
  "word": "<单词>",
  "audioPath": "assets/audio/<WAV 文件名>",
  "playbackMethod": "browser-speech-mora",
  "analysisStatus": "praat-reviewed",
  "segmentationStatus": "praat-textgrid",
  "moras": [
    {"label":"<拍名>","start":<开始秒数>,"end":<结束秒数>,"f0Hz":<可靠F0中位数或null>,"reliable":true}
  ],
  "pitchFrames": [
    {"time":<实际秒数>,"f0Hz":<实际Hz或null>,"reliable":true}
  ],
  "unreliableIntervals": [
    {"start":<开始秒数>,"end":<结束秒数>,"reason":"<原因>"}
  ],
  "scoring": {
    "toleranceSemitones":0.5,
    "errorScaleSemitones":5,
    "directionThreshold":0.75,
    "relationWeight":0.6,
    "directionWeight":0.2,
    "amplitudeWeight":0.2
  }
}
```

`praat-reviewed` 模式严格使用每拍提供的 F0，包括 null；不会为缺失的参考值强行补出答案。若提供 pitchFrames，重合成也使用这些已检查的周期数据。否则合成仍依赖浏览器跟踪，质量会受其误差影响。帧必须按时刻递增，间隔不超过 25ms；推荐 10ms。超过整段录音时长、负时间、重叠拍段及异常 Hz 会被拒绝。

## 相似度定义

F0 转换为 `12*log2(F0/baseHz)`，baseHz 是各拍可靠代表值的中位数。比较时再减去各自有效拍的平均半音值，抵消整体音域的平移。

损失 = 60% 相对音高差 + 20% 相邻拍方向差 + 20% 相邻拍变化幅度差；结果为 `round(100*(1-loss))`，限制在 0–100。默认 0.5 半音内的幅度误差不罚分；超出部分按 5 半音归一化截断。方向比较以 0.75 半音为“基本平坦”的门槛。所有系数均在 JSON scoring 中修改。

F0 为 null 的拍、reliable:false 的拍及不可靠区间不强制计分；相邻关系不会跨过缺失拍。有效拍少于两个显示“—”，而非伪造分数。单独整体升高／降低不扣分，强调相对关系。分数评价的是玩家的配置曲线，**不是重新测量合成声音后的声学拟合误差，也不是发音能力或客观正确率**。

## 实际验证与限制

- 当前浏览器实际检测到 Microsoft Ayumi、Haruka、Ichiro、Sayaka 四种本机日语声音；点击朗读后启动并回到空闲状态，没有触发错误。未完成主观试听评价，不能保证分拍衔接自然。手机实体设备的声音列表可能不同。
- `tests/browserMoraSpeech.test.js` 验证逐拍文本、独立 pitch 参数、退出取消、监听移除、旧回调失效、缺少日语声音的处理；12 项相关测试通过。
- 以下 3 项是备用 PSOLA 模块的声学检查，不是 Web Speech 输出验证：
- 自动测试使用现有真实 WAV，原长约 0.86865 秒；输出样本数与时长完全相同，源数组保持不变，起始无声段逐样本一致。
- 48kHz、约 0.87 秒的语音，本机纯 DSP 重合成约 10–20ms；浏览器还包含 Worker 通信与缓冲区建立，不能当作所有手机的速度保证。
- 整体设为 -4 / +4 半音后重新检测，三拍均观察到上升方向；各拍目标参数可独立设置，并验证了连续插值。
- 桌面浏览器实际播放按钮启动了原音及合成音源；鼠标拖拽、重置、结果和返回调整均已操作检查。390×844 布局检查没有页面滚动，Pointer Events + pointer capture / touch-action:none 用于触屏；尚未在实体手机完成音频及多指干扰测试。
- 本次工具不支持音频输入，**没有完成主观试听音质评价**。自动检测只能证明音高发生变化，不能证明听感自然或足够用于正式比较。请先用耳机听原音、平坦状态及分别上下移动单个字后的语音。
- 浏览器 TTS 不支持直接导出、测量或精确固定输出音频时长。促音、长音、拨音及孤立拗音的发音需逐词试听；必要时通过每拍可选的 `speechText` 纠正朗读文字，仍不能保证连读效果。若正式评价需要精确音高及连续语音，当前方案不足。
- 当前无上传、无数据库结构变更、无正式关卡改动，也未推送。

代码：`src/pitchAudioLab.js`（界面）、`src/audio/browserMoraSpeech.js`（当前浏览器朗读）、`src/audio/pitchPrototype.js`（参考跟踪／评分／备用 PSOLA）、`src/audio/pitchPrototype.worker.js`（后台参考分析）。
