# SEAMLINE: stitch 3 foes, damage travels the seam 100/50/25, pull drags all three, SEVER telegraph, damage preview, 5 heroes, 32 enemy ranks, 18 battles, 24 relics, 3 modes, Matriarch boss finale

Stitch three foes into one seam and every hit lands three times: damage
travels the thread at 100% / 50% / 25% by hop, pulling the seam drags all
three through thorns, ember and chasm edges, and Shearers telegraph SEVER
before they cut your thread. The damage preview is exact before you commit.

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/rangga-jakti/seamline/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/rangga-jakti/seamline/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

An original turn-based tactics game on one 1280x480 canvas: 5 heroes with
class specials, 8 enemy kinds x 4 ranks = 32 enemy ranks, 6 maps x 3
rotating objectives (Rout, Hold the anchor, Seam Kills) = 18 battles,
24 relics in a pick-1-of-3 draft, 12 terrain kinds, 3 modes (campaign,
skirmish seed, endless waves) and a Matriarch boss finale. No libraries,
no network, no external assets: hand-written JavaScript, canvas art and
a WebAudio synth.

## How to play

Serve the game and open it in desktop Chrome:

```
node serve.ts
```

Then open http://localhost:8092. `?seed=` picks the skirmish map and its
objective. `?shot=cover|pull|campaign|boss` stages a deterministic
screenshot scene through the same world functions a player uses.

## Controls

| Input | Action |
| --- | --- |
| Mouse click blue tile | Move the active hero |
| 1 then click a foe | Strike: seam carries the damage |
| 2 then click a foe | Stitch the foe into your seam (max 3) |
| 3 | Pull: drag your whole seam toward you |
| 4 | Class special: Twin Stitch, Yank, Cleave, Pierce, Mend |
| 5 or Space | Wait |
| Arrow keys | Step one tile |
| H / M | Help / campaign map |
| S / E on campaign | Skirmish seed / endless waves |

## The seam

Turn order is by speed and shown on top. Each hero owns one colored seam.
Stitch a foe in range, then chain up to two more within 4 tiles of the
seam. Strike any seamed foe and the preview shows the exact damage every
foe on the thread will take, armor counted, kills marked, before you
commit. Pull drags the whole chain toward the owner: thorns deal 3,
ember 4, crashing into a wall or unit 3, being pulled to a chasm edge 8,
and ice slides a foe one tile further.

Enemy intent is always shown: a sword with its damage, or a red SEVER
telegraph from a Shearer standing beside a seam. It cuts next turn unless
you kill it or pull the seam away. Terrain matters: forest cover lowers
hit chance and the log says why a shot missed, hills add range, shrines
heal, ruins add armor, bloom extends stitch range.

Every map rotates through 3 objectives, each with its own win check,
progress readout and round limit: Rout (clear the foes, or kill the
Matriarch on map 6, by round 14), Hold (stand on the gold anchor at
3 round ends by round 9) and Seam Kills (score 3 kills through a seam
by round 10). Campaign replays advance the rotation, skirmish picks by
seed, endless by wave: 6 maps x 3 objectives = 18 battles. Win a map,
draft 1 of 3 relics from 24, and clear all 6 maps to kill the Matriarch.

## Source layout

- `game/src/data.js` heroes, enemies, terrain, maps, relics, counts
- `game/src/grid.js` terrain, move range, line of sight, hit chance
- `game/src/threads.js` seam graph, damage preview, pull, sever
- `game/src/state.js` battle state, turn order, win and lose, ledger
- `game/src/ai.js` enemy intent, Shearer telegraph, enemy turns
- `game/src/render.js` board, silhouettes, seams, panels, campaign, end
- `game/src/input.js` pointer and keyboard mapping
- `game/src/audio.js` WebAudio synth, no audio files
- `game/src/shots.js` deterministic screenshot scenes
- `game/src/main.js` screens, hero actions, draft, endless waves
- `playtest.js` headless seam, pull, sever and auto-battle tests

Run the tests with `node playtest.js`.
