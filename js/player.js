// Oscar Z: the survivor. Movement, body, bag, weapons, building, interaction
(function () {
const OZ = window.OZ, T = window.THREE, W = OZ.world, E = OZ.ent, I = OZ.ITEMS, clamp = OZ.clamp, lerp = OZ.lerp;
const P = OZ.player = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vy: 0, speed: 0, crouch: false, eye: 1.62, aim: 0, dead: false, inv: [], gear: {}, sel: 0, st: null, cd: 0, bob: 0, safeT: 0, lightOn: false, near: null };
const BASE = 12;
P.maxSlots = () => { let n = BASE; for (const k in P.gear) if (P.gear[k]) n += I[P.gear[k].id].slots || 0; return n; };
P.fresh = () => { P.st = { hp: 100, food: 78, water: 72, warm: 80, stam: 100, bleed: 0, sick: 0, wet: 0 }; P.gear = { back: null, body: null, head: null, vest: null }; P.inv = new Array(BASE).fill(null); P.sel = 0; [['sknife', 1], ['rag', 3], ['soda', 1], ['apple', 2], null, ['matches', 4]].forEach((a, i) => { if (a) P.inv[i] = OZ.mk(a[0], a[1]); }); P.dead = false; P.busy = null; P.vy = 0; P.crouch = false; P.pitch = 0; };
P.fitSlots = () => { const m = P.maxSlots(); while (P.inv.length < m) P.inv.push(null); if (P.inv.length > m) { const ex = P.inv.splice(m).filter(Boolean); for (const it of ex) { const l = P.add(it); if (l) P.dropItem(l); } } };
P.count = id => P.inv.reduce((n, s) => n + (s && s.id === id ? s.n : 0), 0);
P.add = it => { // returns what did not fit
  const d = I[it.id]; if (d.stack > 1) for (const s of P.inv) if (s && s.id === it.id && s.n < d.stack) { const k = Math.min(d.stack - s.n, it.n); s.n += k; it.n -= k; if (it.n <= 0) return null; }
  while (it.n > 0) { const i = d.cat === 'weapon' || d.cat === 'food' && 0 ? P.inv.indexOf(null) : (() => { const a = P.inv.indexOf(null, 5); return a >= 0 ? a : P.inv.indexOf(null); })(); if (i < 0) return it; const k = Math.min(d.stack, it.n); P.inv[i] = Object.assign({}, it, { n: k }); it.n -= k; } return null;
};
P.take = (id, n) => { for (let i = P.inv.length - 1; i >= 0 && n > 0; i--) { const s = P.inv[i]; if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (s.n <= 0) P.inv[i] = null; } } P.dirty = 1; return n <= 0; };
P.held = () => P.inv[P.sel] || null;
P.select = i => { if (i === P.sel && !P.placing) return; P.sel = i; P.busy && P.busy.cancel !== false && (P.busy = null); P.cd = .25; P.fish = null; P.dirty = 1; P.stopPlacing(); };

// ---------- things lying on the ground ----------
const G = OZ.ground = []; // {x,y,z,item,spot?}
P.dropItem = (it, x, z) => { const a = P.yaw + OZ.rand(-.5, .5), d = OZ.rand(.7, 1.1); x = x === undefined ? P.x - Math.sin(a) * d : x; z = z === undefined ? P.z - Math.cos(a) * d : z; const g = { x, z, y: Math.max(W.ground(x, z, P.y + .3), -.3) + .02, item: it }; G.push(g); OZ.game.s.drops.push({ x: g.x, y: g.y, z: g.z, item: it }); g.save = OZ.game.s.drops[OZ.game.s.drops.length - 1]; };
P.pickup = g => { const n0 = g.item.n, left = P.add(g.item); if (left && left.n === n0) { OZ.ui.toast('Your bag is full.', 'bad'); return false; } OZ.audio.item(g.item.id); if (g.quest) OZ.audio.play('sting', .8); OZ.ui.got(I[g.item.id].name, n0 - (left ? left.n : 0), g.item.id); if (left) { g.item = left; if (g.save) g.save.item = left; } else removeG(g); P.dirty = 1; return true; };
function removeG(g) { const i = G.indexOf(g); if (i >= 0) G.splice(i, 1); if (g.mesh) { E.scene.remove(g.mesh); g.mesh = null; } if (g.spot) { g.spot.item = null; g.spot.t = OZ.game.s.time; OZ.game.s.looted[g.spot.i] = Math.round(OZ.game.s.time); } if (g.save) { const j = OZ.game.s.drops.indexOf(g.save); if (j >= 0) OZ.game.s.drops.splice(j, 1); } if (g.quest) OZ.game.s.got[g.quest] = 1; P.near = null; }
P.removeGround = removeG;
P.clearGround = () => { for (const g of G) if (g.mesh) E.scene.remove(g.mesh); G.length = 0; for (const s of W.loot) { s.item = null; s.rolled = 0; } };
P.setupGround = () => { P.clearGround(); W.loot.forEach((s, i) => s.i = i); for (const d of OZ.game.s.drops) G.push({ x: d.x, y: d.y, z: d.z, item: d.item, save: d }); for (const k in W.questSpots) if (!OZ.game.s.got[k]) { const q = W.questSpots[k]; G.push({ x: q.x, y: q.y, z: q.z, item: OZ.mk(k), quest: k }); } };
let lootTick = 0;
function updateGround(dt) {
  if ((lootTick -= dt) > 0) return; lootTick = .35; const t = OZ.game.s.time, L = OZ.game.s.looted;
  for (const s of W.loot) { const d = OZ.dist(s.x, s.z, P.x, P.z); if (d > 90) continue; const gone = L[s.i]; if (gone !== undefined) { if (t - gone > 1100 && d > 60) { delete L[s.i]; s.rolled = 0; } else continue; } if (!s.rolled) { s.rolled = 1; if (Math.random() < s.chance) { const it = s.only ? OZ.mk(s.only, 1 + Math.floor(Math.random() * 2)) : OZ.rollLoot(s.cat); s.item = it; G.push({ x: s.x, y: s.y, z: s.z, item: it, spot: s }); } else if (!s.only) L[s.i] = Math.round(t); } }
  for (const g of G) { const d = OZ.dist(g.x, g.z, P.x, P.z), v = d < 46; if (v && !g.mesh) { const m = g.mesh = OZ.itemMesh(g.item.id); m.position.set(g.x, g.y, g.z); if (I[g.item.id].gun) { m.rotation.z = Math.PI / 2; m.position.y += .03; } m.rotation.y = (g.x * 7 + g.z * 3) % 6.28; E.scene.add(m); } else if (!v && g.mesh) { E.scene.remove(g.mesh); g.mesh = null; } }
}

