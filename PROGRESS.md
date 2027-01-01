# Iron Front — V2.0 Normandy development

**Updated:** 1 January 2027

**Current part:** Part 1 — Normandy complete (in development)

**Current subtask:** 1B.3 follow-up — free armoury unlock and sample-based weapon audio

**Status:** Audio and armoury follow-up passed focused sound/unlock tests, startup and survival regression. Private preview updated; physical device/audio acceptance still pending.

## Checkpoint
- Original upstream baseline: `255478cb8da24f6477ea0858d47685af19627780`.
- Part 1A.1 tested code: `a33346d0756d643d4ca1dd6dfc8b0cbe1862b5af`; prior checkpoint head `f1f4d963ecf6983fb17d62073495e1d3faae7ff6`.
- Part 1A.2 tested code commit: `20fa16c98675f909a4ceeca9c255bd48eec36c82`; prior checkpoint head `8126450bee87e44327bd104db114450e7c13eaaa`.
- Part 1A.3 tested code commit: `405116908280c612202410a5fd13303bc24b9282` (this progress record is the subsequent documentation commit).
- Part 1B.1 tested code commit: `6a4077521a3578625da235af1fba1498818eae92`. Pre-1B.1 rollback: `backup/part-1b1-c581356`.
- Part 1B.2 tested code commit: `ea109813a61210b14c486fd2eab1159da33b97ac`; this progress record follows it. Pre-1B.2 rollback: `backup/part-1b2-1223a30`.
- Part 1B.3 tested code commit: `3814d20ce93b3c810308d15dc1c2bb1a66b97e91`. Pre-1B.3 rollback: `backup/part-1b3-1ee7665`.
- Armoury/audio tested code: `bf38e7b857e462c0f0820cc6a4ebbc3f77c7457c`; pre-audio rollback: `backup/pre-audio-895378d`.
- Development branch: `codex/part-1a-baseline`.
- Remote rollback branches: `backup/part-1a-255478cb` (original main) and `backup/part-1a2-f1f4d96` (last tested checkpoint before 1A.2). Remote `backup/part-1a3-8126450` preserves the pre-correction checkpoint. Local tags point to the same commits; the GitHub connector does not expose remote tag creation.
- This checkpoint did not modify main or production GitHub Pages. Main had independently advanced to `cd57911bb4abac55a01460cfda51a8567ed4b796` before this follow-up; no main merge was attempted.

## Playable development preview
- Private owner-only preview requested by the user: https://iron-front-development-preview.cloudypony131072.chatgpt.site
- Site source commit: `ea2b9ac3e5286900027e5448ce0a18e9d4b89d5e` (Part 1B.2); seven application files plus eight textures matched tested code byte-for-byte. Deployment `appgdep_6b3796e329b4819194b9847c1ff8b394` returned succeeded at the same private preview URL and origin. Prior 1B.1 preview source commit `c199a6f4d1cf88592a4d1332a46178c09475994c` remains a rollback point.
- Part 1B.3 Site source commit: `9275eaad15302b4006173c19d4926712aa22b792`; eight application files and eight Normandy textures matched tested code byte-for-byte. Deployment `appgdep_6b379df18b44819197f64fa8831f070a` succeeded at the same private preview URL.
- Armoury/audio Site source `9b8f45a85be946f233204da69822745f281eba93`, deployment `appgdep_6b37cd7eb7248191b5368c6c2461d1af` succeeded at the same private URL. Nine application files and the eight Normandy textures plus six WAVs match the code checkpoint byte-for-byte.
- Preview is a separate origin, so the old production site's browser-local progression does not transfer automatically. No production deployment or main merge. Preserve the same preview project for later accepted checkpoints.

## Part 1A.1 summary
- Corrected root icon paths, guarded deployment controls until engine startup, added recovery/retry screen, delayed render-loop startup until setup, kept optional model non-fatal; created startup/browser smoke tests.
- Both original ZIPs matched upstream tree. Root icon HTTP 200; old icon HTTP 404. Existing module and optional model URLs answered HTTP 200.
- Original tests: four startup logic checks and Chromium browser recovery, armoury, five theatre buttons, storage, fallback, deploy and pause/resume passed.

