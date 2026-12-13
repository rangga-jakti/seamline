// Deterministic screenshot scenes, staged through the same world functions a
// player uses: real seams sewn with stitch(), real previews, real intents.
// ?shot=cover|pull|campaign|victory renders one frame for the contact sheet.
import { refreshIntents } from './ai.js';
import { RELICS } from './data.js';
import { log, newBattle } from './state.js';
import { previewSeamDamage, pullPreview, stitch } from './threads.js';

function place(state, name, x, y, hp) {
  const u = state.units.find((v) => v.name.startsWith(name));
  if (u) { u.x = x; u.y = y; if (hp) u.hp = hp; }
  return u;
}
function hero(state, id) { return state.units.find((u) => u.id === id); }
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
    state.campaign = { unlocked: 2, relics: ['falloff', 'crash'], mapIdx: 2 };
    return state;
  }
  if (name === 'victory') {
    const state = newBattle(1, seed, ['falloff']);
    state.round = 6; state.over = 'victory'; state.screen = 'end';
    for (const foe of state.units.filter((u) => u.team === 'foe')) { foe.hp = 0; foe.dead = true; }
    Object.assign(state.stats, { stitches: 11, kills: 7, seamKills: 4, pullKills: 2,
      seamDamage: 31, pullDamage: 18, severs: 1, rounds: 6 });
    state.draft = [RELICS[0], RELICS[12], RELICS[3]];
    return state;
  }
  const state = newBattle(name === 'pull' ? 1 : 0, seed, []);
  state.round = 3;
  if (name === 'pull') {
    const mira = place(state, 'Mira', 3, 4);
    place(state, 'Wren', 2, 2); place(state, 'Kael', 3, 7);
    place(state, 'Sora', 1, 3); place(state, 'Ilya', 1, 5);
    const brute = foeAt(state, 'brute'); brute.x = 6; brute.y = 3; brute.hp = 19;
    const husk = state.units.filter((u) => u.kind === 'husk')[0]; husk.x = 8; husk.y = 4; husk.hp = 6;
    const lancer = foeAt(state, 'lancer'); lancer.x = 6; lancer.y = 5; lancer.hp = 12;
    stitch(state, mira, brute); stitch(state, mira, husk); stitch(state, mira, lancer);
    setActive(state, mira);
    state.phase = 'action'; state.mode2 = 'pull';
    state.pullRows = pullPreview(state, mira, 1);
    log(state, 'Mira pulls: thorn column at x=5 waits for all three.');
    log(state, 'Seam held 3/3. Shearer is two tiles from the thread.');
    refreshIntents(state);
    return state;
  }
  // cover: densest honest frame, Wren about to strike her own 3-foe seam
  const wren = place(state, 'Wren', 6, 1);
  const mira = place(state, 'Mira', 5, 6);
  const kael = place(state, 'Kael', 7, 5);
  place(state, 'Sora', 4, 2);
  place(state, 'Ilya', 4, 4);
  const husks = state.units.filter((u) => u.kind === 'husk');
  husks[0].x = 9; husks[0].y = 1; husks[0].hp = 9;
  husks[1].x = 10; husks[1].y = 2; husks[1].hp = 5;
  husks[2].x = 9; husks[2].y = 3; husks[2].hp = 12;
  const spitter = foeAt(state, 'spitter'); spitter.x = 10; spitter.y = 6;
  const skitter = foeAt(state, 'skitter'); skitter.x = 8; skitter.y = 7; skitter.hp = 6;
  const shear = foeAt(state, 'shear'); shear.x = 10; shear.y = 3;
  stitch(state, wren, husks[1]); stitch(state, wren, husks[0]); stitch(state, wren, husks[2]);
  stitch(state, mira, skitter);
  stitch(state, kael, spitter);
  shear.telegraph = 'wren';
  setActive(state, wren);
  state.phase = 'action'; state.mode2 = 'strike';
  state.preview = previewSeamDamage(state, wren, husks[1], wren.dmg);
  state.previewHit = 90;
  log(state, 'Wren strikes Husk: seam carries -7 / -4 / -2, one kill.');
  log(state, 'Shearer telegraphs SEVER on Wren seam next turn.');
  log(state, 'Round 3: 5 foes seamed across 3 threads.');
  refreshIntents(state);
  return state;
}
