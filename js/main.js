// Oscar Z: start-up, day and night, weather, saving, the rescue
(function () {
const OZ = window.OZ, T = window.THREE, W = OZ.world, E = OZ.ent, P = OZ.player, U = OZ.ui, clamp = OZ.clamp, lerp = OZ.lerp, smooth = OZ.smooth, $ = id => document.getElementById(id);
const coarse = matchMedia('(pointer:coarse)').matches, KEY = 'oscarz.save.v1', SKEY = 'oscarz.set.v1';
OZ.set = { quality: coarse ? 'med' : 'high', sens: 1, master: .9, sound: .9, amb: .8, ui: .7, music: .6, explore: 1, look: 'ps2', invert: 0, bob: 1 }; try { Object.assign(OZ.set, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) { } OZ.saveSet = () => { try { localStorage.setItem(SKEY, JSON.stringify(OZ.set)); } catch (e) { } };
OZ.assets = { chars: null, props: {} }; OZ.viewFar = 200; OZ.fogFar = 260;
const G = OZ.game = { running: false, s: null, light: 1, fogK: 1, rain: 0, fov: 70, wave: null, heli: null, muzzle: 0, ended: false };
let ren, scene, cam, sun, hemi, torch, pl = [], rain, px = 1, slow = 0, fast = 0, time = 0;

// ---------- renderer ----------
function initGL() {
  ren = OZ.ren = new T.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.05; scene = OZ.scene = new T.Scene(); scene.fog = new T.Fog(0x8899a0, 30, 260); cam = OZ.camera = new T.PerspectiveCamera(70, 1, .05, 1200); scene.add(cam);
  hemi = new T.HemisphereLight(0xffffff, 0x554433, 1); sun = new T.DirectionalLight(0xffffff, 2); sun.shadow.mapSize.set(1536, 1536); const c = sun.shadow.camera; c.left = c.bottom = -38; c.right = c.top = 38; c.near = 1; c.far = 160; sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; scene.add(hemi, sun, sun.target); torch = new T.SpotLight(0xfff0cf, 0, 46, .52, .55, 1.1); torch.position.set(.15, -.1, 0); torch.target.position.set(0, -.05, -5); cam.add(torch, torch.target); for (let i = 0; i < 2; i++) { const p = new T.PointLight(0xff9040, 0, 16, 1.6); scene.add(p); pl.push(p); }
  initPost(); addEventListener('resize', size); size(); $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); G.save(); U.toast('Graphics paused. Reload the page if it does not come back.', 'bad'); });
}
// ---------- the picture: the world is drawn small, then graded, dithered and scaled up like an early-2000s console ----------
let rt = null, pq, pmat, pcam; const RETRO = 448;
function initPost() {
  pcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); pmat = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, res: { value: new T.Vector2(1, 1) }, time: { value: 0 }, retro: { value: 1 }, low: { value: 0 }, night: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D t;uniform vec2 res;uniform float time,retro,low,night;varying vec2 v;
