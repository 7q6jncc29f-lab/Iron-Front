# Changelog

## 2027-01-01 — Part 1A.1 development checkpoint (v1.0 baseline)
- Correct the favicon and iPhone home-screen icon path to the existing root `icon.png`.
- Guard deployment, armoury and graphics controls until the engine has initialized.
- Show a retry screen for import, initialization and slow-load failures. Resume automatically if a slow import eventually starts.
- Start the render loop only after successful initialization; make synchronous optional soldier-load errors non-fatal.
- Add startup logic tests and a real-browser smoke test for blocked engine, retry, fallback, saved progress, armoury, deployment and pause/resume.
- No mission, map, control mapping, save schema or other theatre changes. Not a Normandy release.