## Part 1A.2 — changes
- `game.js`: count live opponents after spawning, eliminating premature cleared-wave rewards when the last opponent spawns. Clear old projectile meshes, per-run input and HUD state on redeploy. Remove defeated soldier animation mixers and release temporary materials; legacy hitboxes remain raycastable but do not write color/depth. Validate loaded/clone geometry, preserve procedural fallback on model errors, settle on fallback after 10 seconds and ignore a late model response.
- `tests/survival-smoke.cjs`: repeatable actual Chromium/Three.js browser regression. Test-only local server appends fixture controls for deterministic positions, fixed-time game loop, damage and projectile references; no test controls are present in production game.js. Mocked gamepad is not physical hardware.
- `README.md`, `CHANGELOG.md`, `ASSET_CREDITS.md`: updated test instructions, notes and provenance. No new third-party assets, mission, map, save schema or theatre changes.

## Actual tests for 1A.2
- Before the wave repair: deterministic browser test reproduced incorrect wave clearance while an enemy was alive. Movement, aim, pause, fire/hit detection and reload passed before the regression failed.
- After the repair: `CHROMIUM_EXECUTABLE=/tmp/chromium IRON_FRONT_FETCH_CDN_WITH_CURL=1 node tests/survival-smoke.cjs` passed twice with actual Chromium 158 and pinned Three.js (software WebGL; real initial rendering with accelerated fixed-timestep simulation between checks). Tests covered Normandy wave-one deployment, keyboard movement, simulated standard gamepad aiming/firing, pause/resume, real raycast hits on existing spawned soldiers, magazine/reserve reload, all six opponents, no early reward, saved kills/credits, wave-two start, controlled damage and defeat, redeployment with fresh health/ammunition/grenades, detached old projectile and retained progress after page reload.
- Same regression used the actual inherited GLB fetched from the configured URL. It parsed, populated imported soldiers, advanced animation mixers and retained hitboxes; killed soldier mixer was removed. Valid-but-empty glTF falls back; intentionally blocked model and stalled model fall back. Late response after ten-second timeout did not replace deployed fallback soldiers. This is technical verification, not independent licensing or historical verification.
- `node --experimental-vm-modules --test tests/startup.test.cjs`: 4/4 passed.
- Original Chromium `tests/browser-smoke.cjs`: passed (blocked required engine, retry, icon, menu, armoury, progress, fallback and deploy/pause). No uncaught page errors in either browser suite.
- `node --check game.js`, `node --check config.js`, `node --check tests/browser-smoke.cjs`, `node --check tests/survival-smoke.cjs`, `git diff --check`: passed.
- Browser intercepted CDN requests and fulfilled pinned content fetched with curl due to sandbox network behavior. The real user environment must verify direct network loading.

## Part 1A.3 — screenshot correction
- User tested the private preview on iPhone and supplied a screenshot showing a very oversized, raised imported soldier relative to surroundings, with zero kills shown. Measured the inherited rig in actual Chromium: pre-fix precise skinned bounds were 12.51 units tall at spawn and 7.49 units after 0.2 seconds, while the original raycast hitbox was human-sized. The old imprecise bounds and first-match crouch-walk animation were the causes.
- `game.js`: fit precise animated skinned geometry once per rig (sample exact standing idle and walk cycles), normalize an independent wrapper, keep fallback raycast hitboxes, switch standing idle/walk clips according to movement, remove camera overlap with player/actor clearance, permit movement out of overlap, guard zero-distance strafe. No new model or map; the inherited character is still a modern soldier, not period-correct.
- `index.html`: 1A.3 label and versioned game module import so the refreshed build is identifiable.
- Browser test: after correction, sampled idle height 2.15–2.17 units, walk height 2.15–2.39 units; grounded and centered within regression thresholds. Verified close-up player clearance and backing away. Actual imported GLB still animates and is hit by the existing raycast mechanics; tracked specific defeated soldier mixer cleanup independent of concurrent wave spawns.
- Full survival regression passed (movement, aim, fire/hits/reload, six first-wave opponents, wave clearance and wave 2, defeat/redeploy/storage; actual rig, empty/blocked/stalled model fallback); startup four logic checks and actual Chromium blocked-engine, retry, menu, armoury, deploy/pause smoke passed again using the versioned import. Syntax and diff checks passed. Higher waves and physical corrected iPhone appearance/controller are not yet verified.
- Existing preview updated successfully under same link. Main remains unchanged and browser save key/schema is preserved.

## Part 1B.1 — user graphics feedback

