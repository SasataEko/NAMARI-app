# Mode1 continuous accent — public release

Release preparation: public main uses continuous accent; the research site remains pinned to its existing frozen release.

## Play and authoring
- Mode1 → アクセント篇: all 6 entries, including からだ, use the continuous quarter-semitone drag interface, smooth connections, original target playback, whole-word neutral-base PSOLA playback, reset and relative-contour similarity results.
- No numeric glyph captions, source names, engine/analysis notes or technical status labels in gameplay. Attribution is centralized in Settings.
- Developer → Mode1の問題 → アクセント → select a word → 参考音高を設定. Drag the letters or enter quarter-semitone values, optionally exclude morae, then この音高を答えとして保存. Playback/reset buttons explicitly use type=button so they cannot submit the surrounding form.
- `pitchReproduction` is independent of old `pattern`. The researcher edited and saved all six continuous reference curves on 2026-12-25. They are marked **researcher-authored / reviewed**, not measured Praat answers. `answerStatus` and `referenceOrigin` retain that distinction.
- A changed reading requires regenerating the neutral base/time data. The save path validates mora alignment. Editing the reference alone never regenerates/saves a new WAV.
- Player preview buffers exist only in memory and are disposed on exit. Source assets are immutable pre-generated WAVs.

## Bases
Six static whole-word bases; VOICEVOX:玄野武宏 (11) for けいはつかつどう and VOICEVOX:波音リツ (9) for からだ / くすり / きんめだる / とおりみち / ひなんこうどう, as specified by the researcher. No inferred gender labels for the other recordings. Original target recordings unchanged. All generated WAV timing totals agree with AudioQuery frame-rounded timing; actual source F0/pulses measured with offline Praat. Devoiced/uncertain sections are copied rather than forced to voiced pitch.

## Historical version
Settings → 旧版アクセントを体験. `public/content/mode-one-accent-legacy.json` holds six original H/L definitions and their original recordings. New author edits do not update this file. Exhibition sessions neither persist answers/drafts nor update tutorial completion or send records. The original H/L interaction, reveal and old tutorial are kept.

## Recording compatibility
New definition uses existing `scoring: none` and `interactionVersion: accent-reproduction-v1`. A finish event stores relativeSemitones, referenceSemitones, reproductionScore, scoring parameters and answerStatus, alongside existing identifiers, duration and playback metrics. Binary accuracy/error fields remain null. The first submit is retained; revisiting the result does not create another final response.

Local DEV preview deliberately does not write new gameplay records or completion state. Public production retains normal nonblocking recording. Mode1 client/server registries were regenerated with the new curves; the Firebase compatibility registry appends six new definitions while retaining all old versions. Mode2 level versions remain unchanged. SVG hashes normalize CRLF/LF so Windows/Linux do not invent different level versions. Source config/WAV/timing are included in asset integrity checks. Historical Firebase records, security rules and the frozen research deployment are unchanged. No owner-side Apps Script update is required.

## Validation
- 29 tests passed: original pitch/PSOLA tests, all six base/timing/source checks, archived H/L preservation, answer authoring roundtrip, rejected invalid answers, null/excluded mora scoring, and unchanged vowel/mora scorer tests.
- Browser: all six stages loaded and preview playback started; tutorial→next stage and score→adjust/next actions checked. Editor quarter-semitone adjustment and save/reopen checked, test adjustment restored before saving.
- Browser 390×844: longest 8-mora word and all controls fit; page scrollWidth=390, scrollHeight=844; zero glyph number labels and zero visible technical notes.
- Objective playback initiation/render checks were performed; no new claim of a human listening-quality assessment.

## Final checks
All six saved curves were validated against themselves (100%). An actual きんめだる gameplay run using [1.25,3,3,3,-3] returned 100%. The original H/L configuration returns 86% against that new curve, confirming that old binary answers are not silently used. Title Kotori is enlarged with a whole-bird grey shadow and a separate bar shadow; 390×844 viewport checked.
