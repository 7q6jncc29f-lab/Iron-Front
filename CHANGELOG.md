# Changelog

## 2027-01-02 — Part 1D.29 period German infantry uniforms
- Normandy Campaign only: separate M42-style smock, field-grey tunic and 1944 dot-pattern tunic; cosmetic rank assignment, collar tabs, sleeve chevrons/bars, shoulder boards, covered/bare M42-inspired helmets, improved shoulder joins and period field equipment. All meshes remain weighted to the existing skeleton; existing combat values, weapon roles and saves unchanged.

## 2027-01-02 — Part 1D.28 soldiers, armour and combat-effects handover
- Merged newer 1D.28 user-supplied Claude changes onto tested 1D.24. Campaign-only field wear, cloth grain, helmet netting and restrained bump; instanced tank treads and batched decorative armour; bounded impact streaks, muzzle flashes, debris, dust rings, embers and fading ground scorch marks. Cosmetic-only meshes excluded from hit registration and cleaned up on restart. Existing campaign save keys, collision, terrain and mission rules retained.

## 2027-01-02 — Part 1D.24 Normandy environment graphics import
- Integrated the user-provided Claude ZIP based on 1D.21: worn terrain shading, rubble and verge tufts, layered sky and distant smoke; exposed bridge reinforcement and ruined building joists and masonry. Restricted to the Normandy campaign, removed duplicate sky, scaled decorations by graphics quality and excluded river gaps and blocked terrain. Existing assets, saves, gameplay and production main untouched.

## 2027-01-02 — Part 1D.21 expanded town, localized destruction, bazooka and first aid
- River Town only: 90 house footprints, six outer blocks, connecting carriageways and damaged architecture, original procedural debris. Local wall damage replaces whole-house removal; grenades scar then breach after repeated local impacts, shells/launcher can breach immediately. Clipped geometry and synchronized movement/projectile collision, preserved upper structure. Free M1 Bazooka with projectile collision and tank damage, and 18 randomly placed collectable first-aid packs. No save schema changes; other missions retain the original arsenal.

## 2027-01-02 — Part 1D.20 expanded River Town infantry and active armour
- River Town only: 12/30/36 infantry and 1/2/3 active optional tanks by difficulty, distributed staging, mixed roster, collision-checked short tank patrols, independent turrets, bounded shared firing interval, compact armour geometry, active tank HUD and briefing. Other missions and save schema unchanged.

## 2027-01-02 — Part 1D.19 shopfronts, timber gables and road wear
- River Town: eight constructed shop display windows with damaged boards/glazing, timber gables, worn door details, roof repair slates, exposed brick weathering and broken glass fragments. Eight flush side-street junction aprons, damp road shading, worn exposed setts and gutter debris. No new collision or save changes.

## 2027-01-02 — Part 1D.18 architectural detail and period road finish
- Normandy River Town: layered window and roof details, shutters, gutters, downpipes, lanterns, original French shop signs, damaged trim, weathered plaster and staggered slate seams. Finer road aggregate, damp/worn wheel paths, repair seams, slab joints, chipped kerbs, 22 drainage grates and six utility covers. Decorative geometry shares destructible-building tags; existing collision, cover, mission state and save schema unchanged.

## 2027-01-02 — Part 1D.17 destructible town and melee
- 30 River Town houses become destructible, with explosive damage, batched mesh removal, dust, low rubble remnants, cleared collision and rebuilt NPC navigation. Grenades stop on walls; tank shells hit geometry. Standard/Veteran add a stationary hostile tank, church/bridge remain intact. Campaign melee action with optional bayonet for five compatible rifles, mobile/keyboard/controller controls. No save schema changes.

## 2027-01-02 — Part 1D.16 enterable ruins and interior cover
- Four Stone Crossing ruins have front/rear entrances, cleared ground floors, segmented movement collisions matching the walls, physical rubble and interior masonry cover, and a RUIN stance display. NPCs retain outdoor navigation with exterior approach goals. Existing ditches, bridge, other maps and saves unchanged.