// ---------- placed objects ----------
const B = OZ.placed = { live: [] };
const PG = { fire: () => OZ.itemGeo('campfire'), spikes: () => OZ.mergeParts([0, 1, 2, 3, 4, 5, 6].map(i => ['c', [.005, .035, 1.05, 5], [(i - 3) * .22, .38, (i % 2) * .12], [.75 - (i % 2) * .2, 0, 0], i & 1 ? 0x8b6d48 : 0x7d6242]).concat([['c', [.045, .045, 1.7, 6], [0, .16, -.05], [0, 0, 1.57], 0x5d4530]])), stash: () => OZ.mergeParts([['b', [1, .6, .62], [0, .3, 0], 0, 0x7d6242], ['b', [1.03, .07, .65], [0, .5, 0], 0, 0x4a3a28], ['b', [1.03, .07, .65], [0, .12, 0], 0, 0x4a3a28], ['b', [.1, .14, .03], [0, .48, .33], 0, 0xc79a3f]]), bed: () => OZ.mergeParts([['b', [.8, .09, 1.9], [0, .06, 0], 0, 0x5b6a4b], ['b', [.6, .1, .3], [0, .13, -.72], 0, 0xb5ab90], ['b', [.82, .04, .5], [0, .11, .4], 0, 0x7a4a3c]]) }, pg = {};
const pgeo = t => pg[t] || (pg[t] = PG[t]()), PNAME = { fire: 'Campfire', spikes: 'Spike trap', stash: 'Stash crate', bed: 'Bedroll' };
function flame() { const g = new T.Group(); for (let i = 0; i < 3; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: W.glowTex, color: [0xff7a20, 0xffa838, 0xffe08a][i], blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.position.y = .22 + i * .1; s.k = [1.05, .7, .36][i]; g.add(s); } return g; }
B.spawn = o => { if (o.type !== 'camp') { let m = new T.Mesh(pgeo(o.type), OZ.itemMat); if (o.type === 'stash' && OZ.models.crate) { m = OZ.modelMesh('crate'); m.scale.set(.9, .62, .7); } m.castShadow = true; m.position.set(o.x, o.y, o.z); m.rotation.y = o.a; if (o.type === 'fire') m.scale.setScalar(1.35); E.scene.add(m); o._m = m; } if (o.type === 'fire' || o.type === 'camp') { o._f = flame(); o._f.position.set(o.x, o.y + .05, o.z); E.scene.add(o._f); } if (o.type === 'stash') { o._c = W.addBoxCol(o.x - .45, o.y, o.z - .45, o.x + .45, o.y + .6, o.z + .45, { placed: o }); } B.live.push(o); };
B.remove = o => { if (o._m) E.scene.remove(o._m); if (o._f) E.scene.remove(o._f); if (o._c) o._c.on = false; const i = B.live.indexOf(o); if (i >= 0) B.live.splice(i, 1); const j = OZ.game.s.placed.indexOf(o); if (j >= 0) OZ.game.s.placed.splice(j, 1); };
B.load = () => { for (const o of B.live.slice()) { if (o._m) E.scene.remove(o._m); if (o._f) E.scene.remove(o._f); if (o._c) o._c.on = false; } B.live.length = 0; for (const o of OZ.game.s.placed) B.spawn(o); const h = W.havenFire, q = W.quarryFire; for (const f of [h, q]) B.spawn({ type: 'camp', x: f.x, y: W.height(f.x, f.z) + .1, z: f.z, a: 0, lit: 1, fuel: 1e9 }); };
B.update = (dt, time) => {
  const fires = []; for (const o of B.live.slice()) {
    if (o._f) { if (o.lit && o.type === 'fire') { o.fuel -= dt; if (OZ.game.rain > .4 && !W.inBuilding(o.x, o.z)) o.fuel -= dt * 1.5; if (o.fuel <= 0) { o.lit = 0; if (OZ.dist(o.x, o.z, P.x, P.z) < 20) OZ.ui.toast('The fire went out.'); } } o._f.visible = !!o.lit; if (o.lit) { const d = OZ.dist(o.x, o.z, P.x, P.z); fires.push([d, o]); o._f.children.forEach((s, i) => { const k = s.k * (.82 + .2 * Math.sin(time * (9 + i * 4) + o.x) + .1 * Math.sin(time * 23 + i)); s.scale.set(k * .8, k * 1.15, 1); s.position.x = Math.sin(time * 6 + i * 2) * .03; }); if (d < 40 && Math.random() < dt * 5) E.puff(o.x, o.y + .4, o.z, 1, 0xffa040, .3, 1.8); if (d < .55 && P.y - o.y < .5) P.hurt(9 * dt, 'fire', o.x, o.z, 0, true); } }
    if (o.type === 'spikes') { o._cd = (o._cd || 0) - dt; if (o._cd <= 0) { for (const e of E.zeds.concat(E.npcs)) if (!e.dead && OZ.dist(e.x, e.z, o.x, o.z) < 1) { o._cd = .8; e.hurt(48, 0, 0, null); E.puff(e.x, e.y + .8, e.z, 6, 0x7a1a14, 1.2); if (--o.n <= 0) { B.remove(o); break; } } if (!P.dead && OZ.dist(P.x, P.z, o.x, o.z) < .6 && P.y - o.y < .4) { o._cd = 1.2; P.hurt(14, 'your own spike trap', o.x, o.z, .6); } } }
  }
  fires.sort((a, b) => a[0] - b[0]); P.fireD = fires.length ? fires[0][0] : 99; P.fireO = fires.length ? fires[0][1] : null; OZ.game.fires = fires;
};
P.stopPlacing = () => { if (P.placing) { E.scene.remove(P.placing.m); P.placing = null; OZ.ui.hint(null); } };
P.startPlacing = i => { P.stopPlacing(); const it = P.inv[i], t = I[it.id].place, m = new T.Mesh(pgeo(t), new T.MeshBasicMaterial({ color: 0x8fd06a, transparent: true, opacity: .55 })); if (t === 'fire') m.scale.setScalar(1.35); E.scene.add(m); P.placing = { m, t, i, id: it.id }; OZ.ui.hint(OZ.input.touch ? 'Aim where it goes, then tap the big button' : 'Aim where it goes, then click. Q cancels'); };
function updatePlacing() { const g = P.placing; if (!g) return; if (!P.inv[g.i] || P.inv[g.i].id !== g.id) return P.stopPlacing(); const d = clamp(2.1 + P.pitch * 1.6, 1.3, 3.6), x = P.x - Math.sin(P.yaw) * d, z = P.z - Math.cos(P.yaw) * d, y = W.ground(x, z, P.y); g.x = x; g.y = y; g.z = z; g.ok = y > .2 && Math.abs(y - P.y) < 1.2 && W.los(P.x, P.y + 1.2, P.z, x, y + .5, z) && !B.live.some(o => OZ.dist(o.x, o.z, x, z) < 1); g.m.position.set(x, y, z); g.m.rotation.y = P.yaw; g.m.material.color.setHex(g.ok ? 0x8fd06a : 0xd0553a); }
function confirmPlace() { const g = P.placing; if (!g.ok) return OZ.ui.toast('It won\'t fit there.', 'bad'); const o = { type: g.t, x: g.x, y: g.y, z: g.z, a: P.yaw }; if (g.t === 'fire') { o.fuel = 260; o.lit = 0; } if (g.t === 'spikes') o.n = 5; if (g.t === 'stash') { o.inv = []; } OZ.game.s.placed.push(o); B.spawn(o); P.take(g.id, 1); OZ.audio.play('craft', .7); P.stopPlacing(); if (g.t === 'bed') { OZ.game.s.bed = [o.x, o.y, o.z]; OZ.ui.toast('You will wake up here if you die.', 'good'); } if (g.t === 'fire') OZ.ui.toast('Use the fire to light it.'); }

