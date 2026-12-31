# Mode1 continuous accent — public release

Release preparation: public main uses continuous accent; the research site remains pinned to its existing frozen release.

## Play and authoring
- Mode1 → アクセント篇: all 6 entries, including からだ, use the continuous half-semitone drag interface, smooth connections, original target playback, whole-word neutral-base PSOLA playback, reset and relative-contour similarity results.
- No numeric glyph captions, source names, engine/analysis notes or technical status labels in gameplay. Attribution is centralized in Settings.
- Developer → Mode1の問題 → アクセント → select a word → 参考音高を設定. Drag the letters or enter half-semitone values, optionally exclude morae, then この音高を答えとして保存. Playback/reset buttons explicitly use type=button so they cannot submit the surrounding form.
- `pitchReproduction` is independent of old `pattern`. The researcher edited and saved all six continuous reference curves on 2026-12-25. They are marked **researcher-authored / reviewed**, not measured Praat answers. `answerStatus` and `referenceOrigin` retain that distinction.
- A changed reading requires regenerating the neutral base/time data. The save path validates mora alignment. Editing the reference alone never regenerates/saves a new WAV.
- Player preview buffers exist only in memory and are disposed on exit. Source assets are immutable pre-generated WAVs.

## Bases
Six active static whole-word bases use VOICEVOX:春歌ナナ (54), as requested after the local audition. Earlier 波音リツ / 玄野武宏 assets remain available for rollback. No inferred gender labels for the other recordings. Original target recordings unchanged. All generated WAV timing totals agree with AudioQuery frame-rounded timing; actual source F0/pulses measured with offline Praat. Devoiced/uncertain sections are copied rather than forced to voiced pitch.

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

## Pending local refinement: result dialog and pitch range
- Submit opens a modal with a large reproduction percentage, overlaid reference/player curves, mora labels, playback, return-to-edit and next actions. Curves center the same valid nodes as the relative-pitch scorer; missing reference values create gaps rather than fabricated contours.
- Dragging, keyboard, author numeric inputs and worker render values are bounded to ±9.5 semitones. Existing draft resume values are clipped at runtime; original stored drafts/records are not rewritten.
- Saved references are not destructively clipped. A reference with a range ≤19 semitones can be shifted as a whole to fit the bounds. からだ [10.75,.75,-4.5] displays as [9.5,-.5,-5.75], preserving every pairwise interval and its score; the authored file is unchanged. Spans >19 require researcher adjustment.
- 13 focused tests passed; browser verified ±9.5 boundaries, 100% for shifted からだ, popup playback/edit/next, and 390×844 dialog without internal scrolling. Build passed. Not pushed/deployed in this refinement.

## Pending local refinement: direct audio controls and half-step grid
- Gameplay removes the two top text playback buttons. Target audio plays automatically using the existing instrumented audio element and can be replayed with the compact speaker above the word.
- The assembled Kotori below the word is a playback button for the synthesized player contour and stands on the judge button; it bobs only while playback is active.
- A smaller circle sits on each visible vertical pitch range rail. Only the selected/edited mora shows its signed pitch caption. Dragging, keyboard, worker rendering and author numeric fields share the 0.5-semitone grid and ±9.5 limits.
- Saved authored references were snapped to the nearest half step, with symmetric ties rounded away from zero. `halfStepMigration` retains original values and any register shift. Historical records and the archived H/L definitions remain unchanged. New client/server registries must be generated together before any subsequent release.
- Reset is a grey text action at the panel top-left. Undo is at top-right and restores committed drags, keyboard changes and resets in reverse order; taps without motion do not create history entries.
- Result playback uses two curve-associated speaker icons with colored connectors; original edit-again/next actions remain.
- 23 focused tests passed; browser checked autoplay ended normally, +0.5 selection caption, undo to zero, bird playback, both result speakers, and 390×844 with scrollWidth=390 / scrollHeight=844 and judge bottom=836. Local only, not pushed/deployed.

