// Oscar Z: first-person arms. A jointed hand (WebXR generic hand, MIT licence) in a fingerless glove, with a jacket sleeve that always runs to the elbow.
// Hand space: thumb side is -Z, palm faces -X, fingers point to -Y, the forearm leaves towards +Y. A held bar runs along Z through the origin.
(function () {
const OZ = window.OZ, T = window.THREE, D = Math.PI / 180;
const CH = { t: ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal'] }; ['index', 'middle', 'ring', 'pinky'].forEach((f, i) => { CH[i] = ['-proximal', '-intermediate', '-distal'].map(k => f + '-finger-phalanx' + k); });
// finger bends in degrees: [index, middle, ring, little] as [knuckle, middle joint, tip, spread]; thumb as three [bend, turn, roll]
const all = (a, b, c) => [[a, b, c, 0], [a + 2, b + 2, c, 0], [a + 5, b + 2, c, 0], [a + 8, b, c, 0]];
const POSE = OZ.POSES = {
  rest: { f: [[18, 28, 16, 0], [24, 34, 20, 0], [30, 38, 22, 0], [34, 40, 22, 0]], t: [[6, 0, 0], [10, 0, 0], [12, 0, 0]] },
  fist: { f: all(78, 100, 62), t: [[22, 26, 10], [38, 0, 0], [52, 0, 0]] },
  grip: { f: all(62, 88, 48), t: [[20, 20, 6], [34, 0, 0], [42, 0, 0]] },
  trig: { f: [[26, 46, 20, 0], [66, 84, 46, 0], [70, 84, 46, 0], [72, 84, 46, 0]], t: [[14, 14, 0], [18, 0, 0], [22, 0, 0]] },
  cup: { f: all(50, 62, 34), t: [[14, 10, 0], [20, 0, 0], [20, 0, 0]] },
  can: { f: [[30, 42, 24, 0], [34, 44, 26, 0], [38, 46, 26, 0], [42, 46, 26, 0]], t: [[4, -6, 0], [16, 0, 0], [22, 0, 0]] },
  loose: { f: all(48, 62, 34), t: [[14, 14, 0], [22, 0, 0], [24, 0, 0]] },
  wrap: { f: all(56, 74, 40), t: [[8, 2, 0], [10, 0, 0], [10, 0, 0]] },
  reach: { f: [[12, 16, 10, 3], [14, 18, 12, 0], [18, 22, 14, -3], [22, 24, 14, -7]], t: [[-4, -14, 0], [6, 0, 0], [8, 0, 0]] },
  palm: { f: [[20, 26, 16, 2], [22, 28, 18, 0], [26, 30, 18, -2], [30, 32, 18, -5]], t: [[0, -10, 0], [14, 0, 0], [16, 0, 0]] },
  pinch: { f: [[46, 50, 22, 0], [56, 62, 34, 0], [64, 76, 42, 0], [70, 80, 44, 0]], t: [[18, 16, 0], [18, 0, 0], [16, 0, 0]] }
};
const C = [.002, -.046, .016]; // where a held bar crosses the palm
let src = null, hmat = null, smat = null, sgeo = null;
OZ.loadHands = (ld, model) => model(ld, 'hand').then(async g => {
  const tl = new T.TextureLoader(), tx = (n, flip) => new Promise(ok => tl.load('assets/models/' + n + '.webp', t => { t.colorSpace = T.SRGBColorSpace; t.flipY = flip; t.anisotropy = 4; ok(t); }, undefined, () => ok(null)));
  const [h, s] = await Promise.all([tx('hand', false), tx('sleeve', false)]); g.scene.traverse(o => { if (o.isSkinnedMesh) src = o; });
  hmat = new T.MeshLambertMaterial(h ? { map: h } : { color: 0x4a3527 }); smat = new T.MeshLambertMaterial(s ? { map: s } : { color: 0x4f5638 }); if (s) s.wrapS = T.RepeatWrapping; sgeo = sleeve();
});
function sleeve() { // starts at the wrist, runs along +Z, folds pushed in and out of the cloth
  const P = [], U = [], I = [], A = 22, L = 26, len = .46;
  for (let j = 0; j <= L; j++) for (let i = 0; i <= A; i++) { const v = j / L, a = i / A * 6.28319, cuff = v < .1, k = Math.min(1, Math.max(0, (v - .1) * 9)), r = (cuff ? .0315 + .004 * Math.sin(v * 31) : .0375 + .026 * Math.pow(v, .8)) + k * (.0032 * Math.sin(v * 58 + 1.4 * Math.sin(a) + a) + .0024 * Math.sin(v * 31 - a * 2) + .0014 * Math.sin(a * 3 + v * 90)); P.push(Math.cos(a) * r * .9, Math.sin(a) * r * 1.06, v * len - .012 + Math.max(0, v - .8) * 1.1); U.push(i / A, v < .1 ? v * 1.3 : .13 + (v - .1) * .96); }
  for (let j = 0; j < L; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + 1, c = a + A + 1, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j <= L; j++) { const a = j * (A + 1), b = a + A, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z); n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } return g;
}
const e = new T.Euler(), q = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), m4 = new T.Matrix4(), up = new T.Vector3(0, 1, 0);
// one arm: .root goes into the held item's space, .sleeve into the view's space
OZ.makeArm = left => {
  if (!src) return null; const sk = src.skeleton, bones = {}, root = new T.Group(), body = new T.Group(), list = sk.bones.map((b, i) => { const n = new T.Bone(); n.name = b.name; sk.boneInverses[i].clone().invert().decompose(n.position, n.quaternion, n.scale); bones[b.name] = n; body.add(n); return n; });
  body.updateMatrixWorld(true); const wr = bones.wrist; for (const k in CH) { let p = wr; if (k !== 't') { p = bones[CH[k][0].replace('phalanx-proximal', 'metacarpal')]; wr.attach(p); } for (const n of CH[k]) { p.attach(bones[n]); p = bones[n]; } p.attach(bones[CH[k][2].replace('phalanx-distal', 'tip')]); }
  const mesh = new T.SkinnedMesh(src.geometry, hmat); mesh.frustumCulled = false; body.add(mesh); body.position.set(-C[0], -C[1], -C[2]); const flip = new T.Group(); flip.add(body); if (left) flip.scale.x = -1; root.add(flip); root.updateMatrixWorld(true); mesh.bind(new T.Skeleton(list, sk.boneInverses), new T.Matrix4());
  const slv = new T.Mesh(sgeo, smat); slv.frustumCulled = false; const J = {}; for (const k in CH) J[k] = CH[k].map(n => ({ b: bones[n], r: bones[n].quaternion.clone(), a: [0, 0, 0] }));
  const arm = { root, sleeve: slv, mesh, bones, left, wrist: wr };
  // ease the fingers towards a pose
  arm.pose = (name, k) => { const p = POSE[name]; for (const f in J) J[f].forEach((o, i) => { const w = f === 't' ? p.t[i] : [p.f[f][i], 0, i ? 0 : p.f[f][3]]; for (let n = 0; n < 3; n++) o.a[n] += (w[n] - o.a[n]) * k; e.set(-o.a[0] * D, o.a[1] * D, o.a[2] * D); o.b.quaternion.copy(o.r).multiply(q.setFromEuler(e)); }); };
  // lay the sleeve from the wrist to an elbow given in the view's own space
  arm.reach = (view, x, y, z) => { root.updateWorldMatrix(true, true); v1.set(.037, .064, .006); body.localToWorld(v1); view.worldToLocal(v1); v2.set(x, y, z); slv.position.copy(v1); m4.lookAt(v2, v1, up); slv.quaternion.setFromRotationMatrix(m4); };
  arm.pose('grip', 1); return arm;
};
OZ.sleeveTint = c => { if (smat) smat.color.setHex(c); };
})();
