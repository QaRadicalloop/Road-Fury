# Road Fury 3D

A WebGL2 arcade motorcycle racer with single-player and private WebRTC races built with React, TypeScript, Vite, React Three Fiber, Drei, Three.js, Rapier, Zustand and Web Audio. Everything runs on the client.

## Multiplayer

Choose **Multiplayer**, enter a nickname and select a bike you own. Use **Open lobby** and share the eight-character code or copy the invite link. Friends choose **Join room**, enter the code, connect and press **Ready**. A link pre-fills the code. The host can choose City Outskirts, Countryside, Mountain Road, Final Highway or Full Pass in **Select map**, before opening the room or in the lobby. A new selection resets guest readiness. Nicknames support Unicode and have no fixed length limit. Long names scroll in the lobby and results, and move through a compact label above the rider.

Choose **Rematch** on the results screen to race again with the same code, bikes and route. The next countdown starts when at least two riders remain and everyone still in the room accepts. **Decline** leaves the room and keeps your result. If the host declines, the room closes. Use **New room** to pick another route. Everyone should load the same game version before joining.

Run `node scripts/check-rooms.mjs --rematch` for a two-browser test covering map changes, a long Unicode nickname, two consecutive races, rewards and a decline.

Choose **Multiplayer → Customize rider** before creating or joining a room. Pick a character, top, pants, shoes and visor, then choose **Save outfit**. That preference stays in the browser separately from the progress backup. Use **View 3D** on a lobby entry to inspect the rider and bike. Outfit choices are cosmetic and carry through rematches.

Start with 2–12 riders. Keep the host tab active and the device awake. Everyone loads the grid before the countdown starts. Each browser sends controls to the host, which runs the 60 Hz race and publishes snapshots about 20 times a second. Private races have nitro, wheelies, combat and damage on a clear road without AI, police or traffic. The pause menu only releases your controls. Everyone else keeps racing. Each finisher sees a six-second slow-motion wheelie with their own bike and outfit. The camera holds on the victory pose until every rider has finished, retired or disconnected. Results open after the local clip and the final race update. A rider who stays connected without finishing can keep the room waiting. The host leaving ends the session. Guests who leave mid-race cannot rejoin that race.

Room discovery uses PeerJS public signaling and WebRTC. Players need internet access, a compatible browser and networks that permit a peer connection. A firewall or unavailable signaling service can prevent joining. The game runs without accounts or a game database. Only share invites with trusted friends. Players exchange nicknames, bike choices and gameplay data, and WebRTC can reveal network addresses. The host controls simulation, and local saves can be edited, so this is for casual races.

### If joining stalls

Keep the host lobby open and use the latest code. Guests retry a stalled handshake once. If the game reports no WebRTC route, try the same non-isolated Wi-Fi network or a shared phone hotspot. Some networks block all available routes. The game tries PeerJS defaults plus a second Google STUN address and TCP transport for PeerJS TURN.

For deployments that need additional relay capacity, set the GitHub Actions repository variable `VITE_TURN_ENDPOINT` and rebuild. Use a public HTTPS URL on a service you control that allows the game origin over CORS and returns an array of RTCIceServer objects with TURN URLs, a username and short-lived credentials. Rate-limit issuance. The endpoint URL is visible to every browser. Never put permanent credentials or a provider API key in it. No custom relay is required for direct play.

Run `node scripts/check-rooms.mjs --slow-join` to drop the first join message and delay the next by 14 seconds.

## Save and restore

Coins, owned bikes, selection, settings and history save automatically in the current browser profile. Open **Player Statistics → Export save** to keep a JSON backup outside the browser. Download a fresh copy after changes. In the new browser or after reinstalling, choose **Player Statistics → Import save**, review the totals and confirm **Replace progress**. Import overwrites the current save. Browser data loss cannot be reversed without a previous export. There is no automatic cloud sync.

Use `node scripts/check-rooms.mjs` to test a code-based race, host departure and backup restore. Add `--finish` for a complete competitive sprint or `--live` to use the published game. These checks use two Chrome contexts with independent temporary profiles and connect through the real signaling service.

## Play without a server