## Pending local refinement: companion and independent reproduction volume
- Bird artwork/button enlarged roughly 50% over the preceding compact version. Clicking triggers the same 570ms jump/squash timing as the title bird, independent of the speaking bob.
- Bilingual, non-repeating random prompt choices appear after 4.5 seconds; normally show 5 seconds with 9–15 second gaps. After 30 seconds without a bird click, a prompt remains visible and changes every 8 seconds. Click acknowledgements last 3.2 seconds and restart the reminder cycle. Hidden tabs and disposed levels cancel timers/listeners; modal results suppress prompts. Visual prompts do not start audio automatically.
- New persisted `reproductionVolume` setting defaults to 1.5, with a separate 0–2 slider (150% default, 0–200% range). The existing recording and SFX volumes are unchanged. Whole-word synthesized playback uses this gain followed by a compressor configured as a peak limiter; target playback follows the original recording volume.
- 10 targeted tests passed for reminders/idle/click/reset/disposal/bilingual switching, volume persistence and limiter routing. Build passed. Browser verified mobile 390×844 with bubble bounds inside the viewport, judge bottom=836, click acknowledgement, playback, and setting 150→151→reopen151→restore150. No subjective listening-quality claim; researcher can audition the raised level. Not pushed/deployed.

### Local follow-up: intact bird and target-matched reproduction loudness
- Bird overflow remains visible and its full lower body continues behind the judge button; viewport may hide the tail. Judge label is `これで判定する` (Chinese translation retained).
- Reproduction is matched to each original target recording using 20 ms speech-active RMS frames, excluding relative silence. This is a playback-volume heuristic, not LUFS, F0 validation, or a pronunciation measure. Soft peak limiting protects headroom; duration and original recordings remain unchanged.
- Recording volume scales both target and reproduction. Reproduction slider at 100% means matched level; legacy 150% fixed-boost default migrates to matched 100% once. Additional user trim is retained proportionally.
- Validated 25 focused tests, five actual WAV target/base pairs (active RMS difference under 0.002 dB), browser-generated edited きんめだる preview (under 0.001 dB), bird playback, button layers and 390x844 layout with no page scrolling. These objective measurements do not guarantee identical perceived loudness across voices or speakers.
- Local preview only; no production deployment or backend changes.

### Local voice audition: 春歌ナナ
- Only きんめだる switches to VOICEVOX:春歌ナナ (normal, speaker 54); prior 波音リツ static assets remain for comparison. Other voices, target recording/recording ID and researcher-authored answer curve are unchanged.
- Separate `nana-kinmedaru` assets include complete 0.885333s base, query, actual Praat F0/pulses, timing and fixed-duration PSOLA previews. Settings credits updated. Local only, not published.

### All active Accent levels use 春歌ナナ (local audition)
- Six active Mode1 Accent levels including からだ tutorial now point to separate nana-* configs. Both existing audio lab entries use the same voice. Prior Ritsu/Kurono assets remain available for rollback; old archived H/L exhibition remains unchanged.
- Snapshot verification: every question property except the reproduction config path matches the pre-change snapshot, including authored answer/scoring and original audio/recording IDs; SHA-256 of all six target recordings unchanged.
- All six source time boundaries match generated WAV duration; actual Praat F0/pulses regenerated. All authored curves and +/-9.5 whole-word renders retain sample count and finite samples. Focused tests pass. No server records, Firebase schema or deployment changed.

### Replay after returning from results
- Fixed a completed render promise remaining latched after cached playback from the result dialog. Subsequent edits could disable the bird but never regenerate its audio. Cached requests now return before creating a job; active jobs release their latch after settlement, including failures. Returning to editing refreshes playback availability and any pending render.
- Added regression tests for repeated cached-result playback -> editing -> rendering, changes during an active render and worker retry. Verified two actual browser result/audition/edit cycles: bird playback starts after a new adjustment and original recording still plays. No answers or recordings changed.