// ---------- using items ----------
P.doBusy = (label, dur, fn, snd) => { P.busy = { label, dur, t: 0, fn }; if (snd) OZ.audio.play(snd, .8); };
P.use = i => {
  const it = P.inv[i]; if (!it || P.busy || P.dead) return; const d = I[it.id], S = P.st;
  if (d.gear) return P.equip(i); if (d.place) { OZ.ui.closeAll(); return P.startPlacing(i); }
  if (d.cat === 'food') { if (it.id === 'bottle') return P.fill(i); const drink = (d.water || 0) > (d.food || 0); P.doBusy((drink ? 'Drinking ' : 'Eating ') + d.name.toLowerCase(), 1.5, () => { if (P.inv[i] !== it) return; S.food = clamp(S.food + (d.food || 0), 0, 100); S.water = clamp(S.water + (d.water || 0), 0, 100); if (d.warm) S.warm = clamp(S.warm + d.warm, 0, 100); if (d.sick && Math.random() < d.sick) { S.sick = Math.min(240, S.sick + 170); setTimeout(() => OZ.ui.toast('That did not sit well. You feel sick.', 'bad'), 2500); } if (--it.n <= 0) P.inv[i] = null; if (d.back) { const l = P.add(OZ.mk(d.back)); if (l) P.dropItem(l); } P.dirty = 1; }, drink ? 'drink' : 'eat'); return; }
  if (d.cat === 'med') { if (d.stop && !d.heal && !S.bleed) return OZ.ui.toast('You are not bleeding.'); if (d.cure && !d.heal && !S.sick) return OZ.ui.toast('You are not sick.'); if (d.heal && !S.bleed && S.hp > 97) return OZ.ui.toast('You are in good shape already.'); P.doBusy('Using ' + d.name.toLowerCase(), d.heal > 30 ? 3.4 : 1.8, () => { if (P.inv[i] !== it) return; if (d.stop) S.bleed = 0; if (d.cure) S.sick = 0; S.hp = clamp(S.hp + (d.heal || 0), 0, 100); if (--it.n <= 0) P.inv[i] = null; P.dirty = 1; }, d.cure && !d.heal ? 'eat' : 'bandage'); return; }
  if (it.id === 'rod') { P.sel = i < 5 ? i : P.sel; return OZ.ui.toast('Hold the rod in your quick bar and cast at the lake.'); }
};
P.canUse = it => { const d = I[it.id]; return d.gear ? 'Wear' : d.place ? 'Place' : it.id === 'bottle' ? 'Fill' : d.cat === 'food' ? ((d.water || 0) > (d.food || 0) ? 'Drink' : 'Eat') : d.cat === 'med' ? 'Use' : null; };
P.fill = () => { const w = W.waterNear(P.x, P.z); if (!w) return OZ.ui.toast('Find the lake or a well to fill it.'); const n = P.count('bottle'); if (!n) return; P.doBusy('Filling', 1.4, () => { P.take('bottle', n); const l = P.add(OZ.mk(w === 'well' ? 'clean' : 'dirty', n)); if (l) P.dropItem(l); OZ.ui.toast(w === 'well' ? 'Well water. Safe to drink.' : 'Lake water. Boil it at a fire first.', w === 'well' ? 'good' : ''); }, 'drink'); };
P.equip = i => { const it = P.inv[i], s = I[it.id].gear, old = P.gear[s]; P.inv[i] = null; P.gear[s] = it; P.fitSlots(); if (old) { const l = P.add(old); if (l) P.dropItem(l); } P.fitSlots(); OZ.audio.play('wear', .9); P.dirty = 1; };
P.unequip = s => { const it = P.gear[s]; if (!it) return; P.gear[s] = null; P.fitSlots(); const l = P.add(it); if (l) P.dropItem(l); P.fitSlots(); OZ.audio.play('wear', .9); P.dirty = 1; };
P.canCraft = r => { for (const k in r.need) if (P.count(k) < r.need[k]) return 'need'; if (r.tool && !r.tool.some(t => P.count(t))) return 'tool'; if (r.fire && !(P.fireD < 3.4)) return 'fire'; return null; };
P.craft = r => { if (P.canCraft(r) || P.busy) return; P.doBusy((r.verb || 'Make') + ' ' + I[r.out].name.toLowerCase(), r.fire ? 2.6 : 1.7, () => { if (P.canCraft(r)) return; for (const k in r.need) P.take(k, r.need[k]); if (r.out === 'nailbat' || 1) { const it = OZ.mk(r.out, r.n || 1), l = P.add(it); if (l) P.dropItem(l); } OZ.game.s.crafted++; OZ.ui.got(I[r.out].name, r.n || 1, r.out); P.dirty = 1; }, r.fire ? 'fire' : 'craft'); };

// ---------- damage ----------
P.armor = () => { let a = 0; for (const k in P.gear) if (P.gear[k]) a += I[P.gear[k].id].armor || 0; return a; };
P.hurt = (d, why, fx, fz, bleed, quiet) => {
  if (P.dead || OZ.game.ended || P.god) return; d *= 1 - P.armor(); P.st.hp -= d; P.why = why; if (!quiet) { P.shake = Math.min(1, d / 18 + .25); OZ.audio.play('hurt', .75); OZ.ui.damage(OZ.angDiff(P.yaw + Math.PI, Math.atan2(fx - P.x, fz - P.z))); if (Math.random() < (bleed || 0)) { if (!P.st.bleed) OZ.ui.toast('You are bleeding. Use a rag or bandage.', 'bad'); P.st.bleed = 1; } if (P.busy) P.busy = null; if (navigator.vibrate && OZ.input.touch) try { navigator.vibrate(40); } catch (e) { } }
  if (P.st.hp <= 0) { P.st.hp = 0; OZ.game.die(why); }
};

