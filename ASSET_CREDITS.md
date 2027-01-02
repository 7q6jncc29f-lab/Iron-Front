# Asset credits and licensing

No new third-party assets were added in Part 1A.1 or 1A.2. The following are inherited from the supplied V1.0 baseline; the soldier asset's upstream license and exact redistribution chain must be independently verified before release/replacement.

| Asset | Source | License/status |
|---|---|---|
| Three.js r160.1 and loader utilities | https://github.com/mrdoob/three.js / jsDelivr | MIT; pinned to 0.160.1 |
| Optional imported soldier (modern, not WWII historical uniform) | https://github.com/cktang88/3d-fps (public/assets/models/characters/soldier.glb); baseline README credits BAMEN, FREE Military Soldier Rigged: https://sketchfab.com/3d-models/free-military-soldier-rigged-e9c56308a67d4a3db62e914fafa4d198 | CC BY 4.0 per baseline README; verify upstream license and attribution before release. Adapted upstream and scaled/positioned in Iron Front. https://creativecommons.org/licenses/by/4.0/ |
| Procedural buildings, textures, weapons, soldier fallback, audio and icon | Existing Iron Front repository | Inherited project assets; no external asset added in this checkpoint |

The optional model was fetched, parsed and animated in the Part 1A.2 Chromium regression; its source/redistribution license was not independently verified. It is not required for deployment. No new copyrighted game assets, models or paid resources are included.

## Part 1B.1 — Normandy material maps

