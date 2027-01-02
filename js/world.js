// Oscar Z: terrain, buildings, trees, water, collisions, raycasts
(function () {
const OZ = window.OZ, T = window.THREE, HALF = 600, N = 200, CS = 6, NV = N + 1;
const clamp = OZ.clamp, smooth = OZ.smooth, lerp = OZ.lerp;
const W = OZ.world = { HALF, loot: [], doors: [], buildings: [], beds: [], wells: [], trees: [], trucks: [], posts: {}, chunks: [] };

// ---------- noise ----------
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
OZ.hash2 = hash;
const noise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
OZ.noise2 = noise;

// ---------- places ----------
W.places = [
  { id: 'pier', name: 'South Landing', x: 0, z: 366, r: 26, h: 2.4, zeds: 2 },
  { id: 'town', name: 'Stillwater', x: 90, z: 160, r: 78, zeds: 11 },
  { id: 'mill', name: 'Harlan\'s Mill', x: -300, z: 95, r: 48, zeds: 8 },
  { id: 'gas', name: 'Route 9 Fuel', x: 335, z: 200, r: 34, zeds: 6 },
  { id: 'farm', name: 'Orchard Farm', x: -250, z: -170, r: 48, zeds: 6 },
  { id: 'check', name: 'Checkpoint Kilo', x: 310, z: -200, r: 46, zeds: 10 },
  { id: 'cabins', name: 'Hunters\' Cabins', x: -15, z: -265, r: 34, zeds: 3 },
  { id: 'mast', name: 'Ridge Mast', x: 90, z: -470, r: 32, zeds: 4 },
  { id: 'haven', name: 'Haven', x: -150, z: 290, r: 36, zeds: 0, safe: 1 },
  { id: 'quarry', name: 'Crow\'s Quarry', x: 430, z: 10, r: 42, zeds: 0, bandits: 5 },
  { id: 'flats', name: 'Block Fourteen', x: -70, z: 30, r: 30, zeds: 8 },
  { id: 'burnt', name: 'Burnt Farm', x: 200, z: -60, r: 16, zeds: 3 },
  { id: 'croft', name: 'Old Croft', x: -430, z: -40, r: 16, zeds: 3 },
  { id: 'chapel', name: 'Lakeside Ruin', x: -400, z: 250, r: 16, zeds: 2 }
];
W.place = id => W.places.find(p => p.id === id);
const P = id => { const p = W.place(id); return [p.x, p.z]; };
const ROADS = [
  [P('pier'), [10, 310], [60, 250], [90, 200], P('town')],
  [[90, 230], [10, 262], [-70, 285], P('haven')],
  [P('town'), [20, 128], [-80, 140], [-190, 112], P('mill')],
  [P('town'), [170, 168], [250, 196], P('gas')],
  [P('gas'), [392, 140], [420, 70], P('quarry')],
  [P('gas'), [330, 100], [345, 0], [322, -110], P('check')],
  [P('mill'), [-310, 0], [-272, -90], P('farm')],
  [P('town'), [80, 60], [30, -60], [10, -170], P('cabins')],
  [P('cabins'), [-120, -240], P('farm')],
  [P('cabins'), [40, -340], [60, -420], P('mast')],
  [P('check'), [220, -250], [100, -290], P('cabins')],
  [P('haven'), [-230, 230], [-285, 160], P('mill')],
  [[-80, 140], [-88, 92], P('flats')]
];
W.roads = ROADS;

// ---------- height field ----------
const H = new Float32Array(NV * NV), road = new Float32Array(NV * NV * 4); // road: distance on a 3 m grid
const RN = N * 2 + 1; W.roadD = new Float32Array(RN * RN).fill(99);
function segD(px, pz, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); }
function rawH(x, z) {
  const t = (HALF - z) / 1200, b = -9 + t * 62, a = clamp((b + 3) / 26, .1, 1);
  let h = b + a * ((noise(x / 170 + 9, z / 170 + 4) - .5) * 34 + (noise(x / 58 + 30, z / 58) - .5) * 9 + (noise(x / 19, z / 19 + 50) - .5) * 1.6);
  const e = Math.max(Math.abs(x) - 505, -z - 520, 0) / 95; h += e * e * 42;
  return h;
}
function buildHeights() {
  for (const p of W.places) if (p.h === undefined) p.h = Math.max(2.5, rawH(p.x, p.z));
  for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) {
    const a = r[i], b = r[i + 1], x0 = Math.floor((Math.min(a[0], b[0]) - 14 + HALF) / 3), x1 = Math.ceil((Math.max(a[0], b[0]) + 14 + HALF) / 3), z0 = Math.floor((Math.min(a[1], b[1]) - 14 + HALF) / 3), z1 = Math.ceil((Math.max(a[1], b[1]) + 14 + HALF) / 3);
    for (let j = Math.max(0, z0); j <= Math.min(RN - 1, z1); j++) for (let i2 = Math.max(0, x0); i2 <= Math.min(RN - 1, x1); i2++) { const d = segD(i2 * 3 - HALF, j * 3 - HALF, a, b), k = j * RN + i2; if (d < W.roadD[k]) W.roadD[k] = d; }
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) {
    const x = i * CS - HALF, z = j * CS - HALF; let h = rawH(x, z);
    for (const p of W.places) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r * 1.75 + 6) h = lerp(p.h, h, smooth(p.r + 4, p.r * 1.75 + 6, d)); }
    H[j * NV + i] = h;
  }
  // quarry: raised rim, open to the west where the road comes in
  const q = W.place('quarry');
  for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) { const x = i * CS - HALF - q.x, z = j * CS - HALF - q.z, d = Math.hypot(x, z); if (d > 40 && d < 78) { const rd = W.roadD[j * 2 * RN + i * 2]; H[j * NV + i] += smooth(42, 56, d) * smooth(78, 60, d) * 13 * smooth(7, 22, rd); } }
  // ease the ground flat across each road
  const s = H.slice();
  for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) { const rd = W.roadD[j * 2 * RN + i * 2]; if (rd < 9) { let a = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) a += s[(j + v) * NV + i + u]; H[j * NV + i] = lerp(a / 9, s[j * NV + i], smooth(3, 9, rd)); } }
}
W.height = (x, z) => {
  const gx = clamp((x + HALF) / CS, 0, N - .001), gz = clamp((z + HALF) / CS, 0, N - .001), i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, k = j * NV + i;
  const a = H[k], b = H[k + 1], c = H[k + NV], d = H[k + NV + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
};
W.slope = (x, z) => { const a = W.height(x + 2, z) - W.height(x - 2, z), b = W.height(x, z + 2) - W.height(x, z - 2); return Math.hypot(a, b) / 4; };
W.roadAt = (x, z) => { const gx = clamp((x + HALF) / 3, 0, RN - 1.001), gz = clamp((z + HALF) / 3, 0, RN - 1.001), i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, k = j * RN + i, D = W.roadD; return (D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + RN] * (1 - u) + D[k + RN + 1] * u) * v; };
W.placeAt = (x, z, pad) => { for (const p of W.places) if (OZ.dist(x, z, p.x, p.z) < p.r + (pad || 0)) return p; return null; };

// ---------- stacked texture: all small surfaces in one, so that a block of town is one draw ----------
function stackTextures(tex, names) {
  const N = 256, n = names.length + 9, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(N * N * 4 * n); W.layers = { tone: { plain: 1, front: 1.3 } }; let at = 0;
  const put = draw => { g.setTransform(1, 0, 0, -1, 0, N); draw(); data.set(g.getImageData(0, 0, N, N).data, N * N * 4 * at++); };
  for (const k of names) { W.layers[k] = at; W.layers.tone[k] = 1.25; put(() => g.drawImage(tex[k].image, 0, 0, N, N)); } W.layers.plain = at; put(() => { g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); }); W.layers.front = at; for (let i = 0; i < 8; i++) put(() => g.drawImage(tex.fronts.image, i % 4 * 256, (i >> 2) * 256, 256, 256, 0, 0, N, N));
  const t = new T.DataArrayTexture(data, N, N, n); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  const m = new T.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = s => { s.uniforms.stackT = { value: t }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float layer; varying vec2 vSt; flat varying float vLay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSt = uv; vLay = layer;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray stackT; varying vec2 vSt; flat varying float vLay;').replace('#include <map_fragment>', 'diffuseColor *= texture(stackT, vec3(vSt, floor(vLay + .5)));'); }; return m;
}
// ---------- colliders ----------
const HC = 10, HN = 122, grid = Array.from({ length: HN * HN }, () => []), cell = v => clamp(Math.floor((v + 610) / HC), 0, HN - 1);
W.addBoxCol = (x0, y0, z0, x1, y1, z1, extra) => { const c = Object.assign({ b: 1, x0, y0, z0, x1, y1, z1, on: true, q: 0 }, extra); for (let j = cell(z0 - .6); j <= cell(z1 + .6); j++) for (let i = cell(x0 - .6); i <= cell(x1 + .6); i++) grid[j * HN + i].push(c); return c; };
W.addCyl = (x, z, r, y0, y1, extra) => { const c = Object.assign({ x, z, r, y0, y1, on: true, q: 0 }, extra); for (let j = cell(z - r - .6); j <= cell(z + r + .6); j++) for (let i = cell(x - r - .6); i <= cell(x + r + .6); i++) grid[j * HN + i].push(c); return c; };
// a box turned by any angle. x0..z1 are measured from its own middle, before turning
W.addTurned = (cx, cz, a, x0, y0, z0, x1, y1, z1, extra) => { const c = Math.cos(a), s = Math.sin(a), X = [], Z = []; for (const x of [x0, x1]) for (const z of [z0, z1]) { X.push(cx + x * c + z * s); Z.push(cz - x * s + z * c); } const o = Object.assign({ b: 1, t: 1, cx, cz, c, s, x0, y0, z0, x1, y1, z1, on: true, q: 0, cells: [] }, extra); for (let j = cell(Math.min(...Z) - .6); j <= cell(Math.max(...Z) + .6); j++) for (let i = cell(Math.min(...X) - .6); i <= cell(Math.max(...X) + .6); i++) { const g = grid[j * HN + i]; g.push(o); o.cells.push(g); } return o; };
W.dropCol = c => { c.on = false; for (const g of c.cells || []) { const i = g.indexOf(c); if (i >= 0) g.splice(i, 1); } };
const lx = (c, x, z) => c.t ? (x - c.cx) * c.c - (z - c.cz) * c.s : x, lz = (c, x, z) => c.t ? (x - c.cx) * c.s + (z - c.cz) * c.c : z;
const over = (c, x, z, p) => { if (c.t) { const a = lx(c, x, z); z = lz(c, x, z); x = a; } return x > c.x0 - p && x < c.x1 + p && z > c.z0 - p && z < c.z1 + p; };
const STEP = .45;
// highest thing to stand on under (x,z) that is not above y + step
W.ground = (x, z, y) => { let g = W.height(x, z); for (const c of grid[cell(z) * HN + cell(x)]) if (c.b && c.on && c.y1 <= y + STEP + .02 && c.y1 > g && over(c, x, z, .12)) g = c.y1; return g; };
W.ceiling = (x, z, y) => { let g = 1e9; for (const c of grid[cell(z) * HN + cell(x)]) if (c.b && c.on && c.y0 >= y && c.y0 < g && over(c, x, z, 0)) g = c.y0; return g; };
// slide a body; returns the collider it is pressed against, if any
W.move = (p, dx, dz, r, h) => {
  let hit = null; const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * .8)));
  for (let s = 0; s < steps; s++) {
    p.x += dx / steps; p.z += dz / steps;
    for (let it = 0; it < 2; it++) for (const c of grid[cell(p.z) * HN + cell(p.x)]) {
      if (!c.on || c.y1 <= p.y + STEP || c.y0 >= p.y + h) continue;
      if (c.b) {
        if (c.t) { // the same, in the box's own space
          let x = lx(c, p.x, p.z), z = lz(c, p.x, p.z); const ex = x - clamp(x, c.x0, c.x1), ez = z - clamp(z, c.z0, c.z1), d2 = ex * ex + ez * ez; if (d2 >= r * r) continue; hit = c;
          if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; x += ex * k; z += ez * k; } else { const a = x - c.x0, b = c.x1 - x, e = z - c.z0, f = c.z1 - z, m = Math.min(a, b, e, f); if (m === a) x = c.x0 - r; else if (m === b) x = c.x1 + r; else if (m === e) z = c.z0 - r; else z = c.z1 + r; }
          p.x = c.cx + x * c.c + z * c.s; p.z = c.cz - x * c.s + z * c.c; continue;
        }
        const nx = clamp(p.x, c.x0, c.x1), nz = clamp(p.z, c.z0, c.z1); let ex = p.x - nx, ez = p.z - nz; const d2 = ex * ex + ez * ez;
        if (d2 >= r * r) continue; hit = c;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += ex * k; p.z += ez * k; }
        else { const l = p.x - c.x0, rr = c.x1 - p.x, t = p.z - c.z0, b = c.z1 - p.z, m = Math.min(l, rr, t, b); if (m === l) p.x = c.x0 - r; else if (m === rr) p.x = c.x1 + r; else if (m === t) p.z = c.z0 - r; else p.z = c.z1 + r; }
      } else { const ex = p.x - c.x, ez = p.z - c.z, d = Math.hypot(ex, ez) || .001, R = r + c.r; if (d < R) { p.x += ex / d * (R - d); p.z += ez / d * (R - d); hit = c; } }
    }
  }
  p.x = clamp(p.x, -572, 572); p.z = clamp(p.z, -572, 574); return hit;
};
let qid = 0;
W.lastHit = null;
W.raycast = (ox, oy, oz, dx, dy, dz, max, skipTerrain) => {
  qid++; let best = max; W.lastHit = null;
  let ci = Math.floor((ox + 610) / HC), cj = Math.floor((oz + 610) / HC), t = 0; const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
  const tdx = dx ? Math.abs(HC / dx) : 1e9, tdz = dz ? Math.abs(HC / dz) : 1e9;
  let tx = dx ? ((dx > 0 ? (ci + 1) * HC : ci * HC) - 610 - ox) / dx : 1e9, tz = dz ? ((dz > 0 ? (cj + 1) * HC : cj * HC) - 610 - oz) / dz : 1e9;
  while (t < best) {
    if (ci >= 0 && cj >= 0 && ci < HN && cj < HN) for (const c of grid[cj * HN + ci]) {
      if (!c.on || c.q === qid) continue; c.q = qid;
      if (c.b) {
        let t0 = 0, t1 = best;
        const ax = c.t ? [lx(c, ox, oz), dx * c.c - dz * c.s, c.x0, c.x1, oy, dy, c.y0, c.y1, lz(c, ox, oz), dx * c.s + dz * c.c, c.z0, c.z1] : [ox, dx, c.x0, c.x1, oy, dy, c.y0, c.y1, oz, dz, c.z0, c.z1]; let ok = true;
        for (let k = 0; k < 12; k += 4) { const o = ax[k], d = ax[k + 1]; if (Math.abs(d) < 1e-7) { if (o < ax[k + 2] || o > ax[k + 3]) { ok = false; break; } } else { let a = (ax[k + 2] - o) / d, b = (ax[k + 3] - o) / d; if (a > b) { const m = a; a = b; b = m; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) { ok = false; break; } } }
        if (ok && t0 < best && t0 > 0) { best = t0; W.lastHit = c; }
      } else {
        const ex = ox - c.x, ez = oz - c.z, a = dx * dx + dz * dz; if (a < 1e-9) continue; const b = ex * dx + ez * dz, q = b * b - a * (ex * ex + ez * ez - c.r * c.r); if (q < 0) continue; const th = (-b - Math.sqrt(q)) / a; if (th > 0 && th < best) { const y = oy + dy * th; if (y > c.y0 && y < c.y1) { best = th; W.lastHit = c; } }
      }
    }
    if (tx < tz) { t = tx; tx += tdx; ci += si; } else { t = tz; tz += tdz; cj += sj; }
    if (t > 1e8) break;
  }
  if (!skipTerrain) for (let s = 1.5; s < best; s += 1.5) if (oy + dy * s < W.height(ox + dx * s, oz + dz * s)) { best = s - .7; W.lastHit = { terrain: 1 }; break; }
  return best;
};
W.los = (ax, ay, az, bx, by, bz) => { const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz) || 1; return W.raycast(ax, ay, az, dx / d, dy / d, dz / d, d) >= d - .05; };

