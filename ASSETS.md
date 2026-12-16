# Road Fury 3D asset register

Paths are relative to the project. All game assets load locally. The visual references were used for design direction only. No commercial bike logos, game assets or manufacturer data ship with this project.

## External assets

|Asset|Runtime file in public/assets|Source and creator|License|Dimensions / LOD|
|---|---|---|---|---|
|Road aggregate, cracks, ambient occlusion, roughness, metal and normals|asphalt_02_diff_2k, asphalt_02_arm_2k, asphalt_02_nor_gl_2k, each .ktx2 plus .jpg fallback|[Asphalt 02](https://polyhaven.com/a/asphalt_02) by Rob Tuytel|[CC0](https://polyhaven.com/license)|2048 by 2048 per map, mipmapped|
|Ground cover|grass.ktx2 and grass.jpg|[Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) from Poly Haven|[CC0](https://polyhaven.com/license)|2048 by 2048, mipmapped|
|Specular reflections and diffuse illumination|venice_sunset_1k.hdr|[Venice Sunset](https://polyhaven.com/a/venice_sunset) by Greg Zaal|[CC0](https://polyhaven.com/license)|1024 by 512 HDR, prefiltered by Three.js|
|Daylight mountains and conifer foliage|day.png and pine.png|OpenAI ImageGen, generated for this project|Generated output, subject to applicable OpenAI terms|Day panorama and transparent foliage texture mapped on instanced crossed geometry|
|Sky, clouds and distant peaks|sky.png|Generated with OpenAI ImageGen for this project|Generated output, subject to the applicable OpenAI terms|1942 by 809, distant backdrop only|

The asphalt and terrain maps were encoded as UASTC KTX2 with Basis Universal. JPG files are the source and browser fallback. The Basis transcoder under public/basis comes from Three.js, see its README and Apache 2.0 notice. Fonts are local Latin subsets via Fontsource. Anton, Barlow and Barlow Condensed are under SIL OFL 1.1. Lucide icons are distributed under the ISC license with the Feather attribution. License notices are included under public/notices.

## Original assets

Original procedural art, models and audio were produced specifically for this project. Use with the project under the project license. Mesh counts for every exported bike are generated in [bikes.json](public/assets/bikes.json). Values in the garage are fictional game parameters.

|Asset|File or generator|Geometry, resolution and LOD|
|---|---|---|
|Astra 100, black commuter|public/assets/bike0.glb and bike0-lod.glb|Narrow tires, twin rear springs, rectangular lamp, chrome exhaust, bench seat|
|Raiden R15, blue sport|public/assets/bike1.glb and bike1-lod.glb|Shorter sport frame, blue wheels, raised tail and blue fairings|
|Bavaria RR, white superbike|public/assets/bike2.glb and bike2-lod.glb|Longer wheelbase, high tail, racing tricolor panels|
|Veloce V12, red concept|public/assets/bike3.glb and bike3-lod.glb|Wide rear tire, long nose, LED strips and twin short exhausts|
|Jacket, boots, gloves, full-face helmet and rider rig|src/game/rider.ts and src/game/suit.ts|Custom anatomical cross sections, 512 × 512 suit and helmet patterns, 320 × 240 numbered screens, 256 × 256 leather relief, jointed limbs, knee sliders, dynamic cornering poses in src/game/corner.ts, shared geometry|
|Car, SUV, truck, bus, auto-rickshaw, scooter, motorcycle, police SUV and police bike|src/game/vehicles.ts|Grouped procedural meshes and bike LODs with preset-dependent trim|
|Road, mountains, bridge, tunnel, buildings, fields, signs and spectators|src/game/route.ts and world.ts|Streamed 120 m sections, instanced props, 768 by 144 canvas signs|
|Leaf clusters, grandstand crowd and window facades|src/game/foliage.ts and src/game/world.ts|Seeded 512 by 512 tree clusters, 1024 by 320 crowd texture and 512 by 256 window grid, distance culled|
|Dusk skyline, urban light strips, overhead arches and window grid|src/game/city.ts|Original instanced geometry and a shared procedural 512 × 1024 window atlas. Road reflections are approximated in the surface shader.|
|Menu overlook, rotating garage platform, rails and lights|src/game/showroom.ts|Procedural meshes, 512 by 512 planar reflection|
|Sky dome, cloud motion, fog, wet road response, rain and wheel spray|src/game/weather.ts|Original GLSL, dynamic lighting and particle geometry|
|Distant racers|src/game/lod.ts|Batched vertex-colored geometry built from the reduced bikes and original rider rig at runtime.|
|Contact shade and particle sprites|src/game/assets.ts and track.ts|128 by 128 generated radial gradients|
|Engines, air, skids, horns, pursuit, impact, boost, cues and music|src/game/audio.ts|Original Web Audio synthesis and sequencing, no sample files|
|Wordmark, helmet badge and flag|src/main.tsx and style.css|Original CSS lettering and inline vectors|

Run `npm run models` to regenerate the eight Meshopt-compressed GLBs from scripts/bikes.ts. The sports bikes share a platform and detail library. Bodywork is procedural and uses material finishes, without bespoke baked texture sets or scanned parts. The human rig uses closed-form limb poses, without a skinned character or motion capture. Environmental prop counts vary with section and graphics settings.