The following CC0 material textures were obtained from [Poly Haven](https://polyhaven.com); their downloaded 1k maps were checked against the source MD5 hashes and converted to WebP for this project. See [Poly Haven's CC0 license](https://polyhaven.com/license).

| Local maps in assets/normandy | Source |
|---|---|
| stone-albedo.webp, stone-normal.webp | https://polyhaven.com/a/stone_wall |
| roof-albedo.webp, roof-normal.webp | https://polyhaven.com/a/roof_slates_03 |
| cobbles-albedo.webp, cobbles-normal.webp | https://polyhaven.com/a/cobblestone_floor_13 |
| plaster-albedo.webp | https://polyhaven.com/a/plastered_wall |
| grass-albedo.webp | https://polyhaven.com/a/leafy_grass |

Village geometry, building details, original procedural sky, hedgerows, and the stylized first-person starter-rifle mesh/wood texture were authored for this project. No copied game geometry is used.

## Part 1B.2 — original Normandy infantry

`infantry.js` is an original project-authored character mesh, weighted skeleton, two low-detail period-inspired uniform appearances, procedural cloth material and in-place motion. No external model, texture, animation, protected game mesh, insignia or photo is embedded in the new infantry. The original modern GLB remains an optional legacy asset **only when selecting another theatre**; its existing attribution and redistribution verification caveat above remain applicable.

General historical appearance references (not imported images or models):
- U.S. Department of War, *Common Threads: Army* — European-theatre olive-drab clothing, steel helmet and canvas leggings: https://www.war.gov/Multimedia/Experience/Common-Threads/Common-Threads-Army/
- Smithsonian National Museum of American History, M-1 helmet collection entry: https://americanhistory.si.edu/collections/object/nmah_1081287
- Australian War Memorial, German 1942 pattern field-grey helmet collection entry: https://www.awm.gov.au/collection/C108685 (shape and period colour reference only; no political or unit markings used).

A candidate downloadable rig was identified but no verified, dependable redistribution/download was available in the workspace; the author chose an original rig rather than importing uncertain assets. These character appearances are stylized approximations, not verified museum replicas.

## Part 1B.3 — first-person visuals

`viewmodel.js` is entirely original project-authored display geometry and deterministic procedural wood, metal, cloth and skin textures, plus procedural flash and smoke sprite textures. No third-party weapon, hand, uniform, animation or effect asset is included. The starter-rifle resemblance is stylized, not a verified historical replica. No changes to inherited legacy credits.

## Armoury / audio checkpoint — original sound effects

Six fictional game gunfire one-shots generated for this project using OpenAI Sound, from an original 12-second effects reel. Each was trimmed, downmixed, resampled to 32 kHz PCM16, normalized and tail-faded for responsive browser playback. `assets/audio/{rifle,smg,heavy}-{a,b}.wav` contains the final six separate non-musical effects (~175 KB total). These are stylized synthetic/design sounds, not model-specific real-world firearm recordings. Existing game sound synthesis remains only for the explosion and cached emergency fallback; no copyrighted recording, speech or music added.

## Part 1C.1 — campaign

Original fictional mission and procedural objective ring/marker authored for this project. No new third-party assets or music.

## Part 1D.2 — campaign combat
Original procedural NPC navigation, hit/fall poses and HUD feedback; no new third-party assets or sounds.

## Part 1D.3 campaign weapon models
Original procedural geometry and animation built in viewmodel.js, using the existing authored material palette and textures. Period-inspired visual variants (not verified historical replicas); no imported gun meshes or new third-party assets.

## Part 1D.4 campaign enemy infantry
Original procedural meshes and tileable camouflage texture (no museum images or external meshes embedded). Historical design references only: Australian War Memorial, Waffen SS M42 Spring-Autumn B camouflaged smock: https://www.awm.gov.au/collection/C106357 ; German M1942 steel helmet: https://www.awm.gov.au/collection/C108685. Neutral depiction of opposing WWII forces, without ideological emblems. Stylized approximation rather than museum-accurate reconstruction.

## Part 1D.6 mixed enemy squad
Original procedural role silhouettes and warning effects; no new third-party assets. The mortar, rocket launcher and MG42 silhouettes are stylized, nonfunctional visual props, and the explosive attacks use arcade warning zones rather than real-world weapon simulation.

## Part 1D.7 — Normandy opponents
Original procedural skin refinements and movement-driven IK animation authored in infantry.js; no external model, texture, animation or motion capture imported. Existing uniform references and asset credits remain applicable.

## Part 1D.8 — River town
Original procedural fictional river-town level, church, two-arch bridge, vehicles and static gun emplacements authored in normandy.js; existing local CC0 textures reused. No film-set geometry, imagery, music or other third-party assets copied.

## Part 1D.9 — Ruined building geometry and materials
Original procedural fractured wall topology, arch/window and rubble geometry, timberwork and shader authored in normandy.js. Existing CC0 Poly Haven texture assets reused for stone, plaster and roof; no new third-party media or models.

## Part 1D.10 — Cover and stance
Original procedural fighting ditches, timber lining and sandbag positions built using existing project geometry and local CC0 texture maps. No new external assets or audio.

## Part 1D.11 — Battlefield sound effects
Four original Sound-generated local effects (blast.wav and cry-a/b/c.wav) edited into short mono 22.05 kHz PCM WAVs, trimmed, peak-normalized and faded; no third-party recordings or music. Existing gunshot samples unchanged.

## Part 1D.12 — River Town road and damaged buildings
Original road surface shader, camber, kerbs, footpaths, drainage strips, interior structure and rubble variants authored in normandy.js using existing local CC0 photo materials. The new road is a stylized period bound-gravel/tar surface, not a verified reproduction of a particular historic street. No new external media or meshes.

## Part 1D.13 — Damaged bridge
Original fractured bridge mesh and river debris authored in normandy.js, using existing local CC0 materials. User-supplied photo used only as visual inspiration for structural damage; no photograph, external mesh, or exact bridge reproduction included.

## Part 1D.14 — Smoke
- Original procedural smoke sprite texture generated in viewmodel.js; no new external art, textures or audio added.

## Part 1D.15 — Environment damage
- Original generated impact-mark texture, furniture, rubble and vehicle damage geometry; reuses existing local CC0 material maps. No new third-party assets.

## Part 1D.16 — Enterable ruins
- Original ground-floor geometry and matching collision; reuses existing material assets. No new third-party resources.

## Part 1D.17 — Collapse and close-range action
- Original procedural rubble and blade mesh; reuses existing materials, vehicle model and sound effects. No external assets added.

## Part 1D.18 — Architectural detail and period road finish

All new signs, architecture meshes, road details and weathering shaders are original procedural art, reusing existing CC0 material maps listed above. No new external assets.

## Part 1D.19 — Shopfronts, timber gables and road wear

All new window, timber, roof, road and masonry details are original procedural art using the existing CC0 material maps. No new external assets.

## Part 1D.21 — Outer districts, localized breaches, launcher and first aid

New building geometry, debris, breach clipping, medical pouch props and launcher viewmodel are original procedural assets. Existing CC0 material maps and original explosion audio reused; no new third-party assets.

## Part 1D.24 — Environment graphics handover

Procedural geometry and shaders from the user-supplied Iron_Front_1D24_for_GPT.zip (Claude handover). Existing textures and all other asset files match 1D.21 byte-for-byte; no new third-party downloads or assets.

## Part 1D.28 — Infantry, armour and effects handover

Original procedural material wear, geometry and effect additions from user-supplied Iron_Front_Everything_for_GPT.zip (Claude handover); no new external asset files.

## Part 1D.29 — Normandy German uniform reference

Original procedural meshes, cloth patterns and insignia for negative historical enemy depiction. Reference only (no reference photos or third-party artwork copied): Australian War Memorial M42 reversible smock REL/07687 (https://www.awm.gov.au/collection/C106357), M1942 helmet REL/14824 (https://www.awm.gov.au/collection/C108685), early SS tunic REL/21109 (https://collection.awm.gov.au/C110179); sleeve rank placement and chevron system informed by https://www.medalbook.com/europe/germany/third-reich-1933-1945/organizations-of-the-third-reich/s-s/waffen-s-s/insignia/uniform-insignia/sleeve-insignia/sleeve-rank-insignia-5/waffen-ss-unterscharf%C3%BChrer-sleeve-rank-insignia-16. Stylised approximation, not museum-grade reconstruction.
