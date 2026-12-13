// Deterministic screenshot scenes, staged through the same world functions a
// player uses: real seams sewn with stitch(), real previews, real intents.
// ?shot=cover|pull|campaign|boss renders one frame for the contact sheet.
// The boss frame is a real end screen: seam-kill victory on the Matriarch
// map, ledger and relic draft on the left, boss still seamed on the right.
import { refreshIntents } from './ai.js';
import { RELICS } from './data.js';
import { log, newBattle } from './state.js';
import { previewSeamDamage, pullPreview, stitch } from './threads.js';

function place(state, name, x, y, hp) {
  const u = state.units.find((v) => v.name.startsWith(name));
  if (u) { u.x = x; u.y = y; if (hp) u.hp = hp; }
  return u;
}
function foeAt(state, kind, n = 0) {
  return state.units.filter((u) => u.kind === kind)[n];
}
function setActive(state, unit) {
  state.order = [unit.uid, ...state.order.filter((uid) => uid !== unit.uid)];
  state.turnIdx = 0;
}
export function stageShot(name, seed = 7) {
  if (name === 'campaign') {
    const state = newBattle(0, seed, ['falloff', 'crash']);
    state.screen = 'campaign';
    state.campaign = { unlocked: 5, relics: ['falloff', 'crash'], mapIdx: 2,
      clears: [2, 1, 1, 0, 0, 0] };
    return state;
  }
  if (name === 'boss' || name === 'victory') {
    // Seam Kills objective (rotation slot 3) won on the Matriarch map:
    // 3 seam kills scored, boss alive and still seamed, draft open.
    const state = newBattle(5, seed, ['falloff'], 'campaign', 1, 2);
    state.round = 7; state.over = 'victory'; state.screen = 'end';
    const kael = place(state, 'Kael', 8, 4);
    place(state, 'Wren', 6, 1); place(state, 'Mira', 6, 6);
    place(state, 'Sora', 5, 3); place(state, 'Ilya', 7, 6);
    const matriarch = foeAt(state, 'matriarch');
    matriarch.x = 10; matriarch.y = 2; matriarch.hp = 17;
    const lancer = foeAt(state, 'lancer'); lancer.x = 12; lancer.y = 0; lancer.hp = 9;
    const spitter = foeAt(state, 'spitter'); spitter.x = 12; spitter.y = 4; spitter.hp = 8;
    const shear = foeAt(state, 'shear'); shear.x = 10; shear.y = 3;
    const warden = foeAt(state, 'warden'); warden.x = 9; warden.y = 0; warden.hp = 14;
    const brute = foeAt(state, 'brute'); brute.x = 12; brute.y = 6; brute.hp = 20;
    const skitter = foeAt(state, 'skitter'); skitter.hp = 0; skitter.dead = true;
    stitch(state, kael, matriarch); stitch(state, kael, spitter); stitch(state, kael, lancer);
    shear.telegraph = 'kael';
    Object.assign(state.stats, { stitches: 14, kills: 6, seamKills: 3, pullKills: 2,
      seamDamage: 38, pullDamage: 21, severs: 1, rounds: 7 });
    state.draft = [RELICS[0], RELICS[12], RELICS[3]];
    log(state, 'Third seam kill lands. Objective complete, Matriarch still seamed.');
    refreshIntents(state);
    return state;
  }
  const state = newBattle(name === 'pull' ? 1 : 0, seed, []);
  state.round = 3;
  if (name === 'pull') {
    const mira = place(state, 'Mira', 3, 4);
    place(state, 'Wren', 1, 1); place(state, 'Kael', 2, 6);
    place(state, 'Sora', 1, 3); place(state, 'Ilya', 1, 5);
    const brute = foeAt(state, 'brute'); brute.x = 6; brute.y = 3; brute.hp = 19;
    const husk = state.units.filter((u) => u.kind === 'husk')[0]; husk.x = 8; husk.y = 4; husk.hp = 6;
    const lancer = foeAt(state, 'lancer'); lancer.x = 6; lancer.y = 5; lancer.hp = 12;
    const shear = foeAt(state, 'shear'); shear.x = 9; shear.y = 6;
    const spitter = foeAt(state, 'spitter'); spitter.x = 11; spitter.y = 1;
    const skitter = foeAt(state, 'skitter'); skitter.x = 11; skitter.y = 6; skitter.hp = 6;
    stitch(state, mira, brute); stitch(state, mira, husk); stitch(state, mira, lancer);
    setActive(state, mira);
    state.phase = 'action'; state.mode2 = 'pull';
    state.pullRows = pullPreview(state, mira, 1);
    log(state, 'Mira pulls: thorn columns wait for all three seamed foes.');
    log(state, 'Seam held 3/3. Shearer watches the thread from the south.');
    refreshIntents(state);
    return state;
  }
  // cover: units and three seams spread across the whole board, Wren about
  // to strike the first foe on her seam so 100/50/25 reads left to right.
  const wren = place(state, 'Wren', 2, 1);
  const mira = place(state, 'Mira', 4, 6);
  const kael = place(state, 'Kael', 7, 4);
  place(state, 'Sora', 1, 3);
  place(state, 'Ilya', 2, 4);
  const husks = state.units.filter((u) => u.kind === 'husk');
  husks[0].x = 6; husks[0].y = 1; husks[0].hp = 5;
  husks[1].x = 9; husks[1].y = 0; husks[1].hp = 9;
  husks[2].x = 10; husks[2].y = 3; husks[2].hp = 12;
  const shear = foeAt(state, 'shear'); shear.x = 9; shear.y = 3;
  const spitter = foeAt(state, 'spitter'); spitter.x = 10; spitter.y = 5;
  const skitter = foeAt(state, 'skitter'); skitter.x = 7; skitter.y = 6; skitter.hp = 6;
  stitch(state, wren, husks[0]); stitch(state, wren, husks[1]); stitch(state, wren, husks[2]);
  stitch(state, mira, skitter);
  stitch(state, kael, spitter);
  shear.telegraph = 'wren';
  setActive(state, wren);
  state.phase = 'action'; state.mode2 = 'strike';
  state.preview = previewSeamDamage(state, wren, husks[0], wren.dmg);
  state.previewHit = 90;
  log(state, 'Wren strikes Husk: seam carries -7 / -4 / -2, one kill.');
  log(state, 'Shearer telegraphs SEVER on Wren seam next turn.');
  log(state, 'Round 3: 5 foes seamed across 3 threads.');
  refreshIntents(state);
  return state;
}
