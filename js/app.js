// Home-screen app: offline copy, and how to install it
(function () {
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
const app = matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches || navigator.standalone;
if (app) { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); return; }
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); let ask = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; show(); });
function show() { const m = document.getElementById('menu'); if (!m || !m.children.length || document.getElementById('inst')) return; if (!ios && !ask) return;
  if (ask) { const b = document.createElement('button'); b.id = 'inst'; b.className = 'btn'; b.textContent = 'Install as an app'; b.onclick = () => { ask.prompt(); ask = null; b.remove(); }; m.append(b); }
  else { const p = document.createElement('p'); p.id = 'inst'; p.textContent = 'For full screen: tap Share, then Add to Home Screen, and open it from there.'; m.append(p); } }
new MutationObserver(show).observe(document.getElementById('menu'), { childList: true }); show();
})();
