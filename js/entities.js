// Oscar Z: infected, survivors, bandits, animals, particles
(function () {
const OZ = window.OZ, T = window.THREE, W = OZ.world, clamp = OZ.clamp, lerp = OZ.lerp;
const E = OZ.ent = { zeds: [], npcs: [], animals: [], fx: null, scene: null };
const PI2 = Math.PI * 2;

// ---------- bodies ----------
// A visual has: root, set(state, speed), update(dt), hand (object to hold a weapon)
class Puppet { // stand-in body made of boxes, used if a model fails to load
  constructor(kind) {
    const pal = { zA: [0x59624e, 0x4a4034, 0x7d8a6c], zB: [0x7a4a3e, 0x33383c, 0x8a9478], bandit: [0x3a2422, 0x23221f, 0xc09a7a], friend: [0x3f6272, 0x4a4238, 0xc9a284], trader: [0x4c6a40, 0x4a3a2c, 0xc9a284], guard: [0x59603c, 0x3a3a30, 0xb88a68] }[kind] || [0x3f6272, 0x4a4238, 0xc9a284];
    const mesh = p => { const m = new T.Mesh(OZ.mergeParts(p), OZ.itemMat); m.castShadow = true; return m; }, [sh, tr, sk] = pal, z = kind[0] === 'z';
    this.z = z; this.root = new T.Group(); this.hips = new T.Group(); this.hips.position.y = .92; this.root.add(this.hips);
    this.torso = mesh([['b', [.42, .56, .24], [0, .3, 0], 0, sh], ['b', [.36, .16, .22], [0, .0, 0], 0, tr], ['b', [.12, .1, .12], [0, .62, 0], 0, sk]]); this.hips.add(this.torso);
    this.head = mesh([['b', [.21, .26, .23], [0, .13, 0], 0, sk], ['b', [.23, .09, .25], [0, .25, -.01], 0, z ? 0x2c2a24 : tr], ['b', [.13, .025, .02], [0, .15, .117], 0, 0x1a1a18]]); this.head.position.y = .66; this.torso.add(this.head);
    const limb = (x, y, w, l, c1, c2, par) => { const g = new T.Group(); g.position.set(x, y, 0); const a = mesh([['b', [w, l, w * 1.1], [0, -l / 2, 0], 0, c1]]); g.add(a); const k = new T.Group(); k.position.y = -l; const b = mesh([['b', [w * .85, l, w * .95], [0, -l / 2, 0], 0, c1], ['b', [w * .8, .12, w * 1.3], [0, -l - .02, w * .2], 0, c2]]); k.add(b); g.add(k); g.k = k; par.add(g); return g; };
    this.aL = limb(.27, .54, .12, .29, sh, sk, this.torso); this.aR = limb(-.27, .54, .12, .29, sh, sk, this.torso); this.lL = limb(.11, 0, .16, .42, tr, 0x2b2620, this.hips); this.lR = limb(-.11, 0, .16, .42, tr, 0x2b2620, this.hips);
    this.hand = new T.Group(); this.hand.position.set(0, -.34, .06); this.hand.rotation.x = Math.PI / 2 + Math.PI; this.aR.k.add(this.hand); this.t = Math.random() * 9; this.state = 'idle'; this.sp = 0; this.dead = 0; this.at = 9;
  }
  set(s, sp) { if (s !== this.state) { if (s === 'attack') this.at = 0; if (s === 'dead') this.dead = .001; } this.state = s; this.sp = sp || 0; }
  hit() { this.at = 0; }
  update(dt) {
    const mv = this.state === 'walk' || this.state === 'run' || this.state === 'shootwalk', rn = this.state === 'run'; this.t += dt * (mv ? Math.max(2, this.sp * 2.1) : 1.2); this.at += dt; const s = Math.sin(this.t), a = mv ? (rn ? .95 : .55) : 0;
    if (this.dead) { this.dead = Math.min(1, this.dead + dt * 2.4); this.hips.rotation.x = -this.dead * 1.5; this.hips.position.y = lerp(.92, .16, this.dead * this.dead); this.lL.rotation.x = this.dead * .1; this.lR.rotation.x = this.dead * .3; this.aL.rotation.set(0, 0, this.dead); this.aR.rotation.set(0, 0, -this.dead); return; }
    this.lL.rotation.x = s * a; this.lR.rotation.x = -s * a; this.lL.k.rotation.x = Math.max(0, -Math.cos(this.t)) * a * 1.3; this.lR.k.rotation.x = Math.max(0, Math.cos(this.t)) * a * 1.3; this.hips.position.y = .92 + Math.abs(s) * a * .06;
    if (this.z) { const k = this.at < .8 ? Math.sin(this.at / .8 * Math.PI) : 0; this.torso.rotation.set(.22 + (rn ? .25 : 0) + k * .3, s * .12, Math.sin(this.t * .5) * .1); this.aL.rotation.set(-1.1 - k * .9 + s * .15, 0, .1); this.aR.rotation.set(-.8 - k * 1.2 - s * .2, 0, -.15); this.aL.k.rotation.x = this.aR.k.rotation.x = -.3; this.head.rotation.set(-.1, s * .15, .25); }
    else if (this.state === 'aim' || this.state === 'shootwalk') { this.torso.rotation.set(.05, .35, 0); this.aR.rotation.set(-1.45, .1, 0); this.aR.k.rotation.x = -.1; this.aL.rotation.set(-1.4, .7, 0); this.aL.k.rotation.x = -.2; this.head.rotation.set(0, -.3, 0); }
    else { this.torso.rotation.set(rn ? .2 : .03, s * .06, 0); this.aL.rotation.set(-s * a * .9 - .1, 0, .06); this.aR.rotation.set(s * a * .9 - .35, 0, -.06); this.aL.k.rotation.x = -.25; this.aR.k.rotation.x = -.6; this.head.rotation.set(0, Math.sin(this.t * .3) * .2, 0); }
  }
}
class Rigged { // Meshy character with skeletal clips
  constructor(a) {
    this.root = new T.Group(); const m = T.skeletonClone(a.scene); if (a.scale) m.scale.multiplyScalar(a.scale); this.root.add(m); this.mx = new T.AnimationMixer(m); this.ac = {}; for (const k in a.clips) this.ac[k] = this.mx.clipAction(a.clips[k]);
    m.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; if (a.map) o.material = a.map; } if (o.isBone && /RightHand$/.test(o.name)) this.bone = o; });
    this.hand = new T.Group(); if (this.bone) { this.root.updateMatrixWorld(true); const s = new T.Vector3(); this.bone.getWorldScale(s); this.hand.scale.setScalar(1 / s.x); if (a.grip) this.hand.quaternion.copy(a.grip); this.bone.add(this.hand); } this.rate = a.rate || { walk: 1, run: 1 }; this.ph = 0; this.cur = null; this.state = ''; this.set('idle', 0);
  }
  set(s, sp) {
    const A = this.ac; let k = s === 'idle' ? (A.idle ? 'idle' : 'walk') : s === 'aim' ? (A.aim ? 'aim' : 'walk') : s; if (!A[k]) k = 'walk'; const act = A[k]; this.sp = sp;
    const once = s === 'attack' || s === 'dead'; act.timeScale = s === 'idle' ? (A.idle ? 1 : .12) : s === 'aim' ? 1 : s === 'walk' || s === 'run' || s === 'shootwalk' ? clamp((sp || 1) / (this.rate[k] || 1), .4, 2.2) : s === 'attack' ? 1.35 : 1.15;
    if (s === this.state) return; this.state = s; if (this.cur === act && !once) return; act.reset(); act.timeScale = once ? (s === 'attack' ? (this.rate.attack || 1.35) : 1.15) : act.timeScale; act.setLoop(once ? T.LoopOnce : T.LoopRepeat); act.clampWhenFinished = true; act.enabled = true; act.setEffectiveWeight(1); if (!once) act.time = Math.random() * act.getClip().duration * .9; act.play(); if (this.cur && this.cur !== act) act.crossFadeFrom(this.cur, .22, false); this.cur = act;
  }
  hit() { this.state = ''; this.set('attack'); }
  update(dt) { this.mx.update(dt); }
}
const pools = {};
E.makeVis = kind => { const p = pools[kind]; if (p && p.length) { const v = p.pop(); return v; } const a = OZ.assets.chars && OZ.assets.chars[kind]; const v = a ? new Rigged(a) : new Puppet(kind); v.kind = kind; const sh = new T.Mesh(E.blobG, E.blobM); sh.position.y = .03; sh.renderOrder = 1; v.root.add(sh); return v; };
const freeVis = v => { E.scene.remove(v.root); if (v instanceof Puppet) return; if (v.mx) { v.mx.stopAllAction(); v.cur = null; v.state = ''; v.hand.clear(); v.set('idle', 0); } (pools[v.kind] || (pools[v.kind] = [])).push(v); };

