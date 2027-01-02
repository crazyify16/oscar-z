// Oscar Z: what you see of yourself. Two arms with a shoulder, an elbow and a wrist each, and the thing they hold.
// Units are metres in front of the eye: +X right, +Y up, -Z ahead. Poses say where a hand is and which way the held thing points;
// the arm works out the rest, so a wrist never bends further than a real one.
(function () {
const OZ = window.OZ, T = window.THREE, P = OZ.player, I = OZ.ITEMS, clamp = OZ.clamp, lerp = OZ.lerp;
const vm = P.vm = new T.Group(), hold = new T.Group(), torch = new T.Group(), load = new T.Group(); vm.scale.setScalar(.3);
let R = null, L = null, tor = null, vmId = '', mesh = null, G0 = [0, 0, 0], kind = 'none';
const V = (x, y, z) => new T.Vector3(x, y, z), v0 = V(), v1 = V(), v2 = V(), X = V(), Y = V(), Z = V(), M = new T.Matrix4(), q0 = new T.Quaternion(), q1 = new T.Quaternion();
const ease = t => t * t * (3 - 2 * t), out = t => 1 - (1 - t) * (1 - t);
P.initView = cam => {
  cam.add(vm); vm.add(hold, load); P.viewCam = cam; if (OZ.makeArm) { R = OZ.makeArm(false); L = OZ.makeArm(true); } if (R) for (const a of [R, L]) { a.at = V(0, -.6, -.3); a.q = new T.Quaternion(); vm.add(a.root, a.sleeve); }
  tor = OZ.modelMesh('torch'); if (tor) { tor.position.set(0, -.031, -.05); torch.add(tor); vm.add(torch); } tidy(vm);
};
const tidy = o => o.traverse(c => { c.frustumCulled = false; c.castShadow = false; });
P.dressView = () => { vmId = ''; };
// middle of the handle where the fist goes: looks at the part of the model between two slices along an axis
function gripAt(m0, ax, lo, hi) { const mn = [9, 9, 9], mx = [-9, -9, -9]; m0.updateMatrixWorld(true); const inv = m0.matrixWorld.clone().invert(), m = new T.Matrix4(); m0.traverse(o => { if (!o.isMesh) return; m.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v0.fromBufferAttribute(p, i).applyMatrix4(m); const c = [v0.x, v0.y, v0.z]; if (c[ax] < lo || c[ax] > hi) continue; for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], c[k]); mx[k] = Math.max(mx[k], c[k]); } } }); return mn[0] > 8 ? [0, 0, 0] : mn.map((v, k) => (v + mx[k]) / 2); }

