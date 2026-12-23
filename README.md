# Torii Defenders

An anime-style tower defense game. Place heroes beside the road, upgrade them until they awaken, and stop the spirits from reaching the torii gate.

Play: https://game-kasv.github.io/torii-defenders/

- 12 heroes with elements, ranges and two upgrade paths that change how they look
- 3 maps, 3 difficulties, 30 waves and an endless mode
- Single player now, online co-op is next

## Files

- `index.html`: drawing, menus and controls
- `sim.js`: the game rules, with no browser code, so a co-op server can run the same file
- `tests/bot.js`: a bot that plays every map to check the difficulty (`node tests/bot.js`)
