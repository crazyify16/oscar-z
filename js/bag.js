// Oscar Z: inventory and looting, crafting, map, journal
(function () {
const OZ = window.OZ, I = OZ.ITEMS, P = OZ.player, W = OZ.world, U = OZ.ui, clamp = OZ.clamp, { esc, ic, img } = U, $ = id => document.getElementById(id), panel = $('panel'), A = OZ.audio;
const short = () => innerWidth > innerHeight && innerHeight < 560;

// ---------- looting ----------
// Bodies are searched: their things turn up one by one. Crates you own open at once.
const seen = new WeakSet(); let srch = 0, auto = false, nl = [], cl = [];
const known = s => !U.box || U.box.store || seen.has(s), hidden = () => U.box && !U.box.store ? U.box.inv.filter(s => !seen.has(s)).length : 0;
U.openBag = box => { U.box = box; U.pick = null; U.moving = null; auto = false; srch = 0; A.play('bagopen', .7); U.show('bag', 'inv'); U.render(); };
U.shut = () => { A.loop('rummage', 0); auto = false; U.hold = U.lifted = false; if (dr) { clearTimeout(dr.tm); if (dr.el) dr.el.remove(); dr = null; } };
const SEARCH = .55;
U.tick = dt => {
  const on = U.open === 'bag' && hidden() > 0 && !P.dead; A.loop('rummage', on ? .8 : 0); if (!on) return; srch += dt; const b = panel.querySelector('.slot.hid i'); if (b) b.style.transform = `scaleX(${clamp(srch / SEARCH, 0, 1)})`; if (srch < SEARCH || U.hold) return;
  srch = 0; const i = U.box.inv.findIndex(s => !seen.has(s)), s = U.box.inv[i]; seen.add(s); if (auto) { if (!grab(i)) auto = false; } else A.item(s.id, .5); if (!U.box.inv.length) return U.closeAll(); U.render();
};
const nearby = () => OZ.ground.filter(g => OZ.dist(g.x, g.z, P.x, P.z) < 3 && Math.abs(g.y - P.y) < 2);
function holders() { // bodies and crates within reach
  const l = []; for (const L of [OZ.ent.zeds, OZ.ent.npcs]) for (const e of L) if (e.dead && e.inv && e.inv.length && OZ.dist(e.x, e.z, P.x, P.z) < 3) l.push({ name: e.name || 'Infected', inv: e.inv, icon: 'body' });
  for (const o of OZ.placed.live) if (o.type === 'stash' && OZ.dist(o.x, o.z, P.x, P.z) < 3) l.push({ name: 'Stash crate', inv: o.inv, max: 16, store: 1, icon: 'bag' }); for (const o of OZ.build.live) if (o.inv && !o.bp && OZ.dist(o.x, o.z, P.x, P.z) < 3 && Math.abs(o.y - P.y) < 2) l.push({ name: OZ.build.kinds[o.type].name, inv: o.inv, max: OZ.build.kinds[o.type].inv, store: 1, icon: 'bag' }); return l.filter(b => !U.box || b.inv !== U.box.inv);
}

// ---------- inventory screen ----------
const GEAR = [['head', 'Head'], ['body', 'Jacket'], ['vest', 'Vest'], ['back', 'Pack']];
function groups() { const g = [['Quick bar', 0, 5], ['Pockets', 5, 12]]; let n = 12; for (const k of ['body', 'vest', 'back']) { const s = P.gear[k], c = s && I[s.id].slots || 0; if (c) { g.push([I[s.id].name, n, n + c]); n += c; } } if (P.inv.length > n) g.push(['Loose', n, P.inv.length]); return g; }
const same = (a, b) => a && b && ['i', 'b', 'g'].every(k => a[k] === b[k]);
const picked = () => { const k = U.pick; return k ? k.g ? P.gear[k.g] : k.b !== undefined ? U.box && U.box.inv[k.b] : P.inv[k.i] : null; };
function inspect(it, k) {
  const d = I[it.id], a = [], b = (n, t, go) => a.push(`<button class="btn${go ? ' go' : ''}" data-a="${n}">${t}</button>`);
  if (k && k.g) { b('unequip', 'Take off', 1); b('dropgear', 'Drop'); } else if (k && k.b !== undefined) b('grab', 'Take', 1);
  else if (k) { const u = P.canUse(it); if (U.box && U.box.store) b('store', 'Store', 1); if (u) b('use', u, !(U.box && U.box.store)); if (k.i > 4 && (d.dmg || d.place || ['food', 'med', 'tool'].includes(d.cat))) b('quick', 'Quick bar'); if (it.n > 1) b('split', 'Split'); b('move', U.moving !== null ? 'Tap a slot' : 'Move'); b('drop', 'Drop'); }
  return `<div class="ihead">${img(it.id)}<div><h2>${esc(d.name)}${it.n > 1 ? ` <small>×${it.n}</small>` : ''}</h2><span>${U.kind(it)}</span></div>${k ? `<button class="x" data-a="none" aria-label="Back">${ic('x')}</button>` : ''}</div><p>${esc(d.desc)}</p><dl>${U.bits(it).map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl><div class="row">${a.join('')}</div>`;
}
const tile = (s, i, at, o = {}) => `<button class="slot${o.c || ''}" ${at}="${i}" aria-label="${s ? esc(I[s.id].name) + (s.n > 1 ? ', ' + s.n : '') : 'Empty slot'}">${U.slotIn(s, i, o.q)}</button>`;
U.views.bag = () => {
  const sel = picked(); if (!sel) U.pick = null; const k = U.pick, B = U.box; nl = nearby(); cl = holders(); const mv = U.moving !== null;
  let left = ''; if (B) { const h = hidden(), vis = B.inv.filter(known).length; left += `<div class="sec"><h3>${esc(B.name)}</h3><span>${B.store ? B.inv.length + '/' + B.max : h ? 'Searching' : vis ? vis + (vis === 1 ? ' item' : ' items') : 'Empty'}</span></div><div class="grid g4" data-drop="box">${B.inv.map((s, i) => known(s) ? tile(s, i, 'data-box', { c: ' new' + (k && k.b === i ? ' sel' : '') }) : `<div class="slot hid">${ic('hand')}<i></i></div>`).join('')}${B.store ? Array.from({ length: Math.max(0, B.max - B.inv.length) }, () => '<div class="slot"></div>').join('') : ''}</div>`; }
  if (nl.length || cl.length || !B) left += `<div class="sec"><h3>${B ? 'On the ground' : 'Around you'}</h3>${nl.length ? `<span>${nl.length}</span>` : ''}</div>${cl.map((c, i) => `<button class="hold" data-hold="${i}">${ic(c.icon)}<b>${esc(c.name)}</b><span>${c.store ? 'Open' : 'Search'}</span></button>`).join('')}${nl.length ? `<div class="grid g4">${nl.map((g, i) => tile(g.item, i, 'data-near')).join('')}</div>` : cl.length ? '' : '<p class="none">Nothing within reach. Drag something here to drop it.</p>'}`;
  const all = B && !B.store && B.inv.length || !B && nl.length > 1, body = P.gear.body, slots = GEAR.map(g => `<button class="slot gs${k && k.g === g[0] ? ' sel' : ''}" data-gear="${g[0]}" aria-label="${g[1]}">${P.gear[g[0]] ? U.slotIn(P.gear[g[0]], 0) : `<span>${g[1]}</span>`}</button>`);
  const prog = P.busy ? `<div class="prog"><span>${esc(P.busy.label)}</span><b><i></i></b></div>` : '';
  panel.innerHTML = `${U.head()}<div class="cols bag${sel ? ' has' : ''}">
<section class="col left" data-drop="ground"><div class="scroll">${left}</div>${all ? `<div class="foot"><button class="btn go" data-a="all">${auto ? 'Taking everything' : 'Take everything'}${OZ.input.touch ? '' : '<kbd>F</kbd>'}</button></div>` : ''}</section>
<section class="col me" data-drop="me"><div class="doll"><div class="gl">${slots[0]}${slots[1]}</div><img alt="" src="assets/img/doll/${body && /jacket|raincoat|parka/.test(body.id) ? body.id : 'none'}.webp"><div class="gl">${slots[2]}${slots[3]}</div></div>${U.vitals()}${prog}${sel ? `<div class="insp">${inspect(sel, k)}</div>` : '<div class="insp tip"></div>'}</section>
<section class="col right"><div class="scroll">${groups().map(([n, a, z]) => `<div class="sec"><h3>${esc(n)}</h3><span>${P.inv.slice(a, z).filter(Boolean).length}/${z - a}</span></div><div class="grid g5">${P.inv.slice(a, z).map((s, j) => { const i = a + j; return tile(s, i, 'data-s', { q: i < 5, c: (k && k.i === i ? mv ? ' mv' : ' sel' : '') + (i === P.sel && i < 5 ? ' held' : '') }); }).join('')}</div>`).join('')}</div></section></div>`;
};

// ---------- moving things ----------
function grab(i) { const s = U.box.inv[i]; if (!s || !known(s)) return false; const n = s.n, l = P.add(Object.assign({}, s)); if (l) { s.n = l.n; U.toast('Your bag is full.', 'bad'); return false; } U.box.inv.splice(i, 1); A.item(s.id); return !!n; }
function swap(a, b) { if (a === b) return; const x = P.inv[a], y = P.inv[b]; if (x) A.item(x.id, .6); if (x && y && x.id === y.id && I[x.id].stack > 1) { const k = Math.min(I[x.id].stack - y.n, x.n); y.n += k; x.n -= k; if (x.n <= 0) P.inv[a] = null; } else { P.inv[a] = y; P.inv[b] = x; } }
function store(i) { const s = P.inv[i], B = U.box; if (!s) return; if (I[s.id].stack > 1) for (const t of B.inv) if (t.id === s.id && t.n < I[s.id].stack) { const k = Math.min(I[s.id].stack - t.n, s.n); t.n += k; s.n -= k; if (s.n <= 0) { P.inv[i] = null; A.item(s.id); return; } } if (B.inv.length >= B.max) return U.toast('The crate is full.', 'bad'); B.inv.push(s); P.inv[i] = null; A.item(s.id); }
function drop(i) { const s = P.inv[i]; if (!s) return; P.inv[i] = null; P.dropItem(s); A.play('drop', .9); }
const find = id => { for (let i = P.inv.length - 1; i >= 0; i--) if (P.inv[i] && P.inv[i].id === id) return i; return -1; };
function use(i) { P.use(i); if (U.open && !P.inv[i]) U.pick = null; }
function quick(f) { // right click or double click: the obvious thing
  if (f.k === 'n') return P.pickup(f.g); if (f.k === 'b') return grab(f.i); if (f.k === 'g') return P.unequip(f.s); if (P.canUse(f.it)) return use(f.i); if (U.box && U.box.store) return store(f.i); if (f.i > 4) { let j = P.inv.slice(0, 5).indexOf(null); swap(f.i, j < 0 ? P.sel : j); }
}
function across(f) { if (f.k === 'n') return P.pickup(f.g); if (f.k === 'b') return grab(f.i); if (f.k === 'g') return P.unequip(f.s); if (U.box && U.box.store) store(f.i); else drop(f.i); }
function putDown(f, el) { // let go of a dragged item over something
  const s = el && el.closest('[data-s]'), g = el && el.closest('[data-gear]'), z = el && el.closest('[data-drop]'), it = f.it; if (s) {
    const i = +s.dataset.s; if (f.k === 's') return swap(f.i, i); const t = P.inv[i];
    if (f.k === 'g') { if (t && I[t.id].gear === f.s) return P.equip(i); P.unequip(f.s); const j = P.inv.indexOf(it); if (j >= 0 && i < P.inv.length && !P.inv[i]) { P.inv[i] = it; P.inv[j] = null; } return; }
    if (!t) { P.inv[i] = it; A.item(it.id); if (f.k === 'b') U.box.inv.splice(U.box.inv.indexOf(it), 1); else { P.removeGround(f.g); if (f.g.quest) A.play('sting', .8); } return; } return f.k === 'b' ? grab(U.box.inv.indexOf(it)) : P.pickup(f.g);
  }
  if (g || z && z.dataset.drop === 'me') { if (f.k === 'g') return; let i = f.i; if (f.k !== 's') { if (!(f.k === 'b' ? grab(U.box.inv.indexOf(it)) : P.pickup(f.g))) return; i = find(it.id); } if (i < 0) return; if (I[it.id].gear) return P.equip(i); if (f.k === 's' && P.canUse(it)) return use(i); return; }
  if (z) { if (f.k === 'n' || f.k === 'b' && z.dataset.drop === 'box') return; if (f.k === 'b') { U.box.inv.splice(U.box.inv.indexOf(it), 1); P.dropItem(it); return A.play('drop', .9); } let i = f.i; if (f.k === 'g') { P.unequip(f.s); i = P.inv.indexOf(it); if (i < 0) return; } if (z.dataset.drop === 'box' && U.box.store) store(i); else drop(i); }
}
const src = t => { if (!t) return null; const D = t.dataset; let f = null; if (D.s !== undefined) f = { k: 's', i: +D.s, it: P.inv[+D.s] }; else if (D.box !== undefined) f = { k: 'b', i: +D.box, it: U.box && U.box.inv[+D.box] }; else if (D.near !== undefined) { const g = nl[+D.near]; f = g && { k: 'n', g, it: g.item }; } else if (D.gear) f = { k: 'g', s: D.gear, it: P.gear[D.gear] }; return f && f.it ? f : null; };
const TILE = '[data-s],[data-box],[data-near],[data-gear]', after = () => { U.pick = U.pick && picked() ? U.pick : null; U.dirty(); if (U.open === 'bag') { if (U.box && !U.box.store && !U.box.inv.length) return U.closeAll(); U.render(); P.dirty = 0; } };
let dr = null, hov = null, eat = 0;
const letGo = () => { U.hold = U.lifted = false; panel.querySelectorAll('.over').forEach(x => x.classList.remove('over')); panel.classList.remove('drag'); };
function lift() { if (!dr || dr.el || !dr.t.isConnected) return; const e = dr.el = new Image(); e.src = OZ.icons[dr.f.it.id]; e.className = 'ghost'; panel.append(e); dr.t.classList.add('gone'); panel.classList.add('drag'); U.lifted = true; A.item(dr.f.it.id, .45); if (dr.touch && navigator.vibrate) try { navigator.vibrate(12); } catch (x) { } follow(); }
function follow() { const s = dr.touch ? 74 : 58; dr.el.style.width = s + 'px'; dr.el.style.transform = `translate(${dr.x - s / 2}px,${dr.y - (dr.touch ? s * .8 : s / 2)}px)`; const t = document.elementFromPoint(dr.x, dr.y), o = t && (t.closest('.slot[data-s],[data-gear]') || t.closest('[data-drop]')); if (o !== dr.o) { if (dr.o) dr.o.classList.remove('over'); if (o) o.classList.add('over'); dr.o = o; } }
panel.addEventListener('pointerdown', e => {
  if (U.open !== 'bag' || dr) return; const t = e.target.closest(TILE), f = src(t); if (!f) return; if (e.button === 2) { quick(f); return after(); } if (e.button) return;
  dr = { f, t, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse', el: null }; U.hold = true; if (dr.touch) dr.tm = setTimeout(lift, 240);
});
addEventListener('pointermove', e => { if (!dr || e.pointerId !== dr.id) return; dr.x = e.clientX; dr.y = e.clientY; const dx = Math.abs(dr.x - dr.x0), dy = Math.abs(dr.y - dr.y0); if (dr.el) return follow(); if (!dr.touch) { if (dx + dy > 7) lift(); } else if (dx > 13 && dx > dy * 1.4) { clearTimeout(dr.tm); lift(); } else if (dy > 10) stop(); });
function stop() { if (!dr) return; clearTimeout(dr.tm); if (dr.el) dr.el.remove(); if (dr.t.isConnected) dr.t.classList.remove('gone'); dr = null; letGo(); if (U.late) setTimeout(() => { if (U.late) U.render(); }, 60); }
addEventListener('pointerup', e => { if (!dr || e.pointerId !== dr.id) return; const d = dr, on = d.el && document.elementFromPoint(e.clientX, e.clientY); stop(); if (!d.el) return; eat = performance.now(); if (on && on.closest('#panel')) putDown(d.f, on); U.pick = null; after(); }); addEventListener('pointercancel', e => { if (dr && e.pointerId === dr.id) stop(); });
// resting the mouse on something describes it
panel.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || U.open !== 'bag' || dr) return; const f = src(e.target.closest(TILE)); hov = f; if (U.pick) return; const b = panel.querySelector('.insp'); if (!b) return; const s = panel.querySelector('.cols'); if (f && !short()) { b.className = 'insp look'; b.innerHTML = inspect(f.it); s.classList.add('peek'); } else { b.className = 'insp tip'; b.innerHTML = ''; s.classList.remove('peek'); } });
addEventListener('keydown', e => {
  if (e.repeat) return; if (U.open === 'bag') { if (/^Digit[1-5]$/.test(e.code)) { const f = hov && hov.k === 's' && P.inv[hov.i] === hov.it ? hov.i : U.pick && U.pick.i; if (f !== undefined && f !== null) { swap(f, +e.code[5] - 1); U.pick = null; after(); } } if (e.code === 'KeyF') { const b = panel.querySelector('[data-a="all"]'); if (b) b.click(); } }
});

