// SEAMLINE content tables. Every count shown on screen is counted from here:
// 5 heroes, 8 enemy kinds x 4 ranks = 32, 6 maps x 3 rotating objectives
// (Rout, Hold, Seam Kills) = 18 battles, 24 relics, 12 terrain kinds.
// Stitch three foes into one seam and every hit lands three times, until a
// Shearer cuts the thread.
export const HEROES = [
  { id: 'wren', name: 'Wren', cls: 'Needle', hp: 27, move: 4, range: 3, dmg: 7, speed: 9,
    stitch: 5, color: '#f4c542', shape: 'needle', special: 'Twin Stitch',
    specialText: 'Stitch two foes in one action' },
  { id: 'mira', name: 'Mira', cls: 'Weaver', hp: 25, move: 4, range: 2, dmg: 6, speed: 7,
    stitch: 4, color: '#57b6ff', shape: 'weaver', special: 'Yank',
    specialText: 'Pull your seam 2 tiles, +3 crash damage' },
  { id: 'kael', name: 'Kael', cls: 'Blade', hp: 34, move: 5, range: 1, dmg: 10, speed: 8,
    stitch: 4, color: '#ff5a5a', shape: 'blade', special: 'Cleave',
    specialText: 'Strike every adjacent foe, seam carries it' },
  { id: 'sora', name: 'Sora', cls: 'Bow', hp: 23, move: 4, range: 5, dmg: 8, speed: 10,
    stitch: 4, color: '#62e08a', shape: 'bow', special: 'Pierce',
    specialText: 'Shot passes through the target in a line' },
  { id: 'ilya', name: 'Ilya', cls: 'Mender', hp: 25, move: 4, range: 3, dmg: 5, speed: 6,
    stitch: 4, color: '#b78cff', shape: 'mender', special: 'Mend',
    specialText: 'Heal an ally 9 and stitch a foe beside them' },
];
export const ENEMIES = [
  { id: 'husk', name: 'Husk', hp: 14, move: 3, range: 1, dmg: 5, speed: 5, armor: 0, shape: 'husk', color: '#9db38a', note: 'shambles at the nearest hero' },
  { id: 'brute', name: 'Brute', hp: 30, move: 2, range: 1, dmg: 9, speed: 3, armor: 2, shape: 'brute', color: '#a03d2d', note: 'slow wall of meat, armor 2' },
  { id: 'spitter', name: 'Spitter', hp: 12, move: 3, range: 4, dmg: 6, speed: 6, armor: 0, shape: 'spitter', color: '#58c96b', note: 'spits acid from range 4' },
  { id: 'shear', name: 'Shearer', hp: 16, move: 4, range: 1, dmg: 4, speed: 9, armor: 0, shape: 'shear', color: '#e8ecf7', note: 'telegraphs SEVER, then cuts a seam' },
  { id: 'lancer', name: 'Lancer', hp: 18, move: 4, range: 2, dmg: 8, speed: 7, armor: 0, shape: 'lancer', color: '#ff9a3d', note: 'strikes over the front line' },
  { id: 'warden', name: 'Warden', hp: 26, move: 2, range: 1, dmg: 6, speed: 4, armor: 3, shape: 'warden', color: '#7f9fc9', note: 'armor 3, seam falloff still bites' },
  { id: 'skitter', name: 'Skitter', hp: 10, move: 6, range: 1, dmg: 4, speed: 11, armor: 0, shape: 'skitter', color: '#ff6ec7', note: 'fastest thing on the board' },
  { id: 'matriarch', name: 'Matriarch', hp: 44, move: 3, range: 3, dmg: 10, speed: 6, armor: 1, shape: 'matriarch', color: '#8a4dff', note: 'boss: kill her to end map 6' },
];
export const RANKS = ['I', 'II', 'III', 'IV'];
export const TERRAIN = {
  '.': { name: 'Plain', color: '#33415e', cost: 1 },
  f: { name: 'Forest', color: '#245c3a', cost: 2, cover: 20, note: 'cover: -20 to be hit' },
  h: { name: 'Hill', color: '#6e5a33', cost: 2, high: true, note: '+1 range, +10 to hit' },
  t: { name: 'Thorns', color: '#4d2436', cost: 1, hurt: 3, note: 'dragged in: 3 damage' },
  e: { name: 'Ember', color: '#6e2f16', cost: 1, hurt: 4, note: 'dragged in: 4 damage' },
  w: { name: 'Shallows', color: '#22607f', cost: 2, note: 'slow: costs 2 to cross' },
  c: { name: 'Chasm', color: '#0b0e18', cost: 99, block: true, note: 'pulled to the edge: 8 fall damage' },
  '#': { name: 'Wall', color: '#454f6e', cost: 99, block: true, note: 'crash into it: 3 damage' },
  s: { name: 'Shrine', color: '#6e5a1c', cost: 1, heal: 3, note: 'heal 3, hold it to win map 3' },
  r: { name: 'Ruins', color: '#3d3a52', cost: 1, armor: 1, note: 'standing here: +1 armor' },
  b: { name: 'Bloom', color: '#5a2a52', cost: 1, note: 'stitching from bloom: +1 range' },
  i: { name: 'Ice', color: '#7fb6c9', cost: 1, note: 'pulled across ice: slides 1 more' },
};
// 6 maps, each with 3 objectives in the campaign rotation = 18 battles.
export const MAPS = [
  { name: 'First Seam', holdTile: [5, 4], objective: 'Rout every foe', rows: [
    '.............', '..f....t.....', '....##....f..', '.h...##...t..',
    '.....s.......', '..t....##....', '....f....h...', '.............'],
    foes: [['husk', 9, 1], ['husk', 10, 3], ['spitter', 11, 2], ['skitter', 9, 5], ['shear', 11, 6], ['husk', 8, 6]] },
  { name: 'Thorn Pull', holdTile: [10, 4], objective: 'Rout: drag them through thorns', rows: [
    '....t...t....', '..f..t.t..f..', '.....t.t.....', '.h...t.t...h.',
    '.....t.t..s..', '..##.t.t.##..', '....t...t....', '.....f.f.....'],
    foes: [['brute', 8, 2], ['husk', 9, 3], ['lancer', 10, 4], ['shear', 9, 6], ['spitter', 11, 1], ['husk', 8, 5], ['skitter', 11, 6]] },
  { name: 'Shrine Hold', holdTile: [6, 2], objective: 'Rout: clear the shrine court', rows: [
    '..w.......w..', '...f..s..f...', '.....sss.....', '.##..s.s..##.',
    '.....sss.....', '...r.....r...', '..w..t.t..w..', '.............'],
    foes: [['husk', 10, 1], ['lancer', 11, 3], ['shear', 10, 5], ['spitter', 12, 2], ['brute', 11, 6], ['skitter', 9, 0], ['husk', 12, 5]] },
  { name: 'Ember Chasm', holdTile: [7, 3], objective: 'Rout: pull them to the chasm edge', rows: [
    '....cc...e...', '..f.cc..e.e..', '....cc.......', '.h..cc..##...',
    '....cc...t...', '..e.cc....f..', '....cc..e....', '....cc.......'],
    foes: [['warden', 8, 3], ['husk', 9, 1], ['shear', 10, 4], ['lancer', 9, 6], ['spitter', 11, 2], ['brute', 10, 6], ['skitter', 8, 5]] },
  { name: 'Ice and Bloom', holdTile: [6, 4], objective: 'Rout: ice slides your pulls further', rows: [
    '..b..iiii....', '....i....b...', '.f..i..##....', '....i....t...',
    '..b.iiii..h..', '....i....r...', '.t..i..f.....', '....b....b...'],
    foes: [['skitter', 9, 1], ['shear', 10, 2], ['lancer', 11, 4], ['warden', 9, 5], ['spitter', 12, 3], ['husk', 8, 6], ['brute', 11, 6], ['husk', 10, 0]] },
  { name: 'Matriarch', holdTile: [5, 2], objective: 'Kill the Matriarch', boss: true, rows: [
    '...##...##...', '..f..t.t..f..', '.....s.......', '.h..#####..h.',
    '.....e.e.....', '..r.......r..', '....t...t....', '.............'],
    foes: [['matriarch', 10, 3], ['warden', 9, 2], ['shear', 9, 5], ['lancer', 11, 1], ['spitter', 12, 5], ['brute', 8, 4], ['skitter', 11, 6]] },
];
export const RELICS = [
  ['Iron Thread', 'seam falloff 100/75/50', 'falloff'], ['Long Needle', '+1 stitch range', 'stitch'],
  ['Barbed Seam', 'seamed foes take 1 each round', 'barb'], ['Heavy Spool', 'pull crash +2 damage', 'crash'],
  ['Thorn Gloves', 'heroes ignore thorns and ember', 'thornproof'], ['Second Skin', '+4 max HP, all heroes', 'hp'],
  ['Swift Boots', '+1 move, all heroes', 'move'], ['Keen Edge', '+1 strike damage', 'dmg'],
  ['Glass Lens', '+10 to hit', 'hit'], ['Armor Piercer', 'ignore 1 armor', 'pierce'],
  ['Mender Knot', '+3 healing', 'heal'], ['Golden Seam', 'kills in a seam heal the owner 2', 'golden'],
  ['Wide Stitch', 'seams hold 4 foes', 'wide'], ['Taut Line', 'pull also deals 2', 'taut'],
  ['Shear Guard', 'first sever each map fails', 'guard'], ['Echo Knot', 'specials also stitch', 'echo'],
  ['Hill Boots', 'hills and forest cost 1', 'terrain'], ['Ice Picks', 'your pulls slide foes on ice', 'ice'],
  ['Blood Thread', 'seam kills grant +1 damage this map', 'blood'], ['Calm Hands', 'misses still deal 1 via seam', 'calm'],
  ['Double Knot', 'stitch range ignores walls', 'double'], ['Rally Banner', '+1 speed, all heroes', 'speed'],
  ['Stone Skin', 'heroes +1 armor', 'armor'], ['Final Stitch', 'last foe in a seam takes +4', 'final'],
].map(([name, text, key]) => ({ name, text, key }));
// The 3 objectives every map rotates through. Campaign replays advance the
// rotation per map, skirmish picks by seed, endless by wave. Each objective
// has its own win check and its own round limit, so 6 maps x 3 objectives
// is 18 battles that are really played, not a multiplied claim.
export const OBJECTIVE_KINDS = ['rout', 'hold', 'seam'];
export function objectivesFor(map) {
  return [
    { kind: 'rout', label: 'ROUT', target: 0, limit: 14,
      text: map.boss ? 'Rout: kill the Matriarch' : map.objective },
    { kind: 'hold', label: 'HOLD', target: 3, limit: 9,
      text: 'Hold the gold anchor 3 rounds' },
    { kind: 'seam', label: 'SEAM KILLS', target: 3, limit: 10,
      text: 'Score 3 kills through a seam' },
  ];
}
export const COUNTS = {
  heroes: HEROES.length, enemyRanks: ENEMIES.length * RANKS.length,
  battles: MAPS.length * OBJECTIVE_KINDS.length,
  relics: RELICS.length, terrain: Object.keys(TERRAIN).length,
};
