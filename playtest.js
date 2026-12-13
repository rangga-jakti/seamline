// Headless playtest: seam math, pull into thorns, shear sever telegraph,
// and a full auto-battle on every map. Run: node playtest.js
import { enemyAct, refreshIntents } from './game/src/ai.js';
import { MAPS } from './game/src/data.js';
import { moveRange } from './game/src/grid.js';
import { activeUnit, alive, checkEnd, endTurn, newBattle } from './game/src/state.js';
import { applyPull, applySeamDamage, previewSeamDamage, pullPreview, seamOf, stitch } from './game/src/threads.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' :: ' + detail : ''));
  if (!ok) failures++;
}
// 1. seam falloff preview equals execution
{
  const s = newBattle(0, 7, []);
  const wren = s.units.find((u) => u.id === 'wren');
  const husks = s.units.filter((u) => u.kind === 'husk');
  wren.x = 5; wren.y = 2;
  husks[0].x = 8; husks[0].y = 2; husks[1].x = 9; husks[1].y = 3; husks[2].x = 8; husks[2].y = 4;
  check('stitch 1', stitch(s, wren, husks[1]) === null);
  check('stitch 2', stitch(s, wren, husks[0]) === null);
  check('stitch 3', stitch(s, wren, husks[2]) === null);
  const before = husks.map((h) => h.hp);
  const preview = previewSeamDamage(s, wren, husks[1], 7);
  check('preview hops 7/4/2', preview.map((r) => r.dmg).join('/') === '7/4/2',
    preview.map((r) => r.unit.name + '-' + r.dmg).join(', '));
  applySeamDamage(s, wren, husks[1], 7, 'test strike');
  check('execution matches preview',
    husks[1].hp === before[1] - 7 && husks[0].hp === before[0] - 4 && husks[2].hp === before[2] - 2);
  check('fourth stitch refused', stitch(s, wren, s.units.find((u) => u.kind === 'spitter')) !== null);
}
// 2. pull drags the seam into thorns
{
  const s = newBattle(1, 7, []);
  const mira = s.units.find((u) => u.id === 'mira');
  mira.x = 3; mira.y = 4;
  const brute = s.units.find((u) => u.kind === 'brute'); brute.x = 6; brute.y = 3;
  const husk = s.units.filter((u) => u.kind === 'husk')[0]; husk.x = 8; husk.y = 4;
  const lancer = s.units.find((u) => u.kind === 'lancer'); lancer.x = 6; lancer.y = 5;
  stitch(s, mira, brute); stitch(s, mira, husk); stitch(s, mira, lancer);
  const rows = pullPreview(s, mira, 1);
  check('pull preview thorn damage', rows.every((r) => r.dmg >= 3),
    rows.map((r) => r.foe.name + '->' + r.toX + ',' + r.toY + ' -' + r.dmg).join(' | '));
  const hp = brute.hp;
  applyPull(s, mira, 1);
  check('pull applied', brute.x === 5 && brute.hp === hp - 3, brute.x + ',' + brute.y + ' hp ' + brute.hp);
}
// 3. shearer telegraphs, then severs
{
  const s = newBattle(0, 7, []);
  const wren = s.units.find((u) => u.id === 'wren');
  const husk = s.units.filter((u) => u.kind === 'husk')[0];
  const shear = s.units.find((u) => u.kind === 'shear');
  wren.x = 5; wren.y = 2; husk.x = 8; husk.y = 2; shear.x = 8; shear.y = 3;
  stitch(s, wren, husk);
  refreshIntents(s);
  check('sever intent shown', shear.intent && shear.intent.kind === 'sever', shear.intent?.text);
  enemyAct(s, shear);
  check('telegraph first, seam intact', seamOf(s, 'wren').length === 1 && !!shear.telegraph);
  enemyAct(s, shear);
  check('second turn severs', seamOf(s, 'wren').length === 0 && s.stats.severs === 1);
}
// 4. auto-battle every map: heroes stitch, strike seamed, pull; foes use AI
for (let mapIdx = 0; mapIdx < MAPS.length; mapIdx++) {
  const s = newBattle(mapIdx, 11 + mapIdx, ['falloff']);
  refreshIntents(s);
  let guard = 0;
  while (!checkEnd(s) && guard++ < 600) {
    const active = activeUnit(s);
    if (!active) { endTurn(s); continue; }
    if (active.team === 'foe') { enemyAct(s, active); endTurn(s); continue; }
    const foes = alive(s, 'foe');
    const seam = seamOf(s, active.id);
    const { dist } = moveRange(s, active);
    const nearest = foes.sort((a, b) =>
      (Math.abs(a.x - active.x) + Math.abs(a.y - active.y)) -
      (Math.abs(b.x - active.x) + Math.abs(b.y - active.y)))[0];
    if (nearest && Math.abs(nearest.x - active.x) + Math.abs(nearest.y - active.y) > active.range) {
      let best = null; let bestD = 99;
      for (const k of dist.keys()) {
        const [x, y] = k.split(',').map(Number);
        const d = Math.abs(x - nearest.x) + Math.abs(y - nearest.y);
        if (d < bestD) { bestD = d; best = { x, y }; }
      }
      if (best) { active.x = best.x; active.y = best.y; }
    }
    const inRange = alive(s, 'foe').filter((f) =>
      Math.abs(f.x - active.x) + Math.abs(f.y - active.y) <= active.range);
    if (seam.length >= 2 && inRange.length) {
      const target = inRange.find((f) => seam.includes(f.id)) || inRange[0];
      applySeamDamage(s, active, target, active.dmg, active.name + ' strikes');
    } else {
      const stitchable = alive(s, 'foe').find((f) => stitch(s, active, f) === null);
      if (!stitchable && inRange.length) {
        applySeamDamage(s, active, inRange[0], active.dmg, active.name + ' strikes');
      } else if (!stitchable && seam.length) applyPull(s, active, 1);
    }
    refreshIntents(s);
    endTurn(s);
  }
  check('map ' + (mapIdx + 1) + ' ' + MAPS[mapIdx].name + ' ends',
    !!s.over, 'result ' + s.over + ' round ' + s.round + ' heroes ' + alive(s, 'hero').length +
    ' foes ' + alive(s, 'foe').length + ' seamKills ' + s.stats.seamKills);
}
console.log(failures ? failures + ' FAILURES' : 'ALL PLAYTESTS PASS');
process.exit(failures ? 1 : 0);
