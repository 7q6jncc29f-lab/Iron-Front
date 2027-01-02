IRON FRONT — NORMANDY (Part 1D.14 smoke and battlefield resupply preview)

UPLOAD TO GITHUB
1. Unzip this project on the Mac.
2. Open your existing GitHub Iron-Front repository.
3. Development only: keep index.html, game.js, normandy.js, infantry.js, viewmodel.js, audio.js, campaign.js, controls.js, navigation.js, config.js, styles.css, icon.png, manifest.webmanifest and the assets directory in the same relative layout. Do not upload this checkpoint to production main until approved.
4. Commit only to the development branch for now. Main file MUST stay named index.html in the repository root.
5. Test the private development preview on iPhone Safari: https://iron-front-development-preview.cloudypony131072.chatgpt.site

WHAT IS INCLUDED
- Normandy Campaign: soft expanding muzzle smoke, persistent grenade/explosion clouds, ambient River Town smoke from ruined scenery, and automatic one-time ammunition/grenade pickup when walking close to fallen enemies. Ammo feeds the equipped weapon reserve, not its magazine; grenade carry limit 6, ammo cap twice starting stock. Smoke is cosmetic; supplies reset with each mission. Mobile Performance has smaller effect pools.
- River Town bridge partially collapsed: the fractured east deck, broken parapet, exposed masonry and tilted debris open onto the river; a continuous intact western crossing remains. The missing deck is blocked for player and NPC navigation without an invisible bullet-blocking wall. River Town enemy characters now have staggered movement starts, varied pace, smoothly slowed movement near other actors, local spacing and less abrupt side stepping; existing roster, specialist effects, weapon damage and Crossroads retained.
- River Town streets rebuilt as weathered grey bound-gravel/tar carriageways with slight camber, uneven wear, repaired patches, fine cracks and grit; separate raised stone footways, dressed kerbs, drainage setts and a continuous bridge road. Ruins have deeper irregular collapse profiles, surviving upper-floor boards, chimney breasts, brick hearths, stained plaster, broken slate and clustered street-edge rubble. Low detail remains decorative; movement and cover geometry preserved.
- Normandy campaign battlefield audio: original heavier explosion sound and three short enemy defeat cries, positional attenuation and panning, existing volume/mute and output compression. Defeated enemy infantry settle and remain visible for the active mission, including all 20 squad members; they no longer participate in combat, collisions or hit detection, and are cleaned up on mission exit/restart. Legacy Survival audio and body cleanup remain unchanged.
- Normandy Campaign stance controls: separate crouch and prone toggles (tap again to stand), lower camera/target height and slower movement; iPhone CROUCH/PRONE, desktop C/Z, Xbox B/A. River Town adds three genuinely lowered walkable fighting ditches, sloped entrances and five raised sandbag cover positions. Direct NPC fire checks the current height-aware shot segment and stops at solid cover; mortar warning zones remain area hazards. NPCs route around ditches for now.
- Release naming: Iron Front 1D.14 is shown in the browser title, app manifest, iPhone home-screen metadata, in-game menu and hosted Site title. Future checkpoints must update all version labels and their cache-busting version together; keep the existing private URL to preserve browser saves. Existing installed shortcuts may keep an old OS-managed label.
- Stone Crossing ruins rebuilt as continuous fractured masonry shells with irregular crowns, actual openings, stone/plaster material blending, darker recesses, supported broken rafters, irregular rubble heaps and street-edge fragments. Raycast colliders use the same fractured geometry, while movement retains the prior conservative footprint. Original procedural art; not a scanned or imported high-poly asset pack.
- The Stone Crossing: new original fictional Normandy river-town campaign, with 31 buildings including bomb-damaged masonry shells, stone bridge with real crossing and blocked riverbanks, church, paved quays, rubble, three wrecked tanks and two static 20mm-inspired gun emplacements. The Crossroads mission remains selectable; independent mission records preserve the old campaign saves. Tanks and guns are static collision scenery in this map pass, not active units.
- Normandy campaign opponents: movement-driven alternating planted-foot IK, predictive stepping, smooth turning/acceleration, weight transfer, carry/aim transitions, two-hand weapon grip and staged non-gory defeat poses. Refined smock, collar, face and joint blending. Original procedural animation; not motion capture.
- Normandy campaign Standard and Veteran: one 20-enemy mixed squad (15 infantry, 2 mortar specialists, 1 rocket-launcher specialist, 2 MG42 gunners), staged together from one fictional village entry region. Recruit uses 8 opponents. Distinct original carried silhouettes, MG42 visual burst effect, bounded arcade danger-zone warnings for explosive specialists, coordinated group release and shared player-damage pacing.
- Optional landscape/full-screen display from menu, HUD and pause. Native full-screen and orientation lock where supported; iPhone Safari fallback guides manual rotation and Open as Web App. Landscape controls adapt to available space and safe insets; portrait unchanged. Switching does not reload the game or alter saves.
- Normandy campaign enemy infantry: original M42-inspired Waffen-SS spring camouflage smock, cloth-covered German steel helmet, lace-up front, hip pockets, leather equipment, field-grey trousers, and refined faces. Allies and Survival retain the previous rigs. Four shared draw groups; lighter Performance geometry. Museum collection references in ASSET_CREDITS.md.
- Normandy campaign weapon pass: distinct original first-person visual profiles for all 15 unlockable weapons, staged cosmetic reload motions, sprint poses and shot-family visual effects with a lighter Performance setting. Prior legacy-mode viewmodels remain unchanged.
- Normandy campaign combat pass: shared obstacle-aware navigation, static cover blocks NPC shots, guards and player receive appropriate NPC damage, single coordinated mixed encounter, difficulty-based enemy firing pace, hit/defeat animation and directional damage feedback. No changes to other theatre content.
- Normandy Campaign is now the default and sole active development target. Existing Survival and other theatres are retained as legacy features for later reuse; this branch is the campaign template.
- New touch movement, tap or hold ADS, fire-drag look, sprint, configurable sensitivity, input cancellation, controller dead zones, and adaptive mobile resolution. Per-run ammo retained when switching guns; automatic reload and delayed wave effects follow game time.
- New original fictional Normandy campaign, Hold the Crossroads: briefing and three difficulties, approach/defend/evacuate objectives, distance indicator, victory/defeat, restart/menu and persistent mission results. Survival remains selectable. First victory per run awards 250 points.
- Working existing survival mechanics (weapons, waves, shooting, enemies, tanks, touch/gamepad input).
- Original, locally generated Normandy infantry with shared weighted skeleton, period-inspired uniforms and helmet silhouettes, articulated walking, aiming and head/body hitboxes. Other theatres retain the optional imported legacy rig.
- Original authored Normandy village with 14 buildings, textured stone/plaster/slate/cobblestone/grass, hedgerows, cloud sky, static shadows and safe actor spawning.
- Original starter-rifle first-person rig with textured wood/metal/cloth, curled hands, dedicated overlay, animated aiming, recoil and reload gesture, local flash and capped smoke. Normandy Campaign now has original visual variants for every weapon; legacy modes retain their prior visuals.
- Free permanent Unlock All Weapons control in the armoury, with points/loadout preserved; saved sound-effects volume.
- Six original local one-shot sound effects in assets/audio; rifle, SMG and heavy families, two variations each, quieter positional NPC firing and output compression.
- Game modules, stylesheet and image icon in the repository root.
- Fallback soldiers remain playable if the optional external model fails. The startup screen provides retry if the 3D engine cannot load.