// ---------- mesh builder: everything in a place is merged per material ----------
class Builder {
  constructor() { this.b = {}; }
  bucket(m) { return this.b[m] || (this.b[m] = { p: [], n: [], u: [], c: [] }); }
  quad(m, v, n, uv, col) { const b = this.bucket(m); for (const i of [0, 1, 2, 0, 2, 3]) { b.p.push(...v[i]); b.n.push(...n); b.u.push(...uv[i]); b.c.push(...col); } }
  tri(m, v, n, uv, col) { const b = this.bucket(m); for (const i of [0, 1, 2]) { b.p.push(...v[i]); b.n.push(...n); b.u.push(...uv[i]); b.c.push(...col); } }
  // every surface that lives in the stacked texture is drawn as one mesh
  finish(group) {
    const k = W.layers, one = { p: [], n: [], u: [], c: [], l: [] }, add = (a, b) => { for (let i = 0; i < b.length; i++) a.push(b[i]); };
    if (k) for (const m in this.b) { const L = k[m]; if (L === undefined) continue; const b = this.b[m], n = b.p.length / 3, t = k.tone[m]; add(one.p, b.p); add(one.n, b.n); for (const c of b.c) one.c.push(c * t); if (m === 'front') for (let i = 0; i < n; i += 3) { const mu = (b.u[i * 2] + b.u[i * 2 + 2] + b.u[i * 2 + 4]) / 3, mv = (b.u[i * 2 + 1] + b.u[i * 2 + 3] + b.u[i * 2 + 5]) / 3, cu = Math.floor(mu * 4), cv = Math.floor(mv * 2); for (let j = i; j < i + 3; j++) { one.u.push(b.u[j * 2] * 4 - cu, b.u[j * 2 + 1] * 2 - cv); one.l.push(L + cu + (1 - cv) * 4); } } else { add(one.u, b.u); for (let i = 0; i < n; i++) one.l.push(L); } delete this.b[m]; }
    if (one.p.length) this.b.stack = one;
    for (const m in this.b) { const b = this.b[m], g = new T.BufferGeometry(); if (b.l) g.setAttribute('layer', new T.Float32BufferAttribute(b.l, 1)); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); g.computeBoundingSphere(); const me = new T.Mesh(g, W.mats[m]); me.castShadow = true; me.receiveShadow = true; group.add(me); }
  }
}
const TS = { siding: 3, roof: 3, floor: 2.4, plain: 1, brick: 1.6, asphalt: 5, paving: 2.6, plaster: 4, rust: 2, metal: 2, planks: 1.8, wallpaper: 1.7, tile: 1, front: 1, leaf: 1 };
const lin = hex => { const c = new T.Color(hex); return [c.r, c.g, c.b]; };
// Meshy models: collected while building, then drawn as one batch per kind and area
const slots = {}; let area = 'x', ghost = false;
function put(id, x, y, z, a, sx, sy, sz) { if (!OZ.models[id]) return false; const k = id + '|' + (area === 'x' ? Math.floor(x / 120) + ',' + Math.floor(z / 120) : area); (slots[k] || (slots[k] = [])).push([x, y, z, a, sx || 1, sy || sx || 1, sz || sx || 1]); return true; }
const prop = (f, id, lx, y, lz, a, sx, sy, sz) => { const p = f.p(lx, lz); return put(id, p[0], f.y + y, p[1], f.rot * Math.PI / 2 + (a || 0), sx, sy, sz); };
// a whole model with its own collision boxes (quarter turns only)
function solid(id, x, z, rot, sink, pad) {
  const m = OZ.models[id]; if (!m) return null; const f = frame(x, z, W.height(x, z) - (sink || 0), rot); prop(f, id, 0, 0, 0);
  for (const [l, q] of [[m.boxes, 0], [m.floor, 1]]) for (const b of l) { const u = f.p(b[0], b[1]), v = f.p(b[2], b[3]); W.addBoxCol(Math.min(u[0], v[0]), f.y - 1, Math.min(u[1], v[1]), Math.max(u[0], v[0]), f.y + b[4], Math.max(u[1], v[1])); } return f;
}
function dress(scene) { for (const k in slots) { const l = slots[k], id = k.split('|')[0], m = OZ.models[id], im = new T.InstancedMesh(m.geo, m.mat, l.length); let cx = 0, cz = 0; l.forEach((q, i) => { M4.compose(V1.set(q[0], q[1], q[2]), Q.setFromAxisAngle(UP, q[3]), V2.set(q[4], q[5], q[6])); im.setMatrixAt(i, M4); cx += q[0] / l.length; cz += q[2] / l.length; }); im.computeBoundingSphere(); im.castShadow = im.receiveShadow = true; scene.add(im); let r = 4; for (const q of l) r = Math.max(r, OZ.dist(q[0], q[2], cx, cz) + Math.max(...m.dim) * q[4] * .6); W.chunks.push({ g: im, x: cx, z: cz, r, far: Math.max(...m.dim) * Math.max(q0(l), 1) < 2.2 ? 55 : Math.max(...m.dim) < 5 ? 130 : 999 }); } }
const q0 = l => l.reduce((a, q) => Math.max(a, q[4]), 0);
// a local frame: x,z position, y base, rot in quarter turns
function frame(x, z, y, rot) { const c = [1, 0, -1, 0][rot & 3], s = [0, 1, 0, -1][rot & 3]; return { x, z, y, rot: rot & 3, p: (a, b) => [x + a * c + b * s, z - a * s + b * c], n: (a, b) => [a * c + b * s, -a * s + b * c] }; }
const FACES = [['x', 1], ['x', -1], ['y', 1], ['y', -1], ['z', 1], ['z', -1]];
let B; // current builder
// box in local space. o: {solid, shade:{'x1':k}, skip:'y-1'}
function box(f, m, lx, ly, lz, sx, sy, sz, hex, o) {
  o = o || {}; const hx = sx / 2, hy = sy / 2, hz = sz / 2, col = lin(hex), yy = f.y + ly, BB = B.at ? B.at(f.x, f.z) : B;
  if (!ghost) for (const [a, s] of FACES) {
    const key = a + s; if (o.skip && o.skip.includes(key)) continue; if (key === 'y-1' && !o.under) continue;
    let v, n, uv; const fm = o.mats && o.mats[key] || m, k = TS[fm];
    if (a === 'x') { v = [[s * hx, -hy, s * hz], [s * hx, -hy, -s * hz], [s * hx, hy, -s * hz], [s * hx, hy, s * hz]]; n = [s, 0, 0]; uv = v.map(q => [(lz + q[2]) / k, (ly + q[1]) / k]); }
    else if (a === 'z') { v = [[-s * hx, -hy, s * hz], [s * hx, -hy, s * hz], [s * hx, hy, s * hz], [-s * hx, hy, s * hz]]; n = [0, 0, s]; uv = v.map(q => [(lx + q[0]) / k, (ly + q[1]) / k]); }
    else { v = [[-hx, s * hy, s * hz], [hx, s * hy, s * hz], [hx, s * hy, -s * hz], [-hx, s * hy, -s * hz]]; n = [0, s, 0]; uv = v.map(q => [(lx + q[0]) / k, (lz + q[2]) / k]); }
    const sh = o.shade && o.shade[key] !== undefined ? o.shade[key] : 1;
    const wv = v.map(q => { const w = f.p(lx + q[0], lz + q[2]); return [w[0], yy + q[1], w[1]]; }), wn = f.n(n[0], n[2]);
    BB.quad(fm, wv, [wn[0], n[1], wn[1]], uv, fm === m ? col.map(c => c * sh) : [sh, sh, sh]);
  }
  if (o.solid !== false) { const a = f.p(lx - hx, lz - hz), b = f.p(lx + hx, lz + hz); return W.addBoxCol(Math.min(a[0], b[0]), yy - hy, Math.min(a[1], b[1]), Math.max(a[0], b[0]), yy + hy, Math.max(a[1], b[1])); }
}
const IN = .5; // interior faces are darker
// wall along local axis from a to b with openings [{at,w,y0,y1,door}]
function wall(f, m, axis, fixed, a, b, y0, h, ops, hex, inDir, th) {
  th = th || .2; ops = (ops || []).slice().sort((p, q) => p.at - q.at);
  const put = (s, e, yb, yt) => { if (e - s < .02 || yt - yb < .02) return; const c = (s + e) / 2, L = e - s, sh = {}, k = axis === 'x' ? 'z' : 'x', mats = f.inner ? inDir === 0 ? { [k + '1']: f.inner, [k + '-1']: f.inner } : { [k + inDir]: f.inner } : null; if (inDir === 0) { sh[k + '1'] = IN; sh[k + '-1'] = IN; } else sh[k + inDir] = IN; if (axis === 'x') box(f, m, c, (yb + yt) / 2, fixed, L, yt - yb, th, hex, { shade: sh, under: yb > 1, mats }); else box(f, m, fixed, (yb + yt) / 2, c, th, yt - yb, L, hex, { shade: sh, under: yb > 1, mats }); };
  let cur = a;
  for (const o of ops) {
    const s = o.at - o.w / 2, e = o.at + o.w / 2; put(cur, s, y0, y0 + h); put(s, e, y0, y0 + o.y0); put(s, e, y0 + o.y1, y0 + h); cur = e;
    const pt = d => axis === 'x' ? f.p(o.at, fixed + d) : f.p(fixed + d, o.at);
    if (o.y0 > .3) { // window frame
      const fr = 0xb9b2a0; const bar = (u, v, su, sv) => axis === 'x' ? box(f, 'plain', u, v, fixed, su, sv, th + .06, fr, { solid: false, under: true }) : box(f, 'plain', fixed, v, u, th + .06, sv, su, fr, { solid: false, under: true });
      bar(o.at, y0 + o.y0, o.w + .16, .08); bar(o.at, y0 + o.y1, o.w + .16, .08); bar(s, y0 + (o.y0 + o.y1) / 2, .08, o.y1 - o.y0); bar(e, y0 + (o.y0 + o.y1) / 2, .08, o.y1 - o.y0); if (!o.open) bar(o.at, y0 + (o.y0 + o.y1) / 2, .05, o.y1 - o.y0);
    } else { const outD = inDir ? -inDir : 1; f.opens && f.opens.push({ ix: pt(-outD * 1.1)[0], iz: pt(-outD * 1.1)[1], ox: pt(outD * 1.3)[0], oz: pt(outD * 1.3)[1], door: null }); }
    if (o.door) { const c = pt(0), d = addDoor(c[0], f.y + y0 + o.y0, c[1], o.w - .04, o.y1 - .04, (f.rot + (axis === 'x' ? 0 : 1)) & 3, o.door); if (f.opens) f.opens[f.opens.length - 1].door = d; }
  }
  put(cur, b, y0, y0 + h);
}
function addDoor(x, y, z, w, h, rot, hex) {
  const alongX = !(rot & 1); const d = { x, y, z, w, h, rot, hex, open: false, hp: 70, a: 0, broken: false };
  d.col = alongX ? W.addBoxCol(x - w / 2, y, z - .06, x + w / 2, y + h, z + .06, { door: d }) : W.addBoxCol(x - .06, y, z - w / 2, x + .06, y + h, z + w / 2, { door: d });
  W.doors.push(d); return d;
}
W.setDoor = (d, open) => { if (d.broken) return; d.open = open; d.col.on = !open; };
W.breakDoor = d => { d.broken = true; d.open = true; d.col.on = false; if (d.mesh) d.mesh.visible = false; };
const loot = (f, lx, ly, lz, cat, chance) => { const p = f.p(lx, lz); W.loot.push({ x: p[0], y: f.y + ly, z: p[1], cat, chance: chance || .62, item: null, t: 0 }); };