// ---------- first-person arms ----------
const vm = P.vm = new T.Group(), hold = new T.Group(); vm.scale.setScalar(.3); let vmId = '', vmMesh = null, tor = null, R = null, L = null, G0 = null; const torch = new T.Group(), V = new T.Vector3();
P.initView = cam => {
  cam.add(vm); vm.add(hold); P.viewCam = cam; if (OZ.makeArm) { R = OZ.makeArm(false); L = OZ.makeArm(true); } if (R) { hold.add(R.root); vm.add(R.sleeve, L.root, L.sleeve); }
  tor = OZ.modelMesh('torch'); if (tor) { tor.position.set(0, -.031, -.05); torch.add(tor); vm.add(torch); } vm.traverse(o => { o.frustumCulled = false; o.castShadow = false; });
};
P.dressView = () => { vmId = ''; };
// middle of the handle where the fist goes: looks at the part of the model between two slices along an axis
function gripAt(mesh, ax, lo, hi) { const mn = [9, 9, 9], mx = [-9, -9, -9]; mesh.updateMatrixWorld(true); const inv = mesh.matrixWorld.clone().invert(), m = new T.Matrix4(); mesh.traverse(o => { if (!o.isMesh) return; m.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(m); const c = [V.x, V.y, V.z]; if (c[ax] < lo || c[ax] > hi) continue; for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], c[k]); mx[k] = Math.max(mx[k], c[k]); } } }); return mn[0] > 8 ? [0, 0, 0] : mn.map((v, k) => (v + mx[k]) / 2); }
// where along the handle each weapon is held
const HOLD = { axe: [.2, .32], bat: [.12, .22], nailbat: [.12, .22], crowbar: [.14, .26], spear: [-.1, .1], knife: [.02, .1], sknife: [.01, .05] };
const LONG = { axe: 1, bat: 1, nailbat: 1, crowbar: 1 };
const ease = t => t * t * (3 - 2 * t), mix6 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// motion as [x, y, z, turn up, turn left, roll]: at rest, wound up, at the hit
const MOVE = { long: [[.2, -.155, -.45, .95, .22, -.1], [.3, -.05, -.36, 1.55, -.25, -.55], [-.1, -.2, -.5, .2, 1, .75]], blade: [[.19, -.145, -.44, .75, .4, .05], [.25, -.16, -.34, .95, .1, -.3], [.0, -.12, -.62, .22, .25, .25]], spear: [[.2, -.155, -.4, .24, .08, 0], [.24, -.16, -.2, .16, .04, 0], [.07, -.13, -.72, .1, .08, 0]] };
const cur = [0, -.5, -.4, 0, 0, 0], lp = [0, -.5, -.4, 0, 0, 0], TINT = { jacket: 0xd8b090, raincoat: 0xffd860, parka: 0x9fb4d6 }; let lyaw = 0, lpit = 0, sx = 0, sy = 0, fightT = 0, side = 1, vt = 0;
function updateView(dt) {
  const it = P.held(), d = it ? I[it.id] : null, id = it ? it.id : 'fists', S = P.swing, sk = S ? Math.min(1, S.t / S.dur) : 0; vt += dt;
  if (id !== vmId) { vmId = id; if (vmMesh) hold.remove(vmMesh); vmMesh = null; G0 = null; if (it) { vmMesh = OZ.itemMesh(it.id); vmMesh.traverse(o => { o.frustumCulled = false; o.castShadow = false; }); hold.add(vmMesh); } P.raise = 0; }
  if (P.gear.body !== P._slv) { P._slv = P.gear.body; if (OZ.sleeveTint) OZ.sleeveTint(P.gear.body && TINT[P.gear.body.id] || 0xffffff); }
  P.raise = Math.min(1, (P.raise || 0) + dt * 4); const gun = d && d.gun, mel = d && d.dmg && !gun, a = P.aim, mv = Math.min(1, P.speed / 3), lit = !!(tor && P.lightOn && !gun), B = P.busy, kx = clamp((P.viewCam ? P.viewCam.aspect : 2) / 1.5, .5, 1);
  P.runK = lerp(P.runK || 0, P.sprinting && !S ? 1 : 0, Math.min(1, dt * 8)); P.kick = lerp(P.kick || 0, 0, Math.min(1, dt * 9)); P.relK = lerp(P.relK || 0, P.reload ? 1 : 0, Math.min(1, dt * 7)); P.busyK = lerp(P.busyK || 0, B ? 1 : 0, Math.min(1, dt * 8));
  const RK = P.runK, down = (1 - ease(P.raise)) * .32 + (P.dead ? 1 : 0), steady = 1 - a * .85;
  // the arms trail a little behind the view, breathe, and rock with each step
  sx = lerp(sx, clamp(OZ.angDiff(lyaw, P.yaw) / Math.max(dt, .005) * .012, -.05, .05), Math.min(1, dt * 9)); sy = lerp(sy, clamp((P.pitch - lpit) / Math.max(dt, .005) * .01, -.04, .04), Math.min(1, dt * 9)); lyaw = P.yaw; lpit = P.pitch;
  const bx = (Math.sin(P.bob) * .011 * mv * (1 + RK * 1.6) + sx) * steady, by = (Math.abs(Math.cos(P.bob)) * .013 * mv * (1 + RK) - Math.sin(vt * 1.5) * .003 + sy) * steady;
  let to, pose = 'grip', lpose = 'rest', left = null, hr = [0, 0, 0, 0, 0, 0]; // where the right hand sits on the thing it holds
  const eat = B && /^(Eating|Drinking)/.test(B.label), bt = B ? B.t / B.dur : 0;
  if (gun) {
    const pi = id === 'pistol', k = ease(a); if (!G0 && vmMesh) G0 = pi ? gripAt(vmMesh, 1, -.02, .05) : gripAt(vmMesh, 2, .1, .16);
    to = [lerp(pi ? .13 : .16, 0, k), lerp(pi ? -.15 : -.155, pi ? -.148 : -.153, k), lerp(pi ? -.46 : -.55, pi ? -.44 : -.46, k) + P.kick * .07, P.kick * .14 - RK * .35 - P.relK * .35, RK * .55 + P.relK * .12 + (1 - k) * .04, P.relK * .24 + RK * .2];
    if (pi) hr = [G0[0], G0[1] - .002, G0[2], 1.42, 0, 0]; else hr = [G0[0], G0[1] - .03, G0[2], 1.72, .04, 0]; pose = 'trig';
    const r = P.reload ? Math.sin(Math.min(1, 1 - P.reload.t / d.reload) * Math.PI * 2 - Math.PI / 2) * .5 + .5 : 0; left = { on: hold, p: pi ? [G0[0] - .016, G0[1] - .012, G0[2] - .012, 1.3, -.28, 0] : [G0[0] + .004, .012, -.17, 0, .42, 1.45] }; left.p[1] -= r * .16; left.p[2] += r * .1; lpose = pi ? 'cup' : 'can';
  } else if (mel) {
    const M = MOVE[LONG[id] ? 'long' : id === 'spear' ? 'spear' : 'blade']; if (!G0 && vmMesh) { const h = HOLD[id] || [0, .1]; G0 = gripAt(vmMesh, 2, h[0], h[1]); }
    to = !S ? M[0] : sk < .24 ? mix6(M[0], M[1], ease(sk / .24)) : sk < .46 ? mix6(M[1], M[2], Math.pow((sk - .24) / .22, 1.6)) : sk < .58 ? M[2] : mix6(M[2], M[0], ease((sk - .58) / .42)); to = to.slice(); to[3] -= RK * .25; to[4] += RK * .3; hr = [0, 0, 0, LONG[id] ? .28 : id === 'spear' ? .55 : .35, 0, 0];
  } else if (it) {
    const tall = /soda|bottle|beans|peaches|matches|torch/.test(id), big = /pack|jacket|coat|parka|vest|log|hide|stash|bedroll|spikes|campfire|stick/.test(id), rod = id === 'rod'; if (!G0 && vmMesh) { vmMesh.scale.setScalar(rod ? 1 : big ? .4 : .85); G0 = rod ? gripAt(vmMesh, 2, .1, .4) : gripAt(vmMesh, 1, -9, 9); }
    to = [.18, -.13, -.42, rod ? .6 : .1, rod ? .1 : .3, 0]; pose = rod ? 'grip' : tall ? 'can' : 'cup'; hr = rod ? [0, 0, 0, .35, 0, 0] : tall ? [.0, 0, .002, 1.45, 0, 0] : [.006, -.012, .01, 1.1, .2, -.75];
    if (eat) { const k = Math.min(1, bt * 4) * Math.min(1, (1 - bt) * 6), dr = B.label[0] === 'D'; to = mix6(to, [.05, -.135 + Math.sin(B.t * 11) * .006 * (dr ? .3 : 1), -.3, dr ? 1.05 : .5, .5, .1], ease(k)); }
  } else { // bare hands: low and loose, up in front of you once a fight starts
    if (S) fightT = 4; fightT -= dt; const g = P.guard = lerp(P.guard || 0, fightT > 0 ? 1 : 0, Math.min(1, dt * 7)); if (S && S !== P._s) { P._s = S; side = -side; } const pk = S ? (sk < .42 ? Math.pow(sk / .42, 2) : 1 - ease((sk - .42) / .58)) : 0, pr = side > 0 ? pk : 0, pl = side > 0 ? 0 : pk;
    const lo = [.2, -.2, -.43, 1.12, .5, -.35], hi = [.15, -.13, -.45, 1.15, .3, -.2], hit = [.02, -.09, -.66, 1.5, .1, -.9]; to = mix6(mix6(lo, hi, g), hit, pr); const q = mix6(mix6(lo, hi, g), hit, pl); q[2] += g * .03 * (1 - pl); left = { p: [-q[0], q[1], q[2], q[3], -q[4], -q[5]] }; pose = lpose = g > .3 ? 'fist' : 'rest';
  }
  if (B && !eat) { const w = Math.sin(vt * 9), k = P.busyK; to = mix6(to, [.09 + w * .012, -.17 + Math.cos(vt * 9) * .008, -.38, .9, .5, .2], k); left = { p: mix6([-.2, -.4, -.4, 1, -.3, .2], [-.08 - w * .012, -.18 - Math.cos(vt * 9) * .008, -.39, 1, -.55, -.2], k) }; lpose = 'pinch'; }
  if (lit) { left = { p: [-.19, -.145, -.44, .12, .3, 1.0], torch: 1 }; lpose = 'grip'; }
  const k = S || gun ? 1 : Math.min(1, dt * 16); for (let i = 0; i < 6; i++) cur[i] = lerp(cur[i], to[i], k);
  hold.position.set((cur[0] * (gun ? lerp(kx, 1, a) : kx)) + bx, cur[1] - by - down, cur[2]); hold.rotation.set(cur[3], cur[4], cur[5]);
  if (vmMesh) { const ax = id === 'axe' ? 1.57 : 0; vmMesh.rotation.set(0, mel || gun ? 0 : .4, ax); if (gun) vmMesh.position.set(0, 0, 0); else { V.set(G0[0], G0[1], G0[2]).applyEuler(vmMesh.rotation); vmMesh.position.copy(V).negate(); } }
  if (!R) { vm.visible = !P.placing && !P.dead; torch.visible = false; return; }
  R.root.position.set(hr[0], hr[1], hr[2]); R.root.rotation.set(hr[3], hr[4], hr[5]); R.pose(pose, Math.min(1, dt * 14)); vm.visible = !P.placing && !P.dead; const sh = !!left; L.root.visible = L.sleeve.visible = sh || lp[1] > -.48; torch.visible = lit;
  if (sh && left.on) { if (L.root.parent !== hold) hold.add(L.root); L.root.position.set(left.p[0], left.p[1], left.p[2]); L.root.rotation.set(left.p[3], left.p[4], left.p[5]); lp[1] = -.5; } else { if (L.root.parent !== vm) vm.add(L.root); const t = sh ? left.p : [-.22, -.55, -.38, lp[3], lp[4], lp[5]], kk = S && !it ? 1 : Math.min(1, dt * 12); for (let i = 0; i < 6; i++) lp[i] = lerp(lp[i], t[i], kk); L.root.position.set(lp[0] * kx + bx, lp[1] - by - (P.dead ? 1 : 0), lp[2]); L.root.rotation.set(lp[3], lp[4], lp[5]); }
  L.pose(lpose, Math.min(1, dt * 14)); if (lit) { torch.position.copy(L.root.position); torch.rotation.set(.04, .1, 0); }
  hold.updateMatrixWorld(true); R.reach(vm, .3 * kx + .02, -.52, .02); if (L.root.visible) L.reach(vm, -.3 * kx - .02, -.52, gun && id !== 'pistol' ? -.12 : .02);
}