## 2027-01-02 — Part 1D.15 battlefield environment damage
- River Town: shaded impact/crater scars, scattered rim debris, deeper interior rubble drifts, broken domestic furniture, scorched plaster, rusted and damaged armour details, revised overcast sky and lighting. No new movement or projectile colliders, no save changes. Existing ditches, bridge, other maps and Survival retain their behavior.

## 2027-01-02 — Part 1D.14 battlefield smoke and resupply
- Normandy Campaign muzzle and grenade smoke now use original soft irregular expanding sprites, with drift, capped pools, ambient wreck/ruin plumes, pause-safe lifetimes and event cleanup. Walk close to a fallen enemy to collect equipped-weapon reserve ammunition and one grenade, independently once per body and subject to carry caps. No change to save keys, other theatres or Survival.

## 2027-01-02 — Part 1D.13 Damaged bridge and enemy approach
- River Town east bridge deck partially removed, with the road clipped to a jagged fracture edge, broken masonry parapet, submerged/slanted fragments and remaining continuous crossing. Missing surface is excluded from player/NPC movement; no invisible projectile wall. River Town NPC approach uses staggered movement starts, variable walk rates, smooth personal-space steering and distance variation to avoid crowd overlap. Mission balance, roster and save schema otherwise retained.

## 2027-01-02 — Part 1D.12 River Town streets and ruins
- Replaced the uniform cobbled road with a grey worn period carriageway, slight camber, aggregate, repairs, hairline cracks, dirt edges, separate stone footpaths, gutters and kerbs; bridge road continuous. Refined all 15 damaged building shells with more irregular collapse profiles, exposed wood floors, brick chimney breasts, dirt and scorch variation, rubble aprons and pavement debris. Retained road geometry clearances, existing map landmarks, save keys, other campaigns and Survival.

## 2027-01-02 — Part 1D.11 battlefield audio and persistent casualties
- Normandy campaign explosions now use a fuller original sample, stronger gain and distance/panning, with three short positional defeat cries. Existing SFX slider, compression and voice limits remain. Enemy infantry collapse, leave combat immediately, and stay visible through the mission; settled poses stop updating and cleanup occurs at mission end/restart. No save schema or other campaign changes.

## 2027-01-02 — Part 1D.10 cover, crouch and prone
- Three walkable River Town fighting ditches cut into terrain with ramped ends and actual height/raycast geometry; five raised sandbag cover positions. Separate mobile/keyboard/controller crouch and prone toggles, smooth camera transition and stance-dependent mobility and target height. Direct-fire segment clipping prevents stale visibility and solid corner hits. Existing saved progression and other theatres preserved. Versioned app metadata and manifest added.

## 2027-01-02 — Part 1D.9 Normandy ruined-building detail
- Rebuilt 15 River Town ruined houses with thick beveled fractured wall meshes, real apertures, nonuniform masonry silhouettes, surviving window framing, exposed joists, fragmented roofs and irregular rubble drifts. Photo stone/plaster blend, local normal-map attenuation on plaster, baked recess shading and revised lighting. Fractured surfaces now serve as raycast geometry; movement footprints and mission layout remain.

## 2027-01-02 — Part 1D.8 Normandy river town
- Original fictional Stone Crossing layout: separated riverbanks, walkable stone bridge, ruined and intact town buildings, church, three static tank wrecks and two static 20mm-inspired gun positions. Existing coordinated squad, bridge defense and far-bank evacuation. Prior Crossroads mission selectable, save keys for old progress unchanged; new mission record independent.

## 2027-01-02 — Part 1D.7 Normandy enemy animation
- Movement-driven world-space boot contacts, predictive alternating steps, smoother acceleration and turning, pelvis reach/weight shift, coordinated head and torso, animated carry/aim transition and two-hand grips. Staged non-gory collapse. Refined proportions, face, collar and cloth joint blending. Normandy Campaign enemy only; no map, audio, loadout, save-schema or other-theatre changes.

## 2027-01-01 — Part 1D.6 Normandy mixed enemy squad
- Standard/Veteran 20 opponents simultaneously activated after staging, Recruit 8; 15 infantry, 2 mortar, 1 rocket launcher, 2 MG42 on Standard/Veteran. Single fictional map entry region, same navigation and cover system.
- Four original nonfunctional carried visual silhouettes, MG42 burst effects and telegraphed arcade hazard zones with bounded shared damage pacing. Campaign objectives and save format preserved; other modes unchanged.

