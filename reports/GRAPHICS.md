# Rendering and performance

## Laptop follow-up

Windows reports a 60 Hz display with Intel UHD Graphics 620 and an i7-8650U. All measurements below used Chrome at 1366 × 768, High, 100% resolution, adaptive off, Sunset, with unchanged multisampling, lighting and shadow settings.

### Production build

Two tests of the city start used the Play Race button and held W. After 6 seconds, each measured 15 seconds of animation frame intervals, then paused. No test hooks, invulnerability or adaptive resolution. Simulation events and traffic encounters may differ. Use `node scripts/production-race.mjs` after building to sample dist alone, or supply two local build directories as arguments.

| Run | Build | FPS | p95 interval | Worst | Frames over 50 ms |
|---|---|---:|---:|---:|---:|
| [First](production-first.json) | Previous | 24.44 | 61.5 ms | 330 ms | 57 / 367 |
| First | Current | 21.57 | 94.5 ms | 405.8 ms | 98 / 324 |
| [Reverse](production-race.json) | Current | 22.04 | 72.9 ms | 415 ms | 105 / 332 |
| Reverse | Previous | 15.90 | 136.6 ms | 250.2 ms | 116 / 239 |

No reproducible FPS or smoothness gain across both comparisons. Both updated runs had a longer worst frame, despite fewer draw calls. Significant stalls remain in actual play. The device had approximately 2.5 GiB available memory and 0.8 GiB free space on C at one point during development. The tests do not identify a single limiting hardware component.

### Controlled development samples

| Section | Previous → current FPS | Previous → current p95 interval | Previous → current worst frame |
|---|---:|---:|---:|
| City | 23.94 → 23.81 | 61.3 → 66.8 ms | 240.1 → 86.9 ms |
| Mountains | 27.73 → 23.21 | 58.8 → 69.2 ms | 114.9 → 106.7 ms |

The [previous sample](release.json) and [current sample](laptop.json) show lower peak stalls but worse 95th percentile intervals. Neither met 16.7 ms consistently. Short runs fluctuate with hardware load and cache state. The mountain run measured a lower average. Do not infer an FPS increase from fewer draw calls.

Separate instrumented runs with PROFILE=1 counted the median main and shadow draws over the final 100 rendered callbacks per section. City main draws fell from 462 to 204 and shadow draws from 139 to 77. Mountain main draws fell from 262 to 137 and shadow draws from 127 to 57. See [before](profile.json) and [after](city-batches.json) for timing under instrumentation. The script prints counts to the terminal.

Riders reuse repeated mesh parts through instancing. City facades use two persistent buffers per block. Traffic bodywork shares material draws and scenery updates matrices on rebuild. Physics reads curvature directly and reuses the AI proximity list. A separate shadow filter experiment did not help consistently and was removed. Comparing the two fixed starting views against the prior release, 3,250 city pixels and 28 mountain pixels differed out of 1,049,088, mainly small rounding differences. This does not test every camera, weather condition or location.

## Fixed-resolution race optimization

16 December 2026, headless Chrome using Intel UHD Graphics 620 via ANGLE D3D11. High at 1366 × 768, 100% resolution, sunset and adaptive scaling off in both runs. No change to texture sizes, shadow resolution, rider detail or the number of visible road sections. Earlier adaptive results below use smaller buffers.

| Section | Mean FPS before → after | 95th percentile frame interval | Worst frame |
|---|---:|---:|---:|
| City grid | 11.24 → 23.94 | 154.5 → 61.3 ms | 912 → 240 ms |
| Mountain road | 8.94 → 27.73 | 205.1 → 58.8 ms | 740 → 115 ms |

[Baseline](baseline.json) and [release](release.json) are single short samples. [First pass](optimized.json) and [HUD pass](final-race.json) capture intermediate revisions. System load, shader caches, traffic positions and distances covered vary. These observations do not isolate individual changes. A steady 60 FPS requires 16.7 ms per frame and was not achieved. Occasional stalls remain, including when new scenery enters view.

To repeat, start the development server with `npm run dev -- --host 127.0.0.1 --port 5180 --strictPort` and run `node scripts/benchmark.mjs repeat` with Chrome installed. Each test warms up for 3.5 seconds and records animation frame callbacks for 9.3 seconds with throttle held, starting at 0 and 6200 m with the AI grid and traffic. The test bypasses countdown and protects the player from damage. Results and starting screenshots go to reports.

