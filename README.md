IRON FRONT — NORMANDY (Part 1B.1 development preview)

UPLOAD TO GITHUB
1. Unzip this project on the Mac.
2. Open your existing GitHub Iron-Front repository.
3. Development only: keep index.html, game.js, normandy.js, config.js, styles.css, icon.png and the assets/normandy directory in the same relative layout. Do not upload this checkpoint to production main until approved.
4. Commit only to the development branch for now. Main file MUST stay named index.html in the repository root.
5. Test the private development preview on iPhone Safari: https://iron-front-development-preview.cloudypony131072.chatgpt.site

WHAT IS INCLUDED
- Working existing survival mechanics (weapons, waves, shooting, enemies, tanks, touch/gamepad input).
- Actual imported rigged soldier model and a selected animation clip from a separately hosted CC BY asset.
- Original authored Normandy village with 14 buildings, textured stone/plaster/slate/cobblestone/grass, hedgerows, cloud sky, static shadows and safe actor spawning.
- Rounded original starter-rifle view model with a procedural wood texture.
- Game modules, stylesheet and image icon in the repository root.
- Fallback soldiers remain playable if the optional external model fails. The startup screen provides retry if the 3D engine cannot load.

IMPORTANT LIMITATIONS
- Soldier model is MODERN military, not a historically accurate WWII German uniform; intended as a technical proof of integration. No historical claim.
- The imported model downloads over the network from GitHub each time, as well as Three.js from jsDelivr; this build is not offline capable.
- This is not AAA quality and this checkpoint is not yet physically device-tested. The starter rifle is an improved stylized visual mesh, not a verified historical model; other weapons and the inherited modern soldier remain placeholders.
- Actual iPhone visual comparison and frame rate still require device testing.

SOLDIER ASSET CREDIT
BAMEN, FREE [Military Soldier] RIGGED, CC BY 4.0: https://sketchfab.com/3d-models/free-military-soldier-rigged-e9c56308a67d4a3db62e914fafa4d198
Adaptation/redistribution via https://github.com/cktang88/3d-fps under third-party credits in repository README. Modified by upstream (retargeting, scaling, clips) and adapted to this project through scaling and positioning.
License: https://creativecommons.org/licenses/by/4.0/
Three.js MIT licensed: https://github.com/mrdoob/three.js

Do not claim the model is playable until its download and animation have been tested on a real device.


DEVELOPMENT CHECKS
- `node --check game.js && node --check config.js && node --check normandy.js`
- `node --experimental-vm-modules --test tests/startup.test.cjs`
- With Playwright and Chromium available: `node tests/browser-smoke.cjs`
- The browser smoke test uses real Three.js and software WebGL; it intentionally blocks the engine and optional soldier model to verify recovery.
- With Playwright and Chromium available: `node tests/survival-smoke.cjs`. This deterministic browser regression uses fixed-timestep game updates and a test-only fixture served locally (not included in production game.js). It covers wave progression, simulated input, reload, damage, defeat/redeploy, storage, optional model success/failures, actual skinned animated height/grounding, standing pose selection and player–soldier clearance. Set `IRON_FRONT_MODEL_ONLY=1` to run just the model/fallback regression.
- Run the Normandy visual/layout gate with `IRON_FRONT_VISUAL_ONLY=1 node tests/survival-smoke.cjs`; set `IRON_FRONT_SCREENSHOT_DIR` to capture rendered views in an existing directory.
- Physical iPhone and Xbox controller testing is still required; these tests are not equivalent to user playtesting.
- See PROGRESS.md for the exact tested checkpoint, outstanding manual checks and next action.