// ---------- shared movement ----------
const DT = [0.7, -0.7, 1.4, -1.4, 2.2, -2.2];
function nav(e, tx, tz) { // route through doorways when a wall separates us
  const a = W.inBuilding(e.x, e.z), b = W.inBuilding(tx, tz); e.door = null; if (a === b) return [tx, tz];
  const B = a || b, leave = !!a; let best = null, bs = 1e9; for (const o of B.opens) { const s = leave ? OZ.dist(e.x, e.z, o.ix, o.iz) + OZ.dist(o.ox, o.oz, tx, tz) : OZ.dist(e.x, e.z, o.ox, o.oz) + OZ.dist(o.ix, o.iz, tx, tz); if (s < bs) { bs = s; best = o; } }
  if (!best) return [tx, tz]; const p = leave ? [best.ix, best.iz] : [best.ox, best.oz], q = leave ? [best.ox, best.oz] : [best.ix, best.iz];
  if (e.gate === best && OZ.dist(e.x, e.z, p[0], p[1]) < 2.6 || OZ.dist(e.x, e.z, p[0], p[1]) < .75) { e.gate = best; if (best.door && !best.door.open && OZ.dist(e.x, e.z, best.door.x, best.door.z) < 1.6) e.door = best.door; return q; } e.gate = null; return p;
}
function step(e, tx, tz, sp, dt, face) {
  const n = nav(e, tx, tz); let dx = n[0] - e.x, dz = n[1] - e.z; const d = Math.hypot(dx, dz) || 1; let a = Math.atan2(dx, dz);
  if (e.detour > 0) { e.detour -= dt; a += e.side; }
  e.yaw += clamp(OZ.angDiff(e.yaw, face === undefined ? a : face), -dt * 7, dt * 7); const s = Math.min(sp * dt, d), ox = e.x, oz = e.z;
  let mx = Math.sin(a) * s, mz = Math.cos(a) * s; for (const l of [E.zeds, E.npcs]) for (const o of l) if (o !== e && !o.dead) { const ex = e.x - o.x, ez = e.z - o.z, q = ex * ex + ez * ez; if (q < .7 && q > 1e-4) { const k = (1 - Math.sqrt(q / .7)) * dt * 2.2 / Math.sqrt(q); mx += ex * k; mz += ez * k; } }
  if (W.height(e.x + mx * 3, e.z + mz * 3) < -.7) { mx = mz = 0; }
  const h = W.move(e, mx, mz, .32, 1.7); e.block = h; const got = Math.hypot(e.x - ox, e.z - oz); e.stuck = got < s * .35 ? (e.stuck || 0) + dt : Math.max(0, (e.stuck || 0) - dt * 2); if (e.stuck > .5) { e.stuck = 0; e.detour = .5 + Math.random() * .8; e.side = OZ.pick(DT); e.jam = (e.jam || 0) + 1; }
}
function settle(e, dt) { const g = W.ground(e.x, e.z, e.y); if (e.y > g + .02) { e.vy = (e.vy || 0) - 18 * dt; e.y = Math.max(g, e.y + e.vy * dt); } else { e.y = lerp(e.y, g, Math.min(1, dt * 14)); e.vy = 0; } }
function place(e, dt, cam) { const r = e.vis.root; r.position.set(e.x, e.y, e.z); r.rotation.y = e.yaw; const d = OZ.dist(e.x, e.z, cam.x, cam.z); r.visible = d < OZ.viewFar; e.acc = (e.acc || 0) + dt; if (d < 38 || (e.fr = (e.fr || 0) + 1) % (d < 80 ? 2 : 4) === 0) { if (r.visible) e.vis.update(e.acc); e.acc = 0; } }
const pan = e => OZ.audio;

