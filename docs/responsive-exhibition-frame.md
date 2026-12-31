# Responsive exhibition framing (local preview)

- Shared page frame follows CSS viewport dimensions: horizontal gutter 20–96px and vertical inset 16–64px on desktop, centered content up to 1280px. Mobile uses 16px sides and 8px vertical spacing; short landscape reduces vertical inset to 4px. Retina physical pixel count does not determine sizing.
- Home can use up to 1680px, its primary illustration grows with available height (cap 1080px), bottom navigation grows to 1320px, and Kotori grows with viewport height on desktop, occupying the right side. Start label remains centered. Tail may continue outside viewport, menu controls stay above the bird.
- White rotating flowers retain their supplied appearance and rotation and gain a soft gray drop shadow (13% opacity, 3px offset / 5px blur).
- Page margins are contained within the app to avoid creating extra scrolling. Shared navigation title/arrow spacing remains consistent. Long content pages retain scrolling.
- Browser checks: home and Mode2 editor at 390x844, home at 1440x900 and 2560x1440, Mode2 at 1920x1080 and 2560x1440: document dimensions match viewport and submit/navigation controls remain inside frame. These are browser viewport tests, not tests on physical iMac hardware.
- No game rules, audio, authored answers, or data schema changed. Not pushed.

## Poster border and outlined glyph motifs
- Title-only top and bottom trims use the supplied transparent teal PNG (`edge-teal.png`, #1ea193). Bottom repeats the same artwork rotated 180 degrees. Responsive 12–36px depth, with home UI inset clear of both edges.
- Existing white spinning flowers and shadows remain. Added five lightweight outline-only SVG derivatives of the supplied deformed glyph contours; original paths and gameplay assets are unchanged. Sources recorded in title-outline-sources.json. Color #b6a5c0 at 64% opacity, 0.65px outline; gentle 8–12s translation, randomized fixed rotation per layout. Reduced-motion users see stationary outlines.
- Seeded placement uses 3 motifs on mobile / 5 on desktop, avoids logo/core illustration/buttons/bird, and permits outline motifs to enter from the paper edges. Small flower sizes can fit narrow mobile margins without cutting rotating flowers.
- Verified loaded assets, desktop 1440x900 and 2560x1440 and mobile 390x844 with no document overflow; decorations removed after leaving title. Four placement regression checks and Vite production build passed. Local only, no push.

## Exhibition PC publication check
- Target is Windows 10 x64 on Intel i5-4570 / 8GB, Chrome, physical 2560x1440 at 125% OS scale. Browser viewport verified at 2048x1152. This is a size simulation, not a CPU benchmark on that hardware. No offline package produced.
- Home has no document overflow; 718px wordmark / 621px main artwork, 990px menu rail, 588px bird. Accent header remains at y40px and navigation at y102px; submit ends at y1104px, within viewport. Fixed hidden focus scrolling caused by bird tail overflow by using a clipping container without a programmatic scroll range.
- 47 focused tests and four Firebase contract tests pass. The broad isolated legacy suite previously reported 370/379 passing; the title PNG-count expectation was updated for the two edge decorations. Eight other pre-existing fixture failures concern old H/L tutorial expectations, directory mock card images, a missing card-frame mock and a navigation cleanup mock; none changes production behavior in this release. They are not claimed as passing. Firestore emulator security tests were not rerun because rules were unchanged.
- Mode2 version IDs, authored answer content, frozen research release and every existing server registry entry were verified unchanged; six current Mode1 versions appended. Firebase recordApi updated successfully in namari-70ee8.

### Cross-platform publication integrity
One generated JSON used Windows CRLF, while GitHub checks out LF. Asset hashing now canonicalizes line endings for JSON as well as SVG, leaving binary audio bytes untouched. All previous server versions remain accepted; the normalized きんめだる version is appended. Regression test checks both text formats and preserves exact WAV bytes.

## Local follow-up: motif separation and title-bird chirp (not published)
- Outline placement now reserves the full flower rotation envelope plus its shadow clearance; both motif sets also keep clear of UI. Explicit stacking paints outline text below the white flowers and their filtered shadows.
- Added one 1-second generated bird sound effect as a local WAV at assets/audio/ui/kotori-piyo.wav. Original WAV and continuation retained privately under ignored tmp/title-bird-sound. No speech/music or remote runtime service. Title-bird clicks alone play it, softly at 75% of the effect-volume setting. Repeated clicks restart one player; leaving the title stops it; mute is respected.
- Seven focused motif/sound tests and Vite build passed. Browser checked 2048x1152 (flower z1, outline z0), mascot click/bubble, no console errors, and 390x844 (4 flowers / 3 outlines, no page overflow). WAV decoded as 48kHz stereo PCM16, nonzero peak .227/RMS .0198 before the gentle playback trim. Audio could not be subjectively auditioned by the model; user can judge in local preview.
- No commit/push, Firebase change or offline packaging in this follow-up.

## Local follow-up: proportional repeating poster trim
- Replaced full-width stretched PNGs with native-aspect-ratio tiles, adding copies as the viewport widens. Alternating tiles mirror horizontally so both ends meet at matching image edges; bottom remains vertically reversed with the existing layout.
- Original PNG is unchanged and shared by all copies. Verified 2048x1152 (371x27.64px tiles) and 390x844 (271.84x20.25px tiles), complete width coverage and no document overflow. Existing title, motif and chirp tests (9) and Vite build pass. Local only, not pushed.