## 2027-01-01 — Part 1D.5 optional landscape / full screen
- Fullscreen controls in menu, HUD and pause; native request/exit and supported orientation lock with honest manual-rotation and standalone-app fallback.
- Responsive landscape controls, safe-area HUD, dynamic viewport, input cancellation and camera resize. No new gameplay or saved data schema changes.

## 2027-01-01 — Part 1D.4 Normandy enemy infantry
- Campaign enemy only: original spring-pattern camouflage smock and cloth-covered steel helmet inspired by Waffen-SS M42 uniform, laced opening, leather ammunition pouches, subdued face features and boot folds.
- Shared four-group skin geometry with a lower-detail Performance version. Original skeleton, hit proxies, AI, health, save format and legacy/friendly appearance unchanged.

## 2027-01-01 — Part 1D.3 Normandy campaign weapon graphics
- Original campaign-only first-person weapon variants for all 15 armoury entries, distinct silhouettes, six cosmetic loading layouts and staged support-hand movement.
- Sprint posture, muzzle-flash variation, capped shot smoke and campaign-only impact smoke; lower geometry/effects in Performance mode.
- Prior legacy-mode weapon presentation, weapon stats, ammunition rules and save schema retained.

## 2027-01-01 — Part 1D.2 Normandy combat and pacing
- Campaign-only NPC routing around static level obstacles via a shared grid distance field, actor separation and height-aware obstacle raycasts before fire. Enemies cannot damage the player through buildings; guard damage is applied separately.
- Two groups per defense, brief regroup and resupply, difficulty affects group size and NPC firing tempo/pressure. Campaign HUD shows group and contextual objective guidance.
- Original non-gory hit and fall reactions, immediate removal from hit detection and bounded cleanup; improved hit/elimination and directional damage feedback. Existing controls, armoury, playback and legacy modes retained.

## 2027-01-01 — Part 1D.1 Normandy gameplay template
- Normandy Campaign is the default and exclusive active development target; legacy modes remain available unchanged except shared fixes.
- Improved floating joystick, touch fire-drag look, buffered taps, toggle/hold aim, sprint, saved sensitivity, controller dead zones and disconnect handling. Input cleared when pausing, leaving the tab or losing pointer capture.
- Adaptive mobile rendering resolution, no continuous rendering under menus, reload progress and low ammunition indication; switching weapons retains their per-run ammunition. Reload and delayed wave events use simulation time.

## 2027-01-01 — Part 1C.1 Normandy campaign
- Added original fictional Hold the Crossroads mission, mode selection, briefing and difficulty, three sequential objectives and HUD distance/heading.
- Finite defense, evacuation, independent saved mission results, one-time 250-point victory bonus per run; existing Survival and armoury retained.
- Pause/resume/restart/menu and result screens, safer delayed-event handling. Fixed friendly guard obstruction and mobile briefing layout in browser testing.

## 2027-01-01 — Armoury and gunfire audio checkpoint
- Free Unlock All Weapons button unlocks the entire 15-weapon roster permanently without spending points or changing the selected loadout.
- Replaced the player firing noise with six original, trimmed and normalized WAV effects across rifle, SMG and heavy sound families. Alternating takes and small playback variation; distant allied/enemy shots attenuate and pan.
- Master volume/mute control in the armoury remembers its setting. A compressor, bounded simultaneous voices and cached emergency effect protect the mix and keep missing audio assets non-fatal. No music or gameplay balance changes.

## 2027-01-01 — Part 1B.3 first-person presentation
- Added an original Normandy starter-rifle view rig with rounded wood, steel and cloth materials, curled hands, tapered sleeves, walk/idle sway, centred ADS, recoil and reload gesture.
- Dedicated first-person render pass keeps the model from intersecting world geometry without changing world obstacles or shooting raycasts.
- Local muzzle flash, brief pooled smoke (Balanced/Quality only), muzzle-origin visual tracer and smaller cosmetic casing. Existing weapon rules, damage, ammunition and reload times remain unchanged.
- Lower-triangle Performance rig; regression covers overlay, actual ammunition and reload, effects, weapon swaps and mobile viewport. Other weapons and theatres keep their existing visuals.

