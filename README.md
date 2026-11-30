# makefun-best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/satscribe-dev/makefun-best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/satscribe-dev/makefun-best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Hearthwood: 12 gatherables, 24 crafts, 4 biomes, day/night, 5 threats** — a complete survival game that runs offline in a desktop browser from its own files. You wake in a wild vale at dawn with nothing but your hands. Chop wood, mine stone, pick berries, and craft your way up: a stone axe, a campfire, a workbench, a shelter — then hold the line when the wolves come at dusk and the wraiths own the night.

- **Gather 12 things**: wood, stone, berries, fiber, mushrooms, herbs, flint, clay, iron ore, honey, hide, bone — each in the biome where it belongs.
- **Craft 24 recipes**: tools (axe, pickaxe, sword, bow), light (torch, lantern), camp structures (campfire, workbench, shelter, walls, traps), food and medicine (cooked meat, bandages), and gear (armor, backpack, fishing rod).
- **4 biomes**: Meadow, Pine Forest, Rocky Hills, Marsh — each with its own resources and dangers.
- **Day and night**: a 4-minute day. Light fades, the vale darkens, and what hunts you changes after dark.
- **5 threats**: Wolf, Bear, Snake, Night Wraith, and the Storm itself — cold and lightning for anyone caught out without fire or shelter.
- **Progression**: XP and levels, a quest chain (gather, craft, build, survive), a day counter and a score. Health, hunger and stamina, all on one readable HUD.

## Controls

- Move `WASD` / arrows, sprint `Shift`, gather `E` (hold), attack `Click`
- Craft `C` (Up/Down choose, Enter crafts, click a row to select, click again to craft)
- Inventory `I`, use selected food/bandage `Q`, hotbar `1`–`9`
- Pause `P` / `Esc`, start / restart `Space`

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

The simulation is deterministic: a fixed 60 Hz timestep, a seeded random generator, no wall-clock or unseeded randomness in gameplay, so the same seed always plays the same vale. `?seed=N` fixes the world; `?shot=cover|night|craft|gather&seed=N` stages a screenshot scene.

## Layout

- `main.ts` — the hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `game/index.html` + `game/src/` — the game, one file per job: `config` (numbers and tables), `random` (seeded RNG), `world` (generation and the simulation step), `player` (inventory and tools), `threats` (the five dangers), `crafting` (the 24 recipes), `input`, `audio` (synthesized bleeps, no files), `render` (canvas + HUD), `shots` (screenshot staging), `main` (boot and loop), `fx` (floating text)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — 4 real renders of the game's own code

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