// ---------- attacking ----------
const dir = new T.Vector3();
P.lookDir = () => { const c = Math.cos(P.pitch); return dir.set(-Math.sin(P.yaw) * c, Math.sin(P.pitch), -Math.cos(P.yaw) * c); };
P.attack = first => {
  if (P.dead || P.busy) return; if (P.placing) { if (first) confirmPlace(); return; } if (P.cd > 0) return; const it = P.held(), d = it ? I[it.id] : OZ.FISTS;
  if (it && !d.dmg) { if (first) { if (it.id === 'rod') return fishing(); if (P.canUse(it)) P.use(P.sel); else OZ.ui.toast(d.name + ': ' + d.desc); } return; }
  if (d.gun) { if (P.reload) return; if (it.ammo <= 0) { if (first) { OZ.audio.play('dry', .8); P.startReload(); } return; } if (!first && it.id === 'rifle') return; return shoot(it, d); }
  if (P.st.stam < 6) { if (first) OZ.ui.toast('Too tired to swing.'); return; } P.st.stam -= d === OZ.FISTS ? 4 : 8; P.swing = { t: 0, dur: d.rate * .85, d, it }; P.cd = d.rate; OZ.audio.play('swing', .6, OZ.rand(.9, 1.1));
};
function shoot(it, d) {
  it.ammo--; P.cd = d.rate; P.kick = 1; P.dirty = 1; OZ.audio.play(it.id, .95); const v = P.lookDir().clone(); P.pitch += (it.id === 'rifle' ? .035 : .018) * (P.aim > .5 ? .6 : 1); P.yaw += OZ.rand(-.008, .008); const ox = P.x, oy = P.y + P.eye, oz = P.z;
  if (OZ.input.touch || OZ.input.pad) { let b = null, bs = .085; for (const l of [E.zeds, E.npcs, E.animals]) for (const e of l) { if (e.dead || l === E.npcs && !e.hostileTo(P)) continue; const hh = e.legs ? (e.deer ? 1 : .15) : 1.25, ex = e.x - ox, ey = e.y + hh - oy, ez = e.z - oz, q = Math.hypot(ex, ey, ez); if (q > 70) continue; const an = Math.acos(clamp((ex * v.x + ey * v.y + ez * v.z) / q, -1, 1)); if (an < bs * (1 + 3 / q)) { bs = an; b = [ex / q, ey / q, ez / q]; } } if (b) v.lerp(new T.Vector3(...b), .7).normalize(); }
  const sp = d.spread * (P.aim > .5 ? .35 : 1.6) * (1 + P.speed * .25) * (P.crouch ? .7 : 1); v.x += OZ.rand(-sp, sp); v.y += OZ.rand(-sp, sp); v.z += OZ.rand(-sp, sp); v.normalize();
  const far = W.raycast(ox, oy, oz, v.x, v.y, v.z, 160), wall = W.lastHit, h = E.ray(ox, oy, oz, v.x, v.y, v.z, far), t = h ? h.t : far, rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw), k = P.aim > .5 ? .03 : .16; const mx = ox + v.x * .8 + rx * k, my = oy + v.y * .8 - .1, mz = oz + v.z * .8 + rz * k; E.tracer(mx, my, mz, ox + v.x * t, oy + v.y * t, oz + v.z * t); E.flash(mx, my, mz); OZ.game.muzzle = .06;
  if (h) { const dm = d.dmg * (h.head ? 2.8 : 1) * OZ.rand(.9, 1.1); h.e.hurt(dm, v.x, v.z, 'player'); E.puff(ox + v.x * t, oy + v.y * t, oz + v.z * t, h.head ? 16 : 9, 0x7a1a14, 1.6); OZ.ui.hitmark(h.head, h.e.dead); } else if (wall) E.puff(ox + v.x * (t - .05), oy + v.y * (t - .05), oz + v.z * (t - .05), 7, wall.tree ? 0x6b5136 : 0x9a9484, 1.3);
  OZ.noise(P.x, P.z, d.noise, P);
}
function strike(d, it) {
  const v = P.lookDir(), hx = -Math.sin(P.yaw), hz = -Math.cos(P.yaw); let best = null, bs = 1e9; for (const l of [E.zeds, E.npcs, E.animals]) for (const e of l) { if (e.dead) continue; const ex = e.x - P.x, ez = e.z - P.z, q = Math.hypot(ex, ez); if (q > d.reach + .35 || Math.abs(e.y - P.y) > 1.5) continue; const a = Math.acos(clamp((ex * hx + ez * hz) / (q || 1), -1, 1)); if (a > (q < 1.1 ? 1.1 : .65)) continue; if (a + q * .3 < bs) { bs = a + q * .3; best = e; } }
  if (best) { const head = v.y > .02 - .12 && best.hp !== undefined && !best.legs && Math.random() < .28, behind = best instanceof E.Zed && best.st !== 'chase' && best.st !== 'attack'; const dm = d.dmg * OZ.rand(.85, 1.15) * (behind ? 3 : head ? 1.6 : 1); best.hurt(dm, hx, hz, 'player'); E.puff(best.x - hx * .25, best.y + (best.legs && !best.deer ? .2 : 1.25), best.z - hz * .25, 9, 0x7a1a14, 1.5); OZ.ui.hitmark(behind || head, best.dead); P.shake = Math.max(P.shake || 0, .15); wear(it); OZ.noise(P.x, P.z, 9, P); return; }
  const t = W.raycast(P.x, P.y + P.eye - .2, P.z, v.x, v.y, v.z, d.reach + .2), h = W.lastHit; if (h && !h.terrain) { const x = P.x + v.x * t, y = P.y + P.eye - .2 + v.y * t, z = P.z + v.z * t; if (h.tree && d.chop) { OZ.audio.play('chop', .9, OZ.rand(.92, 1.08)); E.puff(x, y, z, 10, 0xb08d5c, 1.6); wear(it); if (--h.tree.hp <= 0) { W.fellTree(h.tree); OZ.game.s.felled.push(h.tree.n); P.dropItem(OZ.mk('log', 2), h.tree.x + .4, h.tree.z); P.dropItem(OZ.mk('stick', 3), h.tree.x - .5, h.tree.z + .3); E.puff(h.tree.x, h.tree.y + 2, h.tree.z, 30, 0x47592c, 3); } OZ.noise(P.x, P.z, 26, P); } else { OZ.audio.play(h.tree || h.door ? 'chop' : 'hit', .5, 1.2); E.puff(x, y, z, 4, 0x9a9484, 1); if (h.tree && OZ.game.s.time % 7 < 2) OZ.ui.toast('An axe would bring this down.'); if (h.door && !h.door.open) { h.door.hp -= d.dmg * .4; if (h.door.hp <= 0) W.breakDoor(h.door); } OZ.noise(P.x, P.z, 14, P); } }
}
function wear(it) { if (it && it.dur !== undefined && --it.dur <= 0) { const i = P.inv.indexOf(it); if (i >= 0) P.inv[i] = null; OZ.ui.toast(I[it.id].name + ' broke.', 'bad'); P.dirty = 1; } }
P.startReload = () => { const it = P.held(); if (!it || !I[it.id].gun || P.reload || P.busy) return; const d = I[it.id]; if (it.ammo >= d.mag) return; if (!P.count(d.ammoId)) return OZ.ui.toast('No ' + I[d.ammoId].name + ' left.', 'bad'); P.reload = { t: d.reload, it }; OZ.audio.play('reload', .8); };
function fishing() { if (P.fish) { const f = P.fish; P.fish = null; OZ.ui.hint(null); if (f.bite) { P.cd = .6; const l = P.add(OZ.mk('rawfish')); if (l) P.dropItem(l); OZ.ui.got('Raw fish', 1, 'rawfish'); OZ.audio.play('drink', .5, .7); OZ.game.s.fish++; } else OZ.ui.toast('You reeled in too early.'); return; } let x, z; for (const q of [5, 8, 11, 14]) { x = P.x - Math.sin(P.yaw) * q; z = P.z - Math.cos(P.yaw) * q; if (W.height(x, z) < -.1) break; } if (W.height(x, z) > -.1) return OZ.ui.toast('Face the lake to cast.'); P.fish = { t: OZ.rand(3.5, 9), x, z }; P.cd = .5; OZ.audio.play('swing', .5, .8); OZ.ui.hint('Line out. Wait for the bite...'); }