Rigid motorcycle components share draws per pivot with per-vertex PBR parameters. The HUD caches fixed artwork at its original resolution. Hidden rider rigs skip matrix propagation. Scenery construction and buffer retirement share a soft 0.9 ms preparation budget per frame with synchronous catch-up on jumps. Signs, traffic variants and instance buffers are reused. Opaque foreground surfaces render ahead of the sky. The existing adaptive option can still reduce detail and pixel count under load. Disable it to hold a fixed quality.

## Earlier measurements

Measured after adding career mode and before the stunt update on 16 December 2026 in headless Chrome on Windows. WebGL reported ANGLE, Intel UHD Graphics 620, Direct3D 11. Tests used the Vite development server, default browser frame scheduling and adaptive render scaling.

| Scene | Browser viewport | Last drawing buffer | Frames | Mean FPS | 95th percentile frame interval |
|---|---|---|---:|---:|---:|
| Mountain Road, High | 1366 × 768 | 819 × 460 | 69 | 16.80 | 101 ms |
| Mountain Road, Low | 1366 × 768 | 639 × 359 | 98 | 23.80 | 64 ms |
| City start, touch emulation | 896 × 414 | 537 × 248 | 45 | 12.79 | Not sampled |

[Desktop raw data](performance.json) and [touch raw data](mobile-performance.json) are from the last Playwright run. The desktop test waited 1.7 seconds after each preset switch and counted animation frames for at least 4.1 seconds. The touch scenario sampled at least 3.5 seconds after resuming. Resolution changes during measurement. The scenes are sequential samples, so traffic, camera motion and visibility can vary.

**The 60 FPS desktop goal was not sustained on this integrated GPU.** For this class of device start with Low and automatic scaling. The touch sample used the desktop GPU and cannot establish physical phone performance, thermal stability, input latency or battery use. No claim of a stable frame rate across browsers or devices is made.

## Stunt update

A [separate 5-second Chrome run](stunt-performance.json) on the same GPU measured 36.95 FPS on High (819 × 460, 49 ms at the 95th percentile) and 34.75 FPS on Low (639 × 359, 45 ms at the 95th percentile). Views and background CPU load varied between runs, so the difference is indicative only. The adaptive renderer batches distant riders, limits distant scenery, reuses shadow targets and reduces shadow refresh frequency under load. Paused menus render less often. Sector streaming and shader warmup can still cause occasional stalls.

## Pipeline

The renderer uses WebGL2, ACES filmic tone mapping, PBR, HDR environment reflections, MSAA, soft contact decals and distance fog. Asphalt has normal, roughness and baked occlusion maps. The garage uses a live planar reflection. Ultra adds an HDR postprocessing pass with threshold bloom. The models are Meshopt-compressed GLBs. The four 2K UASTC textures use the Basis transcoder, with local JPGs for fallback. The scene and physics modules are loaded independently. The production tree is about 50.4 MB including fallbacks. The separate self-contained HTML is 65.2 MB with inline assets. Vite warns about the Rapier compatibility module (4.34 MB minified, about 1.65 MB gzip including inlined WebAssembly). A cold load may take several seconds.

Low disables sun shadows, reduces internal resolution and vegetation, and simplifies vehicle trim. Medium, High and Ultra use 768, 1536 and 3072 pixel shadow maps respectively. GPU capabilities can further restrict multisampling and high settings. Desktop users can force a lower resolution or show FPS. All presets use the same 2K source maps and mip chains. Geometry and material reuse, cached vehicle variants, instancing, five active road sections and a sixth staging slot and lateral Rapier cuboids limit simulation and draw overhead. Rider transforms and the HUD update outside React renders.

## Visible limits

- Original procedural bikes have mechanical details and separate wheel pivots. The sport variants share parts and use stylized panels. No licensed OEM scans, woven carbon texture sets, 4K maps or individually modeled tire deformation.
- The rider is articulated. Hands, knees, clothing and other vehicles may intersect in extreme poses. Contact shadows and asphalt AO approximate occlusion. There is no full-scene screen-space AO or physically simulated crash ragdoll.
- Shops, spectators and civilian bodywork are simplified. Scenery repeats, with occasional geometry intersections, distant pop-in and visible terrain joins. Near terrain is 3D. The sky dome blends panoramic textures with animated cloud drift, fog and changing light. Simulated rain adds wheel spray, puddles and sky reflections. Clouds are not volumetric and wet asphalt does not mirror individual vehicles.
- Physics use a stable road-relative approximation. The route controls forward heading, steering changes lateral placement, speed and turn drift. Braking is blended. AI, police pathing and traffic avoidance are heuristic and can overlap, especially at very high relative speeds.
- Sound is synthesized. Real-world engine recordings, full spatial acoustics, physical-device tilt calibration, and prolonged memory or thermal testing were outside this validation. Replay is a fresh race, without a recorded ghost or video playback.