// ---------- infected ----------
// how far off the player can be seen right now, in metres: light, fog, crouching, moving and the torch all count
E.sight = (P, hunt) => { const G = OZ.game, day = G.light, base = (lerp(10, 24, day) + (P.lightOn ? (1 - day) * 12 : P.glow ? (1 - day) * 8 : 0)) * G.fogK; if (G.wave) return 45; if (hunt) return Math.max(12, base * 1.2); return base * (P.crouch ? (P.speed < .4 ? .33 : .45) : P.speed < .4 ? .75 : P.speed > 4.5 ? 1.3 : 1); };
class Zed {
  constructor(x, z, kind, home) { this.kind = kind; this.x = x; this.z = z; this.y = W.ground(x, z, W.height(x, z) + .2); this.yaw = Math.random() * PI2; this.hp = kind === 'zB' ? 78 : 105; this.st = 'idle'; this.t = Math.random() * 4; this.home = home; this.vis = E.makeVis(kind); E.scene.add(this.vis.root); this.see = 0; this.sense = Math.random() * .3; this.groan = 3 + Math.random() * 12; this.cd = 0; this.inv = null; this.sp = kind === 'zB' ? 4.9 + Math.random() * .4 : 3 + Math.random() * .6; }
  // r: how far the sound carries, d: how far away it was. Quiet sounds make it stop and look; loud ones bring it over, but only roughly to the right place
  hear(x, z, loud, r = 99, d = 0) {
    if (this.dead || this.st === 'chase' || this.st === 'attack' || this.st === 'climb') return; const er = 2 + d * .14, tx = x + OZ.rand(-er, er), tz = z + OZ.rand(-er, er);
    if (r < 20) { if (d > r * .5 && !W.los(this.x, this.y + 1.5, this.z, x, W.height(x, z) + 1, z)) return; this.see = Math.max(this.see, Math.min(.9, this.see + .06 + .22 * (1 - d / r))); if (this.st !== 'seek') this.look(tx, tz); else if (this.see > .45) { this.tx = tx; this.tz = tz; } return; }
    this.st = 'seek'; this.tx = tx; this.tz = tz; this.t = 12 + d * .5; if (loud) this.see = Math.max(this.see, .5);
  }
  look(x, z) { this.tx = x; this.tz = z; if (this.st === 'look') return; this.st = 'look'; this.t = 1.6 + Math.random() * 1.4; if (Math.random() < .6) this.groan = Math.min(this.groan, .2); }
  // it has lost you: poke around the last place it saw you, then wander home
  giveUp(rest) { this.st = 'seek'; this.t = 7 + Math.random() * 4; this.see = 0; this.calm = rest; this.tgt = null; this.tx = this.lx + OZ.rand(-5, 5); this.tz = this.lz + OZ.rand(-5, 5); }
  hurt(d, fx, fz, by) {
    if (this.dead) return; this.hp -= d; this.stag = d > 30 ? .5 : .2; if (this.st === 'climb') { this.st = 'chase'; this.stag = .7; } /* knocked off the ladder */ const k = Math.min(1.1, d / 60); W.move(this, fx * k * .5, fz * k * .5, .32, 1.7); OZ.audio.at(this.hp > 0 ? 'hit' : 'zdie', this.x, this.z, 1);
    if (this.hp <= 0) { this.dead = 1; this.t = 0; this.vis.set('dead'); this.inv = []; const n = Math.random() < .62 ? 1 : Math.random() < .4 ? 2 : 0; for (let i = 0; i < n; i++) this.inv.push(OZ.rollLoot('zed')); if (by === 'player') { OZ.game.s.kills++; } return; }
    if (by === 'player') { this.tgt = OZ.player; this.chase(OZ.player); } else if (by) { this.tgt = by; this.chase(by); }
  }
  chase(t) { if (this.st !== 'chase' && this.st !== 'attack' && this.st !== 'climb') { OZ.audio.at(this.kind === 'zB' ? 'screech2' : 'screech1', this.x, this.z, .9); for (const o of E.zeds) if (o !== this && !o.dead && o.st !== 'chase' && OZ.dist(o.x, o.z, this.x, this.z) < 10) o.hear(t.x, t.z, false, 40, 10); this.ran = 0; } if (this.st !== 'attack' && this.st !== 'climb') this.st = 'chase'; this.tgt = t; this.lx = t.x; this.lz = t.z; this.lost = 0; }
  update(dt, P) {
    if (this.dead) { this.t += dt; if (this.t < 2.5) { settle(this, dt); place(this, dt, P); } this.vis.root.visible = OZ.dist(this.x, this.z, P.x, P.z) < OZ.viewFar; return this.t < 150 || OZ.dist(this.x, this.z, P.x, P.z) < 30 && this.t < 300; }
    const day = OZ.game.light, B = OZ.build; this.cd -= dt; this.t -= dt; if (this.stag > 0) { this.stag -= dt; settle(this, dt); place(this, dt, P); return true; }
    if (this.calm > 0) this.calm -= dt; this.sd = (this.sd || 0) + dt;
    if ((this.sense -= dt) <= 0) {
      this.sense = .2 + Math.random() * .1; const el = this.sd, hunt = this.st === 'chase' || this.st === 'climb'; this.sd = 0; let near = 1e9, tg = null, saw = false;
      for (const o of [P, ...E.npcs]) {
        if (o.dead) continue; const d = OZ.dist(this.x, this.z, o.x, o.z); let r = o === P ? E.sight(P, hunt) : 14; if (d > r) continue;
        const a = Math.abs(OZ.angDiff(this.yaw, Math.atan2(o.x - this.x, o.z - this.z))), touch = d < (o !== P ? 2 : P.crouch ? .9 : P.speed > .4 ? 2.2 : 1.5);
        if (!touch) { if (a > (hunt ? 2 : 1.45)) continue; if (!hunt && a > .85) r *= .5; if (d > r) continue; } // sharp ahead, poor at the sides, blind behind
        if (!W.los(this.x, this.y + 1.6, this.z, o.x, o.y + (o === P && P.crouch ? .8 : 1.4), o.z)) continue;
        if (o === P && !hunt) { if (this.calm > 0 && d > 8) continue; saw = true; const k = touch ? 1 : 1 - d / r; this.see += el * (.3 + k * k * 3.4); if (this.see < 1) { if (this.see > .3 && this.st !== 'seek') this.look(P.x, P.z); else if (this.st === 'seek' && this.see > .3) { this.tx = P.x; this.tz = P.z; } continue; } }
        if (d < near) { near = d; tg = o; }
      }
      if (!tg && hunt && this.tgt === P && !P.dead && B.up && !P.crouch && !P.indoors && OZ.dist(this.x, this.z, B.up.x, B.up.z) < 9) tg = P; // it knows you are up there
      if (tg) this.chase(tg); else { if (!saw) this.see = Math.max(0, this.see - el * .16); if (hunt) this.lost += el; }
    }
    if ((this.groan -= dt) < 0) { this.groan = OZ.rand(6, 17); OZ.audio.at(OZ.pick(['groan1', 'groan2', 'groan3']), this.x, this.z, this.st === 'chase' ? .7 : .4); }
    let an = 'idle', sp = 0;
    if (this.st === 'attack') { // swing: the hit lands part way through
      this.at += dt; const o = this.tgt; if (o && !o.dead) this.yaw += clamp(OZ.angDiff(this.yaw, Math.atan2(o.x - this.x, o.z - this.z)), -dt * 5, dt * 5); if (this.at > .5 && !this.done) { this.done = 1; if (o && !o.dead && OZ.dist(o.x, o.z, this.x, this.z) < 1.95 && Math.abs((o.y || 0) - this.y) < 1.4) { const dm = (this.kind === 'zB' ? 9 : 13) * OZ.rand(.8, 1.2); if (o === P) P.hurt(dm, 'infected', this.x, this.z, .3); else o.hurt(dm, 0, 0, this); } } if (this.at > 1.05) { this.st = 'chase'; this.cd = .25; } an = 'attack';
    } else if (this.st === 'chase') {
      const o = this.tgt; if (!o || o.dead) { this.st = 'idle'; this.t = 2; } else {
        if (this.lost < .5) { this.lx = o.x; this.lz = o.z; } this.ran = (this.ran || 0) + dt; const d = OZ.dist(this.x, this.z, o.x, o.z), dy = Math.abs(o.y - this.y); sp = this.sp * (1.08 - day * .1); if (this.ran > 11 && d > 5 && !OZ.game.wave) sp *= .64; /* out of breath */ const up = o === P && P.y > this.y + 2, lad = up ? B.ladderFor(this) : null, tree = up && !lad && B.up; if (lad) { step(this, lad.lo[0], lad.lo[2], sp, dt); const c = lad.o._cl; if (lad.d < 1 && !(c && c !== this && !c.dead && c.st === 'climb')) { lad.o._cl = this; this.cl = lad; lad.t = 0; lad.f = [this.x, this.z]; this.st = 'climb'; } } else if (tree) step(this, tree.x, tree.z, sp, dt); else step(this, this.lx, this.lz, sp, dt); an = 'run'; if (tree && OZ.dist(this.x, this.z, tree.x, tree.z) < 2 && this.cd <= 0) { this.cd = 1.1 + Math.random() * .4; this.vis.hit(); an = 'attack'; B.shake(tree); } if (sp < 3.2 && this.kind === 'zA' && !(OZ.assets.chars && OZ.assets.chars.zA)) an = 'walk';
        const block = this.block && this.block.door || this.door; if (block && !block.open && this.cd <= 0 && OZ.dist(this.x, this.z, block.x, block.z) < 1.7) { this.cd = 1.1; this.vis.hit(); an = 'attack'; block.hp -= 12; OZ.audio.at('chop', block.x, block.z, .9); if (block.hp <= 0) { W.breakDoor(block); E.puff(block.x, block.y + 1, block.z, 14, 0x6b5136, 2); } } else if (this.block && this.block.placed && this.cd <= 0) { this.cd = 1.1; OZ.game.damagePlaced(this.block.placed, 10); }
        if (d < 1.45 && dy < 1.3 && this.cd <= 0 && W.los(this.x, this.y + 1.3, this.z, o.x, o.y + 1.1, o.z)) { this.st = 'attack'; this.at = 0; this.done = 0; this.vis.hit(); an = 'attack'; OZ.audio.at('zattack', this.x, this.z, .9); } else if (d < 1.1) an = 'idle';
        if (OZ.game.wave && o === P) { if (this.lost > 9) this.giveUp(0); } else if (this.lost > .8 && OZ.dist(this.x, this.z, this.lx, this.lz) < 1.5 || this.lost > 6) this.giveUp(0); else if (d > 34 || this.ran > 24 && d > 12) this.giveUp(8);
      }
    } else if (this.st === 'climb') { // hand over hand up a ladder someone left down
      const c = this.cl; if (c.o.pull || !B.live.includes(c.o) || P.dead) this.st = 'chase'; else { c.t += dt / 3.8; const k = Math.min(1, c.t * 6), h = Math.min(1, c.t / .85), f = Math.max(0, (c.t - .85) / .15); this.x = lerp(lerp(c.f[0], c.lo[0], k), c.hi[0], f); this.z = lerp(lerp(c.f[1], c.lo[2], k), c.hi[2], f); this.y = lerp(c.lo[1], c.hi[1], h); this.yaw = Math.atan2(c.hi[0] - c.lo[0], c.hi[2] - c.lo[2]); an = 'walk'; sp = 1.6; if ((this.cr = (this.cr || 0) - dt) < 0) { this.cr = .7; OZ.audio.at('stepwood', this.x, this.z, .6); } if (c.t >= 1) { this.y = c.hi[1]; this.st = 'chase'; } }
    } else if (this.st === 'look') { // stop, turn towards it, and think it over
      this.yaw += clamp(OZ.angDiff(this.yaw, Math.atan2(this.tx - this.x, this.tz - this.z)), -dt * 2.2, dt * 2.2); if (this.t < 0) { if (this.see > .4) { this.st = 'seek'; this.t = 12; } else { this.st = 'idle'; this.t = OZ.rand(1, 4); } }
    } else if (this.st === 'seek' || this.st === 'wander') { sp = this.st === 'seek' ? 1.7 : .8; step(this, this.tx, this.tz, sp, dt); an = 'walk'; if (OZ.dist(this.x, this.z, this.tx, this.tz) < 1.2 || this.t < 0 || (this.jam || 0) > 5) { this.st = 'idle'; this.t = OZ.rand(2, 9); this.jam = 0; } }
    else if (this.t < 0) { const h = this.home || this, r = this.home ? this.home.r : 14; this.st = 'wander'; this.t = 14; const a = Math.random() * PI2, q = Math.random() * r * .8; if (this.home && OZ.dist(this.x, this.z, h.x, h.z) > r) { this.tx = h.x + Math.sin(a) * q; this.tz = h.z + Math.cos(a) * q; } else { this.tx = this.x + Math.sin(a) * 9; this.tz = this.z + Math.cos(a) * 9; } }
    if (this.cdAnim > 0) this.cdAnim -= dt; else this.vis.set(an, sp); if (an === 'attack' && this.st === 'chase') this.cdAnim = .7;
    if (this.st !== 'climb') settle(this, dt); else this.vy = 0; place(this, dt, P); return true;
  }
}