// ---------- interaction ----------
const act = (label, x, y, z, fn, id, item) => ({ label, x, y, z, fn, id, item });
P.marks = []; // loose things close enough to point out on screen
function findMarks() { const m = []; for (const g of G) if (g.mesh) { const d = OZ.dist(g.x, g.z, P.x, P.z); if (d < 7 && Math.abs(g.y - P.y) < 2.4) m.push({ d, x: g.x, y: g.y + .16, z: g.z, q: !!g.quest, g }); } for (const l of [E.zeds, E.npcs]) for (const e of l) if (e.dead && e.inv && e.inv.length) { const d = OZ.dist(e.x, e.z, P.x, P.z); if (d < 12) m.push({ d, x: e.x, y: e.y + .35, z: e.z, body: 1 }); } m.sort((a, b) => a.d - b.d); m.length = Math.min(m.length, 10); P.marks = m.filter(k => k.d < 1.2 || W.los(P.x, P.y + P.eye, P.z, k.x, k.y + .1, k.z)); }
function findNear() {
  const c = [], R = 2.5; if (OZ.game.heli && OZ.game.heli.ready && OZ.dist(P.x, P.z, OZ.game.heli.x, OZ.game.heli.z) < 8) return act('Board the helicopter', OZ.game.heli.x, P.y + 1, OZ.game.heli.z, () => OZ.game.win());
  for (const g of G) if (g.mesh && OZ.dist(g.x, g.z, P.x, P.z) < R && Math.abs(g.y - P.y) < 2) c.push(act('Take ' + I[g.item.id].name + (g.item.n > 1 ? ' ×' + g.item.n : ''), g.x, g.y, g.z, () => P.pickup(g), g.item.id, g.item));
  for (const d of W.doors) if (!d.broken && OZ.dist(d.x, d.z, P.x, P.z) < R) c.push(act(d.open ? 'Close door' : 'Open door', d.x, d.y + 1.1, d.z, () => { OZ.audio.play(d.open ? 'doorshut' : 'dooropen', .8, OZ.rand(.92, 1.08)); W.setDoor(d, !d.open); OZ.noise(P.x, P.z, 7, P); }));
  for (const l of [E.zeds, E.npcs]) for (const e of l) { const q = OZ.dist(e.x, e.z, P.x, P.z); if (e.dead) { if (q < R && e.inv && e.inv.length) c.push(act('Search body', e.x, e.y + .3, e.z, () => OZ.ui.openBag({ name: e.name || 'Infected', inv: e.inv }))); } else if (l === E.npcs && q < 3.4 && !e.bandit && !e.hostileTo(P)) c.push(act('Talk to ' + e.name, e.x, e.y + 1.3, e.z, () => { e.talk = 30; OZ.talk(e); })); }
  for (const a of E.animals) if (a.dead && !a.gone && OZ.dist(a.x, a.z, P.x, P.z) < R) c.push(act('Skin the ' + a.kind, a.x, a.y + .3, a.z, () => { if (!P.inv.some(s => s && I[s.id].blade)) return OZ.ui.toast('You need a knife to skin it.', 'bad'); P.doBusy('Skinning', 2.4, () => { a.gone = 1; for (const it of a.deer ? [OZ.mk('rawmeat', 3), OZ.mk('hide', 2)] : [OZ.mk('rawmeat', 1), OZ.mk('hide', 1)]) { const n = it.n, l = P.add(it); if (l) P.dropItem(l); OZ.ui.got(I[it.id].name, n, it.id); } }, 'bandage'); }));
  for (const o of B.live) if (OZ.dist(o.x, o.z, P.x, P.z) < R + .2) {
    if (o.type === 'fire' || o.type === 'camp') { if (o.lit) c.push(act('Cook at the fire', o.x, o.y + .4, o.z, () => OZ.ui.openCraft(true))); else c.push(act('Light the fire', o.x, o.y + .3, o.z, () => { if (!P.count('matches')) return OZ.ui.toast('You need matches.', 'bad'); if (OZ.game.rain > .5 && !W.inBuilding(o.x, o.z)) { P.take('matches', 1); return OZ.ui.toast('The rain put your match out. Build it under a roof.', 'bad'); } P.doBusy('Lighting the fire', 1.6, () => { P.take('matches', 1); o.lit = 1; if (o.fuel < 30) { const s = P.count('stick'); if (s) { P.take('stick', 1); o.fuel += 90; } else o.fuel += 40; } }, 'fire'); })); if (o.type === 'fire' && o.lit && o.fuel < 200 && P.held() && /stick|log/.test(P.held().id)) c.push(act('Add wood to the fire', o.x, o.y + 1, o.z, () => { const id = P.held().id; P.take(id, 1); o.fuel += id === 'log' ? 240 : 80; OZ.audio.play('fire', .5); })); }
    if (o.type === 'stash') c.push(act('Open stash', o.x, o.y + .4, o.z, () => OZ.ui.openBag({ name: 'Stash crate', inv: o.inv, max: 16, store: 1 }))); if (o.type === 'bed') c.push(act('Sleep', o.x, o.y + .1, o.z, () => OZ.game.sleep(o))); if (o.type === 'spikes') c.push(act('Pick up spikes', o.x, o.y + .3, o.z, () => { const l = P.add(OZ.mk('spikes')); if (l) return OZ.ui.toast('Your bag is full.', 'bad'); B.remove(o); })); }
  for (const b of W.beds) if (OZ.dist(b.x, b.z, P.x, P.z) < 2 && Math.abs(b.y - P.y) < 1.5) c.push(act('Sleep in the bed', b.x, b.y - .3, b.z, () => OZ.game.sleep()));
  if (OZ.dist(W.radio.x, W.radio.z, P.x, P.z) < 2.4) c.push(act(OZ.game.radioLabel(), W.radio.x, W.radio.y, W.radio.z, () => OZ.game.useRadio()));
  const w = W.waterNear(P.x, P.z); if (w && !P.fish) { const v = P.lookDir(), bt = P.count('bottle'); if (v.y < -.12 || w === 'well') c.push(act(bt ? 'Fill bottle' : 'Drink from the ' + w, P.x - Math.sin(P.yaw) * 1.2, P.y + .1, P.z - Math.cos(P.yaw) * 1.2, () => { if (bt) return P.fill(); P.doBusy('Drinking', 1.5, () => { P.st.water = clamp(P.st.water + 30, 0, 100); if (w === 'lake' && Math.random() < .35) { P.st.sick = Math.min(240, P.st.sick + 130); setTimeout(() => OZ.ui.toast('That water was bad. You feel sick.', 'bad'), 3000); } }, 'drink'); })); }
  const v = P.lookDir(); let best = null, bs = 1e9; for (const a of c) { const ex = a.x - P.x, ey = a.y - P.y - P.eye, ez = a.z - P.z, q = Math.hypot(ex, ey, ez) || 1, dt = (ex * v.x + ey * v.y + ez * v.z) / q, s = (1 - dt) * 2.2 + q * .22; if (dt < (q < 1.6 ? -.1 : .45)) continue; if (s < bs) { bs = s; best = a; } } return best;
}
P.interact = () => { if (P.dead || P.busy) return; const n = P.near; if (n) { n.fn(); P.nearT = 0; } };