panel.addEventListener('click', e => {
  if (performance.now() - eat < 80) return; const t = e.target.closest('button'); if (!t) return; const D = t.dataset; if (D.x !== undefined) return U.closeAll(); if (D.tab) { if (D.tab !== 'bag') U.box = null; U.open = D.tab; U.pick = null; U.moving = null; return U.render(); }
  if (U.open === 'craft') { if (D.r !== undefined) { rec = OZ.RECIPES[+D.r]; A.play('tick', .7); return U.render(); } if (D.craft !== undefined) { P.craft(OZ.RECIPES[+D.craft]); return U.render(); } return; }
  if (U.open !== 'bag') return; const f = src(t), mouse = !OZ.input.touch;
  if (D.hold !== undefined) return U.openBag(cl[+D.hold]);
  if (f && e.shiftKey) { across(f); return after(); } if (f && mouse && e.detail === 2 && f.k !== 'b' && f.k !== 'n') { quick(f); return after(); }
  if (D.near !== undefined) { if (f) P.pickup(f.g); return after(); }
  if (D.box !== undefined) { if (!f) return; if (!U.box.store || U.pick && U.pick.b === f.i) { grab(f.i); U.pick = null; } else U.pick = { b: f.i }; return after(); }
  if (D.gear) { if (f) U.pick = same(U.pick, { g: D.gear }) ? null : { g: D.gear }; return U.render(); }
  if (D.s !== undefined) { const i = +D.s; if (U.moving !== null) { swap(U.moving, i); U.moving = null; U.pick = P.inv[i] ? { i } : null; } else if (P.inv[i]) { U.pick = same(U.pick, { i }) ? null : { i }; A.play('tick', .6); } else U.pick = null; return U.render(); }
  const pk = U.pick, one = short(); switch (D.a) {
    case 'none': U.pick = null; U.moving = null; break; case 'use': use(pk.i); if (!U.open) return; break; case 'unequip': P.unequip(pk.g); U.pick = null; break; case 'dropgear': { const it = P.gear[pk.g]; P.unequip(pk.g); const j = P.inv.indexOf(it); if (j >= 0) drop(j); U.pick = null; break; }
    case 'grab': grab(pk.b); U.pick = null; break; case 'store': store(pk.i); U.pick = null; break; case 'drop': drop(pk.i); U.pick = null; break;
    case 'all': if (U.box) { auto = hidden() > 0; for (let i = U.box.inv.length - 1; i >= 0; i--) if (known(U.box.inv[i]) && !grab(i)) { auto = false; break; } } else for (const g of nl.slice()) if (!P.pickup(g)) break; break;
    case 'quick': { let j = P.inv.slice(0, 5).indexOf(null); if (j < 0) j = 4; swap(pk.i, j); U.pick = one ? null : { i: j }; break; }
    case 'split': { const s = P.inv[pk.i], j = P.inv.indexOf(null, 5) >= 0 ? P.inv.indexOf(null, 5) : P.inv.indexOf(null); if (j < 0) { U.toast('No room to split it.', 'bad'); break; } const n = Math.floor(s.n / 2); s.n -= n; P.inv[j] = Object.assign({}, s, { n }); A.item(s.id, .6); break; }
    case 'move': U.moving = U.moving === null ? pk.i : null; break; default: return;
  } after();
});