// ---------- furniture ----------
const WD = 0x8a6a48, WD2 = 0x6a4f35, CL = 0x6f7d80;
function shelf(f, x, z, along, cat, L) { L = L || 1.6; const wd = 'floor'; const sx = along ? L : .42, sz = along ? .42 : L; for (const y of [.5, 1.05, 1.6]) box(f, wd, x, y, z, sx, .05, sz, WD2, { solid: false, under: true }); for (const s of [-1, 1]) box(f, wd, x + (along ? s * L / 2 : 0), .85, z + (along ? 0 : s * L / 2), along ? .05 : .42, 1.7, along ? .42 : .05, WD2, { solid: false }); const p0 = f.p(x - sx / 2, z - sz / 2), p1 = f.p(x + sx / 2, z + sz / 2); W.addBoxCol(Math.min(p0[0], p1[0]), f.y, Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), f.y + 1.7, Math.max(p0[1], p1[1])); loot(f, x + (along ? -.4 : 0), .54, z + (along ? 0 : -.4), cat); loot(f, x + (along ? .4 : 0), 1.09, z + (along ? 0 : .4), cat); }
function table(f, x, z, sx, sz, cat, y0) { y0 = y0 || 0; const lg = sx >= sz; ghost = prop(f, 'bench', x, y0, z, lg ? 0 : Math.PI / 2, (lg ? sx : sz) / 1.9, 1.1, (lg ? sz : sx) / .54); box(f, 'plain', x, y0 + .76, z, sx, .06, sz, WD, { under: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) box(f, 'plain', x + a * (sx / 2 - .06), y0 + .37, z + b * (sz / 2 - .06), .07, .74, .07, WD2, { solid: false }); ghost = false; loot(f, x, y0 + .8, z, cat, .75); }
function counter(f, x, z, sx, sz, cat) { box(f, 'floor', x, .47, z, sx, .94, sz, 0xb8b4a0); box(f, 'plain', x, .96, z, sx + .06, .05, sz + .06, 0x55524a, { solid: false }); const L = sx > sz; loot(f, x + (L ? sx * .3 : 0), 1, z + (L ? 0 : sz * .3), cat); loot(f, x - (L ? sx * .3 : 0), 1, z - (L ? 0 : sz * .3), cat, .45); }
function bed(f, x, z, along, hex) { const sx = along ? 2 : 1.05, sz = along ? 1.05 : 2; ghost = prop(f, 'bed', x, 0, z, along ? Math.PI / 2 : 0); box(f, 'plain', x, .22, z, sx, .32, sz, WD2); box(f, 'plain', x, .43, z, sx - .06, .14, sz - .06, hex || 0x7d8a86, { solid: false }); box(f, 'plain', x - (along ? .75 : 0), .54, z - (along ? 0 : .75), along ? .36 : .7, .1, along ? .7 : .36, 0xc9c2ae, { solid: false }); ghost = false; const p = f.p(x, z); W.beds.push({ x: p[0], y: f.y + .5, z: p[1] }); }
function sofa(f, x, z, rot, hex) { const s = rot ? -1 : 1; box(f, 'plain', x, .25, z, 1.9, .4, .8, hex); box(f, 'plain', x, .6, z - s * .32, 1.9, .5, .18, hex, { solid: false }); box(f, 'plain', x - .9, .42, z, .16, .34, .8, hex, { solid: false }); box(f, 'plain', x + .9, .42, z, .16, .34, .8, hex, { solid: false }); }
function crateBox(f, x, z, s, cat, hex, y0) { y0 = y0 || 0; ghost = prop(f, 'crate', x, y0, z, 0, s * .96); box(f, 'plain', x, y0 + s / 2, z, s, s, s, hex || WD); box(f, 'plain', x, y0 + s * .12, z, s + .04, s * .12, s + .04, WD2, { solid: false }); box(f, 'plain', x, y0 + s * .88, z, s + .04, s * .12, s + .04, WD2, { solid: false }); ghost = false; if (cat) loot(f, x, y0 + s + .01, z, cat, .7); }

// ---------- buildings ----------
function slabAndCeil(f, w, d, h, o) { o = o || {}; box(f, o.floor || 'floor', 0, -.35, 0, w, 1, d, o.floor ? 0xc8c0b0 : 0xb0a090, { shade: { y1: o.floor ? 1 : 1.5 } }); if (!o.noCeil) box(f, 'plain', 0, h + .06, 0, w, .12, d, 0x4f4a40, { under: true, skip: ['x1', 'x-1', 'z1', 'z-1'], mats: { 'y-1': 'plaster' }, shade: { 'y-1': 1.1 } }); }
function gable(f, w, d, h, rise, sideHex, roofHex, m, over) {
  over = over === undefined ? .45 : over; const col = lin(roofHex), L = w / 2 + over, D = d / 2 + over, y0 = h - rise * over / (d / 2), y1 = h + rise, sl = Math.hypot(D, y1 - y0);
  for (const s of [1, -1]) {
    const q = [[-s * L, y0 + .1, s * D], [s * L, y0 + .1, s * D], [s * L, y1 + .1, 0], [-s * L, y1 + .1, 0]], nn = [0, D / sl, s * (y1 - y0) / sl];
    const wv = q.map(v => { const p = f.p(v[0], v[2]); return [p[0], f.y + v[1], p[1]]; }), n2 = f.n(0, nn[2]), uv = [[-L / 3, 0], [L / 3, 0], [L / 3, sl / 3], [-L / 3, sl / 3]];
    B.quad('roof', wv, [n2[0], nn[1], n2[1]], uv, col); const wd = wv.map(v => [v[0], v[1] - .1, v[2]]); B.quad('plain', [wd[1], wd[0], wd[3], wd[2]], [-n2[0], -nn[1], -n2[1]], uv, [.09, .08, .07]);
    const e = [[-s * L, y0, s * D], [s * L, y0, s * D], [s * L, y0 + .1, s * D], [-s * L, y0 + .1, s * D]].map(v => { const p = f.p(v[0], v[2]); return [p[0], f.y + v[1], p[1]]; }), en = f.n(0, s); B.quad('plain', e, [en[0], 0, en[1]], uv, [.3, .27, .22]);
    const g = [[s * w / 2, h, s * d / 2], [s * w / 2, h, -s * d / 2], [s * w / 2, y1, 0]].map(v => { const p = f.p(v[0], v[2]); return [p[0], f.y + v[1], p[1]]; }), gn = f.n(s, 0); B.tri(m || 'siding', g, [gn[0], 0, gn[1]], [[0, 0], [d / 3, 0], [d / 6, rise / 3]], lin(sideHex));
  }
}
const baseY = (x, z, w, d) => { let m = -1e9; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) m = Math.max(m, W.height(x + a * w / 2, z + b * d / 2)); return m; };
function start(x, z, w, d, rot) { const s = rot & 1, y = baseY(x, z, s ? d : w, s ? w : d) + .02, f = frame(x, z, y, rot); f.opens = []; const hw = (s ? d : w) / 2, hd = (s ? w : d) / 2; W.buildings.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, y, h: 3, opens: f.opens }); return f; }
const DOOR = (at, hex) => ({ at, w: 1.15, y0: 0, y1: 2.15, door: hex || 0x5a4030 }), WIN = at => ({ at, w: 1.1, y0: .95, y1: 2 }), GAP = at => ({ at, w: 1.2, y0: 0, y1: 2.15 });
const H0 = .15;
function house(x, z, rot, hex, roofHex, r, big, m) {
  m = m || 'siding';
  const w = big ? 11 : 8.4, d = big ? 8 : 7, h = 2.7, f = start(x, z, w, d, rot); f.inner = 'wallpaper'; slabAndCeil(f, w, d, h + H0); const dx = r() < .5 ? -1 : 1;
  wall(f, m, 'x', d / 2, -w / 2, w / 2, H0, h, [DOOR(dx * w * .12), WIN(-w * .33), WIN(w * .35)], hex, -1);
  wall(f, m, 'x', -d / 2, -w / 2, w / 2, H0, h, big ? [WIN(-w * .3), DOOR(w * .1, 0x4a5258), WIN(w * .36)] : [WIN(-w * .25), WIN(w * .28)], hex, 1);
  wall(f, m, 'z', -w / 2, -d / 2, d / 2, H0, h, [WIN(d * .2)], hex, 1); wall(f, m, 'z', w / 2, -d / 2, d / 2, H0, h, [WIN(-d * .2)], hex, -1);
  wall(f, m, 'z', -dx * w * .08, -d / 2, d / 2, H0, h, [GAP(r() < .5 ? -d * .1 : d * .05)], 0xc9c2ae, 0, .14);
  gable(f, w, d, h + H0, 2, hex, roofHex, m);
  box(f, 'plain', dx * w * .12, .02, d / 2 + .6, 1.7, .16, 1, 0x8d8a80);
  const g = frame(x, z, f.y + H0, rot);
  bed(g, -dx * (w / 2 - .8), -d / 2 + 1.25, false, OZ.pick([0x8a4a3c, 0x4d6a78, 0x6f7a4c], r)); shelf(g, -dx * (w / 2 - .4), d * .22, false, 'house');
  counter(g, dx * (w * .28), -d / 2 + .5, 2.2, .65, 'kitchen'); table(g, dx * w * .28, d * .12, 1.5, .9, 'kitchen');
  if (big) { sofa(g, dx * w * .3, d / 2 - .8, 1, 0x5e5a4a); shelf(g, -dx * w * .2, -d / 2 + .36, true, r() < .3 ? 'med' : 'house', 1.4); }
  prop(g, 'wallshelf', dx * (w * .28), 1.45, -d / 2 + .37, 0, .95); { const t = r(); if (t < .45) prop(g, 'radio', dx * w * .28 + .5, .79, d * .12 + .15, -.4 + t); }
  if (r() < .5) { box(f, 'brick', -w * .28, h + 2.2, -d * .18, .7, 2.2, .7, 0xffffff, { solid: false }); box(f, 'plain', -w * .28, h + 3.3, -d * .18, .86, .14, .86, 0x8d8a80, { solid: false, under: true }); }
  (W.homes || (W.homes = [])).push({ f, x, z, rot, w, d, h: h + H0, dx, big, area }); return f;
}
function cabin(x, z, rot, cat, r) {
  const w = 6.4, d = 5.4, h = 2.4, f = start(x, z, w, d, rot), hex = 0x9a7a55; slabAndCeil(f, w, d, h + H0);
  wall(f, 'floor', 'x', d / 2, -w / 2, w / 2, H0, h, [DOOR(-.8), WIN(1.7)], hex, -1); wall(f, 'floor', 'x', -d / 2, -w / 2, w / 2, H0, h, [WIN(0)], hex, 1);
  wall(f, 'floor', 'z', -w / 2, -d / 2, d / 2, H0, h, [], hex, 1); wall(f, 'floor', 'z', w / 2, -d / 2, d / 2, H0, h, [WIN(0)], hex, -1); gable(f, w, d, h + H0, 2.1, hex, 0x8a9088, 'floor', .7);
  const g = frame(x, z, f.y + H0, rot); bed(g, -w / 2 + .75, -d / 2 + 1.3, false, 0x8a4a3c); table(g, w / 2 - 1, -.9, 1, 1.5, cat); shelf(g, w / 2 - .42, 1.6, false, cat, 1.3); crateBox(g, -w / 2 + .6, 1.7, .7, 'garage'); return f;
}
function store(x, z, rot, hex, cat, r, name) {
  const w = 13, d = 9.5, h = 3.2, f = start(x, z, w, d, rot); f.inner = 'plaster'; slabAndCeil(f, w, d, h + H0, { floor: 'tile' }); (W.shops || (W.shops = [])).push({ f, x, z, rot, w, d, h: h + H0, area }); const big = a => ({ at: a, w: 2.6, y0: .7, y1: 2.5, open: 1 });
  wall(f, 'siding', 'x', d / 2, -w / 2, w / 2, H0, h, [big(-4), { at: 0, w: 1.5, y0: 0, y1: 2.3, door: 0x6f8288 }, big(4)], hex, -1); wall(f, 'siding', 'x', -d / 2, -w / 2, w / 2, H0, h, [DOOR(4.5, 0x4a5258)], hex, 1);
  wall(f, 'siding', 'z', -w / 2, -d / 2, d / 2, H0, h, [], hex, 1); wall(f, 'siding', 'z', w / 2, -d / 2, d / 2, H0, h, [WIN(-1)], hex, -1);
  box(f, 'plain', 0, h + .55, 0, w + .3, .7, d + .3, 0x5c5850, { under: true }); box(f, 'plain', 0, h - .25, d / 2 + .75, w * .8, .14, 1.5, 0x8a3a2c, { under: true, solid: false }); box(f, 'plain', 0, h + .55, d / 2 + .2, 5, .8, .14, 0xd9a326, { solid: false }); { const q = f.p(0, d / 2 + .3); (W.shopSigns || (W.shopSigns = [])).push([q[0], f.y + h + .55 - .36, q[1], rot * Math.PI / 2, name || 'General store', 4.6, .72, 0]); }
  const g = frame(x, z, f.y + H0, rot); for (const a of [-3.6, -1.2]) shelf(g, a, -.6, false, cat, 3); shelf(g, 1.3, -.6, false, cat, 3); shelf(g, -w / 2 + .4, 0, false, cat, 3); counter(g, 4.2, 1.6, .7, 2.6, cat); shelf(g, 1, -d / 2 + .4, true, cat, 2.2); return f;
}
function barn(x, z, rot, hex, roofHex, cat, r, w, d, h) {
  w = w || 14; d = d || 10; h = h || 4.4; const f = start(x, z, w, d, rot); box(f, 'floor', 0, -.4, 0, w, 1, d, 0x8a8172, { shade: { y1: 1.2 } }); const y = .1;
  wall(f, 'siding', 'z', w / 2, -d / 2, d / 2, y, h, [{ at: 0, w: 3.6, y0: 0, y1: 3.4 }], hex, -1); wall(f, 'siding', 'z', -w / 2, -d / 2, d / 2, y, h, [DOOR(d * .28)], hex, 1);
  wall(f, 'siding', 'x', d / 2, -w / 2, w / 2, y, h, [WIN(-w * .25), WIN(w * .2)], hex, -1); wall(f, 'siding', 'x', -d / 2, -w / 2, w / 2, y, h, [WIN(0)], hex, 1); gable(f, w, d, h + y, 2.8, hex, roofHex);
  const g = frame(x, z, f.y + y, rot); for (const a of [-1, 1]) for (const b of [-.2, .28]) box(g, 'plain', w * b, h / 2, a * d * .28, .24, h, .24, WD2);
  shelf(g, -w * .2, -d / 2 + .4, true, cat, 2.4); shelf(g, w * .1, -d / 2 + .4, true, 'garage', 2.4); table(g, -w * .3, d / 2 - .8, 2.4, .9, cat); crateBox(g, -w / 2 + .9, -d * .2, 1, cat); crateBox(g, w * .3, d / 2 - 1, 1.1, 'garage'); crateBox(g, w * .3 - 1.2, d / 2 - .8, .7, null); return f;
}
function tent(x, z, rot, cat, hex) { const f = start(x, z, 7, 4.6, rot), h = .9; gable(f, 7, 4.6, h, 1.9, hex, hex, 'plain', .05); for (const s of [-1, 1]) { box(f, 'plain', 0, h / 2, s * 2.3, 7, h, .06, hex, { shade: { ['z' + -s]: IN } }); const p = f.p(0, s * 2.3); } f.opens.push(...[-1, 1].map(s => ({ ix: f.p(s * 2.6, 0)[0], iz: f.p(s * 2.6, 0)[1], ox: f.p(s * 4.6, 0)[0], oz: f.p(s * 4.6, 0)[1], door: null }))); bed(f, -1.6, -1.35, true, 0x5b6a4b); crateBox(f, 1.5, 1.4, .7, cat, 0x59603c); crateBox(f, -.8, 1.5, .55, cat, 0x59603c); table(f, 1.4, -1.4, 1.4, .7, cat); }
function container(x, z, rot, hex, cat, open) { const f = start(x, z, 6, 2.5, rot); box(f, 'plain', 0, .06, 0, 6, .12, 2.5, 0x4a4640); for (const s of [-1, 1]) box(f, 'plain', 0, 1.3, s * 1.22, 6, 2.5, .08, hex, { shade: { ['z' + -s]: .4 } }); box(f, 'plain', -2.96, 1.3, 0, .08, 2.5, 2.4, hex, { shade: { x1: .4 } }); box(f, 'plain', 0, 2.58, 0, 6, .08, 2.5, hex, { under: true, shade: { 'y-1': .3 } }); for (let i = -2.7; i < 3; i += .45) for (const s of [-1, 1]) box(f, 'plain', i, 1.3, s * 1.28, .16, 2.3, .06, hex, { solid: false, shade: { ['z' + s]: .8 } }); if (!open) box(f, 'plain', 2.96, 1.3, 0, .08, 2.5, 2.4, hex); else { f.opens.push({ ix: f.p(1.8, 0)[0], iz: f.p(1.8, 0)[1], ox: f.p(4.3, 0)[0], oz: f.p(4.3, 0)[1], door: null }); crateBox(f, -2.2, -.5, .8, cat, 0x59603c); crateBox(f, -1.2, .6, .6, cat, 0x59603c); } }
function sandbags(x, z, rot, L) { const f = frame(x, z, W.height(x, z), rot); for (let r = 0; r < 3; r++) for (let i = 0; i < L / .62; i++) box(f, 'plain', -L / 2 + .3 + i * .62 + (r % 2) * .3, .13 + r * .25, 0, .58, .24, .42, r % 2 ? 0x9a8a66 : 0x8a7b59, { solid: false }); const a = f.p(-L / 2, -.21), b = f.p(L / 2, .21); W.addBoxCol(Math.min(a[0], b[0]), f.y - .5, Math.min(a[1], b[1]), Math.max(a[0], b[0]), f.y + .78, Math.max(a[1], b[1])); }
function barrier(x, z, rot) { const f = frame(x, z, W.height(x, z), rot); ghost = prop(f, 'barrier', 0, -.04, 0, 0, .78, .95, .95); box(f, 'plain', 0, .2, 0, 2.6, .4, .7, 0x8d8a80); box(f, 'plain', 0, .62, 0, 2.6, .5, .32, 0x9a978c); ghost = false; }
function drums(l) { for (const q of l) { const y = W.height(q[0], q[1]); if (put('drum', q[0], y - .02, q[1], q[0] * 7 + q[1])) W.addCyl(q[0], q[1], .42, y - 1, y + .95); } }
function tower(x, z, rot, cat) { // stairs up to a covered platform
  const f = start(x, z, 4, 4, rot), h = 3.4, hex = 0x7d6242; W.buildings.pop(); for (const a of [-1.6, 1.6]) for (const b of [-1.6, 1.6]) box(f, 'plain', a, (h + 2.4) / 2 - .5, b, .2, h + 3.4, .2, WD2);
  box(f, 'floor', 0, h - .08, 0, 3.6, .16, 3.6, 0xb0a090, { under: true }); for (const s of [-1, 1]) box(f, 'plain', 0, h + .5, s * 1.75, 3.5, .9, .08, hex); box(f, 'plain', -1.75, h + .5, 0, .08, .9, 3.5, hex); box(f, 'plain', 1.75, h + .5, -1.05, .08, .9, 1.4, hex); box(f, 'roof', 0, h + 2.5, 0, 4.4, .14, 4.4, 0xa0a098, { under: true, solid: false });
  const n = 9; for (let i = 0; i < n; i++) box(f, 'floor', 1.9 + (n - i) * .42 - .2, (i + 1) * h / n - .19, .95, .46, .38, 1.1, 0xa08a70, { under: true });
  crateBox(f, -1.1, -1.1, .7, cat, 0x59603c, h); crateBox(f, -1.2, .9, .5, cat, 0x59603c, h);
}
function fence(pts, hex, hgt, gaps) { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], ax = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 2); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); if (gaps && gaps.some(g => OZ.dist(x, z, g[0], g[1]) < g[2])) continue; const y = W.height(x, z), f = frame(x, z, y, 0), l = L / n; if (hgt > 1.6) { for (let j = 0; j < 4; j++) { const o = (j - 1.5) * l / 4, hh = hgt + (hash(k * 4 + j, i + 7) - .5) * .35; box(f, 'plain', ax ? o : 0, hh / 2 - .3, ax ? 0 : o, ax ? l / 4 - .03 : .16, hh + .6, ax ? .16 : l / 4 - .03, j & 1 ? hex : WD2, { solid: false }); } W.addBoxCol(x - (ax ? l / 2 : .1), y - .5, z - (ax ? .1 : l / 2), x + (ax ? l / 2 : .1), y + hgt, z + (ax ? .1 : l / 2)); } else { box(f, 'plain', ax ? -l / 2 : 0, .5, ax ? 0 : -l / 2, .1, 1.3, .1, WD2, { solid: false }); for (const yy of [.45, .9]) box(f, 'plain', 0, yy, 0, ax ? l : .06, .1, ax ? .06 : l, hex, { solid: false, under: true }); W.addBoxCol(x - (ax ? l / 2 : .06), y - .5, z - (ax ? .06 : l / 2), x + (ax ? l / 2 : .06), y + 1, z + (ax ? .06 : l / 2), { low: 1 }); } } } }
function well(x, z) { const y = W.height(x, z), f = frame(x, z, y, 0); for (const [a, b, c, d] of [[0, .6, 1.4, .2], [0, -.6, 1.4, .2], [.6, 0, .2, 1], [-.6, 0, .2, 1]]) box(f, 'plain', a, .4, b, c, .9, d, 0x8b8a80); box(f, 'plain', 0, .55, 0, 1, .02, 1, 0x1d3a40, { solid: false }); for (const s of [-1, 1]) box(f, 'plain', s * .62, 1.3, 0, .1, 1.5, .1, WD2, { solid: false }); box(f, 'roof', 0, 2.1, 0, 1.8, .1, 1.4, 0xa0a098, { solid: false, under: true }); W.wells.push({ x, y: y + .8, z }); }
function pole(x, z) { const y = W.height(x, z); return [x, y, z]; }
function campRing(x, z) { const y = W.height(x, z), f = frame(x, z, y, 0); for (let i = 0; i < 8; i++) { const a = i * .785; box(f, 'plain', Math.cos(a) * .55, .08, Math.sin(a) * .55, .24, .22, .24, i & 1 ? 0x7f8078 : 0x6a6b64, { solid: false }); } for (let i = 0; i < 3; i++) box(f, 'plain', 0, .12 + i * .06, 0, i & 1 ? .12 : .8, .1, i & 1 ? .8 : .12, 0x3a2a1c, { solid: false }); }