// ---------- people ----------
const NAMES = ['Ines', 'Tobias', 'Rook', 'Halle', 'Per', 'Signe', 'Marek', 'Juno', 'Edda', 'Colm', 'Vera', 'Osk'];
const GUN = { rifle: { dmg: 19, rate: 1.7, range: 62, snd: 'rifle', noise: 120, aim: 1.0 }, pistol: { dmg: 11, rate: .75, range: 38, snd: 'pistol', noise: 75, aim: .75 } };
class Npc {
  constructor(o) { Object.assign(this, { hp: 100, yaw: 0, st: 'post', t: 0, cd: 1, sense: Math.random() * .4, role: 'wander', side: 1, gun: 'pistol' }, o); this.y = W.ground(this.x, this.z, W.height(this.x, this.z) + .3); this.px = this.x; this.pz = this.z; this.vis = E.makeVis(this.look); this.wm = OZ.itemMesh(this.gun); this.wm.rotation.set(0, 0, 0); this.vis.hand.add(this.wm); this.vis.holdGun && this.vis.holdGun(); E.scene.add(this.vis.root); this.bandit = this.role === 'bandit'; this.name = this.name || OZ.pick(NAMES); this.aimT = 0; }
  hostileTo(o) { if (o === OZ.player) return this.bandit ? this.angry : (this.angry || (this.home === 'haven' && OZ.game.s.havenAnger > 0)); if (o instanceof Zed) return true; return o.bandit !== this.bandit; }
  hurt(d, fx, fz, by) {
    if (this.dead) return; this.hp -= d; OZ.audio.at(this.hp > 0 ? 'hurt' : 'zdie', this.x, this.z, .9); if (by === 'player') { this.angry = true; this.tgt = OZ.player; this.lx = OZ.player.x; this.lz = OZ.player.z; if (this.home === 'haven') { if (!(OZ.game.s.havenAnger > 0)) OZ.ui.toast('Haven has turned on you. Stay away until they cool off.', 'bad'); OZ.game.s.havenAnger = 480; } for (const o of E.npcs) if (o !== this && !o.dead && o.bandit === this.bandit && OZ.dist(o.x, o.z, this.x, this.z) < 45) { o.angry = true; o.lx = OZ.player.x; o.lz = OZ.player.z; } } else if (by && !by.dead) this.tgt = by;
    if (this.hp <= 0) { this.dead = 1; this.t = 0; this.vis.set('dead'); const it = OZ.mk(this.gun); it.ammo = 1 + Math.floor(Math.random() * 4); this.inv = [it, OZ.mk(OZ.ITEMS[this.gun].ammoId, 3 + Math.floor(Math.random() * 6)), OZ.rollLoot('kitchen')]; if (Math.random() < .5) this.inv.push(OZ.mk('bandage')); if (Math.random() < .3) this.inv.push(OZ.rollLoot('mil')); if (by === 'player') { if (this.bandit) OZ.game.s.bandits++; else { OZ.game.s.murders++; OZ.ui.toast(this.name + ' only wanted to talk.', 'bad'); } } if (this.home === 'quarry') OZ.game.s.campDown[this.slot] = OZ.game.s.time + 1500; if (this.home === 'haven') OZ.game.s.havenDown[this.slot] = OZ.game.s.time + 2200; }
  }
  say(t) { this.bub = t; this.bubT = 4; OZ.ui.bubble(this, t); }
  update(dt, P) {
    if (this.dead) { this.t += dt; if (this.t < 2.5) { settle(this, dt); place(this, dt, P); } this.vis.root.visible = OZ.dist(this.x, this.z, P.x, P.z) < OZ.viewFar; return this.t < 260; }
    this.cd -= dt; this.t -= dt; const dp = OZ.dist(this.x, this.z, P.x, P.z);
    if ((this.sense -= dt) <= 0) {
      this.sense = .3; let best = 1e9, tg = null; const G = GUN[this.gun], vis = lerp(24, 60, OZ.game.light) * OZ.game.fogK;
      for (const o of [P, ...E.zeds, ...E.npcs]) { if (o === this || o.dead || !this.hostileTo(o)) continue; const d = OZ.dist(this.x, this.z, o.x, o.z), lim = o === P ? Math.min(vis * (P.crouch ? .6 : 1) + (P.lightOn ? 20 : 0), G.range + 12) : o instanceof Zed ? (this.role === 'guard' ? 34 : 20) : 42; if (d > lim || d >= best) continue; if (o === P && P.safeT > 0) continue; if (!W.los(this.x, this.y + 1.6, this.z, o.x, o.y + (o === P && P.crouch ? .8 : 1.35), o.z)) continue; best = d; tg = o; }
      if (tg) { this.tgt = tg; this.lx = tg.x; this.lz = tg.z; this.lost = 0; } else { this.lost = (this.lost || 0) + .3; if (this.lost > 1) this.see = null; if (this.lost > 9) { this.tgt = null; if (this.bandit && dp > 80) this.angry = false; } }
      this.vsee = !!tg;
      // bandits shout first, then shoot
      if (this.bandit && !this.angry && !P.dead && dp < 36 * (P.crouch ? .6 : 1) * OZ.game.fogK + 4 && !(P.safeT > 0) && W.los(this.x, this.y + 1.6, this.z, P.x, P.y + 1.3, P.z)) { if (!this.warnT) { this.warnT = 2.6; this.say(OZ.pick(['Drop the bag and walk away!', 'Wrong road, friend.', 'That\'s far enough!', 'Look what the lake washed up.'])); for (const o of E.npcs) if (o.bandit && OZ.dist(o.x, o.z, this.x, this.z) < 40 && !o.warnT) o.warnT = 3 + Math.random() * 1.5; } }
    }
    if (this.warnT > 0 && !this.angry) { this.warnT -= dt; if (dp < 60) this.yaw += clamp(OZ.angDiff(this.yaw, Math.atan2(P.x - this.x, P.z - this.z)), -dt * 5, dt * 5); if (this.warnT <= 0) { if (dp < 55) { this.angry = true; this.tgt = P; this.lx = P.x; this.lz = P.z; } else this.warnT = 0; } this.vis.set('aim'); settle(this, dt); place(this, dt, P); return true; }
    let an = 'idle', sp = 0; const o = this.tgt;
    if (o && !o.dead && this.hostileTo(o) && this.lost < 9) {
      const G = GUN[this.gun], d = OZ.dist(this.x, this.z, o.x, o.z), face = Math.atan2(this.lx - this.x, this.lz - this.z);
      if (this.vsee && d < G.range) {
        this.strafeT = (this.strafeT || 0) - dt; if (this.strafeT < 0) { this.strafeT = OZ.rand(1.2, 3); this.sd = OZ.pick([-1, 0, 1]); }
        const shooters = E.npcs.filter(n => n !== this && !n.dead && n.aimT > 0 && n.tgt === o).length;
        const want = o instanceof Zed ? 9 : 17; let mx = Math.cos(face) * this.sd, mz = -Math.sin(face) * this.sd; if (d < want * .55) { mx -= Math.sin(face); mz -= Math.cos(face); } else if (d > want * 2) { mx += Math.sin(face); mz += Math.cos(face); }
        if (this.aimT <= 0 && this.cd <= 0 && shooters < 3) this.aimT = G.aim * OZ.rand(.85, 1.3); if (this.aimT > 0) { mx *= .25; mz *= .25; }
        if (Math.hypot(mx, mz) > .1) { sp = d < want * .55 ? 2.6 : 1.7; step(this, this.x + mx * 3, this.z + mz * 3, sp * Math.min(1, Math.hypot(mx, mz)), dt, face); an = 'shootwalk'; } else { this.yaw += clamp(OZ.angDiff(this.yaw, face), -dt * 7, dt * 7); an = 'aim'; }
        if (this.aimT > 0) { this.aimT -= dt; if (this.aimT <= 0) this.fire(o, d, G, P); }
      } else { this.aimT = 0; sp = 3.4; step(this, this.lx, this.lz, sp, dt); an = 'run'; const b = this.block && this.block.door || this.door; if (b && !b.open) W.setDoor(b, true); if (this.home && OZ.dist(this.x, this.z, this.px, this.pz) > 70) { this.tgt = null; } if (OZ.dist(this.x, this.z, this.lx, this.lz) < 2) an = 'aim'; }
    } else if (this.talk > 0) { this.talk -= dt; this.yaw += clamp(OZ.angDiff(this.yaw, Math.atan2(P.x - this.x, P.z - this.z)), -dt * 4, dt * 4); }
    else if (this.role === 'wander' || this.roam) {
      if (!this.bandit && dp < 16 && !P.dead && !this.greeted && W.los(this.x, this.y + 1.6, this.z, P.x, P.y + 1.4, P.z)) { this.greeted = 1; this.talk = 9; this.say(OZ.pick(['Easy! I\'m not one of them.', 'Hey. You\'re breathing. That\'s rare.', 'Don\'t shoot. Just passing through.', 'You look like you could use a word.'])); }
      if (this.t < 0 || !this.wp || OZ.dist(this.x, this.z, this.wp[0], this.wp[1]) < 3 || (this.jam || 0) > 4) { this.jam = 0; this.t = 40; const c = E.roadPts.filter(p => { const d = OZ.dist(p[0], p[1], this.x, this.z); return d > 14 && d < 46 && Math.abs(OZ.angDiff(this.yaw, Math.atan2(p[0] - this.x, p[1] - this.z))) < 1.5; }); this.wp = c.length ? OZ.pick(c) : OZ.pick(E.roadPts.slice().sort((a, b) => OZ.dist(a[0], a[1], this.x, this.z) - OZ.dist(b[0], b[1], this.x, this.z)).slice(0, 6)); }
      if (this.mate && !this.mate.dead && OZ.dist(this.x, this.z, this.mate.x, this.mate.z) > 4) this.wp = [this.mate.x + 1.5, this.mate.z + 1.5]; sp = 1.5; step(this, this.wp[0], this.wp[1], sp, dt); an = 'walk';
    } else { // hold or patrol around a post
      if (this.t < 0) { this.t = OZ.rand(6, 16); if (this.patrol) { const a = Math.random() * PI2; this.gx = this.px + Math.sin(a) * this.patrol * Math.random(); this.gz = this.pz + Math.cos(a) * this.patrol * Math.random(); } else { this.gx = this.px; this.gz = this.pz; } }
      if (this.gx !== undefined && OZ.dist(this.x, this.z, this.gx, this.gz) > .8 && (this.jam || 0) < 4) { sp = 1.3; step(this, this.gx, this.gz, sp, dt); an = 'walk'; const b = this.block && this.block.door || this.door; if (b && !b.open) W.setDoor(b, true); } else { this.jam = 0; this.yaw += clamp(OZ.angDiff(this.yaw, dp < 7 && !this.bandit ? Math.atan2(P.x - this.x, P.z - this.z) : (this.face === undefined ? this.yaw : this.face)), -dt * 3, dt * 3); if (dp < 6 && !this.bandit && !this.greeted && this.hi) { this.greeted = 1; this.say(this.hi); } }
    }
    this.vis.set(an, sp); settle(this, dt); place(this, dt, P); return true;
  }
  fire(o, d, G, P) {
    this.cd = G.rate * OZ.rand(.9, 1.5); OZ.audio.at(G.snd, this.x, this.z, 1); OZ.noise(this.x, this.z, G.noise * .6, this); const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), mx = this.x + fx * .8, my = this.y + 1.45, mz = this.z + fz * .8; E.flash(mx, my, mz);
    let hit; const p = o === P; if (p) { hit = Math.random() < clamp(.78 - d / 75 - P.speed * .055 - (P.crouch ? .14 : 0), .09, .72) && W.los(this.x, this.y + 1.5, this.z, P.x, P.y + (P.crouch ? .7 : 1.2), P.z); } else hit = Math.random() < .62; const j = hit ? .1 : 1.1; E.tracer(mx, my, mz, o.x + OZ.rand(-j, j), o.y + 1.2 + OZ.rand(-j, j) * .6, o.z + OZ.rand(-j, j));
    if (hit) { if (p) P.hurt(G.dmg * OZ.rand(.8, 1.15), 'a gunshot', this.x, this.z, .35); else o.hurt((o instanceof Zed ? 2.6 : 1.4) * G.dmg, fx, fz, this); }
  }
}
E.Npc = Npc; E.Zed = Zed;