float b2(vec2 a){a=floor(a);return fract(a.x*.5+a.y*a.y*.75);} float b4(vec2 a){return b2(.5*a)*.25+b2(a);} float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
 vec2 uv=v; if(retro>.5){vec2 p=v*res+.5,i=floor(p),f=p-i;f=clamp((f-.5)*2.+.5,0.,1.);uv=(i+f-.5)/res;}
 vec3 c=texture2D(t,uv).rgb; vec2 q=vec2(3.5)/res; vec3 g=vec3(0.);
 g+=max(texture2D(t,uv+q*vec2(1.,.6)).rgb-.75,0.);g+=max(texture2D(t,uv+q*vec2(-1.,.6)).rgb-.75,0.);g+=max(texture2D(t,uv+q*vec2(.6,-1.)).rgb-.75,0.);g+=max(texture2D(t,uv+q*vec2(-.6,-1.)).rgb-.75,0.);
 gl_FragColor=vec4(c+min(g,vec3(3.))*.11,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 c=gl_FragColor.rgb; float l=dot(c,vec3(.299,.587,.114));
 c=mix(vec3(l),c,.84-low*.6); c+=mix(vec3(-.012,.012,.02),vec3(.03,.012,-.03),smoothstep(.1,.75,l))*(1.-low); c=mix(c,c*c*(3.-2.*c),.32*(1.-night)); c=pow(max(c,0.),vec3(1.-.24*night));
 vec2 e=(v-.5)*vec2(1.05,1.); c*=1.-dot(e,e)*(.62+night*.3);
 c+=(h(floor(v*res)+fract(time)*61.)-.5)*(.026+night*.02);
 if(retro>.5){float n=40.;c=floor(c*n+b4(v*res))/n;}
 gl_FragColor=vec4(c,1.);}` });
  pq = new T.Scene(); const m = new T.Mesh(new T.PlaneGeometry(2, 2), pmat); m.frustumCulled = false; pq.add(m);
}
function target(w, h, msaa, retro) {
  w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (rt && rt.width === w && rt.height === h && rt.samples === msaa) return; if (rt) rt.dispose();
  rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: msaa, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }); pmat.uniforms.t.value = rt.texture; pmat.uniforms.res.value.set(w, h);
  if (G.noPost === undefined) { const gl = ren.getContext(); ren.setRenderTarget(rt); G.noPost = gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE; ren.setRenderTarget(null); }
}
function size(e) { // the panel is only redrawn when the window itself changed
  const w = innerWidth, h = innerHeight, q = OZ.set.quality, dpr = devicePixelRatio || 1, retro = OZ.set.look === 'ps2', cap = { low: 1, med: 1.35, high: 2 }[q];
  if (retro) { ren.setPixelRatio(Math.min(dpr, coarse ? 1.6 : 1.5)); const k = clamp(RETRO * (q === 'low' ? .85 : q === 'high' && !coarse ? 1.2 : 1) / Math.min(w, h), .2, 1.4) * Math.sqrt(px); target(w * k, h * k, 0); }
  else { const pr = Math.min(dpr, coarse ? Math.min(cap, 1.6) : cap) * px; ren.setPixelRatio(pr); target(w * pr, h * pr, coarse || q === 'low' ? 0 : 4); }
  pmat.uniforms.retro.value = retro ? 1 : 0; ren.setSize(w, h, false); cam.aspect = w / h; G.fov = w < h ? 78 : h < 500 ? 62 : 68; cam.fov = G.fov; cam.updateProjectionMatrix(); if (e && U.open) U.render();
}
function present() {
  if (G.noPost) return ren.render(scene, cam); const u = pmat.uniforms; u.time.value = time; u.night.value = 1 - G.light; u.low.value = lerp(u.low.value, P.st && P.st.hp < 30 ? .5 - P.st.hp / 60 : 0, .08);
  ren.setRenderTarget(rt); ren.render(scene, cam); ren.setRenderTarget(null); ren.render(pq, pcam);
}
OZ.applyQuality = () => { px = 1; const q = OZ.set.quality, sh = q === 'high'; ren.shadowMap.enabled = sh; ren.shadowMap.type = T.PCFSoftShadowMap; sun.castShadow = sh; scene.traverse(o => { if (o.material && o.material.needsUpdate !== undefined && !o.isSprite) o.material.needsUpdate = true; }); W.grass.visible = q !== 'low'; W.gx = 1e9; size(); };

// ---------- sky, light, weather ----------
const C = (h) => new T.Color(h), SKY = [[0, 0x0b1526, 0x1b2a3c, 0x7f9cc8, .75], [4.6, 0x0d182a, 0x223044, 0x7f9cc8, .75], [6, 0x3a5272, 0xd08a5c, 0xffa468, 1.1], [7.6, 0x4a7ba6, 0xc4c2ae, 0xffdcae, 2.1], [12, 0x4a86b8, 0xb9ccd0, 0xfff0d8, 2.75], [17, 0x4a7ca8, 0xc9c0a4, 0xffdfae, 2.3], [19.2, 0x3d4f72, 0xd8794a, 0xff8f50, 1.25], [20.6, 0x141f34, 0x3c3444, 0x7f9cc8, .7], [24, 0x0b1526, 0x1b2a3c, 0x7f9cc8, .75]].map(k => [k[0], C(k[1]), C(k[2]), C(k[3]), k[4]]), top = C(0), hor = C(0), sc = C(0), grey = C(0), white = C(0xffffff), moonC = C(0x5f7796), SV = new T.Vector3(), MV = new T.Vector3();
const WX = { clear: [.32, 285, 0], cloudy: [.62, 235, 0], fog: [.8, 85, 0], rain: [.95, 160, .7], storm: [1.05, 130, 1] };
function weather(dt) {
  const s = G.s; if ((s.wxT -= dt) <= 0) { const r = Math.random(); s.wx = G.wave ? 'cloudy' : s.wx === 'rain' && r < .35 ? 'storm' : r < .42 ? 'clear' : r < .68 ? 'cloudy' : r < .8 ? 'fog' : 'rain'; s.wxT = s.wx === 'fog' ? OZ.rand(80, 150) : s.wx === 'rain' || s.wx === 'storm' ? OZ.rand(90, 170) : OZ.rand(150, 300); }
  const w = WX[s.wx] || WX.clear, k = Math.min(1, dt * .09); G.cloud = lerp(G.cloud === undefined ? w[0] : G.cloud, w[0], k); G.far = lerp(G.far || w[1], w[1], k); G.rain = lerp(G.rain, w[2], k * 1.2); if (G.rain < .02) G.rain = 0; if (s.wx === 'storm' && Math.random() < dt * .06) { G.bolt = 1; setTimeout(() => OZ.audio.play('thunder', .9, OZ.rand(.85, 1.1)), OZ.rand(300, 1800)); } G.bolt = Math.max(0, (G.bolt || 0) - dt * 4);
}
function sky(dt) {
  const c = G.s.clock; let i = 0; while (i < SKY.length - 2 && c >= SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], k = clamp((c - a[0]) / (b[0] - a[0]), 0, 1); top.lerpColors(a[1], b[1], k); hor.lerpColors(a[2], b[2], k); sc.lerpColors(a[3], b[3], k); let I = lerp(a[4], b[4], k); const day = G.light = smooth(4.8, 7.4, c) * smooth(20.6, 18.4, c), cl = clamp((G.cloud - .4) / .6, 0, 1);
  const g = hor.r * .3 + hor.g * .5 + hor.b * .2; grey.setRGB(g * .82, g * .88, g * .9); hor.lerp(grey, cl * .85); grey.multiplyScalar(.75); top.lerp(grey, cl * .85); I *= 1 - cl * .72; if (G.bolt) { hor.addScalar(G.bolt * .5); top.addScalar(G.bolt * .4); }
  const an = (c - 6) / 14 * Math.PI; SV.set(Math.cos(an), Math.max(.12, Math.sin(an)), .42).normalize(); MV.set(-.35, .75, -.5).normalize(); const L = c > 5.4 && c < 20.1 ? SV : MV; const u = W.skyMat.uniforms; u.top.value.copy(top); u.hor.value.copy(hor); u.sun.value.set(Math.cos(an), Math.sin(an), .42).normalize(); u.sunC.value.copy(sc).multiplyScalar(day * (1 - cl)); u.moon.value.copy(MV); u.night.value = 1 - day; u.stars.value = (1 - day) * (1 - cl); u.cloud.value = G.cloud;
  sun.color.copy(sc); sun.intensity = I; sun.position.set(P.x + L.x * 80, P.y + L.y * 80, P.z + L.z * 80); sun.target.position.set(P.x, P.y, P.z); hemi.color.copy(top).lerp(hor, .5).lerp(white, .35 * day).lerp(moonC, .62 * (1 - day)); hemi.groundColor.set(0x5a5238).multiplyScalar(.34 + day * .66); hemi.intensity = .95 + day * 1.05 + (G.bolt || 0) * 2 - cl * day * .25; G.eye = lerp(G.eye || 1, P.indoors ? 1 + day * .85 : 1, .05); hemi.groundColor.multiplyScalar(1 + (G.eye - 1) * 2.4); ren.toneMappingExposure = 1.05 * G.eye;
  const q = OZ.set.quality === 'low' ? .72 : 1; OZ.fogFar = G.far * q * lerp(.8, 1, day); OZ.viewFar = Math.min(OZ.fogFar, 190); G.fogK = clamp(G.far / 200, .5, 1); scene.fog.color.copy(hor); scene.fog.near = OZ.fogFar * (G.far < 120 ? .04 : .22); scene.fog.far = OZ.fogFar; const wu = W.waterMat.uniforms; wu.sky.value.copy(hor).lerp(top, .35); wu.deep.value.setRGB(.012, .045, .05).multiplyScalar(.25 + day); wu.sun.value.copy(L); wu.sunC.value.copy(sc).multiplyScalar(I * .35); wu.fogC.value.copy(hor); wu.fogN.value = scene.fog.near; wu.fogF.value = scene.fog.far;
  W.lamp.material.opacity = (Math.sin(time * 2.2) > .1 ? 1 : .12) * (G.far < 120 ? .5 : 1);
}
function initRain() { const n = 420, p = new Float32Array(n * 6), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); rain = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xb8c8cc, transparent: true, opacity: .34 })); rain.frustumCulled = false; rain.d = Array.from({ length: n }, () => [OZ.rand(-11, 11), OZ.rand(0, 12), OZ.rand(-11, 11)]); scene.add(rain); }
function updRain(dt) { rain.visible = G.rain > .05 && !P.indoors; if (!rain.visible) return; const p = rain.geometry.attributes.position, a = p.array, n = Math.floor(rain.d.length * G.rain); for (let i = 0; i < n; i++) { const d = rain.d[i]; d[1] -= dt * 21; if (d[1] < -2) { d[0] = OZ.rand(-11, 11); d[1] = 10; d[2] = OZ.rand(-11, 11); } const x = P.x + d[0], y = P.y + d[1], z = P.z + d[2], k = i * 6; a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = x + .05; a[k + 4] = y + .5; a[k + 5] = z; } rain.geometry.setDrawRange(0, n * 2); p.needsUpdate = true; }

// ---------- saving ----------
const blank = () => ({ v: 1, time: 0, born: 0, clock: 7.2, day: 1, kills: 0, bandits: 0, murders: 0, hunted: 0, fish: 0, crafted: 0, deaths: 0, havenAnger: 0, campDown: {}, havenDown: {}, parts: {}, got: {}, looted: {}, drops: [], placed: [], felled: [], marks: [], wx: 'clear', wxT: 160, wendell: 0 });
G.info = () => { const o = read(); if (!o) return ''; const h = Math.floor(o.clock), m = Math.floor(o.clock % 1 * 12) * 5, p = W.placeAt(o.p.x, o.p.z, 30); return 'Day ' + o.day + ', ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + (p ? ', ' + p.name : ''); };
G.data = () => { const s = G.s, o = Object.assign({}, s, { at: Date.now(), p: { x: +P.x.toFixed(2), z: +P.z.toFixed(2), y: +P.y.toFixed(2), yaw: +P.yaw.toFixed(2), inv: P.inv, gear: P.gear, st: P.st, sel: P.sel, carry: P.carry || 0 } }); o.placed = s.placed.map(q => { const c = {}; for (const k in q) if (k[0] !== '_') c[k] = q[k]; return c; }); return o; };
G.save = () => { if (!G.s || P.dead || !G.running) return; try { const j = JSON.stringify(G.data()); localStorage.setItem(KEY, j); OZ.cloud.push(j); } catch (e) { } }; const read = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && o.v === 1 && o.p && Array.isArray(o.p.inv) ? o : null; } catch (e) { return null; } };
// optional: the same save on phone and computer, through the page's private store
OZ.cloud = { ref: null, busy: false, last: 0, async init() { try { const c = window.claude; if (!c || !c.use) return; const lim = p => Promise.race([p, new Promise((_, n) => setTimeout(() => n(new Error('slow')), 8000))]); const db = await lim(c.use('db')), us = await lim(c.use('user')); if (!db || !us) return; const id = await lim(us.id()); if (!id) return; this.ref = db.doc('data/users/' + id + '/save1'); const sn = await lim(this.ref.get()); if (sn.exists) { const d = JSON.parse(sn.data().json), l = read(); if (d && d.v === 1 && d.p && (!l || d.at > l.at + 4000)) { if (!G.running) { localStorage.setItem(KEY, JSON.stringify(d)); U.title(true); } } } } catch (e) { this.ref = null; } }, push(j) { if (!this.ref || this.busy || Date.now() - this.last < 45000) return; this.busy = true; this.last = Date.now(); Promise.resolve(this.ref.set({ json: j, at: Date.now() })).catch(() => { }).finally(() => { this.busy = false; }); } };

// ---------- life and death ----------
function shore() { P.spawn(OZ.rand(-1.2, 1.2), 440, 0); P.safeT = 14; }
function setup() { E.clear(); for (const t of W.trees) if (t.gone || t.lift) W.standTree(t); for (const n of G.s.felled) if (W.trees[n]) W.fellTree(W.trees[n]); for (const d of W.doors) { d.broken = false; d.hp = 70; d.open = false; d.a = 0; d.col.on = true; d.mesh.visible = true; d.mesh.rotation.y = d.base; } P.setupGround(); OZ.placed.load(); G.wave = null; G.ended = false; G.at = null; if (G.heli) { scene.remove(G.heli.m); G.heli = null; } W.gx = 1e9; G.cloud = undefined; G.far = 0; G.rain = 0; P.dirty = 1; }
G.begin = fresh => {
  const o = fresh ? null : read(); if (o) { const p = o.p; delete o.p; G.s = Object.assign(blank(), o); P.inv = p.inv; P.gear = p.gear; P.st = p.st; P.sel = p.sel || 0; P.setCarry(p.carry || 0); P.dead = false; P.busy = null; setup(); P.spawn(p.x, p.z, p.yaw); P.y = p.y; P.safeT = 5; } else { G.s = blank(); P.fresh(); setup(); shore(); }
  if (coarse) OZ.input.mode(true); else OZ.input.mode(OZ.input.touch); G.running = true; $('title').classList.add('off'); $('hud').hidden = false; U.closeAll(); U.dirty(); P.dressView(); if (!o) { U.flash('You washed up at South Landing. Search the crates on the pier.', 9000); setTimeout(() => G.running && G.s.time < 60 && U.flash('Open the book to build and craft. The journal says how to get out.', 8000), 14000); } };
G.toTitle = () => { G.save(); G.running = false; OZ.audio.hush(); OZ.audio.music('theme', .8); $('hud').hidden = true; $('title').classList.remove('off'); OZ.input.reset(); OZ.input.unlock(); U.title(!!read()); };
G.die = why => { if (P.dead) return; P.dead = true; P.aim = 0; P.busy = null; P.stopPlacing(); P.ride = P.sit = P.climb = null; P.dropCarry(); G.wave = null; OZ.audio.play('zdie', .8, 1.2); OZ.input.reset(); setTimeout(() => { if (!P.dead) return; U.dead(why); }, 2300); };
G.respawn = () => { // your gear stays where you fell
  const s = G.s, x = P.x, z = P.z, keep = []; for (const it of P.inv.concat(Object.values(P.gear))) if (it) keep.push(it); keep.forEach((it, i) => { const a = i * 2.4, r = .4 + i * .09; P.dropItem(it, x + Math.sin(a) * r, z + Math.cos(a) * r); }); s.grave = keep.length ? { x, z } : null; s.deaths++; s.born = s.time; s.kills = s.bandits = s.hunted = s.fish = s.crafted = 0; if (!(s.clock > 6 && s.clock < 17)) { s.clock = 7; s.day++; } const d = s.drops; if (d.length > 120) d.splice(0, d.length - 120); P.fresh(); E.clear(); if (s.bed && (s.placed.some(o => o.type === 'bed') || OZ.build.beds())) { P.spawn(s.bed[0], s.bed[2], 0); P.y = s.bed[1] + .1; P.safeT = 10; } else { s.bed = null; shore(); } G.ended = false; U.dirty(); P.dressView(); G.save(); };
G.sleep = o => { const s = G.s; if (E.zeds.some(e => !e.dead && (e.st === 'chase' || OZ.dist(e.x, e.z, P.x, P.z) < 14)) || E.npcs.some(n => !n.dead && n.hostileTo(P) && OZ.dist(n.x, n.z, P.x, P.z) < 50)) return U.toast('Not with something that close.', 'bad'); if (s.clock > 7 && s.clock < 17.5 && P.st.hp > 80) return U.toast('You are not tired. Come back in the evening.'); if (G.wave) return; P.doBusy('Sleeping', 2.6, () => { let h = (s.clock < 6.5 ? 6.5 : s.clock > 17 ? 30.5 : s.clock + 6) - s.clock; s.clock += h; if (s.clock >= 24) { s.clock -= 24; s.day++; } s.time += h * 40; const S = P.st; S.food = Math.max(6, S.food - h * 1.6); S.water = Math.max(6, S.water - h * 2); S.hp = Math.min(100, S.hp + h * 5); S.stam = 100; S.warm = Math.max(S.warm, 60); S.wet = 0; if (o) s.bed = [o.x, o.y, o.z]; for (const f of s.placed) if (f.type === 'fire') { f.fuel = 0; f.lit = 0; } E.clear(); P.safeT = 6; G.save(); U.toast('Morning of day ' + s.day + '.', 'good'); }); P.busy.cancel = false; };
G.torch = () => { P.lightOn = !P.lightOn; OZ.audio.play('dry', .4, 1.5); };
G.damagePlaced = (o, d) => { o.hp = (o.hp === undefined ? 90 : o.hp) - d; OZ.audio.at('chop', o.x, o.z, .8); if (o.hp <= 0) { if (OZ.build.kinds[o.type]) { OZ.build.broke(o); return OZ.placed.remove(o); } for (const it of o.inv || []) P.dropItem(it, o.x + OZ.rand(-.6, .6), o.z + OZ.rand(-.6, .6)); OZ.placed.remove(o); } };

// ---------- the radio and the rescue ----------
const PARTS = ['q_fuse', 'q_coax', 'q_batt'];
G.radioLabel = () => { const s = G.s, n = PARTS.filter(k => s.parts[k]).length; if (G.wave) return 'Signal is out. Hold on'; if (PARTS.some(k => !s.parts[k] && P.count(k))) return 'Fit the part'; return n === 3 ? 'Call for help' : 'Dead radio (' + n + '/3 parts)'; };
G.useRadio = () => {
  const s = G.s; if (G.wave || G.heli) return; const k = PARTS.find(q => !s.parts[q] && P.count(q)); if (k) return P.doBusy('Fitting the ' + OZ.ITEMS[k].name.toLowerCase(), 2.2, () => { P.take(k, 1); s.parts[k] = 1; const n = PARTS.filter(q => s.parts[q]).length; U.toast(n === 3 ? 'The dials light up. The radio works.' : n + ' of 3 parts fitted.', 'good'); OZ.audio.play(n === 3 ? 'radio' : 'craft', .8); G.save(); }, 'craft');
  if (PARTS.some(q => !s.parts[q])) return U.toast('Still missing: ' + PARTS.filter(q => !s.parts[q]).map(q => OZ.ITEMS[q].name.toLowerCase()).join(', ') + '. The journal says where to look.');
  P.doBusy('Calling on every channel', 3, () => { OZ.audio.play('radio', 1); G.wave = { t: 120 }; U.flash('"Ridge Mast, we hear you. Two minutes. Keep your head down."', 8000); OZ.noise(W.mast.x, W.mast.z, 400, P); });
};
function heliMesh() { const g = new T.Group(), b = new T.Mesh(OZ.mergeParts([['b', [2.2, 2, 5], [0, 1.6, 0], 0, 0xb8452c], ['b', [1.9, 1.3, 1.4], [0, 1.4, 3], 0, 0x1c2a2c], ['b', [.6, .7, 5.4], [0, 2.1, -5], 0, 0xb8452c], ['b', [.2, 1.8, 1], [0, 3, -7.4], 0, 0xe7e2d0], ['b', [2.24, .5, 5.02], [0, 1.9, 0], 0, 0xe7e2d0], ['b', [2.26, 1.3, 1.6], [0, 1.5, .4], 0, 0x1c2220], ['b', [.12, .12, 4.4], [1, .12, .2], 0, 0x333a38], ['b', [.12, .12, 4.4], [-1, .12, .2], 0, 0x333a38], ['b', [.4, .7, .4], [0, 2.9, 0], 0, 0x333a38]]), OZ.itemMat); g.add(b); const r = new T.Mesh(OZ.mergeParts([['b', [13, .06, .4], [0, 3.3, 0], 0, 0x2a3030], ['b', [.4, .06, 13], [0, 3.32, 0], 0, 0x2a3030]]), OZ.itemMat); g.add(r); g.r = r; return g; }
function rescue(dt) {
  if (G.wave) { G.wave.t -= dt; if (OZ.dist(P.x, P.z, W.mast.x, W.mast.z) > 110) { G.wave = null; U.toast('You left the ridge and the signal died. Call again when you are ready.', 'bad'); return; } if (Math.random() < dt * .25) OZ.noise(P.x, P.z, 90, P); if (G.wave.t <= 0) { G.wave = null; const x = W.mast.x - 6, z = W.mast.z + 20, m = heliMesh(); scene.add(m); G.heli = { m, x, z, h: 46, ready: false, t: 90 }; U.flash('The helicopter is here. Get to it!', 8000); } }
  const h = G.heli; if (h) { const gy = W.height(h.x, h.z); h.h = Math.max(0, h.h - dt * (h.h > 8 ? 9 : 3)); h.ready = h.h < .2; h.m.position.set(h.x + h.h * .6, gy + h.h, h.z + h.h * 1.4); h.m.rotation.y = 2.4; h.m.r.rotation.y = time * 22; OZ.audio.loop('heli', clamp(1 - OZ.dist(P.x, P.z, h.x, h.z) / 160, .1, .8)); if (h.ready && (h.t -= dt) < 0) { scene.remove(h.m); G.heli = null; U.toast('They could not wait any longer. Call again.', 'bad'); } } else OZ.audio.loop('heli', 0);
}
G.win = () => { G.ended = true; G.s.rescued = 1; if (G.heli) scene.remove(G.heli.m); G.heli = null; E.clear(); P.safeT = 30; G.save(); U.win(); };

// ---------- frame ----------
let oneT = 12;
function audioMix(dt) {
  const n = 1 - G.light, A = OZ.audio, S = P.st, still = U.open === 'pause' || U.open === 'settings' || U.open === 'how'; A.inside(P.indoors); const ins = P.indoors ? .7 : 1;
  A.loop('day', G.light * .42 * ins * (1 - G.rain * .7)); A.loop('night', n * .42 * ins * (1 - G.rain * .7)); A.loop('rain', G.rain * .55 * ins); A.loop('fire', P.fireD < 14 ? (1 - P.fireD / 14) * .7 : 0);
  A.loop('heart', !still && !P.dead && S.hp < 32 ? clamp(1.1 - S.hp / 34, .15, .9) : 0); A.loop('breath', !still && !P.dead && !P.swim && (P.puffed || S.stam < 24) ? .55 : 0);
  if (!still && (oneT -= dt) < 0) { // now and then the valley makes a noise of its own
    oneT = OZ.rand(16, 46); const pan = OZ.rand(-.8, .8), r = Math.random(); if (P.indoors) A.play('creak', OZ.rand(.25, .5), OZ.rand(.85, 1.1), pan); else if (G.rain < .4) { if (r < .13) A.play('farshot', OZ.rand(.25, .5), OZ.rand(.9, 1.05), pan); else if (n > .6) A.play('owl', OZ.rand(.25, .5), OZ.rand(.92, 1.05), pan); else if (r < .8) A.play('crow', OZ.rand(.2, .45), OZ.rand(.9, 1.1), pan); }
  }
  const hot = E.zeds.filter(e => !e.dead && (e.st === 'chase' || e.st === 'attack') && e.tgt === P && OZ.dist(e.x, e.z, P.x, P.z) < 30).length + E.npcs.filter(e => !e.dead && e.tgt === P && e.hostileTo(P) && e.lost < 5).length * 2; G.heat = lerp(G.heat || 0, hot >= 2 || G.wave ? 1 : 0, Math.min(1, dt * (hot >= 2 ? 1.5 : .25)));
  if (P.dead) return A.music('death', .9, true); if (G.ended) return A.music('end', .9, true); if (G.wave || G.heli) return A.music('stand', .9); if (G.heat > (A.track() === 'chase' ? .15 : .3)) return A.music('chase', .8);
  const hv = W.place('haven'), home = OZ.dist(P.x, P.z, hv.x, hv.z) < (A.track() === 'haven' ? 46 : 34) && !(G.s.havenAnger > 0), x = OZ.set.explore; if (home && x) return A.music('haven', .7);
  A.music(x === 2 || x === 1 && (G.s.time + 40) % 330 < 130 ? n > .55 ? 'night' : 'day' : null, .85);
}
function lights() { const f = G.fires || []; pl.forEach((p, i) => { if (i === 1 && G.muzzle > 0) { p.position.set(P.x - Math.sin(P.yaw), P.y + 1.5, P.z - Math.cos(P.yaw)); p.color.setHex(0xffc070); p.intensity = 26; return; } const q = f[i]; if (q && q[0] < 60) { p.position.set(q[1].x, q[1].y + .9, q[1].z); p.color.setHex(0xff8a3a); p.intensity = (15 + Math.sin(time * 11 + i) * 2 + Math.sin(time * 23) * 1.5) * lerp(1, .35, G.light); } else p.intensity = 0; }); torch.intensity = P.lightOn && !P.dead ? lerp(46, 16, G.light) : 0; }
G.tick = dt => { // one step of the simulation
  const s = G.s, night = s.clock < 5.5 || s.clock > 20.5; s.time += dt; s.clock += dt * (night ? 9 / 330 : 15 / 1080); if (s.clock >= 24) { s.clock -= 24; s.day++; U.toast('Day ' + s.day + '. Still here.'); } if (s.havenAnger > 0) s.havenAnger -= dt; G.muzzle -= dt; OZ.input.poll(dt); if (!P.dead) P.update(dt, time); E.update(dt, P); OZ.placed.update(dt, time); weather(dt); rescue(dt); W.updateDoors(dt, P.x, P.z); W.updateTrees(dt); OZ.build.update(dt, time);
  const at = W.placeAt(P.x, P.z, -4), id = at ? at.id : null; if (id && id !== G.at) { G.at = id; s.been = s.been || {}; const first = !s.been[id]; s.been[id] = 1; if (first || s.time - (G.atT || -999) > 60) { U.place(at.name, at.safe ? 'Safe ground' : at.bandits ? 'Bandit ground' : ''); if (first) OZ.audio.play('sting', .7); } G.atT = s.time; }
  if (s.grave && OZ.dist(s.grave.x, s.grave.z, P.x, P.z) < 3) s.grave = null; for (const m of s.marks) if (m.cache && OZ.dist(m.x, m.z, P.x, P.z) < 3) { s.marks.splice(s.marks.indexOf(m), 1); break; } if ((G.sv = (G.sv || 15) - dt) < 0) { G.sv = 15; G.save(); }
};
G.draw = dt => { W.uT.value = time; sky(dt); updRain(dt); lights(); P.applyCam(cam, dt); W.updateGrass(P.x, P.z); W.cull(P.x, P.z, OZ.fogFar); W.water.visible = P.z > 120; present(); };
let last = 0; function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; if (!G.running || document.hidden || OZ.freeze) return; const dt = Math.min(.05, raw); time += dt; if (G.resize) { G.resize = 0; size(); } const stop = U.open && ['pause', 'settings', 'how', 'win'].includes(U.open) || OZ.input.lost; OZ.input.watch(t); if (!stop) G.tick(dt); U.frame(dt, cam); audioMix(dt); G.draw(dt);
  if (raw < .25) { if (raw > 1 / 34) slow++; else slow = Math.max(0, slow - .5); if (raw < 1 / 52) fast++; else fast = 0; if (slow > 70 && px > .62) { px = Math.max(.62, px - .12); slow = 0; G.resize = 1; } if (fast > 900 && px < 1) { px = Math.min(1, px + .08); fast = 0; G.resize = 1; } } }

// ---------- loading ----------
const tl = new T.TextureLoader(), tex = u => new Promise((ok, no) => tl.load('assets/img/' + u, t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; ok(t); }, undefined, () => no(new Error(u))));
async function loadModels() { if (!OZ.loadModels) return; await OZ.loadModels(); }
function icons() { // food, gear and tools have painted icons; weapons are photographed from their own 3D models
  const N = 384, M = 192, cv = document.createElement('canvas'), tmp = document.createElement('canvas'); cv.width = cv.height = M; tmp.width = tmp.height = N; const c = cv.getContext('2d'), tc = tmp.getContext('2d', { willReadFrequently: true }), s = new T.Scene(), k = new T.PerspectiveCamera(16, 1, .01, 60); OZ.iconImg = [];
  s.add(new T.HemisphereLight(0xffffff, 0xa89a80, 2.6)); for (const [col, i, x, y, z] of [[0xfff3dc, 4.6, -1, 2, 2.4], [0xbfd6e6, 3.4, 1.6, -.4, 1.2], [0xffffff, 3, 0, 1.5, -2]]) { const d = new T.DirectionalLight(col, i); d.position.set(x, y, z); s.add(d); }
  const pr = ren.getPixelRatio(), ex = ren.toneMappingExposure, bx = new T.Box3(), ctr = new T.Vector3(), sz = new T.Vector3(); ren.setPixelRatio(1); ren.setSize(N, N, false); ren.setClearColor(0, 0); ren.toneMappingExposure = ex * 1.02;
  for (const id in OZ.ITEMS) {
    const g = OZ.ITEMS[id]; if (g.cat !== 'weapon') { OZ.icons[id] = 'assets/img/i/' + id + '.webp'; OZ.iconImg.push(Object.assign(new Image(), { src: OZ.icons[id] })); continue; }
    const w = new T.Group(), q = new T.Group(); const roll = new T.Group(); roll.add(OZ.itemMesh(id)); roll.rotation.z = /axe$/.test(id) ? -1.57 : 0; w.add(roll); w.rotation.y = 1.57; q.add(w); q.rotation.set(.12, g.gun ? -.28 : -.2, g.gun ? id === 'pistol' ? -.3 : -.62 : -.8); q.updateMatrixWorld(true); s.add(q); bx.setFromObject(q); bx.getCenter(ctr); bx.getSize(sz); const r = Math.hypot(sz.x, sz.y) * .5;
    k.position.set(ctr.x, ctr.y, ctr.z + r / Math.tan(.1396) + sz.z * .5); k.lookAt(ctr); ren.render(s, k); tc.clearRect(0, 0, N, N); tc.drawImage(ren.domElement, 0, 0, N, N);
    const d = tc.getImageData(0, 0, N, N).data; let x0 = N, y0 = N, x1 = 0, y1 = 0; for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x += 2) if (d[(y * N + x) * 4 + 3] > 30) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const W0 = x1 - x0 + 4, H0 = y1 - y0 + 4, f = M * .96 / Math.max(W0, H0); c.clearRect(0, 0, M, M); if (x1 > x0) { c.shadowColor = 'rgba(235,228,205,.55)'; c.shadowBlur = 3; c.imageSmoothingQuality = 'high'; c.drawImage(tmp, x0 - 2, y0 - 2, W0, H0, (M - W0 * f) / 2, (M - H0 * f) / 2, W0 * f, H0 * f); } OZ.icons[id] = cv.toDataURL('image/png'); s.remove(q);
  }
  ren.toneMappingExposure = ex; ren.setPixelRatio(pr); size();
}
async function start(hot) {
  try {
    $('hud').hidden = true; initGL(); U.progress(.08); const names = ['grass.jpg', 'siding.jpg', 'roof.jpg', 'floor.jpg', 'pine.png', 'tuft.png', 'brick.webp', 'asphalt.webp', 'paving.webp', 'plaster.webp', 'rust.webp', 'metal.webp', 'planks.webp', 'wallpaper.webp', 'tile.webp', 'bark.webp', 'thatch.webp', 'fronts.webp'], tx = {}; await Promise.all(names.map(async (n, i) => { tx[n.split('.')[0]] = await tex(n); U.progress(.1 + i * .01); })); U.progress(.26, 'Hauling in the wrecks'); await loadModels().catch(e => { console.warn('models', e); }); U.progress(.45, 'Raising the hills'); await new Promise(r => setTimeout(r, 30));
    W.build(scene, tx); U.progress(.6, 'Waking the infected'); E.init(scene); P.initView(cam); initRain(); icons(); U.progress(.92, 'Almost there'); U.initHud(); OZ.input.bind(); OZ.applyQuality(); await new Promise(r => setTimeout(r, 30));
    // draw one frame behind the title so the shaders are ready before play
    G.s = blank(); P.fresh(); P.spawn(0, 440, 0); setup(); sky(0); for (const k of ['zA', 'zB', 'bandit', 'friend']) { const v = E.makeVis(k); scene.add(v.root); v.root.position.set(0, 1, 430); v._tmp = 1; (start.v || (start.v = [])).push(v); } G.draw(0); start.v.forEach(v => scene.remove(v.root));
    U.progress(1); U.title(!!read()); OZ.audio.music('theme', .8); if (window.ozApp) OZ.audio.start(); else for (const ev of ['pointerup', 'keydown']) document.addEventListener(ev, () => OZ.audio.start(), { once: true }); OZ.ready = true; requestAnimationFrame(t => { last = t; frame(t); }); OZ.cloud.init(); if (hot && hot.play && read()) G.begin(false);
  } catch (e) { console.error(e); $('bar').hidden = true; $('load').textContent = /webgl/i.test(e.message) ? 'This browser could not start 3D graphics. Try Chrome or Safari with hardware acceleration on.' : 'The game could not load. Check your connection and reload the page.'; }
}
addEventListener('visibilitychange', () => { if (document.hidden) { G.save(); if (OZ.audio.ctx) OZ.audio.ctx.suspend().catch(() => { }); } else if (OZ.audio.ctx) OZ.audio.ctx.resume().catch(() => { }); }); addEventListener('pagehide', () => G.save());
const cl = window.claude; if (cl && cl.hot && cl.hot.snapshot) cl.hot.snapshot(() => { G.save(); return { play: G.running }; }); if (cl && cl.hot && cl.hot.ready) cl.hot.ready(start); else start(cl && cl.hot && cl.hot.data || {});
})();
