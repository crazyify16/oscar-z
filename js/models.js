// Oscar Z: loads the Meshy models and hands them to the world, the items and the characters.
// Anything that fails to load keeps its built-in stand-in, so the game always starts.
(function () {
const OZ = window.OZ, T = window.THREE;
OZ.models = {}; // id -> { geo, mat, dim, boxes, floor }
const PROPS = ['truck', 'lorry', 'bus', 'launcher', 'ruin', 'flats', 'barrier', 'pole', 'cliff', 'trawler', 'dinghy', 'sign', 'buoy', 'rocks', 'bed', 'bench', 'tray', 'wallshelf', 'crate', 'drum', 'radio', 'rifle', 'pistol', 'axe', 'knife', 'bat', 'rope', 'tin', 'valve', 'torch'];
// item id -> [model, offset so the origin sits at the grip, scale, turn about y, tint]
const ITEM = { rifle: ['rifle', [0, -.03, -.08]], pistol: ['pistol', [0, -.01, -.05]], axe: ['axe', [0, 0, 0]], knife: ['knife', [0, -.02, -.05]], bat: ['bat', [0, -.03, -.14]], nailbat: ['bat', [0, -.03, -.14], 1, 0, 0xd8b8a8], rope: ['rope', [0, 0, 0]], nails: ['tin', [0, 0, 0]], stash: ['crate', [0, 0, 0], .42], q_fuse: ['valve', [0, 0, 0]], q_coax: ['rope', [0, 0, 0], 1.15, 0, 0x6f7478], truck: ['truck', [0, 0, 0]] };
OZ.modelMesh = id => { const m = OZ.models[id]; if (!m) return null; const me = new T.Mesh(m.geo, m.mat); me.castShadow = true; return me; };

const load = (ld, u) => new Promise((ok, no) => ld.load(u, ok, undefined, () => no(new Error(u))));
// some viewers are not given .glb files: then the same model comes from a script copy
const model = (ld, n) => load(ld, 'assets/models/' + n + '.glb').catch(() => new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'js/model-' + n + '.js'; e.onerror = () => no(new Error(n)); e.onload = () => { const s = atob(window.OZ_GLB[n]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); delete window.OZ_GLB[n]; ld.parse(b.buffer, '', ok, no); }; document.head.append(e); }));
const lambert = m => new T.MeshLambertMaterial({ map: m.map, side: T.DoubleSide });
function flat(o) { // plain float geometry with the node transform baked in, ready for instancing
  const s = o.geometry, g = new T.BufferGeometry(), v = new T.Vector3(); o.updateWorldMatrix(true, false); const nm = new T.Matrix3().getNormalMatrix(o.matrixWorld);
  const p = s.attributes.position, n = s.attributes.normal, u = s.attributes.uv, P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3), U = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, i * 3); U[i * 2] = u.getX(i); U[i * 2 + 1] = u.getY(i); }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(s.index); g.computeBoundingSphere(); return g;
}
async function props(ld) {
  const gl = await model(ld, 'props');
  for (const id of PROPS) { let o = gl.scene.getObjectByName(id), me = null; if (!o) continue; o.traverse(c => { if (c.isMesh && !me) me = c; }); if (!me) continue; const mat = lambert(me.material), x = Object.keys(o.userData).length ? o.userData : me.userData; mat.map.anisotropy = 4; OZ.models[id] = { geo: flat(me), mat, dim: x.dim || [1, 1, 1], boxes: x.boxes || [], floor: x.floor || [] }; }
  for (const id in ITEM) { const [m, off, sc, ry, tint] = ITEM[id], q = OZ.models[m]; if (!q) continue; const me = new T.Mesh(q.geo, tint ? Object.assign(q.mat.clone(), { color: new T.Color(tint) }) : q.mat), g = new T.Group(); me.scale.setScalar(sc || 1); me.position.set(...off); me.rotation.y = ry || 0; me.castShadow = true; g.add(me); if (id === 'nailbat') { const n = new T.Mesh(OZ.mergeParts([0, 1, 2, 3, 4, 5].map(i => ['c', [.003, .003, .15, 4], [0, .036, -.32 - i * .035], [0, 0, i * 1.1], 0x8b9294])), OZ.itemMat); g.add(n); } OZ.assets.props[id] = g; }
}
const HU = 1.78;
async function chars(ld) {
  const tl = new T.TextureLoader(), [za, zb, man] = await Promise.all(['zA', 'zB', 'man'].map(n => model(ld, n))), skin = async n => { const t = await load(tl, 'assets/models/man_' + n + '.webp'); t.colorSpace = T.SRGBColorSpace; t.flipY = false; return new T.MeshLambertMaterial({ map: t }); };
  const pick = (gl, n) => gl.animations.find(a => a.name === n);
  for (const g of [za, zb, man]) g.scene.traverse(o => { if (o.isMesh) o.material = new T.MeshLambertMaterial({ map: o.material.map }); });
  const hips = g => { let h; g.scene.traverse(o => { if (o.isBone && /Hips$/.test(o.name)) h = o; }); return h.position.clone(); };
  // keep the body over its own feet: drop the travel from the hips, scale the height for another body
  const still = (clip, name, k, rest, keep) => { const c = clip.clone(); c.name = name; for (const t of c.tracks) if (/Hips\.position$/.test(t.name)) { const v = t.values = t.values.slice(), a = [v[0], v[2]]; for (let i = 0; i < v.length; i += 3) { const f = keep ? 0 : (i / 3) / Math.max(1, v.length / 3 - 1), n = v.length - 3; v[i] = rest.x + (v[i] - a[0] - (v[n] - a[0]) * f) * k; v[i + 1] *= k; v[i + 2] = rest.z + (v[i + 2] - a[1] - (v[n + 2] - a[1]) * f) * k; } } return c; };
  const hA = hips(za), hB = hips(zb), hM = hips(man), set = (rest, k) => ({ walk: still(pick(za, 'walk'), 'walk', k, rest), run: still(pick(za, 'run'), 'run', k, rest), attack: still(pick(za, 'attack'), 'attack', k, rest), dead: still(pick(za, 'dead'), 'dead', k, rest, true) });
  const C = OZ.assets.chars = {}, rz = { walk: 1, run: 3.6, attack: 2.4 };
  C.zA = { scene: za.scene, clips: set(hA, 1), rate: rz }; C.zB = { scene: zb.scene, clips: set(hB, hB.y / hA.y), rate: rz };
  const walk = still(pick(man, 'walk'), 'walk', 1, hM), sw = still(pick(man, 'shootwalk'), 'shootwalk', 1, hM), rest = {}; man.scene.traverse(o => { if (o.isBone) rest[o.name] = o.quaternion.clone(); });
  // sample a clip on the body: where is the right hand, and how does it sit?
  const mx = new T.AnimationMixer(man.scene), bones = {}; man.scene.traverse(o => { if (o.isBone) bones[o.name] = o; }); const hk = Object.keys(bones).find(n => /RightHand$/.test(n)), v = new T.Vector3();
  const at = (clip, t) => { mx.stopAllAction(); const a = mx.clipAction(clip); a.play(); mx.setTime(t); man.scene.updateMatrixWorld(true); bones[hk].getWorldPosition(v); return v; };
  const best = (clip, f) => { let b = 0, bs = -1e9; for (let i = 0; i < 40; i++) { const t = clip.duration * i / 40, q = f(at(clip, t)); if (q > bs) { bs = q; b = t; } } return b; };
  // standing poses: legs and hips at rest, arms taken from a moment of another clip, spine breathing
  const stand = (name, clip, t) => { at(clip, t); const tr = []; for (const n in bones) { const leg = /Leg|Foot|Toe|Hips|Head|Neck/.test(n), q = leg ? rest[n] : /Spine/.test(n) && name === 'idle' ? rest[n] : bones[n].quaternion.clone(), e = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), /Spine1$/.test(n) ? .035 : 0), q2 = q.clone().multiply(e); tr.push(new T.QuaternionKeyframeTrack(n + '.quaternion', [0, 1.7, 3.4], [...q.toArray(), ...q2.toArray(), ...q.toArray()])); if (/Hips$/.test(n)) tr.push(new T.VectorKeyframeTrack(n + '.position', [0, 3.4], [...hM.toArray(), ...hM.toArray()])); } return new T.AnimationClip(name, 3.4, tr); };
  const hR = hM.clone(), idle = stand('idle', walk, best(walk, p => -Math.abs(p.z) - Math.abs(p.y - .8) * .2)), aim = stand('aim', sw, best(sw, p => p.z + p.y * .6)); at(aim, 0); const hq = new T.Quaternion(); bones[hk].getWorldQuaternion(hq); hq.invert().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI));
  mx.stopAllAction(); for (const n in rest) bones[n].quaternion.copy(rest[n]); Object.values(bones).find(o => /Hips$/.test(o.name)).position.copy(hR); man.scene.updateMatrixWorld(true);
  const clips = { idle, aim, walk, run: still(pick(man, 'run'), 'run', 1, hM), shootwalk: sw, dead: still(pick(za, 'dead'), 'dead', hM.y / hA.y, hM, true) }, rate = { walk: 1.45, run: 3.8, shootwalk: 1.1 };
  const mats = {}; await Promise.all(['bandit', 'trader', 'guard'].map(async n => { try { mats[n] = await skin(n); } catch (e) { } }));
  for (const n of ['friend', 'bandit', 'trader', 'guard']) C[n] = { scene: man.scene, clips, rate, map: mats[n], grip: hq };
}
OZ.loadModels = async () => {
  const ld = new T.GLTFLoader(); if (/nomodels/.test(location.search)) return;
  const at = new Promise(ok => new T.TextureLoader().load('assets/img/atlas.webp', t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; OZ.itemMat.map = t; OZ.itemMat.needsUpdate = true; ok(); }, undefined, ok));
  const r = await Promise.allSettled([props(ld), chars(ld), at, OZ.loadHands(ld, model)]); for (const q of r) if (q.status === 'rejected') console.warn('Model fallback:', q.reason && q.reason.message); OZ.modelState = r.map(q => q.status);
};
})();
