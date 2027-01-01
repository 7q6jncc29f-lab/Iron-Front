# Iron Front — V2.0 Normandy development

**Updated:** 1 January 2027  
**Current part:** Part 1 — Normandy complete  
**Current subtask:** 1A.1 — startup, path repair and baseline smoke test  
**Status:** Tested checkpoint; Part 1A remains in progress. Part 1 is not released.

## Checkpoint
- Upstream baseline: `255478cb8da24f6477ea0858d47685af19627780`.
- Tested code commit: `a33346d0756d643d4ca1dd6dfc8b0cbe1862b5af` (this progress record is the subsequent documentation commit).
- Development branch: `codex/part-1a-baseline`.
- Remote baseline preserved at `backup/part-1a-255478cb`; local backup tag `backup-part1a-baseline-255478cb` points to the actual upstream baseline. Direct Git push requires authentication; the GitHub connector does not expose tag creation, so the remote backup is a branch rather than a tag.
- Main / GitHub Pages remain unchanged; no deployment or merge was authorized.

## Changed files
- `index.html`: correct icon paths; disabled actions until game initialization; recoverable dynamic import with 20-second slow-load indicator and reload button.
- `game.js`: render loop starts only after setup; initialization errors propagate; optional model initialization errors do not block gameplay.
- `styles.css`: accessible retry button and disabled appearance.
- `tests/startup.test.cjs`, `tests/browser-smoke.cjs`: regression tests.
- `README.md`, `UPLOAD_INSTRUCTIONS.txt`, `CHANGELOG.md`, `ASSET_CREDITS.md`: root-path corrections, release notes and inherited asset credits.

## Actual tests
- Both supplied ZIPs were byte-identical; their reconstructed Git tree matched the upstream baseline tree.
- Live Pages HTML, current root icon, pinned Three.js module and optional GLB URL responded HTTP 200; old icon URL returned 404. This is an availability check, not license or model animation verification.
- `node --check game.js`, `node --check config.js`, `node --check tests/browser-smoke.cjs`: passed.
- `node --experimental-vm-modules --test tests/startup.test.cjs`: 4/4 passed (paths/actions, success, failed import and retry, timeout and late recovery).
- `git diff --check`: passed.
- Actual Chromium 158 software-WebGL smoke test served under /Iron-Front/: passed twice. Tested blocked engine import, retry, real Three.js imports, icon, all five theatre buttons, seeded stored credits, deliberately blocked model and procedural fallback, armoury (15 weapons), Normandy deploy, wave 1 and pause/resume. No uncaught page errors. Three.js files were fetched by curl from the pinned CDN and fulfilled to the browser because the sandbox network differs from user-device network.
- No change to save key `iron-front-v06-progress`, save schema, controls, level geometry or weapon progression. The original browser/system install failed; the actual browser test ran using a temporary Chromium package, not an added game dependency.

## Remaining / blockers
- Full survival cycle (movement, aim/fire, ammunition, reload, cleared wave, defeat and redeploy) not yet tested.
- Optional soldier asset success/animation, timeout and invalid-model behavior not yet verified. Existing modern rig is not a WWII model; validate license lineage before release.
- Physical iPhone Safari and Xbox controller, installation icon, performance, network recovery, background/resume and save retention across deployment remain unverified.
- No campaign mission or graphics upgrade has been started. Other theatres unchanged.

## Next exact action
Resume Part 1A.2 on this development branch: add a repeatable browser regression test for the existing survival loop (movement, firing, reloading, clear wave, defeat/redeploy and retained saves); test optional model success and stalled/failed downloads, applying only narrow baseline fixes when a test exposes a blocker. Record real results and commit the smallest passing increment. Do not start Part 1B until the baseline gate is satisfied.

## Rollback
The original live main was left unchanged. If abandoning this development checkpoint, use the remote backup branch or baseline commit above; no reset of main is necessary. When a release is eventually approved, record deployment commit and rollback steps.