- Replaced generic randomly placed Normandy structures with an original authored crossroads, 14 detailed buildings including church and ruined house, stone walls, shutters and doors, sandbags, crates, greenery, distant hills, atmospheric sky and optional static shadows. Other theatre layouts unchanged.
- Eight local CC0 Poly Haven photo texture maps, 1.3 MB total, validated/downloaded then converted to WebP (see ASSET_CREDITS.md). Merged static geometry and instanced vegetation; lower mesh resolution in Performance mode on rebuild. Local material textures require no external image requests.
- Added obstacle-aware rectangular collision, bullet blocker geometry, safe ally/enemy/tank spawn selection. Kept survival rules and save format. Fixed grass-plane foreground occlusion discovered in actual rendered desktop and portrait captures by rebuilding tessellated grass patches around the roads. Added original rounded, wood-grain starter rifle appearance in response to prominent blocky gun in screenshot; purely graphical, no performance/weapon balance changes.
- Actual Chromium visual layout regression passed: 14 buildings, 1,054 hedge/tree instances, 84 colliders, all eight textures loaded, clear street, solid building collision and blocker raycast, 64 safe spawn samples and actual actors clear of geometry. Static shadows enabled in Balanced/Quality and disabled in Performance. No shader or page errors. Inspected actual final screenshots at 1170×780 and 390×844 with road visible and no foreground occlusion. 52 draw calls and ~256k triangles in measured Balanced opening view; not a real-device FPS benchmark.
- Full survival regression passed: deployment/movement/aim/pause; hits/firing/reload, all six first-wave opponents, bonus and wave-two transition; damage/defeat/redeploy and saved progression; actual optional GLB parsed, idle/walk height and clearance, mixer cleanup, invalid/blocked/stalled model fallback. Startup 4/4 and real Chromium browser smoke passed again. Syntax checks and diff check passed.
- The original animated soldier remains a modern placeholder, not historically authentic. The starter rifle is stylized procedural geometry (not a historically verified asset); other weapons still simple placeholders. Physical iPhone Safari and controller checks and sustained FPS remain outstanding.
- Private preview updated successfully. Production main remains unchanged.

## Part 1B.2 — original local infantry

- Identified free candidate rigged assets but did not have a dependable verified download for authorized redistribution. Chose an original project-authored rig instead. `infantry.js` generates shared weighted geometry, a 16-bone skeleton, three material groups, procedural fabric, articulated knees/feet/hands, different US-style / German-style helmet and uniform appearances, and a stylized held prop. Referenced period clothing/helmet descriptions without importing their photos or geometry. See ASSET_CREDITS.md. Neither appearance is photorealistic or a verified historical replica.
- `game.js`: Normandy uses the local rig; actual movement drives in-place walking/idle blend; posed arm/prop aim and recoil appearance. Fourteen bone-attached, invisible body/head hit proxies retain the prior headshot/damage scoring and cover checks. Visible skinned geometry is not double-registered for shooting. Dispose per-actor skeleton/temporary hit geometry on elimination/redeploy, retain cached shared visuals. Original local box soldier fallback on failed local rig creation; optional modern external GLB only loads when another theatre selected. No new game modes, save key or balance changes.
- Actual Chromium period-model regression passed: 16 bones, three draw groups, US-style ~2.016 units tall / 11,592 triangles, German-style ~2.008 units / 10,972 triangles, ground ~.008 units. Sampled idle and walk actual skinned vertices stayed within tested height/ground limits; aim blend reached >.9 in screenshot test. Performance-mode allied geometry 8,772 triangles. Verified same-faction geometry sharing, 14 proxy meshes, body/head/miss raycast classification, clearance, kill/instance cleanup, no legacy model request in Normandy and injected local construction failure preserving playable fallback. Inspected actual desktop front/side/aim and portrait screenshots. Character visuals remain stylized and facial/cloth detail and transitions require polish.
- Full survival test passed (deployment, physical keyboard and simulated controller input, actual firing/hits/reload, six opponents, wave bonus and transition, damage/defeat/redeploy, storage). Non-Normandy legacy actual GLB parse/animation/bounds/clearance/mixer removal, invalid and stalled fallback tests passed in Eastern Front, preserving existing theatre behavior. Real Chromium startup recovery/menu/armoury/deploy/pause browser smoke passed; four startup unit tests and syntax/diff checks passed.
- Visual regression rerun: 14 buildings / 1,054 hedge/tree instances / 84 colliders; all eight texture maps loaded, all 64 samples safe, open road, solid walls, raycast blocker and actual actor spawn clear checks passed. Balanced opening frame measured 41 draw calls and 279,032 triangles. Quality shadows toggle and no WebGL/page errors passed. These figures are browser test observations, **not** physical iPhone FPS.
- Private preview published successfully with 1B.2 label. Production main remains unchanged.