function buildPlaces(scene, r) {
  const begin = id => { area = id; B = new Builder(); const p = W.place(id); return [p.x, p.z]; };
  const end = id => { const p = W.place(id), g = new T.Group(); B.finish(g); scene.add(g); W.chunks.push({ g, x: p.x, z: p.z, r: p.r + 20 }); };
  let x, z;
  // South Landing
  [x, z] = begin('pier'); { const f = frame(0, 0, 0, 0); for (let i = 0; i < 26; i++) box(f, 'floor', 0, 1.35, 388 + i * 3, 4, .3, 2.92, 0xb8aa98, { under: true, skip: ['z1', 'z-1'] }); for (let i = 0; i < 14; i++) for (const s of [-1, 1]) box(f, 'plain', s * 2.05, .2, 392 + i * 5.6, .28, 4.6 + (i % 3) * .4, .28, WD2, { solid: i % 2 === 0 }); const e = frame(0, 463, 1.5, 0); crateBox(e, -1.2, 0, .8, 'store'); crateBox(e, 1.1, -1.4, .7, 'house'); cabin(-15, 366, 1, 'kitchen', r); if (put('dinghy', 17, W.height(17, 372) - .06, 372, .5)) W.addCyl(17, 372, 1.1, W.height(17, 372) - 1, W.height(17, 372) + .7); put('dinghy', 3.7, -.3, 426, .12); put('dinghy', -4.2, -.3, 452, 2.9); put('trawler', -11, -1.25, 440, 1.45); for (const q of [[26, 420], [-34, 432], [38, 470], [-22, 486], [9, 492]]) put('buoy', q[0], -.75, q[1], q[0]); drums([[-9, 361], [-9.8, 362.2]]); table(frame(8, 372, W.height(8, 372), 0), 0, 0, 1.8, .9, 'house'); }
  { // drowned church
    const f = frame(74, 498, 0, 0); box(f, 'siding', 0, 1, 0, 5, 14, 5, 0xd8d2c2, {}); box(f, 'plain', 0, 6.3, 2.52, 1.2, 1.8, .06, 0x1c2220, { solid: false }); box(f, 'plain', -2.52, 6.3, 0, .06, 1.8, 1.2, 0x1c2220, { solid: false }); const c = lin(0x5f6a68); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785, b = a + Math.PI / 2, R = 4; const v = [[74 + Math.sin(a) * R, 8, 498 + Math.cos(a) * R], [74 + Math.sin(b) * R, 8, 498 + Math.cos(b) * R], [74, 17, 498]], m = (a + b) / 2; B.tri('roof', v, [Math.sin(m) * .95, .3, Math.cos(m) * .95], [[0, 0], [1.6, 0], [.8, 3]], c); } box(f, 'plain', 0, 18, 0, .14, 2.4, .14, 0x4a4640, { solid: false }); box(f, 'plain', 0, 18.4, 0, 1.1, .14, .14, 0x4a4640, { solid: false }); const g = frame(74, 484, 0, 0); gable(g, 8, 16, -1.4, 3.6, 0xd8d2c2, 0x5f6a68); } end('pier');
  // Stillwater
  [x, z] = begin('town'); const C = [0xc9b48c, 0x8fa3a0, 0xb56a4c, 0xd8d2c2, 0x7f8f6c, 0xb8a27a, 0x9a8f9c, 0xc48a4a], Rf = [0xffffff, 0x9aa0a0, 0xd0b0a0];
  [[-52, -28, 1, 0], [-52, 2, 1, 1], [-46, 34, 2, 0], [-18, 52, 2, 1], [18, 34, 3, 0], [50, 40, 2, 1], [58, -20, 3, 0], [36, -44, 0, 0], [8, -56, 0, 1], [-24, -48, 0, 0]].forEach((h, i) => house(x + h[0], z + h[1], h[2], [C[i % 8], 0xffffff, 0xe8d8b8][[0, 1, 0, 2, 0, 1, 0, 0, 2, 1][i]], Rf[i % 3], r, h[3], ['siding', 'plaster', 'plaster'][[0, 1, 0, 2, 0, 1, 0, 0, 2, 1][i]]));
  store(x + 30, z - 8 - 9, 0, 0xd0c4a8, 'store', r); store(x - 15, z - 23, 1, 0xb9c4c2, 'med', r, 'Clinic'); barn(x + 60, z + 20, 1, 0x8a4a3a, 0xb0b0a8, 'garage', r, 11, 8, 3.6); well(x - 4, z + 20); drums([[x + 70, z + 17], [x + 70.8, z + 18.1], [x + 21, z - 25]]); { const f = frame(x + 2, z + 14, W.height(x + 2, z + 14), 0); for (const s of [-3, 5]) { box(f, 'plain', s, .42, 0, 1.6, .08, .45, WD); box(f, 'plain', s, .2, 0, 1.2, .4, .3, WD2, { solid: false }); } }
  fence([[x - 62, z - 38], [x - 62, z + 12], [x - 44, z + 12]], 0xc9c2ae, 1); fence([[x + 42, z + 50], [x + 62, z + 50], [x + 62, z + 28]], 0xc9c2ae, 1); fence([[x - 34, z - 58], [x - 6, z - 68]], 0xc9c2ae, 1); end('town');
  // Harlan's Mill
  [x, z] = begin('mill'); barn(x - 8, z - 10, 0, 0x8f9a98, 0x9aa0a0, 'garage', r, 24, 14, 5.4); barn(x + 6, z + 24, 2, 0x8a4a3a, 0xffffff, 'garage', r); house(x + 32, z - 14, 3, 0xc9b48c, 0xffffff, r, 0);
  for (let k = 0; k < 4; k++) { const f = frame(x - 34, z - 6 + k * 7, W.height(x - 34, z - 6 + k * 7), 0); for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) box(f, 'plain', (i - (3 - j) / 2) * .72, .35 + j * .62, 0, .62, .62, 5, i & 1 ? 0x7d6242 : 0x6f5438, { solid: j === 0 || j === 2 }); } W.quest = { fuse: null }; { const g = frame(x - 8, z - 10, W.buildings[W.buildings.length - 3].y + .1, 0); table(g, -3, 3, 3, 1.1, 'garage'); const p = g.p(-3.8, 3); W.questSpots = { q_fuse: { x: p[0], y: g.y + .8, z: p[1] } }; } end('mill');
  // Route 9
  [x, z] = begin('gas'); { store(x + 4, z - 14, 0, 0xd8d2c2, 'store', r, 'Fuel and food'); const b = W.buildings[W.buildings.length - 1], g = frame(x + 4, z - 14, b.y + H0, 0), p = g.p(4.2, 2.5); W.questSpots.q_coax = { x: p[0], y: g.y + 1, z: p[1] }; const f = frame(x + 2, z + 8, W.height(x + 2, z + 8), 0); for (const a of [-4, 4]) { box(f, 'plain', a, 2.2, 0, .35, 5.2, .35, 0xc9c2ae); box(f, 'plain', a, .85, 1.1, .7, 1.7, .5, 0xa8322a); box(f, 'plain', a, 1.35, 1.37, .5, .4, .03, 0x1c2220, { solid: false }); } box(f, 'plain', 0, 4.9, 0, 13, .5, 8, 0xd8d2c2, { under: true, shade: { 'y-1': .6 } }); box(f, 'plain', 0, 4.9, 4.03, 13, .22, .04, 0xa8322a, { solid: false }); const s = frame(x + 20, z + 16, W.height(x + 20, z + 16), 0); box(s, 'plain', 0, 3, 0, .3, 7, .3, 0x8d8a80); box(s, 'plain', 0, 6.2, 0, 3.2, 2.2, .3, 0xd9a326, { solid: false, under: true }); } barn(x - 20, z - 8, 3, 0x8fa3a0, 0x9aa0a0, 'garage', r, 11, 8, 3.8); drums([[x - 12, z - 2], [x - 12.4, z - 3.2], [x + 13, z - 15], [x + 12.8, z - 13.6], [x - 27, z + 3]]); end('gas');
  // Orchard Farm
  [x, z] = begin('farm'); house(x + 18, z + 14, 2, 0xd8d2c2, 0xd0b0a0, r, 1); barn(x - 14, z + 16, 3, 0x8a3a2c, 0x9aa0a0, 'farm', r, 16, 11, 4.8); cabin(x + 26, z - 16, 3, 'farm', r); well(x + 4, z + 4); fence([[x - 34, z - 6], [x - 34, z - 34], [x + 10, z - 34], [x + 10, z - 6], [x - 34, z - 6]], 0x8a6a48, 1, [[x - 12, z - 6, 2.2]]); W.orchard = { x: x - 12, z: z - 20 }; { const p = [x - 30, W.height(x - 30, z - 30), z - 30]; W.questSpots.deerring = { x: p[0], y: p[1] + .03, z: p[2] }; } end('farm');
  // Checkpoint Kilo
  [x, z] = begin('check'); tent(x - 18, z - 14, 0, 'mil', 0x6a6d4c); tent(x - 18, z - 2, 0, 'mil', 0x6a6d4c); tent(x + 14, z - 20, 1, 'med', 0x7d7f62); container(x + 24, z + 6, 1, 0x4d6a78, 'mil', true); container(x + 29, z + 6, 1, 0x8a4a3a, 'mil', false); container(x - 2, z - 26, 0, 0x6a6d4c, 'mil', true); tower(x + 10, z + 22, 0, 'mil'); tower(x - 26, z + 18, 2, 'mil'); { const f = frame(x + 3, z - 10, W.height(x + 3, z - 10), 0); table(f, 0, 0, 2.4, 1, 'mil'); const p = f.p(.7, 0); W.questSpots.q_batt = { x: p[0], y: f.y + .8, z: p[1] }; }
  sandbags(x + 6, z + 34, 0, 7); sandbags(x + 22, z + 30, 0, 5); sandbags(x - 10, z + 30, 0, 6); sandbags(x + 34, z - 10, 1, 6); barrier(x + 14, z + 40, 0); barrier(x + 9, z + 44, 0); barrier(x + 18, z + 46, 1); solid('launcher', x - 3, z + 9, 0, .12); drums([[x + 19, z - 3], [x + 19.6, z - 1.9], [x - 12, z - 27], [x + 28, z + 1.5]]); fence([[x - 38, z - 34], [x + 38, z - 34]], 0x7d8688, 2.4); fence([[x - 38, z - 34], [x - 38, z + 30]], 0x7d8688, 2.4, [[x - 38, z - 16, 5]]); end('check');
  // Cabins
  [x, z] = begin('cabins'); cabin(x - 14, z - 6, 1, 'hunt', r); cabin(x + 12, z - 14, 0, 'hunt', r); cabin(x + 14, z + 12, 3, 'hunt', r); campRing(x, z); { const f = frame(x - 3, z - 16, W.height(x - 3, z - 16), 0); for (const s of [-1, 1]) box(f, 'plain', s * 1.4, 1, 0, .12, 2.4, .12, WD2); box(f, 'plain', 0, 2.1, 0, 3, .1, .1, WD2, { solid: false, under: true }); for (const s of [-.7, .3]) box(f, 'plain', s, 1.4, 0, .7, 1.2, .04, 0x8a6238, { solid: false, under: true }); } end('cabins');
  // Ridge Mast
  [x, z] = begin('mast'); { const y = W.height(x, z), f = frame(x, z, y, 0); for (let k = 0; k < 16; k++) { const s = 1.5 - k * .075, y0 = k * 2.8, hx = k & 1 ? 0xd8d2c2 : 0xb03328; for (const a of [-1, 1]) for (const b of [-1, 1]) box(f, 'plain', a * s, y0 + 1.4, b * s, .16, 2.8, .16, hx, { solid: k === 0 }); for (const a of [-1, 1]) { box(f, 'plain', 0, y0 + 2.7, a * s, s * 2, .1, .1, hx, { solid: false, under: true }); box(f, 'plain', a * s, y0 + 2.7, 0, .1, .1, s * 2, hx, { solid: false, under: true }); } } box(f, 'plain', 0, 47, 0, .12, 6, .12, 0xb03328, { solid: false }); W.mastTop = { x, y: y + 50.2, z }; W.mast = { x, y, z }; }
  { const f = start(x + 9, z + 4, 6, 5, 0), hex = 0x9aa39c; slabAndCeil(f, 6, 5, 2.8); wall(f, 'siding', 'x', 2.5, -3, 3, H0, 2.65, [DOOR(-1.4, 0x4a5258), WIN(1.4)], hex, -1); wall(f, 'siding', 'x', -2.5, -3, 3, H0, 2.65, [], hex, 1); wall(f, 'siding', 'z', -3, -2.5, 2.5, H0, 2.65, [], hex, 1); wall(f, 'siding', 'z', 3, -2.5, 2.5, H0, 2.65, [WIN(0)], hex, -1); box(f, 'plain', 0, 3, 0, 6.5, .24, 5.5, 0x5c5850, { under: true }); const g = frame(x + 9, z + 4, f.y + H0, 0); box(g, 'plain', 1.2, 1, -2, 2.2, 2, .7, 0x59615c); box(g, 'plain', 1.2, 1.35, -1.63, 1.7, .7, .04, 0x1c2220, { solid: false }); for (let i = 0; i < 4; i++) box(g, 'plain', .6 + i * .4, .75, -1.62, .1, .1, .06, [0xd9a326, 0xb03328, 0x6f8f4c, 0xd9a326][i], { solid: false }); table(g, -2, -1.6, 1.4, .8, 'mil'); const p = g.p(1.2, -1.7); W.radio = { x: p[0], y: g.y + 1.2, z: p[1] + .1 }; } sandbags(x + 2, z + 18, 0, 6); sandbags(x + 18, z + 10, 1, 5); barrier(x - 10, z + 12, 1); cabin(x - 16, z - 6, 1, 'hunt', r); end('mast');
  // Haven
  [x, z] = begin('haven'); { const g = [[x + 26, z + 2, 4]]; fence([[x - 28, z - 26], [x + 26, z - 26], [x + 26, z + 26], [x - 28, z + 26], [x - 28, z - 26]], 0x8a6a48, 2.8, g); house(x - 16, z - 14, 1, 0xb8a27a, 0xffffff, r, 0); cabin(x - 16, z + 12, 1, 'kitchen', r); barn(x + 10, z - 16, 1, 0x7f8f6c, 0x9aa0a0, 'wild', r, 9, 8, 3.4); tent(x + 12, z + 16, 0, 'wild', 0xa89a72); well(x - 2, z + 10); campRing(x + 3, z);
    // trader stall
    const f = frame(x + 1, z - 10, W.height(x + 1, z - 10), 0); box(f, 'plain', 0, .5, .9, 3.2, 1, .7, WD); box(f, 'plain', 0, 1.03, .9, 3.4, .06, .85, WD2, { solid: false }); for (const a of [-1.6, 1.6]) for (const b of [-1, 1.2]) box(f, 'plain', a, 1.3, b, .1, 2.8, .1, WD2, { solid: false }); box(f, 'plain', 0, 2.65, .1, 3.8, .1, 2.8, 0xb56a4c, { solid: false, under: true }); for (const a of [-1, 0, 1]) box(f, 'plain', a, 1.12 + Math.abs(a) * .04, .9, .4, .2, .4, [0x59603c, 0xb03328, 0x4d6a78][a + 1], { solid: false });
    W.posts.haven = { trader: [x + 1, z - 10.2, 0], doc: [x - 9, z + 5, 1.6], wendell: [x + 5.4, z + 1.2, -1.8], guard1: [x + 23, z + 7, 1.57], guard2: [x + 23, z - 4, 1.57] }; W.havenFire = { x: x + 3, z }; } end('haven');
  // Crow's Quarry
  [x, z] = begin('quarry'); tent(x + 14, z - 14, 1, 'mil', 0x5c4638); tent(x + 2, z - 22, 0, 'store', 0x5c4638); container(x + 22, z + 8, 0, 0x8a4a3a, 'mil', true); container(x + 6, z + 24, 0, 0x4d6a78, 'garage', true); tower(x - 20, z + 16, 0, 'mil'); campRing(x, z); sandbags(x - 24, z - 6, 1, 6); sandbags(x - 14, z - 18, 0, 5); crateBox(frame(x + 5, z - 4, W.height(x + 5, z - 4), 0), 0, 0, .9, 'mil'); { const f = frame(x + 24, z - 10, W.height(x + 24, z - 10), 0); for (let i = 0; i < 9; i++) { const a = hash(i, 91) * 8 - 4, b = hash(i, 17) * 8 - 4; box(f, 'plain', a, .4, b, 1.4, 1 + hash(i, 5), 1.3, 0x8b8a80); } } drums([[x + 9, z + 3], [x + 10, z + 3.6], [x - 5, z + 13], [x + 18, z - 5]]); W.posts.quarry = [[x + 3, z + 2], [x - 2, z - 3], [x + 14, z + 2], [x - 17, z + 4], [x + 8, z - 14]]; W.quarryFire = { x, z }; end('quarry');
  // Meshy ruins: collision and footing come from the model itself
  const ruinLoot = (id, f, cats, n) => { const m = OZ.models[id]; for (let i = 0, t = 0; i < n && t < 200; t++) { const lx = (r() - .5) * m.dim[0] * .86, lz = (r() - .5) * m.dim[2] * .86; if (m.boxes.some(b => lx > b[0] - .5 && lx < b[2] + .5 && lz > b[1] - .5 && lz < b[3] + .5)) continue; const e = m.floor.find(b => lx >= b[0] && lx <= b[2] && lz >= b[1] && lz <= b[3]); loot(f, lx, (e ? e[4] : .12) + .04, lz, cats[i % cats.length], .8); i++; } };
  [x, z] = begin('flats'); { const f = solid('flats', x, z - 4, 0, .15); if (f) ruinLoot('flats', f, ['house', 'kitchen', 'med', 'garage'], 9); else house(x, z, 0, 0x8f9a98, 0x9aa0a0, r, 1); drums([[x - 16, z + 16], [x - 15, z + 17]]); crateBox(frame(x + 10, z + 17, W.height(x + 10, z + 17), 0), 0, 0, .9, 'mil'); barrier(x + 16, z + 20, 0); barrier(x - 22, z + 14, 1); } end('flats');
  for (const [id, rot, c] of [['burnt', 0, ['kitchen', 'house', 'garage']], ['croft', 1, ['farm', 'house', 'hunt']], ['chapel', 2, ['med', 'house', 'store']]]) { [x, z] = begin(id); const f = solid('ruin', x, z, rot, .1); if (f) ruinLoot('ruin', f, c, 5); else cabin(x, z, rot, c[0], r); crateBox(frame(x + 9.5, z + 3, W.height(x + 9.5, z + 3), 0), 0, 0, .8, c[2]); end(id); }
  area = 'x';
  // name boards where the road reaches each place
  W.signs = []; for (const p of W.places) { let b = null; for (const R of ROADS) for (const [i, k] of [[0, 1], [R.length - 1, R.length - 2]]) if (OZ.dist(R[i][0], R[i][1], p.x, p.z) < 8 && !b) { const dx = R[k][0] - R[i][0], dz = R[k][1] - R[i][1], L = Math.hypot(dx, dz), q = Math.min(L * .8, p.r + 6); b = [R[i][0] + dx / L * q - dz / L * 5, R[i][1] + dz / L * q + dx / L * 5, Math.atan2(dx, dz)]; } if (b && W.height(b[0], b[1]) > 1) { const y = W.height(b[0], b[1]); if (put('sign', b[0], y - .15, b[1], b[2])) { W.signs.push([b[0], y, b[1], b[2], p.name]); W.addCyl(b[0], b[1], .12, y - 1, y + 2.4); } } }
}

