# Emberfall Vale

A complete open-world adventure that runs offline in a desktop browser.
Open `game/index.html` — no build step, no network, no assets to download.

You carry the last ember north across a living vale: Emberwick Village,
the Shrine of the First Spark, the Old Watermill, Whisperwood, the
Cartographer's Tower, Mirror Lake, the Sunken Ruins, Frostpeak, the Ferry
Dock, and the Ember Crater. Roads connect every landmark; the world map
(M) and minimap always match the ground.

## Play
- WASD / arrows — move · Shift — sprint
- Mouse aim + click, or Space — attack
- E — talk / gather · Q — drink tonic · M — world map
- 5-quest main story, NPCs with dialog, wolves/boars/slimes, XP and levels,
  day/night cycle with lantern light, region discovery toasts, win + respawn.

## Structure
- `game/js/world.js` — seeded terrain, regions, roads, landmarks, quests, NPC data
- `game/js/entities.js` — player, mobs, pickups, combat, XP
- `game/js/render.js` — canvas renderer, buildings, minimap, world map, day/night
- `game/js/main.js` — input, quest progression, HUD, dialogs
- `screenshots/` — real gameplay captures
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes `dossier.json`

Preview hooks: `game/index.html?shot=village|map|forest|crater`.
