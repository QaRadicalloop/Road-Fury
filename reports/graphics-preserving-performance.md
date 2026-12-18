# Race frame timing

Chrome with Intel UHD Graphics 620 via ANGLE D3D11. The benchmark used High, sunset, 100% resolution and a 1366 × 768 drawing buffer. Adaptive settings were off on both versions. Each sample covers 9.3 seconds of active racing after a stationary warmup. The measurements exclude setup and shader preparation at the grid.

| Section | Build | Average FPS | 95th percentile frame (ms) | Longest frame (ms) | Frames over 50 ms |
|---|---|---:|---:|---:|---:|
| City | Original | 37.40 | 36.1 | 664.3 | 9 |
| City | Updated 1 | 49.89 | 33.0 | 55.7 | 1 |
| City | Updated 2 | 49.65 | 32.4 | 69.0 | 3 |
| City | Updated 3 | 48.58 | 30.9 | 55.7 | 3 |
| Mountain | Original | 44.40 | 37.1 | 51.8 | 2 |
| Mountain | Updated 1 | 32.58 | 49.5 | 389.0 | 15 |
| Mountain | Updated 2 | 46.16 | 33.4 | 59.9 | 3 |
| Mountain | Updated 3 | 46.41 | 34.1 | 61.4 | 4 |

The city saw fewer long frames after warming mirror shaders on the grid. The mountain measurements varied, including a cluster of stalls near 6.32 km on one run. These short samples do not establish sustained 60 FPS or performance over a full multiplayer race. The change moves some one-time GPU work to the grid and may add startup time.

## Reproduce

Start the local game on port 5180 with `npm run dev -- --host 127.0.0.1 --port 5180`. In a second PowerShell terminal, set `$env:PROFILE=1` and run `node scripts/benchmark.mjs my-run`. The test uses Chrome and writes screenshots and JSON under `reports/`. The measurements above used the same script on local port 5191 with temporary output paths.

A separate browser check kept the drawing buffer at 1024 × 576 during rain with adaptive scenery scheduling enabled. It covered High → Ultra → High, mirror and camera switches, acceleration and braking.