// ---------- the arm ----------
const UP = .3, FORE = .3, WR = V(.034, .07, .004); // upper arm, forearm, and the wrist seen from the middle of the palm
function elbow(side, w, o, low) { // where the elbow goes for a wrist at w: always low and a little out
  const lw = low ? 1 : clamp((Math.hypot(w.x - side * .2, w.y + .2, w.z - .2) - .5) / .14, 0, 1); v1.set(side * .2, lerp(-.2, -.27, lw), lerp(.2, .12, lw)); v2.copy(w).sub(v1); let d = v2.length(); const m = (UP + FORE) * .995; v2.multiplyScalar(1 / d); d = Math.min(d, m); const a = (UP * UP - FORE * FORE + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UP * UP - a * a));
  o.set(side * lerp(.85, .4, lw), lerp(-.8, -1, lw), .2); o.addScaledVector(v2, -o.dot(v2)).normalize().multiplyScalar(h).addScaledVector(v2, a).add(v1); return o;
}
const E = V(), W = V(), F = V(), B = V();
// put a hand on a bar: pos is the middle of the palm, b the way the thumb side points. lean: how far the bar may lie across the palm
function onBar(A, pos, b, lean) {
  const s = A.left ? -1 : 1; B.copy(b).normalize(); W.copy(pos); W.z += .07;
  for (let i = 0; i < 3; i++) {
    elbow(s, W, E, A.low); F.copy(E).sub(W).normalize(); const k = F.dot(B), t = clamp(Math.asin(clamp(k, -1, 1)) * .8, -(lean || .62), .3); Y.copy(F); Y.y += A.up === undefined ? .45 : A.up; Y.addScaledVector(B, -B.dot(Y)).normalize();
    const c = Math.cos(t), n = Math.sin(t); Z.copy(B).multiplyScalar(-c).addScaledVector(Y, n); Y.multiplyScalar(c).addScaledVector(B, n); X.crossVectors(Y, Z); W.copy(pos).addScaledVector(X, WR.x * s).addScaledVector(Y, WR.y).addScaledVector(Z, WR.z);
  }
  M.makeBasis(X, Y, Z); q0.setFromRotationMatrix(M);
}
// an open hand: d the way the fingers point, n the way the palm faces
function open(A, pos, d, n) { const s = A.left ? -1 : 1; Y.copy(d).normalize().negate(); X.copy(n).addScaledVector(Y, -n.dot(Y)).normalize().multiplyScalar(-s); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z); q0.setFromRotationMatrix(M); W.copy(pos); }
function place(A, pos, k, kx, off) { // ease the hand there, then run the sleeve from the wrist to its elbow
  A.at.lerp(pos, k); A.q.slerp(q0, k); A.root.position.copy(A.at).add(off); A.root.quaternion.copy(A.q); A.root.updateMatrixWorld(true); const s = A.left ? -1 : 1; W.set(WR.x * s, WR.y, WR.z).applyQuaternion(A.q).add(A.root.position); elbow(s, W, E, A.low); A.reach(vm, E.x, E.y, E.z);
}

