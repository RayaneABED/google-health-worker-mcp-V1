// Démarrage : ciel, données en cache, serveur, montre, puis mises à jour.

let rolled = false;
/** Les tâches non faites passent au jour suivant ; courses chaque dimanche. */
function rollover() {
  if (rolled) return; rolled = true; const t = today();
  for (const x of Object.values(S.tasks)) if (x && x.status === 'todo' && x.date < t) saveTask({ ...x, date: t, postponed: (x.postponed || 0) + 1 }, true);
  if (dow(t) === 0 && t >= P.start && t <= P.end && !S.tasks['courses-' + t]) saveTask({ id: 'courses-' + t, title: 'Courses de la semaine et cuisson des œufs', dur: 60, deadline: t, date: t, status: 'todo', postponed: 0, createdAt: 0 }, true);
}
function start() { if (S.ready) return; S.ready = true; renderTab(true); }

(async () => {
  makeStars();
  document.documentElement.classList.add('boot-in');
  requestAnimationFrame(() => requestAnimationFrame(paintSky));
  setTimeout(() => document.documentElement.classList.remove('boot-in'), 2200);
  const h0 = (location.hash || '').slice(1); if (TABS.includes(h0)) S.tab = h0;
  try { history.replaceState({ d: 0 }, '', location.pathname + '#' + S.tab); } catch (_) {}
  const cs = LS.get('state'), cf = LS.get('fit');
  if (cf && isRec(cf.F) && cf.F.sleep) { S.F = cf.F; S.fitAt = cf.at; }
  if (cs) { applyState(cs); start(); }
  const slow = setTimeout(() => { if (!S.ready) { start(); toast('Le serveur tarde à répondre…'); } }, 9000);
  try { await loadState(); }
  catch (e) { if (!cs) toast(e && e.code === 'offline' ? 'Hors ligne' : e && e.code === 'unauthorized' ? 'Lien de l’app invalide' : 'Données indisponibles (' + ((e && e.code) || 'erreur') + ')'); else if (e && e.code === 'offline') toast('Hors ligne : dernière version affichée'); }
  clearTimeout(slow); S.lastToday = today(); rollover();
  if (S.ready) render(); else start();
  loadFit();
  const lv = LS.get('live'); if (lv && Date.now() - lv.t0 < 8 * 3600e3 && !RUN.on) toast('Une sortie a été interrompue : va dans Sport pour la reprendre');
})();

setInterval(() => { paintSky(); if (S.ready && !RUN.on && !sheetOpen() && !S.stack.length && S.view === today() && (S.tab === 'jour' || S.tab === 'foi')) render(); }, 60000);
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !S.ready) return;
  paintSky();
  const t = today(); if (S.lastToday && t !== S.lastToday) { if (S.view === S.lastToday) S.view = t; S.lastToday = t; rolled = false; }
  const idle = !pendingWrites() && Date.now() - (S.lastWrite || 0) > 3000;
  if (idle && Date.now() - (S.loadedAt || 0) > 60000) { try { await loadState(); rollover(); } catch (_) {} }
  if (!RUN.on) render();
  if (Date.now() - (S.fitAt || 0) > 10 * 60000) loadFit();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (sheetOpen()) closeSheet(); else if (S.stack.length) history.back(); } });
document.addEventListener('focusout', () => setTimeout(() => { if (S.pending && !isTyping()) render(); }, 120));