// ---------- animals ----------
const deerG = () => { const c = 0x8a6238, d = 0x6b4a2a; return { body: OZ.mergeParts([['b', [.42, .46, 1.15], [0, 1.02, 0], 0, c], ['b', [.36, .14, .9], [0, .8, 0], 0, 0xb59a7a], ['b', [.18, .55, .22], [0, 1.4, .6], [.45, 0, 0], c], ['b', [.17, .19, .36], [0, 1.68, .82], [.15, 0, 0], c], ['b', [.1, .1, .1], [0, 1.64, 1.0], 0, 0x2a2018], ['b', [.12, .16, .1], [0, 1.12, -.6], 0, 0xd8cdb8], ['b', [.03, .4, .03], [.1, 1.95, .74], [-.2, 0, -.4], 0xc9b48c], ['b', [.03, .4, .03], [-.1, 1.95, .74], [-.2, 0, .4], 0xc9b48c], ['b', [.03, .2, .03], [.2, 2.05, .8], [.6, 0, -.2], 0xc9b48c], ['b', [.03, .2, .03], [-.2, 2.05, .8], [.6, 0, .2], 0xc9b48c]]), leg: OZ.mergeParts([['b', [.1, .85, .12], [0, -.42, 0], 0, d]]) }; };
const rabG = () => ({ body: OZ.mergeParts([['b', [.14, .15, .26], [0, .14, 0], 0, 0x9a8a72], ['b', [.11, .11, .13], [0, .24, .15], 0, 0x9a8a72], ['b', [.03, .13, .02], [.03, .35, .12], [-.2, 0, 0], 0x8a7a62], ['b', [.03, .13, .02], [-.03, .35, .12], [-.2, 0, 0], 0x8a7a62], ['b', [.06, .06, .05], [0, .17, -.14], 0, 0xe7e2d0]]), leg: OZ.mergeParts([['b', [.04, .08, .08], [0, -.04, 0], 0, 0x8a7a62]]) });
const AG = {};
class Animal {
  constructor(x, z, kind) { this.x = x; this.z = z; this.y = W.height(x, z); this.kind = kind; this.deer = kind === 'deer'; const g = AG[kind] || (AG[kind] = this.deer ? deerG() : rabG()); this.root = new T.Group(); this.in = new T.Group(); this.root.add(this.in); const b = new T.Mesh(g.body, OZ.itemMat); b.castShadow = true; this.in.add(b); this.legs = (this.deer ? [[.14, .85, .42], [-.14, .85, .42], [.14, .85, -.42], [-.14, .85, -.42]] : [[.05, .08, .08], [-.05, .08, .08], [.06, .08, -.08], [-.06, .08, -.08]]).map(p => { const m = new T.Mesh(g.leg, OZ.itemMat); m.position.set(...p); this.in.add(m); return m; }); E.scene.add(this.root); this.hp = this.deer ? 70 : 14; this.yaw = Math.random() * PI2; this.t = 1; this.ph = 0; this.sp = 0; }
  hurt(d, fx, fz, by) { if (this.dead) return; this.hp -= d; this.fear = 9; OZ.audio.at('hit', this.x, this.z, .8); if (this.hp <= 0) { this.dead = 1; this.t = 0; if (by === 'player') OZ.game.s.hunted++; } }
  update(dt, P) {
    const d = OZ.dist(this.x, this.z, P.x, P.z); this.root.visible = d < OZ.viewFar;
    if (this.dead) { this.t += dt; const k = Math.min(1, this.t * 2.5); this.in.rotation.z = k * 1.5; this.in.position.y = k * (this.deer ? .2 : .05); this.root.position.set(this.x, this.y, this.z); return !this.gone && this.t < 300; }
    this.t -= dt; const spook = this.deer ? (P.crouch ? 13 : P.speed > 4 ? 40 : 27) : (P.crouch ? 4 : 11); if (d < spook && !P.dead) this.fear = Math.max(this.fear || 0, 5); if (this.fear > 0) { this.fear -= dt; const a = Math.atan2(this.x - P.x, this.z - P.z) + Math.sin(this.ph * .07) * .5; this.yaw += clamp(OZ.angDiff(this.yaw, a), -dt * 5, dt * 5); this.sp = lerp(this.sp, this.deer ? 8.5 : 6.5, dt * 4); } else if (this.t < 0) { this.t = OZ.rand(2, 7); this.go = Math.random() < .5; this.ty = this.yaw + OZ.rand(-1.6, 1.6); } else { if (this.go) this.yaw += clamp(OZ.angDiff(this.yaw, this.ty), -dt, dt); this.sp = lerp(this.sp, this.go ? 1 : 0, dt * 3); }
    if (this.sp > .05) { const mx = Math.sin(this.yaw) * this.sp * dt, mz = Math.cos(this.yaw) * this.sp * dt; if (W.height(this.x + mx * 8, this.z + mz * 8) < .5) this.yaw += dt * 6; else if (W.move(this, mx, mz, .4, 1.4)) this.yaw += dt * 5; } this.y = lerp(this.y, W.height(this.x, this.z), Math.min(1, dt * 12)); this.ph += dt * (3 + this.sp * 1.7); const s = this.sp > .1 ? Math.min(.85, this.sp * .16 + .2) : 0; this.legs[0].rotation.x = Math.sin(this.ph) * s; this.legs[1].rotation.x = Math.sin(this.ph + 1) * s; this.legs[2].rotation.x = -Math.sin(this.ph) * s; this.legs[3].rotation.x = -Math.sin(this.ph + 1) * s; this.in.position.y = this.sp > 3 ? Math.abs(Math.sin(this.ph * .5)) * (this.deer ? .3 : .16) : 0; this.root.position.set(this.x, this.y, this.z); this.root.rotation.y = this.yaw; return true;
  }
}