// ---------- frame ----------
P.spawn = (x, z, yaw) => { P.x = x; P.z = z; P.y = W.ground(x, z, W.height(x, z) + 1); P.yaw = yaw || 0; P.pitch = 0; P.speed = 0; P.vy = 0; };
P.update = (dt, time) => {
  const S = P.st, In = OZ.input; P.cd -= dt; if (P.safeT > 0) P.safeT -= dt;
  const free = !OZ.ui.blocking; let mx = free ? In.mx : 0, mz = free ? In.mz : 0; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const depth = -W.height(P.x, P.z), deck = W.ground(P.x, P.z, P.y) > -depth + .3, swim = !deck && depth > 1.25 && P.y < -.9; P.swim = swim;
  const want = free && In.sprint && mz > .35 && !P.crouch && !swim && P.aim < .3 && !P.busy; if (want && S.stam > 4 && !P.puffed) P.sprinting = true; else P.sprinting = false; if (S.stam <= 1) P.puffed = true; if (S.stam > 28) P.puffed = false;
  let sp = swim ? 1.5 : P.crouch ? 1.65 : P.sprinting ? 5.7 : 3.3; if (P.aim > .4) sp *= .6; if (P.busy) sp *= .55; if (mz < -.1) sp *= .75; if (!swim && depth > .5 && !deck) sp *= .65; if (S.hp < 25) sp *= .85; const inp = Math.min(1, Math.hypot(mx, mz)); const s = Math.sin(P.yaw), c = Math.cos(P.yaw), tx = (mx * c - mz * s) * sp, tz = (-mx * s - mz * c) * sp; const acc = Math.min(1, dt * (P.air ? 2 : 11)); P.vx = lerp(P.vx || 0, tx, acc); P.vz = lerp(P.vz || 0, tz, acc);
  const ox = P.x, oz = P.z, H = P.crouch ? 1.05 : 1.72; W.move(P, P.vx * dt, P.vz * dt, .3, H); if (P.z > 556) P.z = 556; P.speed = Math.hypot(P.x - ox, P.z - oz) / Math.max(dt, .001);
  if (P.sprinting && P.speed > 3) S.stam = Math.max(0, S.stam - dt * 9); else S.stam = Math.min(100, S.stam + dt * (P.speed < .5 ? 15 : 9) * (S.food > 10 && S.water > 10 ? 1 : .45)); if (swim) S.stam = Math.max(0, S.stam - dt * 14);
  // vertical
  let g = W.ground(P.x, P.z, P.y); if (!deck && depth > 1.25) g = Math.max(g, -1.2); P.vy -= 19 * dt; let ny = P.y + P.vy * dt; if (P.vy > 0) { const ce = W.ceiling(P.x, P.z, P.y + 1); if (ny + H > ce) { ny = ce - H; P.vy = 0; } }
  if (ny <= g + .001) { if (P.air && P.vy < -9.5) { const d = (-P.vy - 9.5) * 7; if (depth < .6) P.hurt(d, 'a fall', P.x, P.z, .2); } if (g - P.y > .01 && !P.air) ny = Math.min(g, P.y + dt * 5 + (g - P.y) * Math.min(1, dt * 14)); else ny = g; P.vy = 0; P.air = false; } else if (ny - g < .32 && !P.air && P.vy <= 0) { ny = lerp(P.y, g, Math.min(1, dt * 16)); P.vy = -1; } else P.air = true; P.y = ny;
  if (In.jump && free) { In.jump = false; if (P.crouch) P.crouch = false; else if (!P.air && !swim && S.stam > 10) { P.vy = 6.3; P.air = true; S.stam -= 9; } } In.jump = false;
  P.eye = lerp(P.eye, P.crouch ? .95 : 1.62, Math.min(1, dt * 10)); const hv = P.held(), hd = hv && I[hv.id]; const ads = free && In.aim && hd && hd.gun && !P.reload && !P.sprinting && !P.busy; P.aim = clamp(P.aim + (ads ? dt : -dt) * 6, 0, 1);
  // steps
  P.bob += P.speed * dt * 2.1; P.stepD = (P.stepD || 0) + P.speed * dt; if (P.stepD > (P.sprinting ? 2.5 : P.crouch ? 1.3 : 1.75) && !P.air) { P.stepD = 0; const wood = W.ground(P.x, P.z, P.y) > W.height(P.x, P.z) + .08; OZ.audio.play(depth > .15 && !wood ? 'drink' : wood ? 'stepwood' : 'step', P.crouch ? .07 : P.sprinting ? .3 : .17, OZ.rand(.88, 1.12)); OZ.noise(P.x, P.z, P.crouch ? 1 : P.sprinting ? 12 : 5, P); }
  // hands
  if (P.swing) { const o = P.swing.t; P.swing.t += dt; const h = P.swing.dur * .42; if (o < h && P.swing.t >= h) strike(P.swing.d, P.swing.it); if (P.swing.t >= P.swing.dur) P.swing = null; }
  if (P.reload) { if (P.held() !== P.reload.it) P.reload = null; else if ((P.reload.t -= dt) <= 0) { const it = P.reload.it, d = I[it.id], n = Math.min(d.mag - it.ammo, P.count(d.ammoId)); P.take(d.ammoId, n); it.ammo += n; P.reload = null; P.dirty = 1; } }
  if (P.busy) { P.busy.t += dt; if (P.busy.t >= P.busy.dur) { const f = P.busy.fn; P.busy = null; f(); P.dirty = 1; } }
  if (P.fish) { const f = P.fish; f.t -= dt; if (P.speed > 1) { P.fish = null; OZ.ui.hint(null); } else if (!f.bite && f.t <= 0) { f.bite = 1; f.t = 1.5; OZ.ui.hint('Bite! Reel it in now!'); OZ.audio.play('drink', .6, 1.4); if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) { } } else if (f.bite && f.t <= 0) { P.fish = null; OZ.ui.hint(null); OZ.ui.toast('It got away.'); } }
  if (free && In.fire) { P.attack(In.fireNew); } In.fireNew = false;
  // body
  const G2 = OZ.game, wk = P.sprinting ? 1.7 : 1; S.food = Math.max(0, S.food - dt * .05 * wk); S.water = Math.max(0, S.water - dt * .072 * wk); const roof = W.inBuilding(P.x, P.z) || W.ceiling(P.x, P.z, P.y + 1) < P.y + 6; let ward = 0, dry = 0; for (const k in P.gear) if (P.gear[k]) { ward += I[P.gear[k].id].warmth || 0; dry = Math.max(dry, I[P.gear[k].id].dry || 0); }
  P.indoors = !!roof; const nearFire = P.fireD < 4.5; if (depth > .8 && !deck) S.wet = 100; else if (G2.rain > .2 && !roof) S.wet = Math.min(100, S.wet + dt * 2.2 * G2.rain * (1 - dry)); else S.wet = Math.max(0, S.wet - dt * (nearFire ? 7 : .9));
  const amb = lerp(26, 62, G2.light) - G2.rain * 6 + (roof ? 14 : 0) + ward * 1.25 + (nearFire ? 55 : 0) - S.wet * .32 + (P.sprinting ? 8 : 0); S.warm = clamp(S.warm + clamp(amb - S.warm, -30, 45) * dt * (nearFire ? .06 : .011), 0, 100);
  if (S.bleed) { P.hurt(dt * .75, 'blood loss', P.x, P.z, 0, true); if (Math.random() < dt * 1.5) E.puff(P.x, P.y + .6, P.z, 1, 0x7a1a14, .3); } if (S.sick > 0) { S.sick = Math.max(0, S.sick - dt); S.water = Math.max(0, S.water - dt * .09); if (S.hp > 20) P.hurt(dt * .22, 'sickness', P.x, P.z, 0, true); } if (S.food <= 0) P.hurt(dt * .4, 'hunger', P.x, P.z, 0, true); if (S.water <= 0) P.hurt(dt * .6, 'thirst', P.x, P.z, 0, true); if (S.warm < 12) P.hurt(dt * .5, 'the cold', P.x, P.z, 0, true);
  if (!P.dead && !S.bleed && !S.sick && S.food > 35 && S.water > 35 && S.warm > 25) S.hp = Math.min(100, S.hp + dt * (nearFire ? .7 : .28));
  updateGround(dt); updatePlacing(); updateView(dt); if ((P.nearT = (P.nearT || 0) - dt) <= 0) { P.nearT = .12; P.near = P.placing || P.fish ? null : findNear(); findMarks(); P.nearN = P.near && P.near.item ? P.marks.filter(m => m.g && m.d < 2.5).length - 1 : 0; OZ.ui.pill(P.near); }
};
P.applyCam = (cam, dt) => { P.shake = Math.max(0, (P.shake || 0) - dt * 2.5); const k = P.shake * P.shake * .05, r = Math.min(1, P.speed / 4) * (OZ.set.bob ? 1 : 0); cam.position.set(P.x, P.y + P.eye + Math.abs(Math.sin(P.bob)) * .045 * r, P.z); if (P.dead) { P.fall = Math.min(1, (P.fall || 0) + dt * 1.6); cam.position.y = P.y + lerp(P.eye, .3, P.fall * P.fall); } else P.fall = 0; cam.rotation.set(P.pitch + .0011 + OZ.rand(-k, k), P.yaw + OZ.rand(-k, k), Math.sin(P.bob) * .004 * r + (P.fall || 0) * 1.1 + (P.st.sick > 0 ? Math.sin(OZ.game.s.time * .9) * .02 : 0), 'YXZ'); const it = P.held(), f = it && I[it.id].fov || 60, base = OZ.game.fov; const fv = lerp(base, Math.min(base, f), P.aim) + (P.sprinting ? 3 : 0); if (Math.abs(cam.fov - fv) > .05) { cam.fov = lerp(cam.fov, fv, Math.min(1, dt * 14)); cam.updateProjectionMatrix(); } };
})();
