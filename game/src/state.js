// Battle state: spawning a map, initiative turn order, round upkeep
// (shrine, barbed seams), win and lose checks, and the campaign ledger.
import { mulberry32 } from './config.js';
import { ENEMIES, HEROES, MAPS, RANKS } from './data.js';
import { terrainAt } from './grid.js';
import { removeFromSeams } from './threads.js';

let uid = 1;
export function makeHero(def, x, y, relics) {
  const hp = def.hp + (relics.includes('hp') ? 4 : 0);
  return { uid: uid++, id: def.id, name: def.name, cls: def.cls, team: 'hero',
    shape: def.shape, color: def.color, x, y, hp, maxHp: hp,
    move: def.move + (relics.includes('move') ? 1 : 0), range: def.range,
    dmg: def.dmg + (relics.includes('dmg') ? 1 : 0),
    speed: def.speed + (relics.includes('speed') ? 1 : 0),
    stitch: def.stitch, armor: 0, special: def.special, specialText: def.specialText,
    intent: null, telegraph: null, dead: false };
}
export function makeFoe(kindId, x, y, rank = 0) {
  const def = ENEMIES.find((e) => e.id === kindId);
  const hp = def.hp + rank * 3;
  return { uid: uid++, id: kindId + '-' + uid, kind: kindId, name: def.name + ' ' + RANKS[rank],
    cls: def.name, team: 'foe', shape: def.shape, color: '#c94f4f', x, y, hp, maxHp: hp,
    move: def.move, range: def.range, dmg: def.dmg + Math.floor(rank / 2), speed: def.speed,
    armor: def.armor, rank, note: def.note, intent: null, telegraph: null, dead: false };
}
export function newBattle(mapIdx, seed = 7, relics = [], mode = 'campaign', wave = 1) {
  const map = MAPS[mapIdx % MAPS.length];
  const rank = mode === 'endless' ? Math.min(3, wave - 1) : Math.min(3, Math.floor(mapIdx / 2));
  const heroes = HEROES.map((def, i) => makeHero(def, 1 + (i % 2), 1 + i, relics));
  const foes = map.foes.map(([kind, x, y]) => makeFoe(kind, x, y, kind === 'matriarch' ? 0 : rank));
  const state = {
    screen: 'battle', mode, wave, mapIdx, mapName: map.name, objective: map.objective,
    holdNeeded: map.hold || 0, holdRounds: 0, boss: !!map.boss, rows: map.rows,
    units: [...heroes, ...foes], seams: {}, relics: [...relics], seed,
    rng: mulberry32(seed * 1000 + mapIdx * 37 + wave), round: 1, order: [], turnIdx: 0,
    phase: 'move', mode2: 'strike', hover: null, preview: null, pullRows: null,
    log: [], floaters: [], over: null, guardUsed: false, severed: 0,
    stats: { stitches: 0, kills: 0, seamKills: 0, pullKills: 0, damage: 0,
      seamDamage: 0, pullDamage: 0, severs: 0, rounds: 1 },
  };
  startRound(state);
  log(state, map.name + ': ' + map.objective + '. Stitch 3 foes, hit one, all three bleed.');
  return state;
}
export function log(state, line) {
  state.log.unshift(line);
  state.log = state.log.slice(0, 7);
}
export const alive = (state, team) => state.units.filter((u) => u.hp > 0 && (!team || u.team === team));
export function startRound(state) {
  state.order = alive(state)
    .sort((a, b) => b.speed - a.speed || (a.team === 'hero' ? -1 : 1))
    .map((u) => u.uid);
  state.turnIdx = 0;
  state.stats.rounds = state.round;
  for (const u of alive(state)) {
    const t = terrainAt(state, u.x, u.y);
    if (t.heal) u.hp = Math.min(u.maxHp, u.hp + t.heal);
    if (t.hurt && u.team === 'hero' && state.relics.includes('thornproof')) continue;
  }
  if (state.relics.includes('barb')) {
    for (const ids of Object.values(state.seams)) {
      for (const id of ids) {
        const foe = state.units.find((u) => u.id === id);
        if (foe && foe.hp > 0) foe.hp -= 1;
      }
    }
    sweepDead(state);
  }
}
export function sweepDead(state) {
  for (const u of state.units) {
    if (u.hp <= 0 && !u.dead) {
      u.dead = true;
      removeFromSeams(state, u.id);
      state.stats.kills++;
    }
  }
}
export function activeUnit(state) {
  while (state.turnIdx < state.order.length) {
    const u = state.units.find((v) => v.uid === state.order[state.turnIdx]);
    if (u && u.hp > 0) return u;
    state.turnIdx++;
  }
  return null;
}
export function checkEnd(state) {
  if (state.over) return state.over;
  const heroes = alive(state, 'hero');
  const foes = alive(state, 'foe');
  if (!heroes.length) state.over = 'defeat';
  else if (state.boss && !foes.some((f) => f.kind === 'matriarch')) state.over = 'victory';
  else if (!foes.length) state.over = state.mode === 'endless' ? 'wave' : 'victory';
  else if (state.holdNeeded && state.holdRounds >= state.holdNeeded) state.over = 'victory';
  if (state.over) state.screen = state.over === 'wave' ? 'battle' : 'end';
  return state.over;
}
export function endTurn(state) {
  state.preview = null; state.pullRows = null; state.phase = 'move'; state.mode2 = 'strike';
  state.turnIdx++;
  if (!activeUnit(state)) {
    if (state.holdNeeded && alive(state, 'hero').some((h) => state.rows[h.y][h.x] === 's')) {
      state.holdRounds++;
      log(state, 'Shrine held ' + state.holdRounds + '/' + state.holdNeeded + ' rounds.');
    }
    state.round++;
    startRound(state);
    log(state, 'Round ' + state.round + '. Turn order reshuffled by speed.');
  }
  checkEnd(state);
}
export function campaignLedger(state) {
  const s = state.stats;
  return [
    ['Rounds', s.rounds], ['Stitches sewn', s.stitches], ['Kills', s.kills],
    ['Kills through a seam', s.seamKills], ['Kills by pull', s.pullKills],
    ['Seam damage carried', s.seamDamage], ['Pull damage', s.pullDamage],
    ['Seams severed by Shearers', s.severs],
    ['Heroes standing', alive(state, 'hero').length + '/5'],
  ];
}
