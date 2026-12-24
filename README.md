# EMBERVALE

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/rumengling91-art/open-world-game/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/rumengling91-art/open-world-game/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Bounty page: https://make.fun/bounty/best-open-world-game-20261224-0000

An open-world valley under fog, with one rule that bites: **every beacon
you light pushes the fog back — and wakes the wardens faster.** Explore
five biomes (village, pinewood, frostpeak, mirror lake, sunscar dunes,
old ruins), talk to villagers, follow the quest chain, collect 12 sun
shards, fight wolf wardens with your sword, and light all 8 beacons to
bring back the dawn. Day turns to night; the minimap only shows country
your beacons have cleared.

## Play
Open `game/index.html` in a desktop browser. WASD/arrows move, SHIFT
sprint, E interact, SPACE sword, M mute. No network, no dependencies.

## Structure
- `game/index.html` + `game/src/world.js` (valley, biomes, beacons,
  quests), `render.js` (painted renderer, fog-of-war minimap),
  `game.js` (exploration, combat, day cycle)
- `screenshots/` real renders via deterministic `?shot=cover|village|wilds|dawn`
- `main.ts` hand-in: validates the entry, copies game + screenshots, writes dossier