## Part 1B.3 — original first-person presentation
- Created `viewmodel.js` with an original stylized Normandy starter rifle, procedural wood/steel/cloth/skin textures, tapered cuffs and curved finger/knuckle silhouettes. Separate camera-aligned render pass with depth cleared after world rendering avoids world clipping. No hitbox or game balance changes.
- ADS interpolation, movement/idle bob, existing recoil timing and a stylized support-hand reload gesture driven by the unchanged reload timer. Local short muzzle flash, two pooled smoke sprites (off in Performance), visual tracer from model muzzle, smaller cosmetic casing. Legacy weapons and non-Normandy theatre visuals unchanged. Original mesh and textures; no external character or weapon asset added.
- Tested with actual Chromium 131 / pinned Three.js via curl-fulfilled CDN, software WebGL: first-person overlay and centred ADS, valid muzzle, one round consumed per trigger, flash/smoke appearance and expiry, reload retained 7/80 mid-gesture and 8/79 when complete, legacy swap/re-equip, 9,120 triangles Balanced / 5,608 Performance, no smoke in Performance. Actual captured hip, ADS, flash, reload, portrait screenshots reviewed; adjusted stock shape and metal treatment and reran tests. Emulated touch portrait shows controls and overlay. This is not a physical iPhone test.
- All four startup unit tests, browser recovery/menu/armoury/pause, full survival, period-model geometry and proxy, local fallback, non-Normandy inherited GLB and failure regression, and village visual/layout tests passed. All eight textures loaded, 64 safe spawn samples, solid collider and raycast checks. Full render now counts both world/shadow and view pass (57 calls, 523,178 triangles in observed Balanced opening frame); old auto-reset counter was world-only and not directly comparable. Physical performance remains unmeasured.
- Same private preview published, main unchanged. Visuals remain stylized and other firearms remain legacy placeholders.

## Armoury and gunfire audio follow-up
- Free permanent Unlock All Weapons button in the armoury (home and in-game). All 15 unlocks are persisted in the existing schema; credits and selection preserved. Existing individual purchase/equip flow retained. Added persistent SFX volume slider with 0% mute.
- Six original non-musical game gunfire sound samples generated for this project, trimmed to individual one-shots, mono 32 kHz PCM16, normalized peaks .73–.80, fades removed residual tail noise. Total 171,144 bytes. Source provenance in ASSET_CREDITS.md. The sound profiles are stylized game audio, three broad families with two variants, not separate historically verified recordings for each weapon.
- `audio.js`: prefetch local sounds; Web Audio context starts on interaction, sampler alternates variations and applies small playback-rate variation, master gain and output compressor; 18-voice cap, six remote voice cap, distance attenuation and pan, cached emergency sound if files fail. Existing explosion kept as cached synthetic effect; no music. Fire/ammo/reload timing and weapon damage unchanged.
- Actual Chromium 131 touch portrait regression: all 15 unlocked without spending points; reload retained unlocks and volume; decoded all six actual WAV files; two rifle shots alternated samples; SMG and heavy weapon family selected correctly; actual ammo changed once per trigger; 0% mute suppressed sound, not fire. Blocked sound-file requests retained playable fallback. Startup unit tests 4/4, browser smoke and full survival/infantry/fallback tests passed. Audio duration, transients, peak, RMS and decoded playback checked; subjective listening on user's iPhone not independently verified.
- Private preview updated successfully. Main untouched; no campaign changes in this checkpoint.

## Remaining / blockers
- The user supplied initial iPhone visual evidence; corrected soldier appearance, full physical iPhone Safari/Xbox-controller playthrough, sustained 30 FPS measurement, install/home-screen icon and resume/background behavior remain unverified. Mocked controls and accelerated fixture-driven defeat do not substitute for this.
- Higher waves (armour, aircraft, rocket and delayed-event behavior) and sustained endurance are not exhaustively tested; include in later gameplay/control/release regression.
- The inherited GLB remains only in non-Normandy theatres and depicts a modern soldier. Independently verify license lineage before those releases or replace it.
- Campaign mission, higher-fidelity characters, defeat/run animation, additional weapon visuals and further Normandy environment polish remain. Other theatre maps remain unchanged.

## Next exact action
Continue toward Part 1C Normandy campaign gameplay loop or any specific visual/audio feedback in the latest private preview. The user has requested continuation without repeatedly asking them to say Go; keep discrete tested rollback checkpoints and do not merge main without authorization. Keep safe rollback branches and regression checks; physical iPhone/controller and sustained performance checks remain Part 1D/1E acceptance gates.

## Rollback
Production remains at the original baseline so reverting development is unnecessary. Use one of the remote backup branches above to restore a prior dev checkpoint; do not reset main. Private preview currently reflects the armoury/audio follow-up code commit; it uses isolated browser saves. Keep the last accepted build and record future deployment commit and rollback instructions.