// ---------- particles, tracers, muzzle light ----------
const NP = 220;
function initFx(scene) {
  E.blobG = new T.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2); E.blobM = new T.MeshBasicMaterial({ map: W.glowTex, color: 0, transparent: true, opacity: .42, depthWrite: false });
  const g = new T.BufferGeometry(), p = new Float32Array(NP * 3).fill(-999), c = new Float32Array(NP * 3); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); const pts = new T.Points(g, new T.PointsMaterial({ size: .085, vertexColors: true, transparent: true, opacity: .9 })); pts.frustumCulled = false; scene.add(pts); E.fx = { p, c, g, v: new Float32Array(NP * 3), life: new Float32Array(NP), i: 0 };
  E.tr = []; for (let i = 0; i < 8; i++) { const m = new T.Mesh(new T.BoxGeometry(.022, .022, 1), new T.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: .7, fog: false })); m.visible = false; scene.add(m); E.tr.push(m); }
  E.fl = []; for (let i = 0; i < 4; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: W.glowTex, color: 0xffc060, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.visible = false; s.scale.setScalar(.9); scene.add(s); E.fl.push(s); }
}
const PC = new T.Color();
E.puff = (x, y, z, n, hex, pow, up) => { const f = E.fx; PC.setHex(hex); for (let k = 0; k < n; k++) { const i = f.i = (f.i + 1) % NP, a = i * 3; f.p[a] = x + OZ.rand(-.08, .08); f.p[a + 1] = y + OZ.rand(-.08, .08); f.p[a + 2] = z + OZ.rand(-.08, .08); f.v[a] = OZ.rand(-1, 1) * pow; f.v[a + 1] = OZ.rand(0, 1.4) * pow + (up || 0); f.v[a + 2] = OZ.rand(-1, 1) * pow; f.c[a] = PC.r; f.c[a + 1] = PC.g; f.c[a + 2] = PC.b; f.life[i] = OZ.rand(.35, .9); } };
E.tracer = (ax, ay, az, bx, by, bz) => { const m = E.tr.find(t => !t.visible) || E.tr[0], a = new T.Vector3(ax, ay, az), b = new T.Vector3(bx, by, bz), d = a.distanceTo(b); m.position.copy(a).lerp(b, .5); m.lookAt(b); m.scale.z = d; m.visible = true; m.t = .06; };
E.flash = (x, y, z) => { const s = E.fl.find(t => !t.visible) || E.fl[0]; s.position.set(x, y, z); s.visible = true; s.t = .05; };
E.updateFx = dt => { const f = E.fx; for (let i = 0; i < NP; i++) if (f.life[i] > 0) { const a = i * 3; f.life[i] -= dt; f.v[a + 1] -= 7 * dt; f.p[a] += f.v[a] * dt; f.p[a + 1] += f.v[a + 1] * dt; f.p[a + 2] += f.v[a + 2] * dt; if (f.life[i] <= 0) f.p[a + 1] = -999; } f.g.attributes.position.needsUpdate = true; f.g.attributes.color.needsUpdate = true; for (const m of E.tr) if (m.visible && (m.t -= dt) < 0) m.visible = false; for (const s of E.fl) if (s.visible && (s.t -= dt) < 0) s.visible = false; };

