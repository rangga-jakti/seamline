// Battle state: spawning a map, initiative turn order, round upkeep
// (shrine, barbed seams), win and lose checks, and the campaign ledger.
import { mulberry32 } from './config.js';
import { ENEMIES, HEROES, MAPS, RANKS, objectivesFor } from './data.js';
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
    cls: def.name, team: 'foe', shape: def.shape, color: def.color, x, y, hp, maxHp: hp,
    move: def.move, range: def.range, dmg: def.dmg + Math.floor(rank / 2), speed: def.speed,
    armor: def.armor, rank, note: def.note, intent: null, telegraph: null, dead: false };
}
// Objective rotation: campaign passes the map clear count, skirmish the
// seed, endless the wave. objectiveIdx picks Rout, Hold or Seam Kills.
export function objectiveIndexFor(mode, seed, wave, clears = 0, mapIdx = 0) {
  if (mode === 'skirmish') return Math.abs(seed) % 3;
  if (mode === 'endless') return (wave - 1) % 3;
  // Shrine Hold opens on HOLD, the Matriarch map on ROUT, replays rotate.
  return ((mapIdx % 6 === 2 ? 1 : 0) + clears) % 3;
}
export function newBattle(mapIdx, seed = 7, relics = [], mode = 'campaign', wave = 1, objectiveIdx = null) {
  const map = MAPS[mapIdx % MAPS.length];
  const rank = mode === 'endless' ? Math.min(3, wave - 1) : Math.min(3, Math.floor(mapIdx / 2));
  const heroes = HEROES.map((def, i) => makeHero(def, 1 + (i % 2), 1 + i, relics));
  const foes = map.foes.map(([kind, x, y]) => makeFoe(kind, x, y, kind === 'matriarch' ? 0 : rank));
  const objIdx = ((objectiveIdx ?? objectiveIndexFor(mode, seed, wave, 0, mapIdx)) % 3 + 3) % 3;
  const obj = objectivesFor(map)[objIdx];
  const state = {
    screen: 'battle', mode, wave, mapIdx, mapName: map.name, objective: obj.text,
    objectiveKind: obj.kind, objectiveLabel: obj.label, objectiveIdx: objIdx,
    objectiveTarget: obj.target, objectiveLimit: obj.limit,
    holdTile: map.holdTile, holdNeeded: obj.kind === 'hold' ? obj.target : 0,
    holdRounds: 0, boss: !!map.boss, rows: map.rows,
    units: [...heroes, ...foes], seams: {}, relics: [...relics], seed,
    rng: mulberry32(seed * 1000 + mapIdx * 37 + wave), round: 1, order: [], turnIdx: 0,
    phase: 'move', mode2: 'strike', hover: null, preview: null, pullRows: null,
    log: [], floaters: [], over: null, guardUsed: false, severed: 0,
    stats: { stitches: 0, kills: 0, seamKills: 0, pullKills: 0, damage: 0,
      seamDamage: 0, pullDamage: 0, severs: 0, rounds: 1 },
  };
  startRound(state);
  log(state, map.name + ' [' + obj.label + ']: ' + obj.text +
    ' by round ' + obj.limit + '. Stitch 3 foes, hit one, all three bleed.');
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
export function objectiveProgress(state) {
  if (state.objectiveKind === 'hold') return state.holdRounds + '/' + state.objectiveTarget + ' rounds held';
  if (state.objectiveKind === 'seam') return state.stats.seamKills + '/' + state.objectiveTarget + ' seam kills';
  if (state.boss) {
    const boss = state.units.find((u) => u.kind === 'matriarch');
    return 'Matriarch HP ' + Math.max(0, boss ? boss.hp : 0) + '/' + (boss ? boss.maxHp : 0);
  }
  return alive(state, 'foe').length + ' foes left';
}
export function checkEnd(state) {
  if (state.over) return state.over;
  const heroes = alive(state, 'hero');
  const foes = alive(state, 'foe');
  const won = state.objectiveKind === 'hold'
    ? state.holdRounds >= state.objectiveTarget
    : state.objectiveKind === 'seam'
      ? state.stats.seamKills >= state.objectiveTarget
      : state.boss
        ? !foes.some((f) => f.kind === 'matriarch')
        : !foes.length;
  if (!heroes.length) state.over = 'defeat';
  else if (won) state.over = state.mode === 'endless' ? 'wave' : 'victory';
  else if (state.round > state.objectiveLimit) state.over = 'defeat';
  if (state.over) state.screen = state.over === 'wave' ? 'battle' : 'end';
  return state.over;
}
export function endTurn(state) {
  state.preview = null; state.pullRows = null; state.phase = 'move'; state.mode2 = 'strike';
  state.turnIdx++;
  if (!activeUnit(state)) {
    if (state.holdNeeded && alive(state, 'hero').some((h) =>
      (h.x === state.holdTile[0] && h.y === state.holdTile[1]) || state.rows[h.y][h.x] === 's')) {
      state.holdRounds++;
      log(state, 'Anchor held ' + state.holdRounds + '/' + state.holdNeeded + ' rounds.');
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
    ['Objective', state.objectiveLabel + ' ' + objectiveProgress(state)],
    ['Rounds', s.rounds], ['Stitches sewn', s.stitches], ['Kills', s.kills],
    ['Kills through a seam', s.seamKills], ['Kills by pull', s.pullKills],
    ['Seam damage carried', s.seamDamage], ['Pull damage', s.pullDamage],
    ['Seams severed by Shearers', s.severs],
    ['Heroes standing', alive(state, 'hero').length + '/5'],
  ];
}