IMPORTANT LIMITATIONS
- Normandy infantry is an original, stylized period-inspired character, not a photorealistic or historically verified museum replica. The other four theatres retain the inherited MODERN military character as a technical placeholder.
- Three.js loads from jsDelivr; selecting another theatre may also download the optional legacy model. The Normandy character uses no external model requests. This build is not offline capable.
- This is not AAA quality and this checkpoint is not yet physically device-tested. The campaign weapons are stylized period-inspired silhouettes, not verified historical replicas; legacy non-Normandy soldiers and weapon placeholders remain.
- Actual iPhone visual comparison and frame rate still require device testing.

SOLDIER ASSET CREDIT
BAMEN, FREE [Military Soldier] RIGGED, CC BY 4.0: https://sketchfab.com/3d-models/free-military-soldier-rigged-e9c56308a67d4a3db62e914fafa4d198
Adaptation/redistribution via https://github.com/cktang88/3d-fps under third-party credits in repository README. Modified by upstream (retargeting, scaling, clips) and adapted to this project through scaling and positioning.
License: https://creativecommons.org/licenses/by/4.0/
Three.js MIT licensed: https://github.com/mrdoob/three.js

Do not claim real-device character performance until it has been tested on an iPhone.


DEVELOPMENT CHECKS
- `node --check game.js && node --check config.js && node --check normandy.js && node --check infantry.js && node --check viewmodel.js && node --check audio.js`
- `node --experimental-vm-modules --test tests/startup.test.cjs`
- With Playwright and Chromium available: `node tests/browser-smoke.cjs`
- The browser smoke test uses real Three.js and software WebGL; it intentionally blocks the engine and optional soldier model to verify recovery.
- With Playwright and Chromium available: `node tests/survival-smoke.cjs`. This deterministic browser regression uses fixed-timestep game updates and a test-only fixture served locally (not included in production game.js). It covers wave progression, simulated input, reload, damage, defeat/redeploy, storage, optional model success/failures, actual skinned animated height/grounding, standing pose selection and player–soldier clearance. Set `IRON_FRONT_MODEL_ONLY=1` to run just the non-Normandy legacy model/fallback regression; `IRON_FRONT_PERIOD_ONLY=1` for the Normandy infantry geometry, animation, proxy, rendering and local fallback checks.
- Run the audio/armoury regression with `IRON_FRONT_AUDIO_ONLY=1 node tests/survival-smoke.cjs` (free unlock, persistence, six decoded WAVs, actual triggering, sound-family selection, mute and asset failure).
- Run the first-person regression with `IRON_FRONT_VIEW_ONLY=1 node tests/survival-smoke.cjs` (overlay, aiming, reload, flash/smoke, swap and touch portrait). Run the Normandy visual/layout gate with `IRON_FRONT_VISUAL_ONLY=1 node tests/survival-smoke.cjs`; set `IRON_FRONT_SCREENSHOT_DIR` to capture rendered views in an existing directory.
- Campaign logic: `node --test tests/campaign.test.cjs`. Actual browser mission regression: `IRON_FRONT_CAMPAIGN_ONLY=1 node tests/survival-smoke.cjs` (fixture-assisted shooting and route traversal, victory/defeat/restart, progression, survival and persistence). Difficulty adjusts enemy count; interactive training and device playtesting remain outstanding.
- Navigation unit tests: `node --test tests/navigation.test.cjs`. Actual browser campaign combat regression: `IRON_FRONT_COMBAT_ONLY=1 node tests/survival-smoke.cjs` (wall obstruction, actual pathing, hit/fall animation/disposal and damage-direction UI).
- Controls unit tests: `node --test tests/controls.test.cjs`; real browser gameplay input test: `IRON_FRONT_CONTROLS_ONLY=1 node tests/survival-smoke.cjs` (emulated multi-touch, gamepad simulation, pause, reload, settings, resolution, landscape).
- Campaign weapon regression: `IRON_FRONT_WEAPON_ONLY=1 node tests/survival-smoke.cjs` (all 15 rigs, six loading layouts, ADS, flash, staged reload, sprint, Performance). Combined Normandy regression: `IRON_FRONT_NORMANDY_GATE=1 node tests/survival-smoke.cjs`.
- Campaign enemy graphics regression: `IRON_FRONT_ENEMY_ONLY=1 node tests/survival-smoke.cjs` (portrait, camo texture, unchanged allies, grounded skin, geometry budget and Performance).
- Landscape and fullscreen regression: `IRON_FRONT_DISPLAY_ONLY=1 node tests/survival-smoke.cjs` (native Chromium fullscreen, unsupported iPhone-like fallback and rotation, camera resize, touch targets, save/ammo retention). Fullscreen from iPhone Safari depends on browser support; open the same preview in Safari, Add to Home Screen and enable Open as Web App to remove browser chrome. Installed app storage can differ from Safari storage.
- Squad regression: `IRON_FRONT_SQUAD_ONLY=1 node tests/survival-smoke.cjs` (20 simultaneous actors, exact role mix, game-map collision, warning effects, render budget, pause and restart cleanup).
- Physical iPhone and Xbox controller testing is still required; these tests are not equivalent to user playtesting.
- See PROGRESS.md for the exact tested checkpoint, outstanding manual checks and next action.