// ---------- ground paint, used as the ground colour and as the map ----------
function paintGround(grassAvg) {
  const S = 768, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), im = c.createImageData(S, S), d = im.data;
  const enc = v => Math.pow(clamp(v, 0, 1), 1 / 2.2) * 255; const LUT = new Uint8ClampedArray(1024); for (let i = 0; i < 1024; i++) LUT[i] = enc(i / 1023);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (i + .5) / S * 1200 - HALF, z = (j + .5) / S * 1200 - HALF, h = W.height(x, z), n = noise(x / 34, z / 34 + 80), n2 = noise(x / 7 + 5, z / 7), rd = W.roadAt(x, z);
    const sl = i % 2 || j % 2 ? W._sl : (W._sl = W.slope(x, z));
    const m = .72 + n * .5 + (n2 - .5) * .22, dry = smooth(.5, .85, n); let r = grassAvg[0] * m * (.74 + dry * .55), g = grassAvg[1] * m * (1.06 + dry * .06), b = grassAvg[2] * m * 1.05;
    const mix = (R, G, Bc, k) => { r += (R - r) * k; g += (G - g) * k; b += (Bc - b) * k; };
    mix(.13, .1, .055, smooth(.62, .85, noise(x / 21 + 60, z / 21)) * .7); // needles and soil
    mix(.2, .19, .165, smooth(.45, .8, sl + (n2 - .5) * .25)); // rock
    mix(.3, .245, .155, smooth(2.1, 1, h + (n2 - .5) * .8)); mix(.12, .115, .08, smooth(.3, -1.5, h)); // beach, lake bed
    for (const p of W.places) { const q = OZ.dist(x, z, p.x, p.z); if (q < p.r) { const k = smooth(p.r, p.r * .5, q + (n2 - .5) * 16) * .62; mix(p.id === 'quarry' ? .24 : .19, p.id === 'quarry' ? .22 : .15, p.id === 'quarry' ? .185 : .095, k); } }
    mix(.2, .165, .11, smooth(6.2, 4.2, rd + (n2 - .5) * 1.8)); mix(.115 + n2 * .03, .113 + n2 * .03, .11 + n2 * .028, smooth(3.6, 2.7, rd + (n2 - .5) * .7));
    const k = (j * S + i) * 4; d[k] = LUT[clamp(r * 1023, 0, 1023) | 0]; d[k + 1] = LUT[clamp(g * 1023, 0, 1023) | 0]; d[k + 2] = LUT[clamp(b * 1023, 0, 1023) | 0]; d[k + 3] = 255;
  }
  c.putImageData(im, 0, 0); W.groundCanvas = cv; const t = new T.CanvasTexture(cv); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
