# Torii Defenders

An anime-style tower defense game. Place heroes beside the road, upgrade them until they awaken, and stop the spirits from reaching the torii gate.

Play: https://game-kasv.github.io/torii-defenders/

- 13 heroes (one secret) with elements, ranges and two upgrade paths that change how they look
- 3 maps, 3 difficulties, 30 waves and an endless mode
- Jade, a lasting currency you earn at the end of a run, and a shop with costumes, pets, boosts and a secret hero
- Single player, and online co-op for up to 4 players with a room code

## Files

- `index.html`: drawing, menus and controls
- `sim.js`: the game rules, with no browser code, so a co-op server can run the same file
- `logo.svg`, `icon.svg`: the logo and the app icon
- `tests/bot.js`: a bot that plays every map to check the difficulty (`node tests/bot.js`)
- `config.js`: the address of the co-op server. Empty hides the Co-op button
- `server/`, `wrangler.jsonc`: the co-op server for Cloudflare Workers. It runs the same `sim.js`
- `tests/room.mjs`: plays a co-op game against the server code (`node tests/room.mjs`)

## Try co-op on your own computer

Run `npx wrangler dev` in one window and `python3 -m http.server 8000` in another, then open http://localhost:8000 in two browser windows.