// ---------- crafting ----------
const CATS = [['Food and water', ['meat', 'fish', 'clean']], ['Medicine', ['bandage', 'medkit']], ['Weapons and tools', ['sknife', 'saxe', 'spear', 'nailbat', 'rod', 'spikes']], ['Camp', ['campfire', 'bedroll', 'stash']], ['Clothing and materials', ['hidepack', 'scrapvest', 'rope', 'stick']]]; let rec = null;
U.views.craft = () => {
  const fire = P.fireD < 3.4, R = OZ.RECIPES, st = new Map(R.map(r => [r, P.canCraft(r)])); if (!rec) rec = R.find(r => !st.get(r)) || R[0]; const r = rec, d = I[r.out], no = st.get(r), busy = P.busy;
  const need = (id, h, n) => `<div class="need${h ? '' : ' no'}">${img(id)}<b>${esc(I[id].name)}</b><span>${n}</span></div>`, tools = r.tool ? r.tool.find(t => P.count(t)) : null;
  panel.innerHTML = `${U.head()}<div class="cols craft"><section class="col left"><div class="scroll">${CATS.map(([n, l]) => `<div class="sec"><h3>${n}</h3></div><div class="grid g5">${l.map(o => { const q = R.find(x => x.out === o), i = R.indexOf(q); return `<button class="slot${q === r ? ' sel' : ''}${st.get(q) ? ' off' : ' can'}" data-r="${i}" aria-label="${esc(I[o].name)}">${img(o)}${q.n ? `<em>${q.n}</em>` : ''}</button>`; }).join('')}</div>`).join('')}</div></section>
<section class="col make"><div class="scroll"><div class="ihead big">${img(r.out)}<div><h2>${esc(d.name)}${r.n ? ` <small>×${r.n}</small>` : ''}</h2><span>${U.kind({ id: r.out })}</span><p>${esc(d.desc)}</p></div></div><dl>${U.bits(OZ.mk(r.out)).filter(x => !['Loaded', 'Condition'].includes(x[0])).map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl>
<div class="needs">${Object.keys(r.need).map(k => need(k, P.count(k) >= r.need[k], `${Math.min(P.count(k), 99)}/${r.need[k]}`)).join('')}${r.tool ? need(tools || r.tool[r.tool.length > 1 ? 1 : 0], tools, tools ? 'Kept' : 'Need one') : ''}${r.fire ? `<div class="need${fire ? '' : ' no'}">${img('campfire')}<b>Lit campfire</b><span>${fire ? 'Here' : 'Stand at one'}</span></div>` : ''}</div></div>
<div class="foot">${busy ? `<div class="prog"><span>${esc(busy.label)}</span><b><i></i></b></div>` : `<button class="btn go" data-craft="${R.indexOf(r)}" ${no ? 'disabled' : ''}>${r.verb || 'Make'}${P.count(r.out) ? `<small>You have ${P.count(r.out)}</small>` : ''}</button>`}</div></section></div>`;
};