// ---------- how each thing is held ----------
const KIND = { axe: 'two', saxe: 'two', bat: 'two', nailbat: 'two', crowbar: 'one', spear: 'pole', knife: 'blade', sknife: 'blade', pistol: 'pistol', rifle: 'rifle', rod: 'rod' };
const HOLD = { axe: [.06, .16], saxe: [.05, .14], bat: [.05, .12], nailbat: [.05, .12], crowbar: [.14, .26], spear: [.06, .22], knife: [.02, .1], sknife: [.01, .05], rod: [.2, .4] }, SECOND = { axe: -.2, saxe: -.16, bat: -.115, nailbat: -.115, spear: .36 };
// key poses: [moment, x, y, z, the way it points (3), the way its top faces (3)]
const REST = {
  two: [.095, -.11, -.44, .5, .66, -.56, 0, .6, .7], one: [.15, -.15, -.4, -.06, .84, -.54, 0, .5, .86], pole: [.13, -.17, -.3, -.2, .2, -.96, 0, 1, .2], blade: [.15, -.145, -.41, -.2, .74, -.66, 0, .66, .74],
  rod: [.15, -.15, -.4, -.12, .55, -.83, 0, .83, .55], rifle: [.105, -.155, -.33, -.1, .045, -1, .12, 1, 0], pistol: [.1, -.15, -.43, -.06, .03, -1, .05, 1, 0], item: [.15, -.145, -.4, -.25, 0, -1, -.06, 1, .12]
};
const SWING = {
  two: [[[.27, .19, -.03, -.3, .5, .78, .42, .3, -.4, .8], [.43, .03, -.1, -.5, -.06, .22, -1, -.55, .8, .2], [.58, -.11, -.19, -.42, -.86, -.34, -.45, -.3, .9, .1]],
    [[.29, .07, .03, -.27, .12, .8, .62, 0, -.6, .8], [.43, .02, -.09, -.5, -.02, .3, -1, 0, 1, .3], [.58, -.02, -.21, -.46, -.1, -.68, -.74, 0, .74, -.68]]],
  one: [[[.27, .26, -.03, -.3, .45, .8, .4, .3, -.4, .8], [.43, .04, -.1, -.55, -.1, .2, -1, -.5, .8, .2], [.58, -.14, -.2, -.44, -.86, -.25, -.48, -.3, .9, .1]],
    [[.29, -.08, -.05, -.36, -.72, .6, .1, .3, .3, .8], [.43, .06, -.1, -.55, .05, .2, -1, .5, .8, .2], [.58, .25, -.19, -.42, .84, -.12, -.5, .3, .9, .1]]],
  blade: [[[.25, .25, -.09, -.33, .55, .55, -.5, 0, .7, .6], [.43, .04, -.1, -.58, -.25, .12, -1, -.5, .85, 0], [.58, -.13, -.16, -.45, -.9, -.06, -.4, -.3, .95, 0]],
    [[.27, .17, -.15, -.24, -.1, .14, -1, 0, 1, .1], [.43, .03, -.095, -.68, -.05, .07, -1, .3, .95, 0], [.56, .04, -.1, -.62, -.06, .06, -1, .3, .95, 0]]],
  pole: [[[.27, .15, -.13, -.16, -.13, .08, -1, 0, 1, .1], [.43, .05, -.11, -.62, -.05, .04, -1, 0, 1, 0], [.56, .06, -.115, -.56, -.06, .03, -1, 0, 1, 0]]]
};
SWING.rod = SWING.one; const RUN = { two: [.09, -.17, -.33, -.66, .73, -.18, .4, .2, .9], pole: [.14, -.17, -.3, -.5, .6, -.6, 0, .7, .6], rifle: [.11, -.18, -.33, -.72, .5, -.5, .3, .85, .2], one: [.17, -.2, -.36, -.1, .9, -.25, 0, .3, .9], blade: [.17, -.19, -.36, -.2, .6, -.7, 0, .7, .6], pistol: [.13, -.17, -.34, -.35, .6, -.7, .1, .7, .6] };
const aim = (d, u, q) => { Z.copy(d).normalize().negate(); Y.copy(u).addScaledVector(Z, -u.dot(Z)).normalize(); X.crossVectors(Y, Z); return q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); };
const pos = V(), rot = new T.Quaternion(), keyP = V(), keyQ = new T.Quaternion(), D = V(), U = V(), off = V(), tp = V(), tq = new T.Quaternion();
const key = (k, i, p, q) => { p.set(k[i], k[i + 1], k[i + 2]); D.set(k[i + 3], k[i + 4], k[i + 5]); U.set(k[i + 6], k[i + 7], k[i + 8]); aim(D, U, q); };
// a swing: wind up, a fast strike, the weight carrying on past the target, then back
function swung(S, K, rest, t) {
  const a = [0, ...rest], e = [1, ...rest], k = [a, ...K, e]; let i = 0; while (i < 3 && t > k[i + 1][0]) i++; const f = clamp((t - k[i][0]) / (k[i + 1][0] - k[i][0]), 0, 1), g = i === 0 ? ease(f) : i === 1 ? f * f * (1.6 - .6 * f) : i === 2 ? out(f) : ease(f);
  key(k[i], 1, tp, tq); key(k[i + 1], 1, keyP, keyQ); tp.lerp(keyP, g); tq.slerp(keyQ, g); if (i === 1) tp.z -= Math.sin(f * 3.14) * .05;
}
const TINT = { jacket: 0xd8b090, raincoat: 0xffd860, parka: 0x9fb4d6 };
let lyaw = 0, lpit = 0, sx = 0, sy = 0, vt = 0, fightT = 0, side = 1, dip = 0, dipV = 0, wasAir = 0, fall = 0, last = null, K = null, grab = 0, walk = 0, big = 0;
const hands = { R: 'rest', L: 'rest' }, a3 = V(), b3 = V(), n3 = V();
P.reachOut = () => { grab = 1; };
P.updateView = dt => {
  const it = P.held(), id = P.carry ? 'carry' : it ? it.id : 'none', d = it && !P.carry ? I[it.id] : null, S = P.swing, sk = S ? Math.min(1, S.t / S.dur) : 0, busy = P.busy; vt += dt;
  if (id !== vmId) { // swap what is held, from below
    vmId = id; if (mesh) hold.remove(mesh); mesh = null; G0 = [0, 0, 0]; kind = it && !P.carry ? KIND[it.id] || 'item' : id; P.raise = 0; big = 0;
    if (it && !P.carry) { mesh = OZ.itemMesh(it.id); const gun = kind === 'pistol' || kind === 'rifle'; if (gun) G0 = kind === 'pistol' ? gripAt(mesh, 1, -.02, .05) : gripAt(mesh, 2, .1, .16); else if (HOLD[it.id]) G0 = gripAt(mesh, 2, ...HOLD[it.id]); else { const tall = /soda|bottle|beans|peaches|matches|clean|dirty/.test(it.id); big = tall ? 0 : 1; mesh.scale.setScalar(/pack|jacket|coat|parka|vest|log|hide|stash|bedroll|spikes|campfire|stick/.test(it.id) ? .36 : /stone|rag/.test(it.id) ? .55 : .85); G0 = gripAt(mesh, 1, -9, 9); }
      const w = new T.Group(); w.add(mesh); if (/axe$/.test(it.id)) w.rotation.z = 1.57; if (!gun) mesh.position.set(-G0[0], -G0[1], -G0[2]); mesh = w; tidy(mesh); hold.add(mesh); }
  }
  if (P.gear.body !== P._slv) { P._slv = P.gear.body; if (OZ.sleeveTint) OZ.sleeveTint(P.gear.body && TINT[P.gear.body.id] || 0xffffff); }
  vm.visible = !P.placing && !P.dead && !(OZ.book && OZ.book.open); load.visible = !!P.carry; if (!vm.visible || !R) { torch.visible = false; return; }
  const gun = kind === 'pistol' || kind === 'rifle', ak = ease(P.aim), lit = !!(tor && P.lightOn && !gun && !P.carry), asp = P.viewCam ? P.viewCam.aspect : 2, kx = clamp(asp / 1.5, .55, 1), mv = Math.min(1, P.speed / 3.3);
  const go = (n, to, s) => P[n] = lerp(P[n] || 0, to, Math.min(1, dt * s)); P.raise = Math.min(1, (P.raise || 0) + dt * 3.6); go('runK', P.sprinting && !S ? 1 : 0, 8); go('kick', 0, 9); go('relK', P.reload ? 1 : 0, 8); go('busyK', busy ? 1 : 0, 8); walk = lerp(walk, P.air ? 0 : mv, Math.min(1, dt * 7)); grab = Math.max(0, grab - dt * 2.6);
  const RK = ease(P.runK), calm = 1 - ak * .88, bk = ease(P.busyK), draw = (1 - out(P.raise)) * .34;
  // weight: the arms trail the view, sink when you land, and rock from side to side with each step
  sx = lerp(sx, clamp(OZ.angDiff(lyaw, P.yaw) / Math.max(dt, .005) * .01, -.05, .05), Math.min(1, dt * 8)); sy = lerp(sy, clamp((P.pitch - lpit) / Math.max(dt, .005) * .009, -.04, .04), Math.min(1, dt * 8)); lyaw = P.yaw; lpit = P.pitch;
  if (P.air) fall = P.vy; if (wasAir && !P.air) dipV -= clamp(-fall * .09, .15, .9); wasAir = P.air; dipV += (-dip * 130 - dipV * 15) * dt; dip += dipV * dt; const ph = P.bob, sw = Math.sin(ph), up = Math.cos(ph * 2);
  off.set((sw * .011 * walk * (1 + RK * .7) + sx) * calm, (up * .0065 * walk * (1 + RK * 1.2) + Math.sin(vt * 1.45) * .0028 - sy) * calm + clamp(dip, -.07, .03) - draw + (P.air ? .012 : 0), 0);
  vm.rotation.set(-draw * .9 + dip * .8, 0, (sw * .012 * walk * (1 + RK) - sx * .9) * calm); vm.position.set(0, 0, 0);
  // where the held thing is
  const rest = REST[kind] || REST.item, eat = busy && /^(Eating|Drinking)/.test(busy.label), drink = eat && busy.label[0] === 'D', bt = busy ? busy.t / busy.dur : 0; let snap = Math.min(1, dt * 15), showL = false, showR = true; hands.R = 'grip'; hands.L = 'rest';
  key(rest, 0, tp, tq); if (RUN[kind] && RK > .01) { key(RUN[kind], 0, keyP, keyQ); if (kind === 'one' || kind === 'blade' || kind === 'pistol') { keyP.z -= sw * .07; keyP.y += sw * .035; } else { keyP.x += sw * .012; keyP.y += up * .01; } tp.lerp(keyP, RK); tq.slerp(keyQ, RK); }
  if (S) { if (S !== last) { last = S; side = -side; const k = SWING[kind]; K = k && k[S.n = (side < 0 ? 0 : k.length - 1)]; } if (K && SWING[kind]) { swung(S, K, rest, sk); snap = Math.min(1, dt * 34); } } else last = null;
  if (kind === 'rifle') { key([0, -.153, -.46, 0, 0, -1, 0, 1, 0], 0, keyP, keyQ); v0.set(...G0); keyP.add(v0); tp.lerp(keyP, ak); tq.slerp(keyQ, ak); } else if (kind === 'pistol') { key([0, -.148, -.44, 0, 0, -1, 0, 1, 0], 0, keyP, keyQ); v0.set(...G0); keyP.add(v0); tp.lerp(keyP, ak); tq.slerp(keyQ, ak); }
  if (gun) { const r = ease(P.relK); q1.setFromEuler(new T.Euler(P.kick * .16 + r * (kind === 'rifle' ? .32 : .42), 0, r * (kind === 'rifle' ? -.5 : .5))); tq.multiply(q1); tp.z += P.kick * .07; tp.y += r * .035; tp.x -= r * .03; }
  if (kind === 'item') { if (!big) hands.R = 'can'; else hands.R = 'palm'; if (eat) { const k = ease(Math.min(1, bt * 4) * Math.min(1, (1 - bt) * 5)), sip = Math.sin(busy.t * (drink ? 3 : 9)); key(drink ? [.03, -.085 + sip * .004, -.3, 0, .8 - sip * .05, -.6, 0, .6, .8] : [.06, -.125 + Math.max(0, sip) * .016, -.3, -.2, -.3, -.9, 0, .9, .35], 0, keyP, keyQ); tp.lerp(keyP, k); tq.slerp(keyQ, k); } }
  tp.x *= gun ? lerp(kx, 1, ak) : kx; pos.lerp(tp, gun && ak > .01 || S ? Math.max(snap, .6) : snap); rot.slerp(tq, gun && ak > .01 || S ? Math.max(snap, .6) : snap);
  const has = !!mesh && !(busy && !eat && !gun); hold.visible = has && !P.carry; hold.quaternion.copy(rot); if (gun) { v0.set(...G0).applyQuaternion(rot); hold.position.copy(pos).sub(v0); } else hold.position.copy(pos); hold.position.add(off);
  // ---------- right hand ----------
  const k1 = S || gun ? 1 : Math.min(1, dt * 20), dir = a3.set(0, 0, -1).applyQuaternion(rot), top = b3.set(0, 1, 0).applyQuaternion(rot); if (!S) fightT -= dt; else if (kind === 'none') fightT = 4; P.guard = lerp(P.guard || 0, fightT > 0 && !busy ? 1 : 0, Math.min(1, dt * 7)); const gd = P.guard;
  R.low = kind === 'none'; L.low = kind === 'none' || kind === 'rifle' || kind === 'pole'; R.up = L.up = undefined; const fist = (A, s, hit) => { A.low = 1; A.up = .1; // bare hands: loose at your sides, swinging as you run, up in front of you in a fight
    const pump = Math.sin(ph) * s; v0.set(s * lerp(.2, .13, gd) * kx, lerp(-.205, -.145, gd), lerp(-.38, -.42, gd) - (s < 0 ? .03 * gd : 0)); v0.z -= pump * (.035 * walk + .1 * RK) * (1 - gd); v0.y += (pump * (.012 * walk + .05 * RK) + RK * .035) * (1 - gd); v0.x -= s * RK * .05;
    n3.set(-s * lerp(.8, .5, gd), lerp(.42, .85, gd), lerp(-.5, -.1, gd)); if (hit > 0) { v0.lerp(v2.set(s * .012, -.075, -.7), hit); n3.lerp(v2.set(-s * .9, .42, -.1), hit); } onBar(A, v0, n3, .3);
  };
  const punch = S && kind === 'none' ? (sk < .2 ? -ease(sk / .2) * .16 : sk < .42 ? Math.pow((sk - .2) / .22, 1.7) * 1.16 - .16 : 1 - ease((sk - .42) / .58)) : 0;
  if (kind === 'none') { fist(R, 1, side > 0 ? punch : 0); hands.R = gd > .3 || S ? 'fist' : RK > .4 ? 'loose' : 'rest'; if (punch < 0 && side > 0) v0.z += -punch * .3; place(R, v0, S ? .75 : Math.min(1, dt * 14), kx, off); }
  else if (P.carry) { open(R, v0.set(.2 * kx, -.02, -.33), v1.set(-.25, .55, -.8), n3.set(.1, .75, .5)); hands.R = 'cup'; place(R, v0, k1, kx, off); }
  else if (kind === 'item' && big && !eat) { v0.copy(pos); v0.y -= .03; onBar(R, v0, n3.set(-.55, .2, -.8), .4); open(R, v0, v1.set(-.5, .12, -.86), n3.set(-.12, 1, .18)); place(R, v0, k1, kx, off); }
  else if (gun) { v0.copy(pos); if (kind === 'pistol') { v0.addScaledVector(top, -.004); onBar(R, v0, n3.copy(top).addScaledVector(dir, .12), .2); } else { v0.addScaledVector(top, -.018); onBar(R, v0, n3.copy(dir).multiplyScalar(.62).addScaledVector(top, .78), .2); } hands.R = 'trig'; place(R, v0, 1, kx, off); }
  else { const lean = kind === 'item' ? .35 : kind === 'pole' ? .75 : .62; onBar(R, pos, kind === 'item' ? top : dir, lean); place(R, pos, k1, kx, off); }
  // ---------- left hand ----------
  const sec = SECOND[id];
  if (lit) { v0.set(-.16 * kx, -.13, -.42); v0.y += up * .004 * walk; onBar(L, v0, n3.set(.06, .04, -1), .75); showL = true; hands.L = 'grip'; place(L, v0, Math.min(1, dt * 12), kx, off); torch.position.copy(L.root.position); torch.quaternion.setFromUnitVectors(v1.set(0, 0, -1), n3.normalize()); }
  else if (gun) { const r = P.reload ? Math.min(1, 1 - P.reload.t / d.reload) : 0, out2 = P.reload ? Math.sin(clamp((r - .08) / .84, 0, 1) * Math.PI) : 0; showL = true;
    if (kind === 'pistol') { v0.copy(pos).addScaledVector(top, -.018).addScaledVector(dir, .012); v0.x -= .012; onBar(L, v0, n3.copy(top).addScaledVector(dir, .3), .25); hands.L = 'wrap'; } else { v0.copy(pos).addScaledVector(dir, .3).addScaledVector(top, .012); onBar(L, v0, dir, .5); hands.L = 'can'; }
    if (out2 > 0) { const mag = kind === 'pistol' ? .02 : .1; n3.set(-.13, -.36, -.3); v1.copy(pos).addScaledVector(dir, mag).addScaledVector(top, -.06); const g = r < .5 ? ease(clamp(r / .32, 0, 1)) : ease(clamp((.94 - r) / .2, 0, 1)); v0.lerp(r < .32 || r > .62 ? n3.lerp(v1, r > .62 ? ease(clamp((r - .62) / .14, 0, 1)) : 0) : n3, g); hands.L = 'pinch'; } place(L, v0, P.reload ? Math.min(1, dt * 18) : 1, kx, off); }
  else if (sec && !busy) { showL = true; hands.L = 'grip'; v0.copy(pos).addScaledVector(dir, sec); onBar(L, v0, dir, .75); place(L, v0, S ? 1 : Math.min(1, dt * 22), kx, off); }
  else if (kind === 'none') { fist(L, -1, side < 0 ? punch : 0); showL = true; hands.L = gd > .3 || S ? 'fist' : RK > .4 ? 'loose' : 'rest'; place(L, v0, S ? .75 : Math.min(1, dt * 14), kx, off); }
  else if (S) { hands.L = 'loose'; v0.set(-.2 * kx, -.2, -.38); onBar(L, v0, n3.set(.4, .8, -.4), .3); showL = true; place(L, v0, Math.min(1, dt * 12), kx, off); }
  else if (RK > .05 && (kind === 'one' || kind === 'blade' || kind === 'item')) { fist(L, -1, 0); showL = true; hands.L = 'loose'; place(L, v0, Math.min(1, dt * 12), kx, off); }
  else if (busy && !eat) showL = true;
  if (bk > .02 && busy && !eat && !gun) { // making and mending: both hands at work on something in front of you
    const w = Math.sin(vt * 8.5), c = Math.cos(vt * 8.5), fix = /Build|Add|Nail|Fix|Put/.test(busy.label); v0.set(.075 * kx + (fix ? 0 : w * .016), -.13 + (fix ? Math.abs(w) * .05 : c * .012), -.44); onBar(R, v0, n3.set(-.55, .7, -.45), .5); hands.R = fix ? 'fist' : 'pinch'; place(R, v0, Math.min(1, dt * 14), kx, off);
    v0.set(-.075 * kx - (fix ? 0 : w * .014), -.145 - (fix ? 0 : c * .012), -.45); onBar(L, v0, n3.set(.62, .55, -.55), .5); hands.L = 'pinch'; place(L, v0, Math.min(1, dt * 14), kx, off); showL = true;
  } else if (grab > 0 && !gun && !S) { // reach out for whatever you just took
    const g = Math.sin(Math.min(1, (1 - grab) * 1.05) * Math.PI), A = kind === 'none' ? R : L, s = A === R ? 1 : -1; if (!sec || 1) { v0.set(s * lerp(.2, .035, g), lerp(-.34, -.16, g), lerp(-.3, -.6, g)); onBar(A, v0, n3.set(-s * .75, .6, -.2), .3); hands[A === R ? 'R' : 'L'] = grab > .52 ? 'reach' : 'fist'; if (A === L) showL = true; place(A, v0, Math.min(1, dt * 20), kx, off); }
  } else if (!showL) { v0.set(-.24 * kx, -.5, -.3); onBar(L, v0, n3.set(.3, .8, -.5), .3); place(L, v0, Math.min(1, dt * 8), kx, off); }
  L.root.visible = L.sleeve.visible = showL || L.at.y > -.44; torch.visible = lit; const pk = Math.min(1, dt * (S ? 26 : 15)); R.pose(hands.R, pk); L.pose(hands.L, pk);
};
// logs on the shoulder
P.showLoad = n => { while (load.children.length) load.remove(load.children[0]); for (let i = 0; i < n; i++) { const m = new T.Mesh(OZ.build ? OZ.build.logGeo() : new T.CylinderGeometry(.1, .1, 2, 8).rotateX(1.57), OZ.build ? OZ.build.mat : OZ.itemMat); m.scale.set(.74, .74, .9); m.position.set(.3 + (i % 2) * .115 - (i > 1 ? .055 : 0), .06 + (i > 1 ? .1 : 0), -.1); m.rotation.set(.06, -.1, i * 2); load.add(m); } tidy(load); };
})();