// ---------- noise and population ----------
OZ.noise = (x, z, r, src) => { for (const e of E.zeds) if (!e.dead && e !== src) { const d = OZ.dist(e.x, e.z, x, z); if (d < r) e.hear(x, z, d < Math.min(14, r * .3), r, d); } if (src === OZ.player) for (const n of E.npcs) if (n.bandit && !n.dead && !n.angry && r > 50 && OZ.dist(n.x, n.z, x, z) < 75) { n.gx = x + OZ.rand(-12, 12); n.gz = z + OZ.rand(-12, 12); n.t = 14; } };
E.init = scene => { E.scene = scene; initFx(scene); E.roadPts = []; for (const R of W.roads) for (let i = 0; i < R.length - 1; i++) { const a = R[i], b = R[i + 1], L = OZ.dist(a[0], a[1], b[0], b[1]), n = Math.ceil(L / 18); for (let k = 0; k <= n; k++) E.roadPts.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); } };
E.clear = () => { for (const l of [E.zeds, E.npcs]) { for (const e of l) freeVis(e.vis); l.length = 0; } for (const a of E.animals) E.scene.remove(a.root); E.animals.length = 0; E.popT = 0; };
E.spawnZed = (x, z, home) => { const e = new Zed(x, z, Math.random() < (OZ.game.light < .3 ? .42 : .3) ? 'zB' : 'zA', home); E.zeds.push(e); return e; };
const freeSpot = (x, z) => W.height(x, z) > .6 && !W.inBuilding(x, z, .6) && W.slope(x, z) < .9;
const hidden = (x, z, P, min) => { if (OZ.build.near(x, z, 7)) return false; const d = OZ.dist(x, z, P.x, P.z); if (d < min) return false; if (d > OZ.fogFar * .85) return true; const a = Math.abs(OZ.angDiff(P.yaw + Math.PI, Math.atan2(x - P.x, z - P.z))); return a > 1.1 || !W.los(P.x, P.y + 1.6, P.z, x, W.height(x, z) + 1.5, z); };
const HAVEN = [['trader', 'trader', 'Mara', 'rifle', 0, 'Looking to trade? I take anything useful.'], ['doc', 'friend', 'Doc Ellis', 'pistol', 0, 'Sit still. Anything broken?'], ['wendell', 'trader', 'Old Wendell', 'pistol', 0, 'Come warm your hands, kid.'], ['guard1', 'guard', 'Bram', 'rifle', 3, 'Weapon low inside the walls.'], ['guard2', 'guard', 'Sunniva', 'rifle', 3, 'Gate\'s open. Behave.']];
E.populate = (dt, P) => {
  if ((E.popT = (E.popT || 0) - dt) > 0) return; E.popT = .6; const G = OZ.game, night = G.light < .3, alive = E.zeds.filter(e => !e.dead).length, cap = (OZ.set.quality === 'low' ? 10 : 14) + (G.wave ? 4 : 0);
  for (const p of W.places) { const d = OZ.dist(P.x, P.z, p.x, p.z); if (d > p.r + 95) { p.fill = 0; continue; } if (p.zeds) { const n = E.zeds.filter(e => !e.dead && e.home === p).length, want = Math.min(p.zeds, cap - 1) + (night ? 2 : 0); if (p.fill < want && n < want && alive < cap) for (let k = 0; k < 8; k++) { const a = Math.random() * PI2, q = Math.sqrt(Math.random()) * p.r * .95, x = p.x + Math.sin(a) * q, z = p.z + Math.cos(a) * q; if (freeSpot(x, z) && hidden(x, z, P, 26)) { E.spawnZed(x, z, p); p.fill++; break; } } else if (p.fill >= want && n < want && Math.random() < .004) p.fill--; } }
  // strays in the wild, more of them at night
  const wild = E.zeds.filter(e => !e.dead && !e.home).length, want = G.wave ? 9 : (night ? 4 : 2) + (G.s.day > 3 ? 1 : 0); if (wild < want && alive < cap && Math.random() < (G.wave ? .9 : .16) && !(W.placeAt(P.x, P.z, 10) || {}).safe) { const a = Math.random() * PI2, q = G.wave ? OZ.rand(38, 60) : OZ.rand(50, 85), x = P.x + Math.sin(a) * q, z = P.z + Math.cos(a) * q; if (Math.abs(x) < 560 && z > -560 && freeSpot(x, z) && (G.wave || hidden(x, z, P, 40)) && !(W.placeAt(x, z, 12) || {}).safe) { const e = E.spawnZed(x, z, null); if (G.wave) e.hear(P.x, P.z, true); } }
  // Haven's people
  const hv = W.place('haven'); if (OZ.dist(P.x, P.z, hv.x, hv.z) < 150) for (const h of HAVEN) if (!E.npcs.some(n => n.slot === h[0]) && !(G.s.havenDown[h[0]] > G.s.time)) { const q = W.posts.haven[h[0]]; E.npcs.push(new Npc({ x: q[0], z: q[1], face: q[2], yaw: q[2], role: h[0].startsWith('guard') ? 'guard' : h[0], slot: h[0], home: 'haven', look: h[1], name: h[2], gun: h[3], patrol: h[4], hi: h[5], hp: 170 })); }
  // Crow's Quarry crew
  const qr = W.place('quarry'); if (OZ.dist(P.x, P.z, qr.x, qr.z) < 160) W.posts.quarry.forEach((q, i) => { const s = 'q' + i; if (!E.npcs.some(n => n.slot === s) && !(G.s.campDown[s] > G.s.time)) E.npcs.push(new Npc({ x: q[0], z: q[1], role: 'bandit', slot: s, home: 'quarry', look: 'bandit', name: 'Crow', gun: i % 2 ? 'pistol' : 'rifle', patrol: 9, hp: 90 })); });
  // travellers on the roads
  if (G.s.nextMeet === undefined) G.s.nextMeet = G.s.time + 50; if (G.s.time > G.s.nextMeet && !G.wave) { const strangers = E.npcs.filter(n => !n.home && !n.dead).length, c = E.roadPts.filter(q => { const d = OZ.dist(q[0], q[1], P.x, P.z); return d > 48 && d < 100 && !(W.placeAt(q[0], q[1], 14) || {}).safe && hidden(q[0], q[1], P, 45); }); if (strangers < 2 && c.length) { const q = OZ.pick(c), yaw = Math.atan2(P.x - q[0], P.z - q[1]), bad = G.s.time > 200 && (Math.random() < .5 || G.s.murders > 2); G.s.nextMeet = G.s.time + OZ.rand(130, 260); if (bad) { const a = new Npc({ x: q[0], z: q[1], yaw, role: 'bandit', roam: 1, look: 'bandit', name: 'Bandit', gun: Math.random() < .4 ? 'rifle' : 'pistol', hp: 85 }); E.npcs.push(a); if (G.s.day > 1 || Math.random() < .5) E.npcs.push(new Npc({ x: q[0] + 1.6, z: q[1] + 1.2, yaw, role: 'bandit', roam: 1, mate: a, look: 'bandit', name: 'Bandit', gun: 'pistol', hp: 80 })); } else E.npcs.push(new Npc({ x: q[0], z: q[1], yaw, role: 'wander', look: OZ.pick(['friend', 'guard', 'friend']), gun: Math.random() < .4 ? 'rifle' : 'pistol' })); } }
  // game
  const deer = E.animals.filter(a => !a.dead).length; if (deer < 4 && Math.random() < .2) { const a = Math.random() * PI2, q = OZ.rand(55, 110), x = P.x + Math.sin(a) * q, z = P.z + Math.cos(a) * q; if (Math.abs(x) < 540 && z > -540 && W.height(x, z) > 2 && !W.placeAt(x, z, 10) && hidden(x, z, P, 45)) { const k = Math.random() < .55 ? 'deer' : 'rabbit'; E.animals.push(new Animal(x, z, k)); } }
  // forget what is far away
  const far = (l, r, f) => { for (let i = l.length - 1; i >= 0; i--) { const e = l[i]; if (OZ.dist(e.x, e.z, P.x, P.z) > r + (e.home && e.home.r || 0)) { f(e); l.splice(i, 1); } } }; far(E.zeds, 135, e => freeVis(e.vis)); far(E.npcs, 190, e => freeVis(e.vis)); far(E.animals, 150, a => E.scene.remove(a.root));
};
E.update = (dt, P) => { E.populate(dt, P); const run = (l, f) => { for (let i = l.length - 1; i >= 0; i--) if (!l[i].update(dt, P)) { f(l[i]); l.splice(i, 1); } }; run(E.zeds, e => freeVis(e.vis)); run(E.npcs, e => freeVis(e.vis)); run(E.animals, a => E.scene.remove(a.root)); E.updateFx(dt); };
// ray against every living body; returns {e, t, head}
E.ray = (ox, oy, oz, dx, dy, dz, max) => { let best = null; for (const l of [E.zeds, E.npcs, E.animals]) for (const e of l) { if (e.dead) continue; const an = e instanceof Animal, hh = an ? (e.deer ? 1.68 : .24) : 1.62, cy = an ? (e.deer ? 1 : .15) : .85, sph = (px, py, pz, r) => { const ex = px - ox, ey = py - oy, ez = pz - oz, t = ex * dx + ey * dy + ez * dz; if (t < 0 || t > max) return null; const q = ex * ex + ey * ey + ez * ez - t * t; return q < r * r ? t - Math.sqrt(r * r - q) : null; }; const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), hf = an ? (e.deer ? .8 : .15) : .08; let t = sph(e.x + fx * hf, e.y + hh, e.z + fz * hf, an ? (e.deer ? .22 : .12) : .21), head = t !== null; if (!head) for (const [k, r] of an ? [[cy, e.deer ? .5 : .2]] : [[1.25, .33], [.85, .31], [.42, .28]]) { const s = sph(e.x, e.y + k, e.z, r); if (s !== null && (t === null || s < t)) t = s; } if (t !== null && (!best || t < best.t)) best = { e, t, head }; } return best; };
})();