// ---------- map: a paper sheet you can drag and zoom ----------
let sheet = null, V = null, paper = new Image(); paper.src = 'assets/img/paper.webp'; paper.onload = () => { if (sheet && !sheet.paper) { sheet = null; if (U.open === 'map') U.render(); } };
function makeSheet() {
  const N = 1400, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), k = N / 1200, ok = paper.complete && paper.naturalWidth > 0; c.paper = ok; g.fillStyle = '#cfc3a2'; g.fillRect(0, 0, N, N); g.globalAlpha = .62; g.drawImage(W.groundCanvas, 0, 0, N, N); g.globalAlpha = 1; g.fillStyle = 'rgba(222,208,170,.34)'; g.fillRect(0, 0, N, N);
  const M = 200, st = 1200 / M, H = new Float32Array((M + 1) * (M + 1)); for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) H[j * (M + 1) + i] = W.height(i * st - 600, j * st - 600);
  { const S = 500, o = document.createElement('canvas'); o.width = o.height = S; const q = o.getContext('2d'), im = q.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const fx = x / S * M, fy = y / S * M, i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, n = j * (M + 1) + i, h = (H[n] * (1 - u) + H[n + 1] * u) * (1 - v) + (H[n + M + 1] * (1 - u) + H[n + M + 2] * u) * v, a = (y * S + x) * 4; if (h < .4) { im.data[a] = 70; im.data[a + 1] = 112; im.data[a + 2] = 122; im.data[a + 3] = clamp((.4 - h) * 170, 0, 1) * (150 + clamp(-h * 9, 0, 70)); } } q.putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(o, 0, 0, N, N); }
  for (let lv = 0, n = 0; lv < 130; lv += 6, n++) { // height lines
    g.strokeStyle = lv === 0 ? 'rgba(30,60,68,.8)' : `rgba(92,62,34,${n % 4 ? .26 : .55})`; g.lineWidth = lv === 0 ? 2.4 : n % 4 ? 1 : 1.5; g.beginPath(); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = H[j * (M + 1) + i] - lv, b = H[j * (M + 1) + i + 1] - lv, d = H[(j + 1) * (M + 1) + i] - lv, e = H[(j + 1) * (M + 1) + i + 1] - lv, p = []; if (a * b < 0) p.push(i + a / (a - b), j); if (b * e < 0) p.push(i + 1, j + b / (b - e)); if (d * e < 0) p.push(i + d / (d - e), j + 1); if (a * d < 0) p.push(i, j + a / (a - d)); if (p.length >= 4) { g.moveTo(p[0] * st * k, p[1] * st * k); g.lineTo(p[2] * st * k, p[3] * st * k); } } g.stroke();
  }
  g.strokeStyle = 'rgba(40,34,26,.22)'; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 12; i++) { g.moveTo(i * 100 * k, 0); g.lineTo(i * 100 * k, N); g.moveTo(0, i * 100 * k); g.lineTo(N, i * 100 * k); } g.stroke();
  g.fillStyle = '#2b231b'; for (const b of W.buildings) g.fillRect((b.x0 + 600) * k, (b.z0 + 600) * k, Math.max(4, (b.x1 - b.x0) * k), Math.max(4, (b.z1 - b.z0) * k)); if (ok) { g.globalCompositeOperation = 'multiply'; g.drawImage(paper, 0, 0, N, N); g.globalCompositeOperation = 'source-over'; } return c;
}
function drawMap() {
  const cv = $('mapc'); if (!cv) return; const b = cv.parentNode.getBoundingClientRect(), R = Math.min(2, devicePixelRatio || 1), w = b.width, h = b.height; if (cv.width !== Math.round(w * R)) { cv.width = Math.round(w * R); cv.height = Math.round(h * R); } const c = cv.getContext('2d'); if (!sheet) sheet = makeSheet();
  V.s = clamp(V.s, Math.max(w, h) / 1200, 5); const hx = w / 2 / V.s, hz = h / 2 / V.s; V.x = clamp(V.x, -600 + hx, 600 - hx); V.z = clamp(V.z, -600 + hz, 600 - hz); const X = x => (x - V.x) * V.s + w / 2, Z = z => (z - V.z) * V.s + h / 2; c.setTransform(R, 0, 0, R, 0, 0); c.imageSmoothingQuality = 'high'; c.drawImage(sheet, X(-600), Z(-600), 1200 * V.s, 1200 * V.s);
  c.textAlign = 'center'; c.lineJoin = 'round'; const F = '"Barlow Condensed",sans-serif', txt = (t, x, y, col, f) => { c.font = f; c.lineWidth = 4; c.strokeStyle = 'rgba(232,220,188,.85)'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }; for (const p of W.places) txt(p.name, X(p.x), Z(p.z) - Math.min(p.r * .75 * V.s, 60) - 5, p.safe ? '#33551c' : p.bandits ? '#8f2a16' : '#211a13', `700 ${w < 500 ? 15 : 17}px ${F}`);
  const mk = (x, z, col, t) => { const a = X(x), y = Z(z); c.strokeStyle = col; c.lineWidth = 3.4; c.beginPath(); c.moveTo(a - 6, y - 6); c.lineTo(a + 6, y + 6); c.moveTo(a + 6, y - 6); c.lineTo(a - 6, y + 6); c.stroke(); if (t) txt(t, a, y + 21, col, `700 15px ${F}`); }; const s = OZ.game.s; for (const m of s.marks) mk(m.x, m.z, '#b0321a', m.t); for (const o of s.placed) if (o.type === 'stash') mk(o.x, o.z, '#20506a', 'Stash'); else if (o.type === 'bed') mk(o.x, o.z, '#33551c', 'Bed'); else if (!o.bp && OZ.build.kinds[o.type]) { const n = { flag: 'Flag', raft: 'Raft', treehouse: 'Treehouse', cabin: 'Cabin', hut: 'Hut' }[o.type]; if (n) mk(o.x, o.z, o.type === 'flag' ? '#b0321a' : '#33551c', n); } if (s.grave) mk(s.grave.x, s.grave.z, '#b0321a', 'Your old gear');
  c.save(); c.translate(X(P.x), Z(P.z)); c.rotate(-P.yaw); c.fillStyle = '#c22f18'; c.strokeStyle = '#f3ead0'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.stroke(); c.fill(); c.restore();
}
U.views.map = () => {
  if (!$('mapc')) { if (!V) V = { s: 0 }; V.x = P.x; V.z = P.z; if (!V.s || V.s < 1) V.s = 1.5; }
  panel.innerHTML = `${U.head()}<div id="mapbox"><canvas id="mapc" aria-label="Map of the valley"></canvas><div class="mapk"><button data-m="in" aria-label="Zoom in">+</button><button data-m="out" aria-label="Zoom out">−</button><button data-m="me" aria-label="Find me">${ic('aim')}</button></div></div>`; drawMap();
  const cv = $('mapc'), pts = new Map(); let gap = 0; const zoom = (k, x, y) => { const b = cv.getBoundingClientRect(), dx = x - b.left - b.width / 2, dy = y - b.top - b.height / 2, o = V.s; V.s = clamp(V.s * k, Math.max(b.width, b.height) / 1200, 5); V.x += dx / o - dx / V.s; V.z += dy / o - dy / V.s; drawMap(); };
  cv.onpointerdown = e => { try { cv.setPointerCapture(e.pointerId); } catch (x) { } pts.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; }; cv.onpointerup = cv.onpointercancel = e => { pts.delete(e.pointerId); gap = 0; };
  cv.onpointermove = e => { const o = pts.get(e.pointerId); if (!o) return; if (pts.size === 1) { V.x -= (e.clientX - o[0]) / V.s; V.z -= (e.clientY - o[1]) / V.s; } pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) return zoom(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), gap = d; gap = d; } drawMap(); };
  cv.onwheel = e => zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY);
  panel.querySelector('.mapk').onclick = e => { const m = e.target.closest('button'); if (!m) return; const b = cv.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2; if (m.dataset.m === 'me') { V.x = P.x; V.z = P.z; V.s = Math.max(V.s, 2.2); drawMap(); } else zoom(m.dataset.m === 'in' ? 1.5 : 1 / 1.5, x, y); };
};

