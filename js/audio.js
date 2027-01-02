// Oscar Z: sound. Short clips are decoded once; music is loaded one track at a time and cross-faded.
// master -> effects, nature, menus, music: each has its own slider in Settings, Sound
(function () {
const OZ = window.OZ;
const BUS = {
  amb: ['day', 'night', 'rain', 'fire', 'thunder', 'crow', 'owl', 'farshot', 'creak'],
  ui: ['bagopen', 'bagclose', 'tick', 'deny', 'wear', 'drop', 'pickup', 'pkcan', 'pkgun', 'pkammo', 'pkbottle', 'pkwood', 'sting', 'rummage', 'page'],
  fx: ['rifle', 'pistol', 'reload', 'dry', 'swing', 'hit', 'chop', 'step', 'stepwood', 'groan1', 'groan2', 'groan3', 'screech1', 'screech2', 'zattack', 'zdie', 'hurt', 'eat', 'drink', 'bandage', 'craft', 'heli', 'radio', 'dooropen', 'doorshut', 'heart', 'breath', 'treefall', 'logset', 'hammer', 'cans']
};
const busOf = {}, NAMES = []; for (const b in BUS) for (const n of BUS[b]) { busOf[n] = b; NAMES.push(n); }
const A = OZ.audio = { ctx: null, buf: {}, loops: {} }, LONG = { fire: 2.4 }; let live = 0;

A.start = () => { // call from a tap or click
  if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume().catch(() => { }); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { A.ctx = new C(); } catch (e) { return; }
  const cp = A.ctx.createDynamicsCompressor(), gain = to => { const g = A.ctx.createGain(); g.connect(to); return g; };
  cp.connect(A.ctx.destination); A.out = gain(cp); A.mus = gain(A.out); A.fx = gain(A.out); A.ui = gain(A.out);
  A.wall = A.ctx.createBiquadFilter(); A.wall.type = 'lowpass'; A.wall.frequency.value = 20000; A.wall.connect(A.out); A.amb = gain(A.wall); // walls take the edge off the weather
  A.volume();
  for (const n of NAMES) load('sfx/' + n).then(b => { A.buf[n] = b; }).catch(() => { });
  if (A.pend) { const p = A.pend; A.pend = null; A.music(...p); }
};
const load = f => fetch('assets/' + f + '.mp3').then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => A.ctx.decodeAudioData(b, ok, no)));
A.volume = () => { if (!A.ctx) return; const s = OZ.set; A.out.gain.value = s.master; A.fx.gain.value = s.sound; A.amb.gain.value = s.amb; A.ui.gain.value = s.ui; A.mus.gain.value = s.music; };
A.inside = k => { if (A.ctx && A.in !== k) { A.in = k; A.wall.frequency.setTargetAtTime(k ? 950 : 20000, A.ctx.currentTime, .25); } };

function shot(n, vol, rate, pan) {
  const b = A.buf[n]; if (!b || !A.ctx || A.ctx.state !== 'running' || live > 26) return;
  const s = A.ctx.createBufferSource(), g = A.ctx.createGain(), t = A.ctx.currentTime; s.buffer = b; s.playbackRate.value = rate || 1; g.gain.value = vol; s.connect(g);
  let o = g; if (pan && A.ctx.createStereoPanner) { const p = A.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); o = p; } o.connect(A[busOf[n]] || A.fx);
  if (LONG[n]) { g.gain.setValueAtTime(vol, t + LONG[n] - .6); g.gain.linearRampToValueAtTime(0, t + LONG[n]); s.start(); s.stop(t + LONG[n]); } else s.start();
  live++; s.onended = () => { live--; };
}
A.play = (n, vol, rate, pan) => shot(n, vol === undefined ? 1 : vol, rate, pan);
A.at = (n, x, z, vol) => { // a sound somewhere in the world
  const P = OZ.player, d = OZ.dist(x, z, P.x, P.z), loud = n === 'rifle' || n === 'pistol', r = loud ? 34 : 9, v = vol * Math.min(1, r / (r + d)) * (d > (loud ? 260 : 60) ? 0 : 1); if (v < .015) return;
  const a = OZ.angDiff(P.yaw + Math.PI, Math.atan2(x - P.x, z - P.z)); shot(n, v, OZ.rand(.92, 1.08), OZ.clamp(-Math.sin(a) * .75, -1, 1));
};
A.loop = (n, vol) => {
  let l = A.loops[n]; if (!A.ctx || !A.buf[n]) return;
  if (!l) { if (vol < .01) return; const s = A.ctx.createBufferSource(), g = A.ctx.createGain(); s.buffer = A.buf[n]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(A[busOf[n]]); s.start(0, Math.random() * Math.min(4, s.buffer.duration * .8)); l = A.loops[n] = { s, g, v: 0 }; }
  if (Math.abs(l.v - vol) > .004) { l.v = vol; l.g.gain.setTargetAtTime(vol, A.ctx.currentTime, n === 'rummage' || n === 'breath' ? .08 : .5); }
};
A.hush = () => { for (const n in A.loops) A.loop(n, 0); };

// the sound an item makes in your hands
const KIND = {}; const kind = (s, l) => l.split(' ').forEach(i => { KIND[i] = s; });
kind('pkcan', 'beans peaches soda pills'); kind('pkbottle', 'bottle dirty clean'); kind('pkgun', 'pistol rifle crowbar axe knife scrap helmet platevest scrapvest q_batt'); kind('pkammo', 'ammo9 ammo30 nails matches deerring');
kind('pkwood', 'stick log bat nailbat spear rod campfire spikes stash sknife stone'); kind('wear', 'rag bandage rope tape hide jacket raincoat parka beanie daypack fieldpack hidepack bedroll q_coax medkit');
A.item = (id, vol) => shot(KIND[id] || 'pickup', vol || .8, OZ.rand(.94, 1.06));

// ---------- music ----------
let cur = null, want = null, tok = 0;
const fade = (c, s) => { const t = A.ctx.currentTime; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + s); try { c.s.stop(t + s + .1); } catch (e) { } };
A.track = () => want;
A.music = (n, vol, once) => {
  n = n || null; vol = vol === undefined ? 1 : vol; if (!A.ctx) { A.pend = [n, vol, once]; return; }
  if (want === n) { if (cur && Math.abs(cur.v - vol) > .02) { cur.v = vol; cur.g.gain.setTargetAtTime(vol, A.ctx.currentTime, .8); } return; }
  want = n; const my = ++tok, quick = n === 'chase' || n === 'stand' || n === 'death'; if (cur) { fade(cur, quick ? .8 : 3); cur = null; } if (!n) return;
  load('music/' + n).then(b => { if (my !== tok) return; const s = A.ctx.createBufferSource(), g = A.ctx.createGain(), t = A.ctx.currentTime; s.buffer = b; s.loop = !once; s.connect(g); g.connect(A.mus); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (quick ? .4 : once ? 1 : 4)); s.start(); cur = { s, g, v: vol, n }; })
    .catch(() => { setTimeout(() => { if (my === tok) want = null; }, 20000); });
};
})();