function buildTerrain(scene, tex) {
  const macro = paintGround([.19, .186, .054]), mat = new T.MeshLambertMaterial({ map: macro }); tex.grass.wrapS = tex.grass.wrapT = T.RepeatWrapping;
  mat.onBeforeCompile = s => { s.uniforms.uDet = { value: tex.grass }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvW=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;uniform sampler2D uDet;').replace('#include <map_fragment>', 'vec4 mc=texture2D(map,vMapUv);vec3 da=texture2D(uDet,vW*.31).rgb,db=texture2D(uDet,vW.yx*.057+.3).rgb;vec3 dt=(da*.68+db*.32)/vec3(.19,.186,.054);float dl=dot(da*.68+db*.32,vec3(.3,.6,.1))/.174;float gr=smoothstep(.02,.09,mc.g-mc.b);diffuseColor.rgb*=mc.rgb*mix(vec3(dl),dt,gr*.55);'); };
  W.groundMat = mat; const NC = 8, C = N / NC;
  for (let cj = 0; cj < NC; cj++) for (let ci = 0; ci < NC; ci++) {
    const V = C + 1, p = new Float32Array(V * V * 3), n = new Float32Array(V * V * 3), u = new Float32Array(V * V * 2), id = [];
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const a = ci * C + i, b = cj * C + j, k = j * V + i, x = a * CS - HALF, z = b * CS - HALF; p[k * 3] = x; p[k * 3 + 1] = H[b * NV + a]; p[k * 3 + 2] = z; const hx = H[b * NV + Math.min(N, a + 1)] - H[b * NV + Math.max(0, a - 1)], hz = H[Math.min(N, b + 1) * NV + a] - H[Math.max(0, b - 1) * NV + a], l = Math.hypot(hx, 2 * CS, hz); n[k * 3] = -hx / l; n[k * 3 + 1] = 2 * CS / l; n[k * 3 + 2] = -hz / l; u[k * 2] = a / N; u[k * 2 + 1] = b / N; if (i < C && j < C) id.push(k, k + V, k + 1, k + 1, k + V, k + V + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setAttribute('uv', new T.BufferAttribute(u, 2)); g.setIndex(id); g.computeBoundingSphere(); const m = new T.Mesh(g, mat); m.receiveShadow = true; scene.add(m); W.chunks.push({ g: m, x: (ci + .5) * C * CS - HALF, z: (cj + .5) * C * CS - HALF, r: 108 });
  }
}

// ---------- trees, rocks, poles, grass ----------
function crossGeo(w, h, n, up) { const p = [], no = [], u = [], c = []; for (let i = 0; i < n; i++) { const a = i * Math.PI / n, x = Math.cos(a) * w / 2, z = Math.sin(a) * w / 2, v = [[-x, 0, -z, 0, 0], [x, 0, z, 1, 0], [x, h, z, 1, 1], [-x, h, -z, 0, 1]]; for (const k of [0, 1, 2, 0, 2, 3]) { p.push(v[k][0], v[k][1], v[k][2]); no.push(v[k][0] * .5 / w, up, v[k][2] * .5 / w); u.push(v[k][3], v[k][4]); const s = .55 + .45 * v[k][4]; c.push(s, s, s); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(no, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; }
const M4 = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), V1 = new T.Vector3(), V2 = new T.Vector3(), COL = new T.Color();
function buildTrees(scene, tex, r) {
  W.treeScene = scene;
  const mat = W.treeMat = new T.MeshLambertMaterial({ map: tex.pine, alphaTest: .4, side: T.DoubleSide, vertexColors: true }); mat.color.setRGB(2.3, 2.35, 2.0); mat.onBeforeCompile = s => { s.uniforms.uT = W.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat sw=sin(uT*1.1+instanceMatrix[3].x*.3+instanceMatrix[3].z*.2)*position.y*position.y*.0016;transformed.x+=sw;transformed.z+=sw*.6;\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
  const geo = crossGeo(5.2, 10.4, 3, .9), BK = 100, bins = {};
  for (let gz = -570; gz < 400; gz += 13.5) for (let gx = -575; gx < 580; gx += 13.5) {
    const x = gx + (r() - .5) * 12, z = gz + (r() - .5) * 12, f = noise(x / 90 + 200, z / 90), h = W.height(x, z); if (r() > smooth(.3, .62, f) * .82 + .1) continue; if (h < 2.2 || W.slope(x, z) > .85 || W.roadAt(x, z) < 7) continue; const p = W.placeAt(x, z, 5); if (p) continue;
    addTree(x, z, .72 + r() * .62, bins, BK, r);
  }
  const o = W.orchard; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) W.appleSpots = (W.appleSpots || []).concat([[o.x + i * 7.5, o.z + j * 8]]);
  W.plant = (list, r) => { const b = {}; for (const q of list) addTree(q[0], q[1], q[2], b, BK, r); stand(b, r); };
  const stand = (bins, r) => { for (const k in bins) { const l = bins[k], m = new T.InstancedMesh(geo, mat, l.length); l.forEach((t, i) => { t.m = m; t.i = i; M4.compose(V1.set(t.x, t.y - .25, t.z), Q.setFromAxisAngle(UP, t.a), V2.set(t.s, t.s, t.s)); m.setMatrixAt(i, M4); COL.setHSL(.22 + r() * .08, .12, .62 + r() * .3); m.setColorAt(i, COL); }); m.computeBoundingSphere(); m.castShadow = true; scene.add(m); const [a, b] = k.split(',').map(Number); W.chunks.push({ g: m, x: (a + .5) * BK, z: (b + .5) * BK, r: 72 }); } }; stand(bins, r);
  // apple trees: round crowns on trunks
  const ag = OZ.mergeParts([['c', [.12, .2, 2, 6], [0, 1, 0], 0, 0x5d4530], ['s', [1.5, 1], [0, 2.9, 0], 0, 0x57702e], ['s', [1.1, 1], [.8, 2.5, .4], 0, 0x4c6428], ['s', [1, 1], [-.7, 2.6, -.5], 0, 0x627c36], ['s', [.09, 0], [.9, 2, 1.2], 0, 0xa8322a], ['s', [.09, 0], [-1, 2.1, .9], 0, 0xa8322a], ['s', [.09, 0], [.2, 2, -1.4], 0, 0xa8322a]]), am = new T.InstancedMesh(ag, OZ.itemMat, W.appleSpots.length); W.appleSpots.forEach((q, i) => { const y = W.height(q[0], q[1]); M4.compose(V1.set(q[0], y - .1, q[1]), Q.setFromAxisAngle(UP, i * 2.1), V2.setScalar(.85 + (i % 4) * .12)); am.setMatrixAt(i, M4); W.addCyl(q[0], q[1], .24, y - 1, y + 3); if (i % 2 === 0) W.loot.push({ x: q[0] + 1, y: y + .02, z: q[1] + .8, cat: 'farm', only: 'apple', chance: .8, item: null, t: 0 }); }); am.computeBoundingSphere(); am.castShadow = true; scene.add(am); W.chunks.push({ g: am, x: o.x, z: o.z, r: 30 });
}
function addTree(x, z, s, bins, BK, r) { const y = W.height(x, z), t = { x, y, z, s, a: r() * 6.28, hp: 4, n: W.trees.length }; t.col = W.addCyl(x, z, .3 * s, y - 1, y + 7 * s, { tree: t }); W.trees.push(t); const k = Math.floor(x / BK) + ',' + Math.floor(z / BK); (bins[k] || (bins[k] = [])).push(t); }
const setTree = (t, m) => { t.m.setMatrixAt(t.i, m); t.m.instanceMatrix.needsUpdate = true; };
W.fellTree = t => { t.col.on = false; t.gone = true; M4.makeScale(0, 0, 0); setTree(t, M4); };
W.standTree = (t, lift) => { t.gone = false; t.hp = 4; t.lift = lift || 0; t.col.on = true; setTree(t, M4.compose(V1.set(t.x, t.y - .25 + t.lift, t.z), Q.setFromAxisAngle(UP, t.a), V2.set(t.s, t.s, t.s))); };
const falling = [];
W.topple = (t, dx, dz, done) => { W.fellTree(t); const m = new T.Mesh(t.m.geometry, W.treeMat), g = new T.Group(); m.scale.setScalar(t.s); m.rotation.y = t.a; m.position.y = -.25; m.castShadow = true; g.add(m); g.position.set(t.x, t.y, t.z); W.treeScene.add(g); falling.push({ g, t: 0, ax: new T.Vector3(dz, 0, -dx).normalize(), done, a: 0, v: .12 }); };
W.updateTrees = dt => { for (const f of falling.slice()) { f.t += dt; f.v += Math.sin(f.a + .03) * 2.3 * dt; f.a = Math.min(1.52, f.a + f.v * dt); f.g.quaternion.setFromAxisAngle(f.ax, f.a); if (f.a >= 1.52 && !f.hit) { f.hit = f.t; f.done(); } if (f.hit && f.t > f.hit + 1.1) { f.g.position.y -= dt * 1.2; if (f.t > f.hit + 2.6) { W.treeScene.remove(f.g); falling.splice(falling.indexOf(f), 1); } } } };
function buildRocks(scene, r) {
  const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .72 + noise(x * 2.2 + 9, y * 2.2 + z * 1.7 + 9) * .55; p.setXYZ(i, x * k, y * k * .75, z * k); } g.computeVertexNormals(); const l = [];
  while (l.length < 190) { const x = r() * 1130 - 565, z = r() * 990 - 565; if (W.roadAt(x, z) < 6 || W.placeAt(x, z, 3) || W.height(x, z) < .6) continue; if (W.slope(x, z) < .18 && r() < .5) continue; l.push([x, z, .5 + r() * r() * 2.4]); }
  const cl = OZ.models.cliff; if (cl) l.forEach(q => { const y = W.height(q[0], q[1]), k = q[2] * .82; put('cliff', q[0], y - q[2] * .22, q[1], r() * 6.28, k * (.85 + r() * .3), k * (1.5 + r() * .8), k * (1.1 + r() * .4)); if (q[2] > .8) W.addCyl(q[0], q[1], q[2] * .85, y - 1, y + q[2] * .62, { rock: 1 }); });
  const m = new T.InstancedMesh(g, new T.MeshLambertMaterial({ color: 0x86857a }), cl ? 1 : l.length); if (cl) { l.length = 1; m.visible = false; } l.forEach((q, i) => { const y = W.height(q[0], q[1]); M4.compose(V1.set(q[0], y + q[2] * .12, q[1]), Q.setFromAxisAngle(UP, r() * 6), V2.set(q[2], q[2] * (.7 + r() * .5), q[2])); m.setMatrixAt(i, M4); COL.setHSL(.13, .06, .4 + r() * .25); m.setColorAt(i, COL); if (q[2] > .8) W.addCyl(q[0], q[1], q[2] * .72, y - 1, y + q[2] * .7); }); m.frustumCulled = false; m.receiveShadow = true; scene.add(m);
  // power poles beside the roads
  const pts = []; for (const R of ROADS.slice(0, 7)) for (let i = 0; i < R.length - 1; i++) { const a = R[i], b = R[i + 1], L = OZ.dist(a[0], a[1], b[0], b[1]), n = Math.floor(L / 42); for (let k = 0; k < n; k++) { const t = (k + .5) / n, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, x = lerp(a[0], b[0], t) - dz * 5.6, z = lerp(a[1], b[1], t) + dx * 5.6; if (W.height(x, z) > 1.5 && W.roadAt(x, z) > 4.5 && !W.placeAt(x, z, -8)) pts.push([x, z, Math.atan2(dx, dz)]); } }
  const pg = OZ.mergeParts([['c', [.1, .15, 8, 6], [0, 3.4, 0], 0, 0x5d4a38], ['b', [2.2, .12, .12], [0, 6.8, 0], 0, 0x4a3a2c], ['c', [.05, .05, .16, 5], [.95, 6.94, 0], 0, 0x9fb8bd], ['c', [.05, .05, .16, 5], [-.95, 6.94, 0], 0, 0x9fb8bd], ['c', [.05, .05, .16, 5], [.35, 6.94, 0], 0, 0x9fb8bd]]), po = !!OZ.models.pole, pm = new T.InstancedMesh(pg, OZ.itemMat, pts.length); pts.forEach((q, i) => { const y = W.height(q[0], q[1]); if (po) put('pole', q[0], y - .12, q[1], q[2]); M4.compose(V1.set(q[0], y, q[1]), Q.setFromAxisAngle(UP, q[2]), V2.set(1, 1, 1)); pm.setMatrixAt(i, M4); W.addCyl(q[0], q[1], .16, y - 1, y + 7); }); pm.frustumCulled = false; pm.castShadow = true; if (!po) scene.add(pm);
}
const GN = 46, GC = 1.25;
function buildGrass(scene, tex) { const g = crossGeo(.95, .62, 2, 1), m = new T.MeshLambertMaterial({ map: tex.tuft, alphaTest: .35, side: T.DoubleSide, vertexColors: true }); m.onBeforeCompile = s => { s.uniforms.uT = W.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sw=sin(uT*2.+instanceMatrix[3].x*.9+instanceMatrix[3].z*.7)*position.y*.12;transformed.x+=sw;transformed.z+=sw*.5;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); }; W.grassMat = m; const im = new T.InstancedMesh(g, m, GN * GN); im.frustumCulled = false; im.setColorAt(0, COL.set(1, 1, 1)); scene.add(im); W.grass = im; W.gx = 1e9; }
W.updateGrass = (x, z) => {
  const cx = Math.round(x / GC), cz = Math.round(z / GC); if (cx === W.gx && cz === W.gz) return; W.gx = cx; W.gz = cz; const im = W.grass; let n = 0;
  if (im.visible) for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const a = cx + i - GN / 2, b = cz + j - GN / 2, h1 = hash(a, b), h2 = hash(b + 77, a), px = (a + h1) * GC, pz = (b + h2) * GC, dd = Math.hypot(px - x, pz - z); if (dd > GN * GC / 2) continue; if (h1 * .6 + noise(px / 11, pz / 11) * .75 > .82) continue; const y = W.height(px, pz); if (y < 1.7 || W.roadAt(px, pz) < 4.4) continue; const p = W.placeAt(px, pz, 0); if (p && (OZ.dist(px, pz, p.x, p.z) < p.r * .55 || h2 < .4)) continue; if (p && W.inBuilding(px, pz, .5) || W.covers && W.covers(px, pz)) continue; const s = (.5 + h2 * .8) * smooth(GN * GC / 2, GN * GC / 2 - 6, dd); M4.compose(V1.set(px, y - .04, pz), Q.setFromAxisAngle(UP, h1 * 6.28), V2.set(s, s, s)); im.setMatrixAt(n, M4); COL.setHSL(.17 + h1 * .06, .25, .5 + h2 * .28); im.setColorAt(n, COL); n++; }
  im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
};
W.inBuilding = (x, z, pad) => { pad = pad || 0; for (const b of W.buildings) if (x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad) return b; return null; };

function buildDoors(scene) { const g = new T.BoxGeometry(1, 1, .07).translate(.5, .5, 0), u = g.attributes.uv; for (let i = 0; i < 24; i++) u.setXY(i, i < 16 ? .004 : .004 + u.getX(i) * .242, i < 16 ? .6 : .504 + u.getY(i) * .492); const mats = {}, tint = hex => { const c = new T.Color(hex), k = 1.5 / Math.max(c.r, c.g, c.b); return c.multiplyScalar(k).lerp(new T.Color(1.25, 1.25, 1.25), .35); }; for (const d of W.doors) { const m = new T.Mesh(g, mats[d.hex] || (mats[d.hex] = new T.MeshLambertMaterial({ map: W.frontTex, color: tint(d.hex) }))); m.scale.set(d.w, d.h, 1); const a = d.rot * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); d.base = a; m.position.set(d.x - c * d.w / 2, d.y, d.z + s * d.w / 2); m.rotation.y = a; d.mesh = m; scene.add(m); } }
W.updateDoors = (dt, x, z) => { for (const d of W.doors) { if (d.broken) continue; const t = d.open ? 1 : 0; if (d.a !== t) { d.a = OZ.clamp(d.a + (t - d.a > 0 ? dt : -dt) * 4, 0, 1); d.mesh.rotation.y = d.base + d.a * 1.75; } d.mesh.visible = OZ.dist(x, z, d.x, d.z) < 80; } };