Double-click **Road-Fury-3D.html** in the project folder. It contains the entire game, including the 3D models, textures, fonts and audio system. Chrome and Edge need WebGL2 and hardware acceleration. Browser saves for the HTML file and the local web server are separate. The regular dist/index.html is for HTTP hosting.

Choose **Settings → Graphics → Weather** to switch between Dynamic, Sunset, Clear and Rain. Dynamic starts at sunset, fades into rain across the countryside and clears in the mountains. Clear gives a bright blue daytime sky. The weather is simulated and requires no network connection.

## Run locally

Use Node.js 22.12+ with npm for development. From the project directory run the following commands.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. The default port is 5180. If it is occupied Vite chooses the next available port. The server binds to loopback. End users only need a modern browser with WebGL2 and hardware acceleration. Audio begins after a tap or keypress. A persistent cache in .npm-cache keeps package downloads on the project volume.

## Play

Use **Career** to enter five events on Indian Highway. The first four race individual sections with fixed weather and difficulty. Stage five joins them into a 12 km finale. Meet the position goal for one star, win for two, or win within the displayed bike-specific target for three. The first clear pays the displayed bonus once. Your best rating persists. Use the arrows to pick an owned bike before launch.

**Quick Race** offers a full run or one of the four sections, with a choice of weather, difficulty and owned bike. Sprint includes the other riders. Time trial keeps civilian traffic and removes racing opponents. It records your time separately without awarding coins or race wins. The route graphic shows lateral bends over distance with their amplitude exaggerated for readability. **Watch Demo** runs a 24-second automated ride with switching cameras and no save changes. Click Exit Demo or press Escape to leave.

Choose **Play Race** or press Enter from the unfocused home screen to race the full course on the currently selected bike. The opening scene showcases the Veloce until you select an upgraded bike. The free Astra is your starting ride. In **Garage**, drag to rotate, scroll or use + and − to zoom, and use the arrows to compare the four bikes. Unlock with earned coins, then select a bike.

Race 11 opponents on **Indian Highway — Mountain Pass**. The road follows a fixed route through City Outskirts (0–2 km), Countryside (2–5 km), Mountain Road (5–9 km) and Final Highway (9–12 km). The motorcycle follows the direction of the route. The rider shifts across the seat and extends the inside knee as cornering load rises. Hold **V** while steering at race speed to see the knee slider from the front. Lean is progressive at low speeds and reaches roughly 45° on the Astra and 49° on the sport bikes. Steer laterally to overtake, counter outward drift, collect cyan nitro crystals and dodge traffic. Keep left for traffic going your way. Oncoming vehicles use the right side. Clean overtakes restore boost. Pressure from rivals increases on higher difficulty settings. Chase stars indicate police pursuit. Escaping reduces the stars and getting caught briefly cuts speed.

| Action | Keyboard |
|---|---|
| Accelerate / brake | W / S or up / down |
| Steer | A / D or left / right |
| Strong brake | Space |
| Swing bat left / right | Q / E |
| Cycle rear, left and right mirrors | M or tap the mirror |
| Kick left / right | Z / X |
| Nitro | Hold Shift |
| Drift | Hold F with A or D above 22 km/h |
| Wheelie | Tap or hold U on a straight. Brake or turn to lower the front wheel. |
| Cycle chase, handlebar, close, far and front cameras | C |
| Hold for the front three-quarter view | V |
| Horn | H |
| Recover in a safe lane | R |
| Manual downshift / upshift | Comma / period |
| Pause / resume or go back | Escape |

Attacks require a rival alongside you on the chosen side. Press Q or E once per bat swing. Rapid taps queue separate swings. Damage requires a vulnerable opponent in range. Holding the key does not repeat the swing. When health reaches zero you lose time and respawn twice. A third wreck ends the run without a payout. Short sprints scale all ordinary rewards by distance before adding career bonuses. Full-course finish rewards are 2,500 / 1,800 / 1,200 for the podium, 700 for fourth through sixth and 300 thereafter. Add 20 per clean pass, 25 per hit and 500 for a clean run. A clean run requires no damage and no landed attacks. The HUD displays provisional bonuses until the finish. Race Again starts a fresh race.

Wheelies apply throttle and add acceleration with a 5.5% higher speed cap. Nitro takes precedence. Drifting carries some sideways motion after release. The Drift and Wheelie buttons work with a pointer or a second touch.

