# Emerald Park

Open Horse Racing in the Road Fury main menu or visit `horse.html` on the same web host. The separate browser entry keeps bike assets, controls, economy and multiplayer rooms independent. The single-file offline motorcycle export remains bike-only.

Race one lap around the 800 m dirt oval. Hold W or ↑ to gallop. Use A/D or ←/→ to move across the track. The horse follows the bends automatically. Hold Shift or Space while galloping to sprint. Release sprint to recover stamina. Tap U or the Rear button during the race to slow down, lift the front legs and land. Hold Gallop to resume. There is a 4.5-second cooldown between rears. Follow another horse to draft and move inside before bends to shorten your line. Escape pauses solo racing. On a phone, use landscape mode and hold Gallop while tapping the other controls.

Solo fills the field with five AI horses and records your best time locally. Choose Multiplayer, enter your name, create a room and send the six-character horse code or invite link to friends. Guests enter their names and join. The host starts once everyone has joined. AI fills remaining slots. The race ends after everyone finishes, 25 seconds after the winner or after two minutes. DNF means did not finish.

Keep the host tab in the foreground. PeerJS and WebRTC require compatible networks. The host simulates the race at 60 steps per second, and connected guests receive updates roughly 20 times per second. Host departure ends the room. No accounts, new relay service or database are required.

Run `npm run dev` for local play. Use `npm run test` for unit tests. Run `node scripts/check-horse.mjs` for a solo race, add `--multi` for a two-browser race, or run `node scripts/check-turf-touch.mjs` for landscape touch checks. Append `--live` for Pages. Run the scripts separately with Chrome installed.

See [horse model credits](public/notices/horse.txt).
