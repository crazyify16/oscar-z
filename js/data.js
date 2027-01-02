// Oscar Z: shared helpers, items, recipes, loot tables
window.OZ = { DEBUG: /[?&#]debug/.test(location.href) };
(function () {
const OZ = window.OZ;
OZ.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
OZ.lerp = (a, b, t) => a + (b - a) * t;
OZ.smooth = (a, b, v) => { v = OZ.clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
OZ.dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
OZ.angDiff = (a, b) => { let d = (b - a) % 6.283185307; if (d > Math.PI) d -= 6.283185307; if (d < -Math.PI) d += 6.283185307; return d; };
OZ.rng = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
OZ.rand = (a, b) => a + Math.random() * (b - a);
OZ.pick = (arr, r) => arr[Math.floor((r || Math.random)() * arr.length)];

// ---------- items ----------
// food/water: how much eating or drinking restores. val: barter value. gear: slot it is worn in.
const I = OZ.ITEMS = {
  beans:   { name: 'Tinned beans', cat: 'food', stack: 3, food: 34, water: 4, val: 6, desc: 'Cold, but filling.' },
  peaches: { name: 'Tinned peaches', cat: 'food', stack: 3, food: 24, water: 18, val: 7, desc: 'Sweet, and the syrup counts as a drink.' },
  jerky:   { name: 'Dried venison', cat: 'food', stack: 4, food: 22, water: -4, val: 6, desc: 'Keeps for years. Makes you thirsty.' },
  crackers:{ name: 'Crackers', cat: 'food', stack: 4, food: 14, water: -3, val: 3, desc: 'Stale. Still crackers.' },
  apple:   { name: 'Apple', cat: 'food', stack: 5, food: 10, water: 7, val: 2, desc: 'From somebody\'s orchard.' },
  berries: { name: 'Lingonberries', cat: 'food', stack: 6, food: 6, water: 5, val: 1, desc: 'Sour and safe.' },
  rawmeat: { name: 'Raw meat', cat: 'food', stack: 4, food: 14, sick: .55, val: 3, desc: 'Cook it at a fire first, or risk getting sick.' },
  meat:    { name: 'Cooked meat', cat: 'food', stack: 4, food: 46, water: 2, warm: 8, val: 9, desc: 'Hot food. The best thing in the valley.' },
  rawfish: { name: 'Raw fish', cat: 'food', stack: 4, food: 12, sick: .4, val: 3, desc: 'Lake trout. Cook it first.' },
  fish:    { name: 'Cooked fish', cat: 'food', stack: 4, food: 36, water: 4, warm: 6, val: 7, desc: 'Lake trout, done over a fire.' },
  soda:    { name: 'Can of soda', cat: 'food', stack: 4, food: 5, water: 26, val: 4, desc: 'Flat, but wet.' },
  bottle:  { name: 'Empty bottle', cat: 'food', stack: 3, val: 2, desc: 'Fill it at the lake, a well or a water pump.' },
  dirty:   { name: 'Lake water', cat: 'food', stack: 3, water: 38, sick: .5, back: 'bottle', val: 2, desc: 'Boil it at a fire, or risk getting sick.' },
  clean:   { name: 'Clean water', cat: 'food', stack: 3, water: 46, back: 'bottle', val: 6, desc: 'Safe to drink.' },

  rag:     { name: 'Rag', cat: 'med', stack: 8, heal: 0, stop: 1, val: 1, desc: 'Stops bleeding in a pinch. Two make a bandage.' },
  bandage: { name: 'Bandage', cat: 'med', stack: 5, heal: 14, stop: 1, val: 6, desc: 'Stops bleeding and patches you up a little.' },
  pills:   { name: 'Antibiotics', cat: 'med', stack: 4, cure: 1, val: 12, desc: 'Clears up sickness.' },
  medkit:  { name: 'First aid kit', cat: 'med', stack: 1, heal: 65, stop: 1, cure: 1, val: 24, desc: 'Heals serious injuries.' },

  stick:   { name: 'Stick', cat: 'mat', stack: 12, val: .5, desc: 'Firewood, handles, fishing rods.' },
  log:     { name: 'Log', cat: 'mat', stack: 4, val: 2, desc: 'Chop trees with an axe to get these.' },
  stone:   { name: 'Stone', cat: 'mat', stack: 6, val: .5, desc: 'For fire rings and crude blades.' },
  nails:   { name: 'Box of nails', cat: 'mat', stack: 4, val: 4, desc: 'For building, and for baseball bats.' },
  rope:    { name: 'Rope', cat: 'mat', stack: 3, val: 5, desc: 'Ties most things to most other things.' },
  tape:    { name: 'Duct tape', cat: 'mat', stack: 3, val: 6, desc: 'Holds the valley together.' },
  scrap:   { name: 'Scrap metal', cat: 'mat', stack: 6, val: 3, desc: 'Bent steel plate.' },
  hide:    { name: 'Animal hide', cat: 'mat', stack: 4, val: 5, desc: 'Skinned from game. Makes packs and bedrolls.' },
  matches: { name: 'Matches', cat: 'mat', stack: 10, val: 2, desc: 'One match lights one campfire.' },

  knife:   { name: 'Hunting knife', cat: 'weapon', dmg: 32, reach: 2.0, rate: .5, blade: 1, dur: 120, val: 14, desc: 'Skins game and cuts rope.' },
  sknife:  { name: 'Stone knife', cat: 'weapon', dmg: 22, reach: 1.9, rate: .5, blade: 1, dur: 40, val: 4, desc: 'Crude, but it skins game.' },
  bat:     { name: 'Baseball bat', cat: 'weapon', dmg: 36, reach: 2.3, rate: .75, dur: 90, val: 9, desc: 'Knocks them back.' },
  nailbat: { name: 'Nailed bat', cat: 'weapon', dmg: 52, reach: 2.3, rate: .8, dur: 90, val: 15, desc: 'A bat with opinions.' },
  crowbar: { name: 'Crowbar', cat: 'weapon', dmg: 40, reach: 2.2, rate: .75, dur: 200, val: 12, desc: 'Never wears out, more or less.' },
  spear:   { name: 'Wooden spear', cat: 'weapon', dmg: 42, reach: 3.0, rate: .85, dur: 45, val: 7, desc: 'Keeps them at arm\'s length. Good for hunting.' },
  axe:     { name: 'Fire axe', cat: 'weapon', dmg: 62, reach: 2.4, rate: .95, dur: 160, chop: 1, val: 20, desc: 'Fells trees and everything else.' },
  saxe:    { name: 'Stone axe', cat: 'weapon', dmg: 38, reach: 2.2, rate: .95, dur: 70, chop: .6, val: 6, desc: 'Slower than a real axe, but it brings trees down.' },
  pistol:  { name: 'Harrow 9 pistol', cat: 'weapon', gun: 1, dmg: 40, mag: 8, rate: .27, ammoId: 'ammo9', spread: .02, noise: 60, reload: 1.6, fov: 48, val: 30, desc: 'Eight rounds of 9 mm. Loud.' },
  rifle:   { name: 'Ridgeback .30 rifle', cat: 'weapon', gun: 1, dmg: 92, mag: 5, rate: 1.05, ammoId: 'ammo30', spread: .005, noise: 95, reload: 2.3, fov: 26, val: 48, desc: 'Bolt action. Everyone in the valley hears it.' },
  ammo9:   { name: '9 mm rounds', cat: 'ammo', stack: 40, val: 1, desc: 'For the Harrow 9.' },
  ammo30:  { name: '.30 rounds', cat: 'ammo', stack: 20, val: 2, desc: 'For the Ridgeback.' },
  rod:     { name: 'Fishing rod', cat: 'tool', val: 8, desc: 'Stand by the lake, cast, and wait for the bite.' },

  daypack: { name: 'Day pack', cat: 'gear', gear: 'back', slots: 6, val: 12, desc: '6 more slots.' },
  fieldpack:{ name: 'Field pack', cat: 'gear', gear: 'back', slots: 12, val: 30, desc: '12 more slots.' },
  hidepack:{ name: 'Hide pack', cat: 'gear', gear: 'back', slots: 8, val: 16, desc: 'Home-made. 8 more slots.' },
  jacket:  { name: 'Wool jacket', cat: 'gear', gear: 'body', warmth: 16, slots: 2, val: 12, desc: 'Warm. 2 more slots.' },
  raincoat:{ name: 'Rain shell', cat: 'gear', gear: 'body', warmth: 8, dry: .8, slots: 2, val: 12, desc: 'Keeps the rain off. 2 more slots.' },
  parka:   { name: 'Winter parka', cat: 'gear', gear: 'body', warmth: 26, dry: .4, slots: 4, val: 28, desc: 'Very warm. 4 more slots.' },
  beanie:  { name: 'Knit beanie', cat: 'gear', gear: 'head', warmth: 8, val: 5, desc: 'Keeps your ears on.' },
  helmet:  { name: 'Steel helmet', cat: 'gear', gear: 'head', warmth: 2, armor: .14, val: 22, desc: 'Takes some of the damage.' },
  scrapvest:{ name: 'Scrap vest', cat: 'gear', gear: 'vest', armor: .2, val: 16, desc: 'Home-made armour.' },
  platevest:{ name: 'Plate vest', cat: 'gear', gear: 'vest', armor: .36, slots: 2, val: 45, desc: 'Real armour. 2 more slots.' },

  campfire:{ name: 'Campfire kit', cat: 'place', stack: 2, place: 'fire', val: 4, desc: 'Place it, then light it with a match. Warmth, cooking, clean water.' },
  spikes:  { name: 'Spike trap', cat: 'place', stack: 3, place: 'spikes', val: 5, desc: 'The infected walk straight into it. So can you.' },
  stash:   { name: 'Stash crate', cat: 'place', stack: 1, place: 'stash', val: 10, desc: 'Place it and store 16 stacks. It survives your death.' },
  bedroll: { name: 'Bedroll', cat: 'place', stack: 1, place: 'bed', val: 9, desc: 'Place it to sleep and to come back here if you die.' },

  q_fuse:  { name: 'Radio valve', cat: 'quest', val: 0, desc: 'For the Ridge Mast transmitter.' },
  q_coax:  { name: 'Coax reel', cat: 'quest', val: 0, desc: 'For the Ridge Mast antenna.' },
  q_batt:  { name: 'Battery pack', cat: 'quest', val: 0, desc: 'Power for the Ridge Mast transmitter.' },
  deerring:{ name: 'Wendell\'s pocket watch', cat: 'quest', val: 0, desc: 'Engraved "W. from J." Old Wendell at Haven lost it at the farm.' }
};
for (const id in I) { I[id].id = id; if (!I[id].stack) I[id].stack = 1; }
OZ.FISTS = { name: 'Fists', dmg: 13, reach: 1.8, rate: .5 };
OZ.mk = (id, n) => { const d = I[id], it = { id, n: n || 1 }; if (d.gun) it.ammo = 0; if (d.dur) it.dur = d.dur; return it; };

// ---------- crafting ----------
// need: consumed. tool: any one of these, kept. fire: must stand at a lit campfire.
OZ.RECIPES = [
  { out: 'bandage', need: { rag: 2 } },
  { out: 'campfire', need: { stick: 3, stone: 2 } },
  { out: 'sknife', need: { stone: 2, stick: 1 } },
  { out: 'saxe', need: { stick: 2, stone: 2, rope: 1 } },
  { out: 'meat', need: { rawmeat: 1 }, fire: 1, verb: 'Cook' },
  { out: 'fish', need: { rawfish: 1 }, fire: 1, verb: 'Cook' },
  { out: 'clean', need: { dirty: 1 }, fire: 1, verb: 'Boil' },
  { out: 'stick', n: 5, need: { log: 1 }, tool: ['axe', 'saxe'], verb: 'Split' },
  { out: 'rope', need: { rag: 3 } },
  { out: 'spear', need: { stick: 2, rope: 1 }, tool: ['knife', 'sknife'] },
  { out: 'rod', need: { stick: 2, rope: 1 } },
  { out: 'nailbat', need: { bat: 1, nails: 1 } },
  { out: 'spikes', need: { stick: 5, rope: 1 }, tool: ['knife', 'sknife', 'axe', 'saxe'] },
  { out: 'stash', need: { log: 2, nails: 1 }, tool: ['axe', 'saxe'] },
  { out: 'bedroll', need: { hide: 1, rag: 3 } },
  { out: 'hidepack', need: { hide: 3, rope: 1 }, tool: ['knife', 'sknife'] },
  { out: 'scrapvest', need: { scrap: 3, tape: 1 } },
  { out: 'medkit', need: { bandage: 2, pills: 1, tape: 1 } }
];

// ---------- loot: [id, weight, min, max] ----------
OZ.LOOT = {
  kitchen: [['beans', 9], ['peaches', 6], ['crackers', 8], ['soda', 8], ['clean', 4], ['bottle', 4], ['knife', 3], ['matches', 6, 2, 5], ['jerky', 3], ['rag', 4, 1, 2]],
  house: [['rag', 9, 1, 3], ['beanie', 4], ['jacket', 4], ['raincoat', 3], ['daypack', 4], ['matches', 5, 2, 4], ['bat', 4], ['bandage', 4], ['tape', 4], ['soda', 4], ['ammo9', 4, 4, 9], ['pistol', 1.2], ['parka', 1], ['pills', 2]],
  garage: [['nails', 8], ['rope', 7], ['tape', 6], ['scrap', 7, 1, 2], ['crowbar', 4], ['axe', 3], ['matches', 4, 2, 4], ['bat', 2], ['rag', 4, 1, 2], ['bottle', 3]],
  med: [['bandage', 9, 1, 2], ['pills', 6], ['medkit', 2], ['rag', 4, 1, 3], ['clean', 2]],
  store: [['beans', 8, 1, 2], ['peaches', 6], ['crackers', 8, 1, 2], ['soda', 9, 1, 2], ['jerky', 5], ['clean', 5], ['matches', 4, 3, 6], ['daypack', 2], ['tape', 2], ['bandage', 2]],
  farm: [['apple', 9, 1, 3], ['rope', 6], ['axe', 4], ['nails', 5], ['rag', 4, 1, 2], ['beans', 4], ['ammo30', 4, 2, 5], ['rifle', 1.2], ['bottle', 3]],
  hunt: [['ammo30', 9, 3, 7], ['rifle', 3], ['knife', 5], ['jerky', 6, 1, 2], ['jacket', 3], ['rope', 3], ['matches', 4, 2, 5], ['beanie', 3], ['clean', 3]],
  mil: [['ammo9', 8, 6, 14], ['ammo30', 7, 4, 9], ['pistol', 4], ['rifle', 2.5], ['helmet', 3], ['platevest', 1.6], ['fieldpack', 2.2], ['medkit', 3], ['bandage', 4, 1, 2], ['pills', 3], ['jerky', 4]],
  wild: [['stick', 10, 1, 3], ['stone', 8, 1, 2], ['berries', 7, 1, 3]],
  truck: [['scrap', 7], ['rag', 6, 1, 2], ['soda', 5], ['crackers', 4], ['ammo9', 4, 3, 8], ['crowbar', 2], ['tape', 3], ['bandage', 3], ['matches', 3, 1, 3]],
  zed: [['rag', 9, 1, 2], ['crackers', 4], ['matches', 3, 1, 2], ['ammo9', 3, 1, 4], ['soda', 2], ['bandage', 1.5], ['nails', 1.5]]
};
OZ.rollLoot = (cat, r) => {
  r = r || Math.random; const t = OZ.LOOT[cat]; let s = 0; for (const e of t) s += e[1];
  let v = r() * s; for (const e of t) { v -= e[1]; if (v <= 0) { const lo = e[2] || 1, hi = e[3] || lo; const it = OZ.mk(e[0], lo + Math.floor(r() * (hi - lo + 1))); if (I[e[0]].gun) it.ammo = Math.floor(r() * 4); if (it.dur) it.dur = Math.round(it.dur * (.4 + .6 * r())); return it; } }
  return OZ.mk('rag');
};

// ---------- item meshes (small, vertex coloured) ----------
const T = window.THREE;
// parts: [type, [args], [x,y,z], [rx,ry,rz], 0xcolor, atlas cell, [scale]]. soft: round the edges, for things seen close up.
// types: b box, c cylinder, s ball, t ring, l lathe ([[radius, height]...], segments)
const roundBox = (w, h, d) => { const r = Math.min(w, h, d) * .24, g = new T.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = [0, 0, 0]; for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)]; let l = 0; const c = q.map((x, k) => { const u = Math.abs(x) > H[k] - 1e-5 ? H[k] : H[k] - r, a = Math.sign(x) * u, m = Math.max(-(H[k] - r), Math.min(H[k] - r, a)); v[k] = a - m; l += v[k] * v[k]; return m; }); l = Math.sqrt(l) || 1; p.setXYZ(i, ...c.map((m, k) => m + v[k] / l * r)); n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); const f = i >> 4, U = g.attributes.uv, X = p.getX(i) / w + .5, Y = p.getY(i) / h + .5, Z = p.getZ(i) / d + .5; U.setXY(i, ...[[1 - Z, Y], [Z, Y], [X, 1 - Z], [X, Z], [X, Y], [1 - X, Y]][f]); } return g; };
const CELL = i => [(i % 4) / 4, Math.floor(i / 4) / 5]; const PLAIN = 16; // the atlas is 4 x 5 tiles; row 5 starts with plain white
OZ.mergeParts = (parts, soft) => {
  const pos = [], nor = [], col = [], uvs = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color();
  for (const p of parts) {
    const A = p[1]; let g = p[0] === 'b' ? (soft && Math.min(...A) > .01 ? roundBox(...A) : new T.BoxGeometry(...A)) : p[0] === 'c' ? new T.CylinderGeometry(A[0], A[1], A[2], soft ? Math.max(A[3], 14) : A[3], 1, !!A[5]) : p[0] === 's' ? new T.IcosahedronGeometry(A[0], A[1] + (soft ? 1 : 0)) : p[0] === 'l' ? new T.LatheGeometry(A[0].map(k => new T.Vector2(k[0], k[1])), A[1]) : new T.TorusGeometry(...A);
    if (g.index) g = g.toNonIndexed();
    e.set(...(p[3] || [0, 0, 0])); q.setFromEuler(e); m.compose(new T.Vector3(...(p[2] || [0, 0, 0])), q, new T.Vector3(...(p[6] || [1, 1, 1]))); g.applyMatrix4(m);
    c.setHex(p[4]);
    const a = g.attributes.position.array, b = g.attributes.normal.array, u = g.attributes.uv.array, k = CELL(p[5] === undefined ? PLAIN : p[5]), wrap = p[0] === 'c' ? 2 : 1;
    for (let i = 0; i < a.length; i++) { pos.push(a[i]); nor.push(b[i]); }
    for (let i = 0; i < u.length; i += 6) { const f = Math.floor(Math.min(u[i], u[i + 2], u[i + 4]) * wrap + 1e-4); for (let j = 0; j < 6; j += 2) { const x = p[5] === undefined ? .5 : OZ.clamp(u[i + j] * wrap - f, 0, 1), y = p[5] === undefined ? .5 : OZ.clamp(u[i + j + 1], 0, 1); uvs.push(k[0] + (.012 + x * .976) / 4, 1 - (k[1] + (1 - (.012 + y * .976)) / 5)); } }
    for (let i = 0; i < a.length; i += 3) col.push(c.r, c.g, c.b);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  return g;
};
const TIN = [[0, .004], [.035, .004], [.0375, 0], [.0395, .003], [.038, .008], [.038, .1], [.0395, .105], [.0375, .108], [.035, .104], [0, .104]], POP = [[0, .004], [.024, .002], [.028, 0], [.033, .012], [.033, .098], [.027, .112], [.0275, .115], [.025, .113], [0, .11]];
const WH = 0xffffff;
const tinned = cell => [['l', [TIN, 18], [0, 0, 0], 0, 0xb9c0c2], ['c', [.0386, .0386, .09, 18, 1, true], [0, .054, 0], [0, -2.1, 0], WH, cell]];
const flask = (body, cap, lab) => [['l', [[[0, 0], [.036, 0], [.039, .006], [.039, .05], [.036, .056], [.039, .062], [.039, .13], [.034, .155], [.016, .185], [.014, .205], [0, .205]], 18], [0, 0, 0], 0, body], ['c', [.0175, .0175, .026, 14], [0, .212, 0], 0, cap], ['c', [.0397, .0397, .05, 18, 1, true], [0, .093, 0], 0, lab]];
const slab = cell => [['s', [.09, 2], [0, .024, 0], [0, .3, 0], WH, cell, [1, .27, .72]], ['s', [.05, 2], [.055, .026, .025], [0, .8, 0], WH, cell, [1, .5, .8]]];
const trout = (cell, fin) => [['l', [[[0, -.15], [.016, -.12], [.034, -.06], [.04, 0], [.032, .06], [.014, .115], [.01, .13]], 14], [0, .03, 0], [0, 0, 1.57], WH, cell, [1, 1, .55]], ['b', [.05, .012, .1], [-.15, .03, 0], [0, 0, 0], fin], ['b', [.05, .012, .03], [.0, .066, 0], [0, 0, .3], fin], ['s', [.005, 0], [.115, .04, .014], 0, 0x111111], ['s', [.005, 0], [.115, .04, -.014], 0, 0x111111]];
const can = (a, b) => [['c', [.04, .04, .11, 10], [0, .055, 0], 0, a], ['c', [.042, .042, .06, 10], [0, .055, 0], 0, b]];
const bottle = (a, cap) => [['c', [.04, .042, .17, 8], [0, .085, 0], 0, a], ['c', [.018, .036, .05, 8], [0, .195, 0], 0, a], ['c', [.02, .02, .025, 8], [0, .23, 0], 0, cap]];
const steak = (a, b) => [['b', [.17, .035, .11], [0, .02, 0], [0, .3, 0], a], ['b', [.06, .037, .1], [.07, .02, .02], [0, .5, 0], b]];
const fishy = (a, b) => [['c', [.012, .045, .16, 6], [.03, .03, 0], [0, 0, 1.57], a], ['c', [.045, .02, .09, 6], [-.09, .03, 0], [0, 0, 1.57], a], ['b', [.05, .01, .09], [.13, .03, 0], 0, b]];
const pack = (a, b, s, cl) => cl ? [['b', [.3 * s, .4 * s, .16 * s], [0, .2 * s, 0], 0, WH, cl], ['b', [.22 * s, .17 * s, .08 * s], [0, .13 * s, .11 * s], 0, WH, cl], ['b', [.31 * s, .09 * s, .19 * s], [0, .39 * s, .01], 0, 0xd0d0d0, cl], ['b', [.025 * s, .3 * s, .02 * s], [.08 * s, .24 * s, .1 * s], 0, 0x3a2f24], ['b', [.025 * s, .3 * s, .02 * s], [-.08 * s, .24 * s, .1 * s], 0, 0x3a2f24], ['c', [.05 * s, .05 * s, .3 * s, 14], [0, .47 * s, 0], [0, 0, 1.57], b]] : [['b', [.3 * s, .4 * s, .17 * s], [0, .2 * s, 0], 0, a], ['b', [.22 * s, .17 * s, .07 * s], [0, .13 * s, .11 * s], 0, b], ['b', [.31 * s, .08 * s, .19 * s], [0, .38 * s, .01], 0, b]];
const coat = (a, b, cl) => cl ? [['b', [.34, .07, .4], [0, .035, 0], 0, a, cl], ['b', [.12, .06, .3], [.2, .035, .02], [0, .25, 0], a, cl], ['b', [.12, .06, .3], [-.2, .035, .02], [0, -.25, 0], a, cl], ['b', [.022, .076, .38], [0, .035, 0], 0, b], ['b', [.2, .085, .07], [0, .045, -.19], 0, b]] : [['b', [.34, .06, .4], [0, .03, 0], 0, a], ['b', [.12, .055, .3], [.2, .03, .02], [0, .25, 0], a], ['b', [.12, .055, .3], [-.2, .03, .02], [0, -.25, 0], a], ['b', [.03, .065, .38], [0, .03, 0], 0, b]];
const box = (a, b, w, h, d) => [['b', [w, h, d], [0, h / 2, 0], 0, a], ['b', [w * 1.01, h * .4, d * 1.01], [0, h * .5, 0], 0, b]];
const roll = (a, b) => [['c', [.09, .09, .5, 10], [0, .09, 0], [0, 0, 1.57], WH, 10], ['c', [.094, .094, .03, 10], [.13, .09, 0], [0, 0, 1.57], b], ['c', [.094, .094, .03, 10], [-.13, .09, 0], [0, 0, 1.57], b]];
const W = 0x7a5a38, ST = 0x8b9294, DK = 0x26292a;
OZ.ITEM_PARTS = {
  beans: tinned(0), peaches: tinned(1), soda: [['l', [POP, 18], [0, 0, 0], 0, 0xc9d0d2], ['c', [.0336, .0336, .084, 18, 1, true], [0, .055, 0], [0, -2.1, 0], WH, 2]],
  jerky: [['b', [.12, .16, .022], [0, .08, 0], [-.12, 0, 0], WH, 4]],
  crackers: [['b', [.13, .18, .05], [0, .09, 0], 0, WH, 3]], apple: [['l', [[[0, .012], [.018, 0], [.034, .01], [.043, .036], [.042, .058], [.03, .076], [.012, .077], [0, .066]], 16], [0, 0, 0], 0, 0xb02a22], ['c', [.003, .004, .03, 6], [.004, .082, 0], [0, 0, -.25], W], ['s', [.018, 0], [.02, .088, .004], [0, .4, .4], 0x5f7f32, undefined, [1, .16, .5]]],
  berries: [['s', [.022, 0], [0, .02, 0], 0, 0xb02432], ['s', [.022, 0], [.04, .02, .01], 0, 0x9c1f2c], ['s', [.022, 0], [.015, .02, .04], 0, 0xb93240], ['s', [.022, 0], [-.03, .02, .03], 0, 0x9c1f2c], ['b', [.09, .005, .05], [0, .005, -.03], [0, .4, 0], 0x4a6a2c]],
  rawmeat: slab(6), meat: slab(7), rawfish: trout(8, 0x5c7076), fish: trout(9, 0x6f4a22),
  bottle: flask(0xa9c4c8, 0xb03a2e, 0xe7e2d0), dirty: flask(0x6d7a4c, 0xb03a2e, 0xc9c2a0), clean: flask(0x5fb0d6, 0xe7e2d0, 0xf4f1e4),
  rag: [['b', [.18, .03, .15], [0, .015, 0], [0, .3, 0], 0xd8cdb0, 14], ['b', [.11, .034, .1], [.02, .036, 0], [0, .8, .1], 0xc6ba9c, 14]],
  bandage: [['c', [.045, .045, .08, 18], [0, .045, 0], [1.57, 0, 0], WH, 14], ['b', [.06, .012, .078], [.045, .008, 0], 0, WH, 14]],
  pills: [['c', [.03, .03, .08, 10], [0, .04, 0], 0, 0xcc7a29], ['c', [.032, .032, .025, 10], [0, .09, 0], 0, 0xf0ece0]],
  medkit: [['b', [.26, .1, .19], [0, .05, 0], 0, WH, 15], ['b', [.08, .02, .02], [0, .06, .1], 0, 0x2a2622]],
  stick: [['c', [.014, .02, .7, 5], [0, .02, 0], [0, .3, 1.57], 0x6b5136], ['c', [.008, .01, .2, 4], [.15, .03, -.1], [.9, .2, 1.2], 0x6b5136]],
  log: [['c', [.1, .11, .75, 9], [0, .1, 0], [0, .2, 1.57], 0x5d4530], ['c', [.095, .105, .756, 9], [0, .1, 0], [0, .2, 1.57], 0xb08d5c]],
  stone: [['s', [.085, 0], [0, .06, 0], [.4, .3, .8], 0x7f8078]], nails: [['b', [.12, .07, .09], [0, .035, 0], 0, 0x9a7b4a], ['c', [.004, .004, .1, 4], [.02, .08, 0], [0, 0, 1.2], ST], ['c', [.004, .004, .1, 4], [-.01, .08, .02], [0, .8, 1.5], ST]],
  rope: [['t', [.09, .025, 6, 14], [0, .025, 0], [1.57, 0, 0], 0xb59a66], ['t', [.085, .022, 6, 14], [.01, .06, 0], [1.6, 0, .3], 0xa38a58]],
  tape: [['t', [.05, .02, 6, 16], [0, .02, 0], [1.57, 0, 0], 0x8d9698], ['t', [.05, .018, 6, 16], [0, .045, 0], [1.57, 0, 0], 0x7d8688]],
  scrap: [['b', [.26, .012, .18], [0, .01, 0], [0, .3, .05], 0x6f7576], ['b', [.18, .012, .12], [.03, .03, .02], [.1, .9, .1], 0x8a5a3c]],
  hide: [['b', [.4, .035, .3], [0, .018, 0], [0, .2, 0], WH, 12], ['b', [.24, .04, .16], [.1, .035, .06], [0, .7, 0], WH, 12]],
  matches: [['b', [.1, .03, .065], [0, .015, 0], 0, WH, 5]],
  knife: [['b', [.022, .012, .17], [0, .012, -.12], 0, 0xb9c0c2], ['b', [.028, .024, .11], [0, .012, .03], 0, 0x4a3220], ['b', [.06, .02, .012], [0, .012, -.03], 0, DK]],
  sknife: [['c', [.002, .017, .15, 5], [0, .014, -.115], [-1.57, 0, 0], 0x8a8b84, undefined, [1, 1, .38]], ['c', [.011, .012, .105, 6], [0, .014, .018], [1.57, 0, 0], W], ['b', [.03, .03, .03], [0, .014, -.035], 0, 0xa38a58]],
  bat: [['c', [.034, .016, .8, 8], [0, .034, -.18], [-1.57, 0, 0], 0xa9824e], ['c', [.02, .02, .2, 8], [0, .034, .2], [1.57, 0, 0], 0x3c2f25]],
  crowbar: [['c', [.013, .013, .62, 6], [0, .016, -.05], [1.57, 0, 0], 0x9c2f28], ['b', [.03, .07, .02], [0, .04, -.36], [.5, 0, 0], 0x9c2f28], ['b', [.03, .012, .06], [0, .016, .28], 0, 0x55595a]],
  spear: [['c', [.014, .016, 1.35, 6], [0, .016, -.2], [1.57, 0, 0], 0x7d6242], ['c', [.001, .02, .16, 5], [0, .016, -.94], [-1.57, 0, 0], 0x8a8b84], ['c', [.02, .02, .06, 6], [0, .016, -.84], [1.57, 0, 0], 0xa38a58]],
  axe: [['c', [.017, .017, .72, 7], [0, .02, 0], [1.57, 0, 0], W], ['b', [.19, .025, .1], [.045, .02, -.3], 0, 0xa8322a], ['b', [.03, .015, .13], [.145, .02, -.3], 0, 0xc2c8ca]],
  saxe: [['c', [.016, .019, .6, 7], [0, .02, .02], [1.57, 0, 0], W], ['s', [.085, 0], [.045, .02, -.24], [.3, .2, .5], 0x85867c, undefined, [1.25, .42, .8]], ['s', [.06, 0], [-.05, .02, -.24], [.7, .2, .1], 0x7a7b72, undefined, [1, .5, .8]], ['c', [.027, .027, .07, 7], [0, .02, -.19], [1.57, 0, 0], 0xa38a58], ['c', [.027, .027, .03, 7], [0, .02, -.29], [1.57, 0, 0], 0xa38a58]],
  pistol: [['b', [.028, .035, .2], [0, .1, -.06], 0, DK], ['b', [.026, .11, .045], [0, .045, .02], [-.25, 0, 0], 0x5a3f28], ['b', [.008, .03, .05], [0, .068, -.03], 0, DK]],
  rifle: [['b', [.045, .06, .42], [0, .05, .15], 0, 0x6b4526], ['b', [.04, .09, .16], [0, .03, .38], 0, 0x6b4526], ['c', [.011, .013, .6, 8], [0, .075, -.32], [1.57, 0, 0], DK], ['b', [.04, .04, .24], [0, .075, .02], 0, DK], ['c', [.02, .02, .22, 8], [0, .125, 0], [1.57, 0, 0], DK]],
  ammo9: [['b', [.1, .05, .07], [0, .025, 0], 0, 0x55623c], ['c', [.008, .008, .03, 6], [.02, .062, 0], 0, 0xc79a3f], ['c', [.008, .008, .03, 6], [-.02, .062, .01], 0, 0xc79a3f], ['c', [.008, .008, .03, 6], [0, .062, -.02], 0, 0xc79a3f]],
  ammo30: [['b', [.13, .06, .08], [0, .03, 0], 0, 0x7a3b28], ['c', [.007, .009, .07, 6], [.03, .09, 0], 0, 0xc79a3f], ['c', [.007, .009, .07, 6], [-.02, .09, .01], 0, 0xc79a3f], ['c', [.007, .009, .07, 6], [.005, .09, -.02], 0, 0xc79a3f]],
  rod: [['c', [.004, .012, 1.3, 5], [0, .015, -.2], [-1.57, 0, 0], 0x7d6242], ['c', [.03, .03, .03, 8], [0, .045, .32], [0, 0, 1.57], DK]],
  daypack: pack(0, 0x5b6a4b, .8, 11), fieldpack: pack(0, 0x43492c, 1.05, 10), hidepack: pack(0, 0x5f4224, .88, 12),
  jacket: coat(WH, 0x2e2320, 13), raincoat: coat(0x4fa9b4, 0x1f4a50, 14), parka: coat(0xb8d0ff, 0xb8a888, 11),
  beanie: [['s', [.1, 1], [0, .06, 0], 0, 0x9c3a2e], ['c', [.105, .105, .05, 12], [0, .03, 0], 0, 0x6e261e]], helmet: [['s', [.13, 1], [0, .07, 0], 0, 0x59603c], ['c', [.135, .14, .03, 12], [0, .03, 0], 0, 0x43492c]],
  scrapvest: [['b', [.32, .07, .36], [0, .035, 0], 0, 0x4b4238], ['b', [.24, .08, .13], [0, .04, -.08], [0, .1, 0], 0x7d8688], ['b', [.24, .08, .13], [0, .04, .08], [0, -.08, 0], 0x8a5a3c]],
  platevest: [['b', [.34, .09, .38], [0, .045, 0], 0, 0x454b38], ['b', [.08, .11, .1], [-.1, .055, .08], 0, 0x363b2b], ['b', [.08, .11, .1], [0, .055, .08], 0, 0x363b2b], ['b', [.08, .11, .1], [.1, .055, .08], 0, 0x363b2b]],
  campfire: [['c', [.02, .025, .42, 5], [0, .05, 0], [0, .2, 1.5], 0x6b5136], ['c', [.02, .025, .42, 5], [0, .08, 0], [0, 1.2, 1.6], 0x5d4530], ['c', [.02, .025, .42, 5], [0, .11, 0], [0, 2.2, 1.5], 0x6b5136], ['s', [.07, 0], [.2, .05, .1], 0, 0x7f8078], ['s', [.07, 0], [-.18, .05, .12], 0, 0x6f706a], ['s', [.07, 0], [0, .05, -.22], 0, 0x7f8078]],
  spikes: [['c', [.004, .022, .5, 5], [0, .16, 0], [.8, 0, 0], 0x8b6d48], ['c', [.004, .022, .5, 5], [.13, .16, 0], [.8, .2, 0], 0x7d6242], ['c', [.004, .022, .5, 5], [-.13, .16, 0], [.8, -.2, 0], 0x8b6d48], ['c', [.02, .02, .5, 5], [0, .05, -.06], [0, 0, 1.57], 0x5d4530]],
  stash: [['b', [.4, .24, .26], [0, .12, 0], 0, 0x7d6242], ['b', [.41, .03, .27], [0, .2, 0], 0, 0x4a3a28], ['b', [.41, .03, .27], [0, .05, 0], 0, 0x4a3a28]],
  bedroll: roll(0x5b6a4b, 0x2e2f28),
  q_fuse: [['b', [.2, .14, .1], [0, .07, 0], 0, 0xc9b23a], ['b', [.03, .08, .02], [-.05, .08, .055], 0, DK], ['b', [.03, .08, .02], [0, .08, .055], 0, DK], ['b', [.03, .08, .02], [.05, .08, .055], 0, DK]],
  q_coax: [['t', [.13, .035, 7, 16], [0, .04, 0], [1.57, 0, 0], DK], ['t', [.13, .03, 7, 16], [0, .1, 0], [1.57, 0, 0], 0x3a3d3e], ['c', [.02, .02, .06, 8], [.13, .15, 0], 0, 0xc79a3f]],
  q_batt: [['b', [.28, .2, .17], [0, .1, 0], 0, DK], ['b', [.285, .05, .175], [0, .15, 0], 0, 0x2d6e8f], ['c', [.018, .018, .04, 8], [.08, .22, 0], 0, 0xb03328], ['c', [.018, .018, .04, 8], [-.08, .22, 0], 0, ST]],
  deerring: [['c', [.05, .05, .018, 14], [0, .01, 0], 0, 0xc79a3f], ['c', [.042, .042, .02, 14], [0, .011, 0], 0, 0xf0ece0], ['t', [.018, .005, 5, 10], [0, .01, -.065], [1.57, 0, 0], 0xc79a3f]]
};
OZ.ITEM_PARTS.nailbat = OZ.ITEM_PARTS.bat.concat([0, 1, 2, 3, 4, 5].map(i => ['c', [.003, .003, .13, 4], [0, .034, -.38 - i * .03], [0, 0, i * 1.1], ST]));
OZ.itemMat = new T.MeshLambertMaterial({ vertexColors: true });
const geoCache = {};
OZ.itemGeo = id => geoCache[id] || (geoCache[id] = OZ.mergeParts(OZ.ITEM_PARTS[id] || OZ.ITEM_PARTS.rag, true));
OZ.itemMesh = id => { const gl = OZ.assets && OZ.assets.props && OZ.assets.props[id]; if (gl) { const g = gl.clone(); return g; } return new T.Mesh(OZ.itemGeo(id), OZ.itemMat); };
})();