On mobile use landscape orientation. Hold GAS and use the left-side arrows with a second finger. The fist and boot icons correspond to the side of the screen. Touch size, opacity, tilt and manual gears are configurable. Tilt depends on device motion permissions and a secure context. **Settings** also includes difficulty, four graphics presets, resolution, adaptive scaling, FPS, camera effects and independent volume controls.

Saves use `roadFury.v1` in localStorage, per browser and origin. An origin includes the port. Settings → Gameplay → Reset progress requires confirmation. Race history retains the latest 100 results. Progress is local and editable. There is no paid currency or account service.

## Test and build

```sh
npm run test
npm run e2e
npm run build
node scripts/tour.mjs
node scripts/stunts.mjs
node scripts/production.mjs
npm run offline
node scripts/check-offline.mjs
```

The offline build creates Road-Fury-3D.html at the project root. The offline check opens that file directly in Chrome with the network disabled. With Vite running on port 5180, the tour script checks Career, Quick Race and the demo. The command `node scripts/photos.mjs` captures the reference angles with controlled race positions, weather and bikes in a separate browser context.

Vitest runs deterministic simulation and economy checks. The Playwright suite uses an installed Google Chrome browser, starts or reuses a Vite server on port 5180, and writes PNGs and measurements in reports. Development-only test controls are enabled with `?qa=1`. The production bundle omits them. See [validation](reports/TESTS.md), [graphics and performance](reports/GRAPHICS.md) and [asset licenses](ASSETS.md).

## Deploy

[Play Road Fury on GitHub Pages](https://qaradicalloop.github.io/Road-Fury/). Pushes to `main` run `.github/workflows/pages.yml`, which builds the project and publishes only `dist`. Use `npm run build:pages` for the `/Road-Fury/` base path. The regular `npm run build` still targets the domain root.

For the Pages build, `scripts/pages.mjs` generates a compact lighting map and WebP previews after Vite finishes. The menu starts with the featured bike, lighting, sky and road surface. The remaining race assets load while the menu is open. Entering a race or the garage early shows progress until the required assets arrive. The Pages build losslessly compresses all eight bike files with gzip and versions the startup downloads by file content. Browsers without gzip stream support use the original GLBs. Full textures, the remaining high detail bikes, lighting and Rapier stream in the background. The same axis-aligned box overlap test runs in JavaScript until Rapier is ready. When downloads fail, previews can remain visible. A bike selected before its upgrade arrives may use its distant mesh for the current race. The normal local and standalone builds load all assets up front.

After `npm run build:pages`, run `node scripts/check-pages.mjs` with Chrome installed to exercise both an interrupted and a normal load. Use `node scripts/check-pages.mjs --live` for the published site. Run `node scripts/time-pages.mjs` for a local cold and repeat Chrome test at 1 Mbps with 80 ms simulated latency.

Serve the contents of dist at the root of an HTTPS static site. Retain all asset filenames, subdirectories and license notices. Serve JavaScript modules as JavaScript, .wasm as application/wasm, .ktx2 as image/ktx2 and .glb as model/gltf-binary. Allow same-origin asset requests and blob workers for texture transcoding. Do not open index.html via file URLs. Use `npm exec vite preview -- --host 127.0.0.1` to inspect the production build locally. No backend, external CDN, secrets or paid service is required.

## Architecture

- src/main.tsx and style.css contain screens and touch controls. Zustand in src/game/store.ts handles navigation, versioned settings and rewards.
- src/Scene.tsx runs a fixed 60 Hz simulation with interpolated drawing and a separate canvas HUD. Input, sound and camera work are outside React state updates.
- src/game/race.ts orchestrates racers, combat, police and checkpoints. physics.ts uses analytic road-relative dynamics with Rapier shape intersections. config.ts contains the roster, prizes and section boundaries.
- src/Events.tsx and src/game/tour.ts provide event selection, targets and route profiles. City geometry and window textures live in src/game/city.ts.
- route.ts samples a Catmull–Rom centerline. world.ts streams five pooled road sections. track.ts manages vehicles, rider poses, effects and camera tracking. showroom.ts handles preview lighting.
- scripts/bikes.ts generates the locally shipped GLBs. No generation step is necessary to play.
