# LOWWATER ATLAS

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Abkhas/best-open-world-game-20261224-0000-entry-a/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Abkhas/best-open-world-game-20261224-0000-entry-a/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

**LOWWATER ATLAS — ink a 60 m causeway or the tide greys the village: ferry 12 parcels across 14 priced routes to ink 7 stilt villages open under 9 landmarks before the flood**

A complete original open world game. A drowned valley of 7 stilt villages.
You are the ferryman-atlas: walk and hand-ferry **12 parcels** between
villages across **14 priced causeway/ferry routes**, under **9 named
landmarks**, in an **8-minute run**. Your core verb is **INKING**: staking
and raising a causeway across the mudflat permanently inks that route onto
the atlas — the causeway stays raised, walkable and lit on the map, and the
village it reaches turns from grey cut-off to inked-open, beacon lit,
villagers waiting. A village you do not ink before its tide window floods:
stilts in teal water, beacon dark, grey on the map, its parcels lost.

**Win:** ink at least 5 of 7 villages and deliver at least 9 of 12 parcels
before the final tide. Score is painted on the Atlas Dock tally board.

## Play

Open `game/index.html` in desktop Chrome (static files, no network, no build
step), or serve the repo with `node serve.ts` and open http://localhost:8080.

- **WASD** walk (mud sucks, inked planks are fast, wading drags)
- **Mouse drag** orbits/aims the camera, wheel zooms
- **E** pick up / deliver / board ferry; **hold E** to ink a causeway
- **Q** choose another priced route at a junction, **M** ink map, **R** restart

At each junction the fork is priced in numbers: ink the direct causeway
(seconds + ink pots, permanent) or ferry the long channel (slow, and the far
village may grey while you pole). One named thing is not on the starting
map: travel the low-tide mudflat to discover it.

## Structure — 13 named systems

`game/src/` holds one file per system, named for what it does:
`tide-clock`, `ink-causeways`, `ferry-pole`, `parcel-carry`, `villages`,
`route-prices`, `ink-map`, `tide-poles`, `gull-wind`, `beacon-light`,
`mud-walking`, `dock-tally`, `tide-audio` (original procedural WebAudio),
plus `render-valley` (perspective valley renderer) and `main` (loop/input).

Root `main.ts` copies `game/` + `screenshots/` to `/output` and writes
`dossier.json` via the vendored `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE` (SPDX-License-Identifier: MIT).