// ---------- journal ----------
U.views.notes = () => {
  const s = OZ.game.s, q = s.parts, n = Object.keys(q).length, have = k => q[k] || P.count(k), g = (d, id, t, x) => `<div class="goal${d ? ' done' : ''}">${d ? ic('check') : id ? img(id) : '<span></span>'}<div><b>${t}</b><p>${x}</p></div></div>`;
  panel.innerHTML = `${U.head()}<div class="cols notes"><section class="col sheet"><div class="scroll"><h2>Get out of the valley</h2>${g(have('q_fuse'), 'q_fuse', 'Radio valve', 'On a workbench in the big shed at Harlan\'s Mill, to the west.')}${g(have('q_coax'), 'q_coax', 'Coax reel', 'Behind the counter at Route 9 Fuel, to the east.')}${g(have('q_batt'), 'q_batt', 'Battery pack', 'On the command table at Checkpoint Kilo, north-east. Heavily infected.')}${g(s.rescued, '', 'Call for help', `Fit all three at the Ridge Mast hut in the far north (${n}/3 fitted), then hold out until the helicopter lands. Go armed.`)}</div></section>
<section class="col sheet"><div class="scroll"><h2>People</h2>${g(0, '', 'Haven', 'A walled trading post on the lake road, south-west. Safe, if you behave.')}${g(0, '', 'Crow\'s Quarry', 'Bandits. Good loot, bad company. They shout before they shoot, so leave when they shout.')}${s.wendell ? g(s.wendell > 1, 'deerring', 'Wendell\'s watch', 'Lost in the orchard fields at Orchard Farm, north-west corner.') : ''}<h2>This life</h2><div class="stats">${U.stats()}</div></div></section></div>`;
};
})();