// is there anything solid within rad of this spot?
W.blocked = (x, z, rad) => { for (let j = cell(z - rad); j <= cell(z + rad); j++) for (let i = cell(x - rad); i <= cell(x + rad); i++) for (const c of grid[j * HN + i]) { if (!c.on) continue; if (c.b) { const qx = lx(c, x, z), qz = lz(c, x, z), dx = Math.max(c.x0 - qx, 0, qx - c.x1), dz = Math.max(c.z0 - qz, 0, qz - c.z1); if (dx * dx + dz * dz < rad * rad) return true; } else if (OZ.dist(x, z, c.x, c.z) < c.r + rad) return true; } return false; };
// the first solid thing at this spot between two heights
W.solidAt = (x, z, y0, y1, pad) => { for (const c of grid[cell(z) * HN + cell(x)]) { if (!c.on || c.y1 <= y0 || c.y0 >= y1) continue; if (c.b ? over(c, x, z, pad) : OZ.dist(x, z, c.x, c.z) < c.r + pad) return c; } return null; };
// out of the rain here?
W.dry = (x, z, y) => !!W.inBuilding(x, z) || W.ceiling(x, z, y + .5) < y + 7;
W.kit = { Builder, box, frame, wall, gable, loot, shelf, table, counter, bed, sofa, crateBox, start, slabAndCeil, put, prop, drums, barrier, sandbags, campRing, DOOR, WIN, GAP, H0, lin, noise, hash, ROADS, WD, WD2, use: b => { const o = B; B = b; return o; }, cur: () => B, area: a => { area = a; } };