## 2027-01-01 — Part 1B.2 local Normandy infantry
- Replaced the inherited modern-looking Normandy character with an original shared weighted skeletal mesh, exposed faces, rounded helmets, tailored field uniforms, boot/gaiter silhouettes and period-inspired equipment. US-style friendly and grey-green German-style hostile appearances use the same rig.
- Added in-place idle/walk, foot and hand articulation, held-prop aiming/recoil presentation; model movement is derived from actual position change. No survival damage, rates, score or controls changed.
- Body and head hit proxies move with the posing skeleton. Geometry/materials shared by faction/quality, three material groups per actor; release per-instance skeleton and hit geometry on removal. Performance mode gets simplified geometry on deploy.
- Normandy no longer depends on the external modern character model download. Local construction errors fall back to the original procedural character. Other theatres retain their existing optional legacy model and maps.
- Added full browser regression coverage for the original infantry, local fallback, accurate head/body raycasts, motion, cleanup and rendering.

## 2027-01-01 — Part 1B.1 Normandy visual checkpoint
- Replaced randomly scattered Normandy buildings with an authored village crossroads, 14 buildings including a church and a ruin, detailed pitched roofs, doors/windows, shutters, stone walls, hedgerows, grass, sandbags and crates.
- Added eight local CC0 photo-material texture maps, atmospheric sky, distant hills and optional static shadows.
- Use safe obstacle-aware actor spawns and solid building/collider checks without changing the original survival reward, weapon or storage mechanics.
- Improved the default first-person rifle appearance with a rounded original mesh and wood grain; all other weapons and the modern soldier are placeholders.
- Added a real browser visual/layout regression and screenshot option. Other theatre maps remain unchanged.

## 2027-01-01 — Part 1A.3 mobile screenshot correction
- Fixed oversized/floating imported soldiers: calibrated actual animated skinned geometry instead of cached static bounds; use an independent fitting group and conservative standing-cycle height.
- Select exact standing idle/walk animations rather than the first crouched-walk clip, and transition according to actual movement.
- Prevent the player and soldiers walking into each other; an overlapping actor can move away. Avoid division by zero during nearby strafing.
- Extend browser regression with exact animated geometry measurements, animation selection, player clearance, and specific actor-mixer cleanup.
- Show the 1A.3 test build label and version the module URL to distinguish the refreshed preview. No main deployment, asset replacement or map redesign.

## 2027-01-01 — Part 1A.2 survival baseline checkpoint
- Fixed early wave clearance when the final enemy spawns into an empty field. Count enemies after spawning, not before.
- Clear left-over projectile meshes, input and HUD effects on redeploy. Release soldier animation mixers and temporary hidden materials on removal.
- Validate optional model geometry, preserve visible fallback on invalid models/conversion failure and settle on fallback after 10 seconds. Ignore late completion; hide legacy hitbox materials without writing color or depth.
- Add a real Chromium deterministic survival regression: movement, simulated controller aiming/firing, raycast hits, reload, all six wave-one enemies, clear bonus, wave two, damage, defeat, redeploy, saved progress, actual GLB animation and blocked/empty/stalled model cases.
- No Normandy map changes, new mission, new external assets, save schema change or live release.

## 2027-01-01 — Part 1A.1 development checkpoint (v1.0 baseline)
- Correct the favicon and iPhone home-screen icon path to the existing root `icon.png`.
- Guard deployment, armoury and graphics controls until the engine has initialized.
- Show a retry screen for import, initialization and slow-load failures. Resume automatically if a slow import eventually starts.
- Start the render loop only after successful initialization; make synchronous optional soldier-load errors non-fatal.
- Add startup logic tests and a real-browser smoke test for blocked engine, retry, fallback, saved progress, armoury, deployment and pause/resume.
- No mission, map, control mapping, save schema or other theatre changes. Not a Normandy release.
