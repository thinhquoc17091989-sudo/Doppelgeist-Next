/**
 * Day or night, for the pages and the Hunt alike. Read before anything is drawn, so no page flashes in the wrong one.
 * It also says in which of the four places the ghosts fight, so every page takes its colours from there.
 * It follows the clock of this computer until the person chooses; choosing what the clock says goes back to following it.
 */
(function () {
  var KEEP = 'doppelgeist.theme', PLACE = 'doppelgeist.place', BARS = { day: ['#f4f8ec', '#f3f7f6', '#f6f7f1', '#fff6e8'], night: ['#182139', '#1d1934', '#1d1934', '#2c1622'] }, root = document.documentElement, meta = document.createElement('meta');
  meta.name = 'theme-color'; document.head.append(meta); // The title bar of the window
  function clock() { var h = new Date().getHours(); return h >= 6 && h < 18 ? 'day' : 'night'; }
  function chosen() { try { var t = localStorage.getItem(KEEP); return t === 'day' || t === 'night' ? t : ''; } catch (e) { return ''; } }
  function place() { try { var p = localStorage.getItem(PLACE); return /^[0-3]$/.test(p) ? p : '0'; } catch (e) { return root.dataset.place || '0'; } }
  function apply() { var t = chosen() || clock(), p = place(); if (root.dataset.theme === t && root.dataset.place === p) return; root.dataset.theme = t; root.dataset.place = p; meta.content = BARS[t][p]; window.dispatchEvent(new Event('doppel-theme')); }
  window.doppelTheme = { set: function (t) { try { if (t === clock()) localStorage.removeItem(KEEP); else localStorage.setItem(KEEP, t); } catch (e) { root.dataset.theme = t; } apply(); },
    place: function (n) { if (root.dataset.place === String(n)) return; try { localStorage.setItem(PLACE, String(n)); } catch (e) { root.dataset.place = String(n); } apply(); } };
  apply(); setInterval(apply, 30000); window.addEventListener('storage', apply); document.addEventListener('visibilitychange', apply);
})();
