IRON FRONT 1.0 — NORMANDY (Part 1A.3 tested baseline checkpoint)

UPLOAD TO GITHUB
1. Unzip this project on the Mac.
2. Open your existing GitHub Iron-Front repository.
3. Use Add file > Upload files and drag all items INSIDE the unzipped folder, with index.html, game.js, config.js, styles.css and icon.png at the repository root.
4. Commit. Main file MUST stay named index.html in the repository root.
5. Launch https://7q6jncc29f-lab.github.io/Iron-Front/?v=10 on iPhone Safari.

WHAT IS INCLUDED
- Working existing survival mechanics (weapons, waves, shooting, enemies, tanks, touch/gamepad input).
- Actual imported rigged soldier model and a selected animation clip from a separately hosted CC BY asset.
- Rendered procedural brick/plaster/stone surfaces on Normandy buildings.
- Game modules, stylesheet and image icon in the repository root.
- Fallback soldiers remain playable if the optional external model fails. The startup screen provides retry if the 3D engine cannot load.

IMPORTANT LIMITATIONS
- Soldier model is MODERN military, not a historically accurate WWII German uniform; intended as a technical proof of integration. No historical claim.
- The imported model downloads over the network from GitHub each time, as well as Three.js from jsDelivr; this build is not offline capable.
- This is not AAA quality and not yet device-tested. No new detailed weapon mesh or true historic building model is included.
- Actual iPhone visual comparison and frame rate still require device testing.

SOLDIER ASSET CREDIT
BAMEN, FREE [Military Soldier] RIGGED, CC BY 4.0: https://sketchfab.com/3d-models/free-military-soldier-rigged-e9c56308a67d4a3db62e914fafa4d198
Adaptation/redistribution via https://github.com/cktang88/3d-fps under third-party credits in repository README. Modified by upstream (retargeting, scaling, clips) and adapted to this project through scaling and positioning.
License: https://creativecommons.org/licenses/by/4.0/
Three.js MIT licensed: https://github.com/mrdoob/three.js

Do not claim the model is playable until its download and animation have been tested on a real device.


DEVELOPMENT CHECKS
- `node --check game.js && node --check config.js`
- `node --experimental-vm-modules --test tests/startup.test.cjs`
- With Playwright and Chromium available: `node tests/browser-smoke.cjs`
- The browser smoke test uses real Three.js and software WebGL; it intentionally blocks the engine and optional soldier model to verify recovery.
- With Playwright and Chromium available: `node tests/survival-smoke.cjs`. This deterministic browser regression uses fixed-timestep game updates and a test-only fixture served locally (not included in production game.js). It covers wave progression, simulated input, reload, damage, defeat/redeploy, storage, optional model success/failures, actual skinned animated height/grounding, standing pose selection and player–soldier clearance. Set `IRON_FRONT_MODEL_ONLY=1` to run just the model/fallback regression.
- Physical iPhone and Xbox controller testing is still required; these tests are not equivalent to user playtesting.
- See PROGRESS.md for the exact tested checkpoint, outstanding manual checks and next action.