// ---------- water and sky ----------
function buildWater(scene) {
  const g = new T.PlaneGeometry(2400, 900, 48, 18).rotateX(-Math.PI / 2); W.waterMat = new T.ShaderMaterial({ transparent: true, uniforms: { uT: W.uT, sky: { value: new T.Color() }, deep: { value: new T.Color() }, sun: { value: new T.Vector3(0, 1, 0) }, sunC: { value: new T.Color() }, fogC: { value: new T.Color() }, fogN: { value: 40 }, fogF: { value: 280 } }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'varying vec3 w;uniform float uT,fogN,fogF;uniform vec3 sky,deep,sun,sunC,fogC;float n(vec2 p){return sin(p.x*1.1+uT*.9)+sin(p.y*1.4-uT*.8+p.x*.5)+sin((p.x-p.y)*.7+uT*1.2)*.7;}void main(){vec3 v=cameraPosition-w;float d=length(v);v/=d;float k=1./(1.+d*.03);vec2 p=w.xz;float a=n(p),b=n(p+vec2(.3,0.)),c=n(p+vec2(0.,.3)),a2=n(p*3.7),b2=n(p*3.7+vec2(.3,0.)),c2=n(p*3.7+vec2(0.,.3));vec3 N=normalize(vec3((a-b)*.22*k+(a2-b2)*.09*k,1.,(a-c)*.22*k+(a2-c2)*.09*k));float f=.04+.96*pow(1.-max(dot(N,v),0.),4.);vec3 col=mix(deep,sky,clamp(f,0.,1.));vec3 h=normalize(v+sun);col+=sunC*pow(max(dot(N,h),0.),180.)*1.6;float fg=smoothstep(fogN,fogF,d);col=mix(col,fogC,fg);gl_FragColor=vec4(col,mix(.86,1.,max(f,fg)));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const m = new T.Mesh(g, W.waterMat); m.position.set(0, 0, 790); scene.add(m); W.water = m;
}
function buildSky(scene) {
  W.skyMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { uT: W.uT, top: { value: new T.Color() }, hor: { value: new T.Color() }, sun: { value: new T.Vector3(0, 1, 0) }, sunC: { value: new T.Color() }, stars: { value: 0 }, cloud: { value: .4 }, moon: { value: new T.Vector3(0, 1, 0) }, night: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w*.9999;}', fragmentShader: 'varying vec3 d;uniform float uT,stars,cloud,night;uniform vec3 top,hor,sun,sunC,moon;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,1.-pow(1.-y,3.2));float s=max(dot(v,sun),0.);c+=sunC*(pow(s,900.)*3.+pow(s,14.)*.22);float m=max(dot(v,moon),0.);c+=vec3(.8,.85,.95)*night*(smoothstep(.9993,.9996,m)+pow(m,90.)*.07);if(v.y>.02){vec2 p=v.xz/(v.y+.12);float q=n(p*1.3+uT*.006)*.55+n(p*3.1+uT*.01)*.3+n(p*7.)*.15;float k=smoothstep(1.-cloud,1.35-cloud,q)*smoothstep(.02,.22,v.y);vec3 cc=mix(hor*1.12+.02*(1.-night),top*.6+hor*.45,smoothstep(.4,.9,q));if(stars>.01){vec2 sp=v.xz/(abs(v.y)+.35)*70.,g=floor(sp);float r=h(g);c+=step(.988,r)*smoothstep(.32,.05,length(fract(sp)-.5))*stars*stars*(1.-k)*fract(r*771.);}c=mix(c,cc,k*.85);}gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const m = new T.Mesh(new T.SphereGeometry(10, 24, 14), W.skyMat); m.frustumCulled = false; m.renderOrder = -10; scene.add(m);
  // red lamp on the mast, visible through the haze: a landmark
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.2, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); W.glowTex = new T.CanvasTexture(cv);
  W.lamp = new T.Sprite(new T.SpriteMaterial({ map: W.glowTex, color: 0xff3a20, fog: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); W.lamp.position.set(W.mastTop.x, W.mastTop.y, W.mastTop.z); W.lamp.scale.setScalar(7); scene.add(W.lamp);
}
// ---------- trucks ----------
function buildTrucks(scene, r) {
  const spots = [[62, 262, .9], [118, 178, 1.9], [150, 160, 1.5], [214, 186, 1.7], [322, 214, .3], [352, 190, 1.4], [334, 60, 3.0], [340, -70, 3.3], [296, -168, 2.6], [330, -166, .4], [-120, 131, 1.7], [-262, 104, 1.3], [-292, -30, 3.1], [24, -40, .2], [-60, 270, 1.2], [160, -282, 1.7], [12, 322, .1], [412, 90, 2.8]]; const body = [0x9a8a5a, 0x5f7a80, 0x8a4a3a, 0x7d8688, 0x6f7a4c];
  W.truckGroup = new T.Group(); scene.add(W.truckGroup); spots.forEach((s, i) => { const y = W.height(s[0], s[1]); const kind = OZ.models.bus ? { 1: 'bus', 6: 'lorry', 12: 'lorry', 15: 'bus', 9: 'lorry', 4: 'lorry' }[i] || 'truck' : 'truck', K = { truck: 0, lorry: .85, bus: 2.3 }[kind]; W.trucks.push({ x: s[0], y, z: s[1], a: s[2], hex: body[i % 5], kind }); const dx = Math.sin(s[2]), dz = Math.cos(s[2]); for (const o of K > 1 ? [-3.6, -2.2, -.8, .8, 2.2, 3.6] : [-1.75 - K, -.6, .6, 1.75 + K]) W.addCyl(s[0] + dx * o, s[1] + dz * o, K ? 1.25 : .95, y - 1, y + (K > 1 ? 3.7 : K ? 2.2 : Math.abs(o) < 1 ? 1.75 : 1.05)); W.loot.push({ x: s[0] - dx * (3.1 + K), y: y + .03, z: s[1] - dz * (3.1 + K), cat: 'truck', chance: .75, item: null, t: 0 }, { x: s[0] + dz * 1.85, y: W.height(s[0] + dz * 1.85, s[1] - dx * 1.85) + .03, z: s[1] - dx * 1.85, cat: 'truck', chance: .55, item: null, t: 0 }); });
  W.dressTrucks();
}
W.dressTrucks = () => {
  const G = W.truckGroup; if (!G) return; G.clear(); const gl = OZ.assets.props && OZ.assets.props.truck;
  for (const t of W.trucks) { let m; const n = new T.Vector3(-(W.height(t.x + 1, t.z) - W.height(t.x - 1, t.z)) / 2, 1, -(W.height(t.x, t.z + 1) - W.height(t.x, t.z - 1)) / 2).normalize();
    if (gl) { m = OZ.modelMesh(t.kind) || gl.clone(); } else { t.geo = t.geo || OZ.mergeParts([['b', [1.8, .55, 4.9], [0, .75, 0], 0, t.hex], ['b', [1.65, .65, 1.7], [0, 1.3, .35], 0, t.hex], ['b', [1.68, .42, 1.3], [0, 1.36, .35], 0, 0x1c2624], ['b', [1.5, .5, 1.72], [0, 1.36, .35], 0, 0x1c2624], ['b', [1.6, .08, 2], [0, 1.04, -1.45], 0, 0x2a2622], ['c', [.38, .38, .28, 10], [.85, .38, 1.55], [0, 0, 1.57], 0x1b1b1b], ['c', [.38, .38, .28, 10], [-.85, .38, 1.55], [0, 0, 1.57], 0x1b1b1b], ['c', [.38, .38, .28, 10], [.85, .38, -1.5], [0, 0, 1.57], 0x1b1b1b], ['c', [.38, .38, .28, 10], [-.85, .3, -1.5], [0, 0, 1.4], 0x1b1b1b]]); m = new T.Mesh(t.geo, OZ.itemMat); }
    m.position.set(t.x, t.y, t.z); m.quaternion.setFromUnitVectors(UP, n).multiply(new T.Quaternion().setFromAxisAngle(UP, t.a)); m.traverse(o => { if (o.isMesh) o.castShadow = true; }); t.mesh = m; G.add(m); }
};

// place names painted on the boards, all in one texture
function boards(scene) {
  const S = (W.signs || []).concat(W.shopSigns || []); if (!S.length) return; const n = S.length, cv = document.createElement('canvas'); cv.width = 256; cv.height = 64 * n; const c = cv.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#2b2a26'; const p = [], u = [], no = [];
  S.forEach((s, i) => { let f = 40; do c.font = '700 ' + (--f) + 'px "Barlow Condensed","Arial Narrow",sans-serif'; while (c.measureText(s[4]).width > 236); c.fillText(s[4], 128, i * 64 + 33); const ca = Math.cos(s[3]), sa = Math.sin(s[3]); const hw = (s[5] || 1) / 2, y0 = s[5] ? 0 : 1.5, y1 = y0 + (s[6] || .26); for (const sd of s[5] ? [1] : [1, -1]) { const v = [[-hw, y0, 0, 0], [hw, y0, 1, 0], [hw, y1, 1, 1], [-hw, y1, 0, 1]].map(q => { const lx = q[0] * sd, lz = (s[5] ? .01 : .1) * sd; return [s[0] + lx * ca + lz * sa, s[1] + q[1], s[2] - lx * sa + lz * ca, q[2], 1 - (i + 1 - q[3]) / n]; }); for (const k of [0, 1, 2, 0, 2, 3]) { p.push(v[k][0], v[k][1], v[k][2]); u.push(v[k][3], v[k][4]); no.push(sa * sd, 0, ca * sd); } } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(no, 3)); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; scene.add(new T.Mesh(g, new T.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false })));
}
// the cut end of a log
function rings() { const c = document.createElement('canvas'), N = 128, r = OZ.rng(5); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#b58a55'; g.fillRect(0, 0, N, N); for (let i = 15; i > 0; i--) { g.beginPath(); for (let a = 0; a <= 24; a++) { const t = a / 24 * 6.2832, q = i * 4.1 + Math.sin(t * 3 + i * .4) * 1.1; g.lineTo(64 + Math.cos(t) * q, 64 + Math.sin(t) * q); } g.fillStyle = i % 2 ? '#c99f68' : '#a87c4a'; g.fill(); } g.strokeStyle = 'rgba(70,45,22,.55)'; for (let i = 0; i < 7; i++) { const t = r() * 6.28; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(t) * 50, 64 + Math.sin(t) * 50); g.stroke(); } g.strokeStyle = '#5a402a'; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.stroke(); return c; }
W.build = (scene, tex) => {
  const r = OZ.rng(90210); W.uT = { value: 0 }; W.frontTex = tex.fronts; const SURF = ['brick', 'asphalt', 'paving', 'plaster', 'rust', 'metal', 'planks', 'wallpaper', 'tile', 'bark', 'thatch', 'ends']; tex.ends = new T.CanvasTexture(rings()); for (const k of ['siding', 'roof', 'floor', ...SURF]) tex[k].wrapS = tex[k].wrapT = T.RepeatWrapping;
  W.mats = { siding: new T.MeshLambertMaterial({ map: tex.siding, vertexColors: true }), roof: new T.MeshLambertMaterial({ map: tex.roof, vertexColors: true }), floor: new T.MeshLambertMaterial({ map: tex.floor, vertexColors: true }), plain: new T.MeshLambertMaterial({ vertexColors: true }) };
  for (const k of SURF) { W.mats[k] = new T.MeshLambertMaterial({ map: tex[k], vertexColors: true }); W.mats[k].color.setScalar(1.25); } W.mats.front = new T.MeshLambertMaterial({ map: tex.fronts, vertexColors: true }); W.mats.front.color.setScalar(1.3); W.mats.leaf = new T.MeshLambertMaterial({ map: tex.tuft, vertexColors: true, alphaTest: .35 }); W.mats.leaf.color.setScalar(1.2);
  W.mats.stack = stackTextures(tex, SURF);
  W.mats.siding.color.setScalar(1.9); W.mats.roof.color.setScalar(1.8); W.mats.floor.color.setScalar(1.9);
  buildHeights(); buildTerrain(scene, tex); buildPlaces(scene, r); buildTrees(scene, tex, r); buildRocks(scene, r); buildGrass(scene, tex); buildWater(scene); buildSky(scene); buildTrucks(scene, r);
  // the towns are dressed last, and their loot goes to the end of the list, so that saved games still match
  const keep = W.loot; W.loot = []; W.buildTowns(scene, tex); const extra = W.loot; W.loot = keep; area = 'x'; buildDoors(scene); dress(scene); boards(scene);
  for (let i = 0; i < 230; i++) { const x = r() * 1100 - 550, z = r() * 950 - 560, y = W.height(x, z); if (y < 1 || W.roadAt(x, z) < 4 || W.placeAt(x, z, 0)) continue; W.loot.push({ x, y: y + .02, z, cat: 'wild', chance: .9, item: null, t: 0 }); }
  for (const [dx, dz, only] of [[-3, -6, 'stick'], [4, -4, 'stone'], [6, 2, 'stick'], [-6, 4, 'stone'], [9, -9, 'stick']]) { const p = W.place('pier'), x = p.x + dx, z = p.z + dz; W.loot.push({ x, y: W.height(x, z) + .02, z, cat: 'wild', only, chance: 1, item: null, t: 0 }); }
  W.loot.push(...extra);
};
W.cull = (cx, cz, far) => { for (const c of W.chunks) c.g.visible = OZ.dist(cx, cz, c.x, c.z) - c.r < (c.far < far ? c.far : far); for (const t of W.trucks) t.mesh.visible = OZ.dist(cx, cz, t.x, t.z) < Math.min(far, 170); };
// nearest shore of the lake or well for filling bottles
W.waterNear = (x, z) => { for (const w of W.wells) if (OZ.dist(x, z, w.x, w.z) < 2.4) return 'well'; for (const [a, b] of [[0, 0], [1.6, 0], [-1.6, 0], [0, 2.2], [0, -1.6]]) if (W.height(x + a, z + b) < 0) return 'lake'; return null; };
})();
