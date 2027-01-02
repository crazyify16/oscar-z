// Oscar Z: touch, mouse and keyboard. Switches the on-screen controls to match whatever was used last
(function () {
const OZ = window.OZ, In = OZ.input = { mx: 0, mz: 0, sprint: false, fire: false, fireNew: false, aim: false, jump: false, touch: false, locked: false }, $ = id => document.getElementById(id), P = () => OZ.player;
const playing = () => OZ.game.running && !OZ.ui.blocking && !P().dead;
function look(dx, dy, k) { const p = P(), z = (OZ.camera ? OZ.camera.fov : 70) / 70; p.yaw -= dx * k * z * OZ.set.sens; p.pitch = OZ.clamp(p.pitch - dy * k * z * OZ.set.sens * (OZ.set.invert ? -1 : 1), -1.45, 1.45); }
In.mode = touch => { if (In.touch === touch && In.init) return; In.init = 1; In.touch = touch; document.body.classList.toggle('touch', touch); OZ.ui.dirty(); };
In.reset = () => { In.mx = In.mz = 0; In.sprint = In.fire = In.fireNew = In.aim = In.jump = false; for (const k in keys) keys[k] = 0; joy = null; looks.clear(); $('stick').classList.remove('on'); $('bAim').classList.remove('on'); };

// ---------- touch ----------
let joy = null; const looks = new Map(), R = 52;
In.bind = () => {
  const pad = $('pad'), st = $('stick'), kn = $('knob');
  pad.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; In.mode(true); e.preventDefault(); OZ.audio.start(); const w = innerWidth, h = innerHeight; try { pad.setPointerCapture(e.pointerId); } catch (x) { } if (!joy && e.clientX < w * .46 && e.clientY > h * .28) { const x = OZ.clamp(e.clientX, R + 14, w), y = OZ.clamp(e.clientY, 0, h - R - 10); joy = { id: e.pointerId, x, y }; st.style.transform = `translate(${x - 60}px,${y - 60}px)`; st.classList.add('on'); drag(e); } else looks.set(e.pointerId, [e.clientX, e.clientY]); });
  const drag = e => { let dx = e.clientX - joy.x, dy = e.clientY - joy.y; const d = Math.hypot(dx, dy); if (d > R * 1.55) { joy.x += dx * (1 - R * 1.55 / d); joy.y += dy * (1 - R * 1.55 / d); dx = e.clientX - joy.x; dy = e.clientY - joy.y; st.style.transform = `translate(${joy.x - 60}px,${joy.y - 60}px)`; } const q = Math.hypot(dx, dy) || 1, k = Math.min(1, q / R), dead = k < .14 ? 0 : (k - .14) / .86; In.mx = dx / q * dead; In.mz = -dy / q * dead; In.sprint = q > R * 1.22 && -dy / q > .6; st.classList.toggle('run', In.sprint); const s = Math.min(q, R) / q; kn.style.transform = `translate(${dx * s}px,${dy * s}px)`; };
  const mv = e => { if (joy && e.pointerId === joy.id) return drag(e); const l = looks.get(e.pointerId); if (l) { if (playing()) look(e.clientX - l[0], e.clientY - l[1], .0052); l[0] = e.clientX; l[1] = e.clientY; } };
  const up = e => { if (joy && e.pointerId === joy.id) { joy = null; In.mx = In.mz = 0; In.sprint = false; st.classList.remove('on', 'run'); } looks.delete(e.pointerId); };
  pad.addEventListener('pointermove', mv); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  // the big button fires, and dragging on it also turns the view
  const f = $('bFire'); f.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (e.pointerType !== 'mouse') In.mode(true); try { f.setPointerCapture(e.pointerId); } catch (x) { } In.fire = In.fireNew = true; f.classList.add('on'); looks.set('f' + e.pointerId, [e.clientX, e.clientY]); }); f.addEventListener('pointermove', e => { const l = looks.get('f' + e.pointerId); if (l) { if (playing()) look(e.clientX - l[0], e.clientY - l[1], .0045); l[0] = e.clientX; l[1] = e.clientY; } }); const fu = e => { In.fire = false; f.classList.remove('on'); looks.delete('f' + e.pointerId); }; f.addEventListener('pointerup', fu); f.addEventListener('pointercancel', fu);
  const tap = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (e.pointerType !== 'mouse') In.mode(true); OZ.audio.start(); fn(e); });
  tap('bAim', () => { if (!playing()) return; In.aim = !In.aim; $('bAim').classList.toggle('on', In.aim); }); tap('bJump', () => { if (playing()) In.jump = true; }); tap('bCrouch', () => { if (playing()) { P().crouch = !P().crouch; } }); tap('bReload', () => { if (playing()) P().startReload(); }); tap('bLight', () => { if (playing()) OZ.game.torch(); }); tap('pill', () => { if (playing()) P().interact(); });
  tap('bBag', () => { if (OZ.game.running && !P().dead) OZ.ui.toggle('bag'); }); tap('bMap', () => { if (OZ.game.running && !P().dead) OZ.ui.toggle('map'); }); tap('bMenu', () => { if (OZ.game.running && !P().dead) OZ.ui.pause(); });
  tap('bBook', () => { if (OZ.game.running && !P().dead) OZ.book.toggle(); }); tap('bTurn', () => { if (playing()) OZ.build.turn(); }); tap('bDone', () => { if (playing()) P().stopPlacing(); }); tap('undo', () => { if (playing()) P().undo(); }); OZ.build.bindBar();
  $('hot').addEventListener('pointerdown', e => { const b = e.target.closest('[data-i]'); if (!b) return; e.preventDefault(); e.stopPropagation(); if (e.pointerType !== 'mouse') In.mode(true); if (playing()) P().select(+b.dataset.i); });
  addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (OZ.ui.lifted || !e.target.closest('.scroll')) e.preventDefault(); }, { passive: false });

  // whichever you used last decides the controls; a finger must never fight a captured mouse
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { if (Date.now() - (In.tt || 0) > 900) In.mode(false); return; } In.tt = Date.now(); In.mode(true); if (document.pointerLockElement) In.unlock(); }, true);
  // ---------- mouse ----------
  // The game holds the pointer while you play. If the browser will not hand it back (it refuses for a moment after Esc),
  // the world waits behind a "click to keep playing" line. In.free is only for pages that never allow it at all.
  let ask = 0, refused = 0, skip = 0, big = 0, clicked = 0;
  const want = () => playing() && !In.touch && !In.free;
  const no = e => { ask = 0; if (!want() || In.locked) return; if (!In.held && !window.ozApp && (/sandbox/i.test(e && e.message || '') || clicked && ++refused >= 2)) In.free = 1; clicked = 0; };
  const lock = () => {
    if (In.locked || !want() || performance.now() - ask < 400) return; ask = performance.now(); if (window.ozApp) window.focus();
    const go = o => { try { const r = pad.requestPointerLock(o); if (r && r.catch) r.catch(e => { if (o && e && e.name === 'NotSupportedError') go(); else no(e); }); } catch (x) { no(x); } };
    if (window.ozApp && !In.click) window.ozApp.grab(); else go({ unadjustedMovement: true }); // raw mouse: no Windows acceleration, no jumps
  }; In.lock = lock; In.grab = () => { In.click = 1; ask = 0; lock(); In.click = 0; };
  document.addEventListener('pointerlockchange', () => { const was = In.locked, quiet = In.quiet; In.quiet = 0; In.locked = document.pointerLockElement === pad; ask = 0; if (In.locked) { In.held = 1; refused = 0; skip = 2; if (!playing() || In.touch) In.unlock(); } else { In.fire = In.aim = false; if (was && playing() && !quiet && !In.touch) OZ.ui.pause(); } }); document.addEventListener('pointerlockerror', () => { ask = 0; });
  In.unlock = () => { if (In.locked) { In.quiet = 1; try { document.exitPointerLock(); } catch (e) { } } };
  pad.addEventListener('mousedown', e => { if (In.touch && Date.now() - (In.tt || 0) < 900) return; In.mode(false); OZ.audio.start(); if (!playing()) return; if (!In.locked && !In.free) { clicked = 1; In.click = 1; ask = 0; lock(); In.click = 0; return; } if (e.button === 0) In.fire = In.fireNew = true; if (e.button === 2) { if (P().placing) P().stopPlacing(); else In.aim = true; } }); addEventListener('mouseup', e => { if (e.button === 0) In.fire = false; if (e.button === 2) In.aim = false; });
  pad.addEventListener('touchstart', () => { In.tt = Date.now(); }, { passive: true });
  addEventListener('mousemove', e => {
    if (In.touch || !playing()) return; if (!(e.buttons & 1)) In.fire = false; if (!(e.buttons & 2)) In.aim = false; In.cx = e.clientX / innerWidth; if (!In.locked && !In.free) return;
    if (skip > 0) { skip--; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 60) return; } // the pointer jumps to the middle as it is captured
    const m = Math.hypot(e.movementX, e.movementY), jump = m > 350 && big < 40; big = m; if (jump) return; look(OZ.clamp(e.movementX, -350, 350), OZ.clamp(e.movementY, -350, 350), .0023);
  });
  document.documentElement.addEventListener('mouseleave', () => { In.cx = .5; });
  // called every frame, even while the world waits
  let since = 0; In.watch = now => { const l = want() && !In.locked; if (!l) since = 0; else { if (!since) since = now; if (now - since > 250 && window.ozApp && document.hasFocus()) lock(); } In.lost = l && now - since > 350; const g = $('grab'); if (g.hidden === In.lost) { g.hidden = !In.lost; if (In.lost) In.reset(); } };
  addEventListener('wheel', e => { if (!playing()) return; if (OZ.build.cycle(e.deltaY > 0 ? 1 : -1)) return; P().select((P().sel + (e.deltaY > 0 ? 1 : 4)) % 5); }, { passive: true });
  // ---------- keyboard ----------
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return; const k = e.code; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(k)) e.preventDefault(); if (e.repeat) return; keys[k] = 1; if (!OZ.game.running) return; if (k[0] === 'K' || k === 'Tab' || k === 'Space') In.mode(false); const p = P();
    if (k === 'Escape' || k === 'KeyP') { if (OZ.ui.open) OZ.ui.closeAll(); else if (!p.dead) OZ.ui.pause(); return; } if (p.dead) return; if (k === 'Tab' || k === 'KeyI') return OZ.ui.toggle('bag'); if (k === 'KeyM') return OZ.ui.toggle('map'); if (k === 'KeyK') return OZ.ui.toggle('craft'); if (k === 'KeyB') return OZ.book.toggle(); if (!playing()) return;
    if (k === 'KeyE') p.interact(); else if (k === 'KeyR') p.placing && p.placing.bp ? OZ.build.turn() : p.startReload(); else if (k === 'KeyX') p.undo(); else if (k === 'KeyF') OZ.game.torch(); else if (k === 'KeyC' || k === 'ControlLeft') p.crouch = !p.crouch; else if (k === 'Space') In.jump = true; else if (k === 'KeyQ') p.stopPlacing(); else if (/^Digit[1-5]$/.test(k)) p.select(+k[5] - 1);
  }); addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { In.reset(); In.cx = .5; if (playing() && !In.touch) OZ.ui.pause(); });
};
const keys = {};
In.poll = dt => { if (!In.touch) { In.mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); In.mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); In.sprint = !!(keys.ShiftLeft || keys.ShiftRight); if (In.free && playing() && In.cx !== undefined) { if (In.cx < .06) P().yaw += dt * 1.9; if (In.cx > .94) P().yaw -= dt * 1.9; } } };
})();
