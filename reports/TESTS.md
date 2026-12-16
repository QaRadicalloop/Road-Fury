# Test report

## Laptop rendering pass

All 28 unit tests passed, including rider instance visibility and exact curvature lookup. TypeScript, Vite and the standalone build succeeded. Two Chrome production races on each build opened and paused with no captured JavaScript, console or HTTP errors. See [measurements](GRAPHICS.md) for the remaining performance issues. The rebuilt standalone file was not independently benchmarked.

## Earlier fixed-resolution pass

All 26 unit tests passed, including the complete 12 km simulation. The production and standalone builds succeeded. Chrome opened the standalone file with networking disabled, selected clear weather, launched a race, exercised the front camera, wheelie and turn inputs, then paused without console errors.

The latest [fixed-resolution race check](GRAPHICS.md) exercised the city and mountains with AI and traffic and recorded no JavaScript or WebGL console errors. Rendering tests cover interrupted scenery streaming and preservation of wheel pivots, paint, emissive color and material values during batching.

## Prior checks

Run on 16 December 2026 with Node 22.22.0 and npm 10.9.4 on Windows.

| Check | Result |
|---|---|
| Dependency installation | Passed. Installed packages on D: and repeated npm install using the local cache. |
| npm run test | 24 Vitest tests passed |
| npm run e2e | 3 Playwright tests passed in headless Google Chrome after the career update, before the stunt controls |
| npm run build | TypeScript and Vite production build passed. Rapier bundle size warning documented in [graphics](GRAPHICS.md). |

The separate `node scripts/production.mjs` smoke test served dist locally, selected Ultra, opened the race, accelerated and paused. It verified that the production test hook was absent and saw no HTTP or JavaScript errors.

The offline smoke test opens the self-contained file with networking disabled, selects daylight, accelerates in the race, uses the V front camera, steers left, and pauses. Weather unit tests cover transitions, selection and the dry tunnel.

## Stunts and rendering

Two unit tests check the extra acceleration, speed cap, braking, nitro independence, slide in both directions and return to grip. Chrome checked the U key, pointer-operated Drift button with left steering and normal release. See [wheelie](wheelie.png), [drift](drift.png) and [measurements](stunt-performance.json).

## Career and Quick Race

Three additional unit tests cover all five stage grids, segment goals, first-clear bonuses, save decoding, star retention, the automated demo and time trial rewards. Run `node scripts/tour.mjs` with the development server on port 5180 for an additional Chrome walkthrough. This test accelerates normally, then places the rider just short of the finish to verify unlocks, stage restart, solo setup, demo exit and persistence. Synthetic finish times in the screenshot are for validation only.

[Showroom](menu.png) · [Career](career.png) · [Quick Race](quick.png) · [City sprint](sprint.png) · [Automated ride](demo.png) · [Landscape](mobile-quick.png)

## Earlier graphics revision

[Starter corner](starter.png) · [Rear corner](corner.png) · [Daylight grid](race-day.png) · [Numbered racing suit and front lean](lean.png) · [Sunset](sunset.png) · [Storm](rain.png) · [Mountain chase](ridge.png) · [Offline gameplay](offline.png) · [Live steering on the Astra](offline-turn.png)

The staged weather and camera captures use deliberately set positions, poses and bike selection in the development build. The offline screenshot shows ordinary gameplay on the starter bike. All are WebGL renders.

## Coverage

- The cornering tests cover speed, curvature and changes of direction. They sample 61 lean angles in each direction on each of four bikes with and without hard braking. The inside slider stays above the local road plane and within 3 cm of it at full lean. These mesh checks exclude crashes, collisions and rough terrain.
- Vitest checks the countdown, all 11 AI starts, throttle, steering in each direction, hard braking, manual shifting, camera state, five-second nitro consumption, max speeds, sided attacks, range, cooldown, Rapier shape intersection, recovery, DNF, lane direction, safe respawn distance, route continuity, police escape and capture, checkpoint order, awards, duplicate submissions, purchases, and corrupt save fallback.
- The full-course tests in Vitest and Chrome advance every 1/60 s step on Easy. A scripted rider holds the throttle, chooses an open left lane and spends nitro. The Astra finished first after 432.75 simulated seconds with all four gates, 64 clean passes, zero crashes, and a single 3,780 coin payout. The simulation runs faster than wall time and does not render every step.
- Desktop Playwright navigates the menu, switches graphics presets, checks locked bikes, grants a test balance, purchases and selects Raiden, refreshes, starts a race, presses throttle and nitro, changes cameras, pauses, resumes, restarts, exercises combat, and confirms the payout persists once. This separate screenshot run sets up specific race positions to make each section repeatable. Its results are illustrative.
- The landscape browser test injects three simultaneous touch points, verifies active input and throttle, releases them and exercises pause and resume. The browser suite watches for script exceptions and failed HTTP responses.
- Screenshots were inspected for framing, gaps, control overlap, visibility and bike differences. Revisions addressed wheel shadows, body panels, vegetation, distant slope transitions, button accessibility names and attack frequency. This is sampled coverage. It does not verify every frame, OS, physical device, playback volume or every combination of settings.

## Screenshots

[Menu](menu.png) · [Astra](garage-0.png) · [Raiden](garage-1.png) · [Bavaria](garage-2.png) · [Veloce](garage-3.png)

[Countdown](countdown.png) · [Race](racing.png) · [Handlebars](handlebar.png) · [Mountain](mountain.png) · [Combat](combat.png) · [Bridge](bridge.png) · [Tunnel](tunnel.png) · [Full-race result](complete-race.png)

[Mobile menu](mobile-menu.png) · [Landscape touch input](mobile.png)
