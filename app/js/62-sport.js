// Onglet « Sport » : la course (carte, suivi GPS en direct, historique, analyse
// de chaque sortie) et la salle (séance du jour, progression).

// ---------- carte ----------
const MAP = { el: null, map: null, me: null, ring: null, watch: null, pos: null, loading: null, err: null };
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (MAP.loading) return MAP.loading;
  MAP.loading = new Promise((res, rej) => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/app/assets/leaflet-1.9.4.css'; document.head.appendChild(l);
    const s = document.createElement('script'); s.src = '/app/assets/leaflet-1.9.4.js';
    s.onload = () => res(window.L); s.onerror = () => { MAP.loading = null; rej(new Error('carte indisponible')); };
    document.head.appendChild(s);
  });
  return MAP.loading;
}
const tiles = (L) => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap', referrerPolicy: 'strict-origin-when-cross-origin', className: 'osm', crossOrigin: false });
const mkMap = (L, el) => { const m = L.map(el, { zoomControl: false, attributionControl: true, preferCanvas: true }).setView([LAT, LNG], 14); m.attributionControl.setPrefix(false); return m; };
function accColor(a) { return a == null ? 'var(--ink3)' : a <= 12 ? 'var(--good)' : a <= 25 ? 'var(--warn)' : 'var(--bad)'; }
function homeWatch() {
  if (MAP.watch != null || !navigator.geolocation || RUN.on) return;
  MAP.watch = navigator.geolocation.watchPosition((p) => {
    MAP.pos = p.coords; MAP.posAt = Date.now(); MAP.err = null; const L = window.L, chip = $('#gpschip');
    if (chip) chip.innerHTML = '<i style="--c:' + accColor(p.coords.accuracy) + '"></i>GPS ± ' + Math.round(p.coords.accuracy) + ' m' + (p.coords.accuracy > 60 ? ' : active « Position exacte »' : '');
    if (!L || !MAP.map) return;
    const ll = [p.coords.latitude, p.coords.longitude];
    if (!MAP.me) { MAP.ring = L.circle(ll, { radius: p.coords.accuracy, color: '#6CB8FF', weight: 1, fillOpacity: 0.12 }).addTo(MAP.map); MAP.me = L.circleMarker(ll, { radius: 7, color: '#fff', weight: 3, fillColor: '#6CB8FF', fillOpacity: 1 }).addTo(MAP.map); MAP.map.setView(ll, 16); }
    else { MAP.me.setLatLng(ll); MAP.ring.setLatLng(ll).setRadius(p.coords.accuracy); }
    const o = $('#mapovl'); if (o) o.remove();
  }, (e) => { MAP.err = e; const chip = $('#gpschip'); if (chip) chip.innerHTML = '<i style="--c:var(--bad)"></i>' + (e.code === 1 ? 'Localisation refusée' : 'Position introuvable'); if (e.code === 1) { const sl = $('#mapslot'); if (sl && !$('#mapovl')) sl.insertAdjacentHTML('beforeend', '<div class="ovl" id="mapovl">Autorise la localisation : Réglages de l’iPhone, Confidentialité, Service de localisation, puis Safari ou cette app.</div>'); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
}
function sportLeave() { if (MAP.watch != null) { navigator.geolocation.clearWatch(MAP.watch); MAP.watch = null; } }
MOUNT.sport = (root) => {
  if (S.sel.sport !== 'course') { sportLeave(); return; }
  const slot = $('#mapslot', root); if (!slot) return;
  if (!MAP.el) { MAP.el = document.createElement('div'); MAP.el.style.cssText = 'position:absolute;inset:0'; }
  slot.prepend(MAP.el);
  loadLeaflet().then((L) => {
    if (!MAP.map) { MAP.map = mkMap(L, MAP.el); tiles(L).addTo(MAP.map); }
    const o = $('#mapovl'); if (o && !MAP.err) o.remove();
    setTimeout(() => MAP.map.invalidateSize(), 50);
    if (MAP.pos && MAP.me) MAP.map.setView([MAP.pos.latitude, MAP.pos.longitude], MAP.map.getZoom());
  }).catch(() => { slot.insertAdjacentHTML('beforeend', '<div class="ovl">Carte indisponible hors ligne. Le suivi GPS fonctionne quand même.</div>'); });
  homeWatch();
};

// ---------- onglet ----------
VIEWS.sport = () => {
  let h = viewHead('Sport', S.sel.sport === 'course' ? 'Tes sorties, au mètre près' : 'Ta séance et ta progression');
  h += '<div class="rise" style="--i:1;margin:6px 0 4px">' + seg('sport', [['course', 'Course'], ['salle', 'Salle']], S.sel.sport, 'big') + '</div>';
  return h + (S.sel.sport === 'course' ? courseView() : gymView());
};
ACT.sport = (b) => { S.sel.sport = b.dataset.v; transition(() => renderTab(true)); };
function courseView() {
  let h = '';
  const saved = LS.get('live');
  if (RUN.on) h += pane('<div class="now"><div class="top"><span class="live" style="--c:var(--c-kcal)"><i></i>Sortie en cours</span><span class="small dim num" id="mini">' + clock(liveElapsed()) + '</span></div><div class="btns" style="margin-top:0"><button class="btn pri" data-act="liveshow">Revenir à la sortie</button></div></div>', '', 1);
  else if (saved && Date.now() - saved.t0 < 8 * 3600e3) h += pane('<div class="now"><div class="top"><span class="live" style="--c:var(--warn)"><i></i>Sortie interrompue</span></div><p class="small mut">L’app a été fermée pendant une sortie : ' + fmt(liveDist(saved.pts) / 1000, 2) + ' km enregistrés.</p><div class="btns" style="margin-top:0"><button class="btn pri" data-act="liveresume">Reprendre</button><button class="btn" data-act="livefinish">Terminer</button></div></div>', '', 1);
  h += '<div class="map rise" id="mapslot" style="--i:2"><span class="gps" id="gpschip"><i style="--c:var(--ink3)"></i>Recherche du GPS…</span>' + (window.L ? '' : '<div class="ovl" id="mapovl">Chargement de la carte…</div>') + '</div>';
  if (!RUN.on) h += '<button class="startbtn rise" style="--i:3" data-act="runstart">' + IC.play + 'Démarrer une sortie</button>';
  h += profileCard();
  const runs = runsList(), wk = runs.filter((r) => r.date > addD(today(), -7)), prog = runs.filter((r) => r.date >= P.start);
  const vd = runs.filter((r) => r.stats && r.stats.vdot).map((r) => r.stats.vdot);
  h += pane('<div class="kv three"><div><small>7 derniers jours</small><b>' + fmt(sum(wk.map((r) => r.dist)) / 1000, 1) + '<em>km</em></b><span class="ctx">' + wk.length + ' sortie' + (wk.length > 1 ? 's' : '') + '</span></div><div><small>Depuis le 2 déc.</small><b>' + fmt(sum(prog.map((r) => r.dist)) / 1000, 1) + '<em>km</em></b><span class="ctx">' + fmt(sum(prog.map((r) => (r.stats && r.stats.kcal) || 0))) + ' kcal</span></div><div><small>Forme (VDOT)</small><b>' + (vd.length ? fmt(Math.max(...vd), 1) : '–') + '</b><span class="ctx">' + (vd.length ? 'meilleure valeur' : 'dès une course de 1,5 km') + '</span></div></div>', '', 4);
  const pend = fitWorkouts().filter((w) => !S.runs['fit-' + w.id] && !S.runs['fit-' + w.id + '-x']);
  let list = '';
  if (!runs.length && !pend.length) list = '<p class="small mut">Aucune sortie pour l’instant. Lance le suivi avant ta séance du soir : la carte trace ton parcours et l’app calcule tout le reste.</p>';
  for (const r of runs.slice(0, 40)) {
    const s = r.stats || {}, c = r.kind === 'run' ? 'var(--c-kcal)' : 'var(--c-steps)';
    list += '<button class="rcard" data-act="open" data-p="run" data-id="' + esc(r.id) + '"><span class="rthumb">' + routeSvg(r.shape, c) + '</span><span><span class="tt">' + esc(r.name || (r.kind === 'run' ? 'Course' : 'Marche')) + '</span> <span class="small dim">' + esc(cap(dMed(r.date || today()))) + (r.start ? ', ' + hm(minOf(Date.parse(r.start))) : '') + '</span><span class="mt"><span><b>' + fmt(r.dist / 1000, 2) + '</b> km</span><span><b>' + clock(r.moving) + '</b></span><span><b>' + pace(s.pace) + '</b> /km</span></span>' + (r.src === 'fitbit' ? '<span class="xs dim">enregistrée par la montre</span>' : r.fasted ? '<span class="xs dim">à jeun</span>' : '') + '</span></button>';
  }
  for (const w of pend) list += '<div class="rcard"><span class="rthumb">' + routeSvg(null) + '</span><span><span class="tt">' + esc(w.name || 'Sortie') + '</span><span class="mt"><span><b>' + fmt(w.km || 0, 2) + '</b> km</span><span><b>' + (w.minutes || 0) + '</b> min</span></span><span class="xs dim">import depuis la montre…</span></span></div>';
  h += pane(ph('Historique', runs.length ? '<span class="small dim">' + runs.length + ' sortie' + (runs.length > 1 ? 's' : '') + '</span>' : '') + list, '', 5);
  return h;
}

// ---------- suivi en direct ----------
const RUN = { on: false, ready: false, paused: false, id: null, t0: 0, pts: [], seg: 0, pausedMs: 0, pauseAt: 0, watch: null, wake: null, timer: null, acc: null, dist: 0, kmNext: 1, lastSave: 0, map: null, line: null, me: null, follow: true };
// Filtre de Kalman sur la position : lisse le zigzag du GPS sans retarder le tracé.
const KF = { lat: 0, lon: 0, v: -1, t: 0 };
const kfReset = () => { KF.v = -1; };
function kalman(lat, lon, acc, tMs) {
  acc = Math.max(acc, 3);
  if (KF.v < 0 || tMs - KF.t > 30000) { Object.assign(KF, { lat, lon, v: acc * acc, t: tMs }); return [lat, lon]; }
  const dt = Math.max(0, (tMs - KF.t) / 1000); KF.t = tMs; KF.v += dt * 9; // bruit de mouvement : 3 m/s
  const k = KF.v / (KF.v + acc * acc); KF.lat += k * (lat - KF.lat); KF.lon += k * (lon - KF.lon); KF.v *= 1 - k;
  return [KF.lat, KF.lon];
}
const CAL_ACC = 15; // précision demandée avant de lancer le chrono
const liveDist = (pts) => { let d = 0; for (let i = 1; i < pts.length; i++) if (pts[i][4] === pts[i - 1][4]) d += hav(pts[i - 1], pts[i]); return d; };
const liveElapsed = () => (RUN.t0 ? (Date.now() - RUN.t0 - RUN.pausedMs - (RUN.paused ? Date.now() - RUN.pauseAt : 0)) / 1000 : 0);
function saveLive(force) {
  if (!RUN.ready) return;
  if (!force && Date.now() - RUN.lastSave < 8000) return; RUN.lastSave = Date.now();
  LS.set('live', { id: RUN.id, t0: RUN.t0, pts: RUN.pts, seg: RUN.seg, pausedMs: RUN.pausedMs, paused: RUN.paused, pauseAt: RUN.pauseAt });
}
async function wakeOn() { try { if (navigator.wakeLock && !RUN.wake) { RUN.wake = await navigator.wakeLock.request('screen'); RUN.wake.addEventListener('release', () => { RUN.wake = null; }); } } catch (_) {} }
function wakeOff() { try { if (RUN.wake) RUN.wake.release(); } catch (_) {} RUN.wake = null; }
function liveHtml() {
  return '<div class="lmap"><div id="lmapc"></div></div><div class="ltop"><span class="gps" id="lgps" style="position:static"><i style="--c:var(--ink3)"></i>GPS…</span><span style="display:flex;gap:8px"><button class="ibtn" data-act="livefollow" aria-label="Recentrer">' + IC.pin + '</button><button class="ibtn" data-act="livedark" aria-label="Écran noir">' + IC.dark + '</button><button class="ibtn" data-act="livehide" aria-label="Réduire">' + IC.down + '</button></span></div>' +
    '<div class="lst"><div class="ltest" id="ltest"></div><div class="ltime" id="ltime">0:00</div><div class="lgrid"><div><b id="ldist">0,00</b><small>km</small></div><div><b id="lpace">–</b><small>allure /km</small></div><div><b id="lavg">–</b><small>moyenne /km</small></div></div><div class="lbtns"><button data-act="livestop" aria-label="Terminer">' + IC.stop + '</button><button class="main" data-act="livepause" id="lpause" aria-label="Pause">' + IC.pause + '</button><button data-act="livedark" aria-label="Écran noir">' + IC.dark + '</button></div></div>' +
    '<div class="lcal" id="lcal"><b>Calibrage du GPS</b><span id="lcalacc">Recherche des satellites…</span><span class="xs dim">Reste dehors, téléphone face au ciel. Le chrono démarre seul dès que la précision passe sous ' + CAL_ACC + ' m.</span><button class="btn" data-act="livego">Démarrer maintenant</button></div>' +
    '<div class="pocket" data-act="livedark"><b id="ptime">0:00</b><span id="pdist">0,00 km</span><span class="xs" style="margin-top:20px">Touche l’écran pour revenir</span></div>';
}
function showLive() {
  const lv = $('#live'); if (!lv.innerHTML) lv.innerHTML = liveHtml();
  lv.classList.add('open'); document.body.classList.add('running');
  loadLeaflet().then((L) => {
    if (!RUN.map) { RUN.map = mkMap(L, $('#lmapc')); tiles(L).addTo(RUN.map); RUN.line = L.polyline([], { color: '#FF8A3D', weight: 5, opacity: 0.95 }).addTo(RUN.map); RUN.map.on('dragstart', () => { RUN.follow = false; }); }
    RUN.line.setLatLngs(RUN.pts.map((p) => [p[0], p[1]]));
    const last = lastOf(RUN.pts); if (last) RUN.map.setView([last[0], last[1]], 17); else if (MAP.pos) RUN.map.setView([MAP.pos.latitude, MAP.pos.longitude], 17);
    setTimeout(() => RUN.map.invalidateSize(), 80);
  }).catch(() => {});
  updLive();
}
function hideLive() { $('#live').classList.remove('open'); document.body.classList.remove('running'); render(); }
function updLive() {
  const cal = $('#lcal'); if (cal) { cal.style.display = RUN.on && !RUN.ready ? 'flex' : 'none'; const a = $('#lcalacc'); if (a && RUN.acc != null) a.textContent = 'Précision actuelle : ± ' + Math.round(RUN.acc) + ' m'; }
  const el = RUN.ready ? liveElapsed() : 0, km = RUN.dist / 1000;
  let cur = null; const pts = RUN.pts, last = lastOf(pts);
  if (last && !RUN.paused) { let j = pts.length - 1, d = 0; while (j > 0 && last[2] - pts[j - 1][2] <= 30 && pts[j - 1][4] === last[4]) { d += hav(pts[j - 1], pts[j]); j--; } const dt = last[2] - pts[j][2]; if (d > 25 && dt > 0 && Date.now() / 1000 - (RUN.t0 / 1000 + last[2]) < 20) cur = (dt / d) * 1000; }
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  if (RUN.test && RUN.ready) {
    const left = RUN.test.sec - el; set('ltime', clock(Math.max(0, left))); set('ptime', clock(Math.max(0, left)));
    const tl = $('#ltest'); if (tl) { tl.style.display = 'block'; tl.textContent = 'Épreuve Cooper : ' + fmt(RUN.dist) + ' m'; }
    if (left <= 0 && !RUN.test.m) { RUN.test.m = Math.round(RUN.dist); try { navigator.vibrate && navigator.vibrate([400, 150, 400]); } catch (_) {} toast('Temps ! ' + fmt(RUN.test.m) + ' m. Marche 5 minutes.'); setTimeout(() => ACT.livefinish(), 400); return; }
  } else { set('ltime', clock(el)); set('ptime', clock(el)); }
  set('ldist', fmt(km, 2)); set('pdist', fmt(km, 2) + ' km');
  set('lpace', RUN.paused ? 'pause' : cur ? pace(cur) : '–'); set('lavg', km > 0.05 ? pace(el / km) : '–'); set('mini', clock(el));
  const g = $('#lgps'); if (g) g.innerHTML = '<i style="--c:' + accColor(RUN.acc) + '"></i>' + (RUN.acc != null ? 'GPS ± ' + Math.round(RUN.acc) + ' m' : 'GPS…');
  const pb = $('#lpause'); if (pb) { pb.innerHTML = RUN.paused ? IC.play : IC.pause; pb.setAttribute('aria-label', RUN.paused ? 'Reprendre' : 'Pause'); }
}
function onFix(p) {
  const c = p.coords, ts = p.timestamp || Date.now(); RUN.acc = c.accuracy;
  if (RUN.on && !RUN.ready) {
    if (c.accuracy <= CAL_ACC) liveGo();
    return updLive();
  }
  if (!RUN.on || RUN.paused) return updLive();
  if (c.accuracy > 25) return updLive(); // trop imprécis pour le tracé
  const t = Math.round((ts - RUN.t0) / 100) / 10; if (t < 0) return;
  const [la, lo] = kalman(c.latitude, c.longitude, c.accuracy, ts);
  const pt = [Math.round(la * 1e6) / 1e6, Math.round(lo * 1e6) / 1e6, t, c.altitude != null ? Math.round(c.altitude * 10) / 10 : null, RUN.seg];
  const last = lastOf(RUN.pts);
  if (last && last[4] === RUN.seg) {
    const d = hav(last, pt), dt = pt[2] - last[2]; if (dt <= 0) return;
    if (d / dt > 7 && dt < 30) return; // saut GPS
    if (d < Math.max(2.5, c.accuracy * 0.4) && dt < 8) return; // sur place : on ne compte pas le bruit
    RUN.dist += d;
  }
  RUN.pts.push(pt);
  if (RUN.line) RUN.line.addLatLng([pt[0], pt[1]]);
  if (RUN.map) { const ll = [pt[0], pt[1]]; if (!RUN.me) RUN.me = window.L.circleMarker(ll, { radius: 7, color: '#fff', weight: 3, fillColor: '#FF8A3D', fillOpacity: 1 }).addTo(RUN.map); else RUN.me.setLatLng(ll); if (RUN.follow) RUN.map.panTo(ll, { animate: true, duration: 0.6 }); }
  if (RUN.dist >= RUN.kmNext * 1000) { const k = RUN.kmNext; RUN.kmNext++; toast('Kilomètre ' + k + ' en ' + clock(liveElapsed())); try { navigator.vibrate && navigator.vibrate(180); } catch (_) {} }
  saveLive(); updLive();
}
function beginWatch() {
  if (RUN.watch != null) return; sportLeave();
  RUN.watch = navigator.geolocation.watchPosition(onFix, (e) => { if (e.code === 1) { toast('Autorise la localisation pour suivre ta sortie'); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  clearInterval(RUN.timer); RUN.timer = setInterval(updLive, 1000); wakeOn();
}
function endWatch() { if (RUN.watch != null) navigator.geolocation.clearWatch(RUN.watch); RUN.watch = null; clearInterval(RUN.timer); RUN.timer = null; wakeOff(); }
ACT.runstart = () => {
  closeSheet();
  if (RUN.on) return showLive();
  if (!navigator.geolocation) return toast('GPS indisponible sur ce téléphone');
  const good = MAP.pos && MAP.pos.accuracy <= CAL_ACC && Date.now() - (MAP.posAt || 0) < 8000;
  Object.assign(RUN, { on: true, ready: false, paused: false, id: 'app-' + Date.now().toString(36), t0: 0, pts: [], seg: 0, pausedMs: 0, pauseAt: 0, dist: 0, kmNext: 1, follow: true, acc: MAP.pos ? MAP.pos.accuracy : null, test: RUN.pendingTest || null });
  RUN.pendingTest = null;
  kfReset(); if (RUN.line) RUN.line.setLatLngs([]);
  showLive(); beginWatch(); if (good) liveGo(); else updLive();
};
function liveGo() {
  if (!RUN.on || RUN.ready) return;
  RUN.ready = true; RUN.t0 = Date.now(); kfReset(); saveLive(true); updLive();
  toast(RUN.test ? 'Cooper : 12 minutes. Pars.' : 'GPS prêt : c’est parti'); try { navigator.vibrate && navigator.vibrate(RUN.test ? [200, 100, 200] : 120); } catch (_) {}
}
ACT.livego = () => liveGo();
ACT.livepause = () => {
  if (!RUN.ready) return;
  if (RUN.paused) { RUN.pausedMs += Date.now() - RUN.pauseAt; RUN.paused = false; RUN.seg++; kfReset(); toast('C’est reparti'); }
  else { RUN.paused = true; RUN.pauseAt = Date.now(); toast('En pause'); }
  saveLive(true); updLive();
};
ACT.livedark = () => $('#live').classList.toggle('dark');
ACT.livefollow = () => { RUN.follow = true; const l = lastOf(RUN.pts); if (RUN.map && l) RUN.map.setView([l[0], l[1]], 17); };
ACT.liveshow = () => showLive();
ACT.livehide = () => hideLive();
ACT.livestop = () => openSheet('<h2>Terminer la sortie ?</h2><p class="small mut">' + fmt(RUN.dist / 1000, 2) + ' km en ' + clock(liveElapsed()) + '.</p><div class="btns"><button class="btn pri" data-act="livefinish">Terminer et enregistrer</button><button class="btn" data-act="close">Continuer</button></div><div class="btns" style="margin-top:8px"><button class="btn red wide" data-act="livediscard">Supprimer sans enregistrer</button></div>');
ACT.livediscard = () => { endWatch(); RUN.on = false; RUN.ready = false; RUN.pts = []; RUN.test = null; LS.del('live'); closeSheet(); $('#live').classList.remove('open', 'dark'); document.body.classList.remove('running'); toast('Sortie supprimée'); render(); };
ACT.liveresume = () => {
  const sv = LS.get('live'); if (!sv) return;
  Object.assign(RUN, { on: true, ready: true, id: sv.id, t0: sv.t0, pts: sv.pts || [], seg: (sv.seg || 0) + 1, pausedMs: (sv.pausedMs || 0) + (sv.paused ? Date.now() - sv.pauseAt : 0), paused: false, kmNext: 1, follow: true });
  kfReset();
  RUN.dist = liveDist(RUN.pts); RUN.kmNext = Math.floor(RUN.dist / 1000) + 1;
  showLive(); beginWatch();
};
ACT.livefinish = async () => {
  closeSheet();
  if (!RUN.on) { const sv = LS.get('live'); if (!sv) return; Object.assign(RUN, { id: sv.id, t0: sv.t0, pts: sv.pts || [] }); }
  endWatch(); const wasReady = RUN.ready || !!LS.get('live'); RUN.on = false; RUN.ready = false; $('#live').classList.remove('open', 'dark'); document.body.classList.remove('running');
  const pts = RUN.pts.slice(); RUN.pts = [];
  if (!wasReady) { toast('Sortie annulée : le GPS n’était pas prêt'); render(); return; }
  if (pts.length < 5 || liveDist(pts) < 50) { LS.del('live'); toast('Sortie trop courte : non enregistrée'); render(); return; }
  toast('Analyse de ta sortie…');
  const start = new Date(RUN.t0).toISOString(), end = new Date(RUN.t0 + (lastOf(pts)[2] + 5) * 1000).toISOString();
  let hr = []; try { const r = await api('GET', '/hr?from=' + encodeURIComponent(start) + '&to=' + encodeURIComponent(end)); hr = (r && r.points) || []; } catch (_) {}
  const doc = buildRunDoc({ id: RUN.id, src: 'app', start, pts, hr }), tst = RUN.test; RUN.test = null;
  if (tst) doc.name = 'Épreuve Cooper 12 min';
  S.runs[doc.id] = doc; putDoc('runs/' + doc.id, doc); LS.del('live');
  const d = dateOf(RUN.t0), plan = buildPlan(d); if (plan.items.some((i) => i.id === 'cardio')) saveDay(d, (x) => { x.checks = { ...(x.checks || {}), cardio: true }; }, { silent: true });
  if (tst) {
    const m = tst.m || Math.round(liveDist(pts)), td = tst.d || d;
    saveDay(td, (x) => { x.tests = { ...(x.tests || {}), cooper: m, cooperRun: doc.id, at: new Date().toISOString() }; }, { silent: true });
    const top = S.stack[S.stack.length - 1]; if (top && top.p === 'test') renderPage(true); else openPage({ p: 'test', d: td });
    toast('Cooper : ' + fmt(m) + ' m. Maintenant les pompes.'); return;
  }
  S.sel.sport = 'course'; S.tab = 'sport'; renderTab(true); openPage({ p: 'run', id: doc.id });
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && RUN.on) { wakeOn(); updLive(); } });

// ---------- page d'une sortie ----------
const PACE_COLS = ['#E5512E', '#FF7F3F', '#FFC145', '#9FE38A', '#4FE3C1'];
function speedsOf(pts) {
  return pts.map((p, i) => { let j = i, d = 0; while (j > 0 && p[2] - pts[j - 1][2] <= 20 && pts[j - 1][4] === p[4]) { d += hav(pts[j - 1], pts[j]); j--; } const t = p[2] - pts[j][2]; return t > 0 ? d / t : null; });
}
const RUNMAPS = {};
function mountRunMap(r) {
  const el = $('#rmap'); if (!el || !r.points || r.points.length < 2) return;
  loadLeaflet().then((L) => {
    if (!document.body.contains(el)) return;
    const m = mkMap(L, el); tiles(L).addTo(m); RUNMAPS[r.id] = m;
    const pts = r.points, sp = speedsOf(pts), vals = sp.filter((x) => x != null).sort((a, b) => a - b);
    const q = (f) => vals[Math.floor(f * (vals.length - 1))] || 0, cuts = [q(0.2), q(0.4), q(0.6), q(0.8)];
    const bucket = (v) => (v == null ? 2 : cuts.filter((c) => v > c).length);
    let run = [[pts[0][0], pts[0][1]]], cb = bucket(sp[0]);
    for (let i = 1; i < pts.length; i++) {
      const b = bucket(sp[i]);
      if (pts[i][4] !== pts[i - 1][4]) { L.polyline(run, { color: PACE_COLS[cb], weight: 5 }).addTo(m); run = [[pts[i][0], pts[i][1]]]; cb = b; continue; }
      run.push([pts[i][0], pts[i][1]]);
      if (b !== cb) { L.polyline(run, { color: PACE_COLS[cb], weight: 5 }).addTo(m); run = [[pts[i][0], pts[i][1]]]; cb = b; }
    }
    if (run.length > 1) L.polyline(run, { color: PACE_COLS[cb], weight: 5 }).addTo(m);
    L.circleMarker([pts[0][0], pts[0][1]], { radius: 6, color: '#0A0E22', weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(m);
    const z = lastOf(pts); L.circleMarker([z[0], z[1]], { radius: 6, color: '#0A0E22', weight: 2, fillColor: '#FF8A3D', fillOpacity: 1 }).addTo(m);
    m.fitBounds(L.latLngBounds(pts.map((p) => [p[0], p[1]])), { padding: [24, 24] });
  }).catch(() => { el.innerHTML = '<div style="position:absolute;inset:16px">' + routeSvg(r.shape, 'var(--c-kcal)', 100).replace('<svg ', '<svg style="width:100%;height:100%" ') + '</div>'; });
}
async function fetchRunPoints(id) {
  try { const r = await api('GET', '/doc?path=' + encodeURIComponent('runs/' + id)); if (r && r.doc) { S.runs[id] = { ...r.doc, id }; render(); } } catch (_) {}
}
PAGES.run = (p) => {
  const r = S.runs[p.id]; if (!r) return { title: 'Sortie', body: '<p class="mut">Sortie introuvable.</p>' };
  if (!r.points && r.hasPoints && !r._fetching) { r._fetching = true; fetchRunPoints(p.id); }
  const s = r.stats || {}, kindW = r.kind === 'run' ? 'Course' : 'Marche';
  let h = '<div class="pgh"><h1>' + esc(r.name || kindW) + '</h1><div class="sub">' + esc(cap(dLong(r.date || today()))) + (r.start ? ', ' + hm(minOf(Date.parse(r.start))) : '') + (r.fasted ? ', à jeun' : '') + (r.src === 'fitbit' ? ', par la montre' : '') + '</div></div>';
  h += '<div class="map" id="rmap" style="height:320px">' + (r.points ? '' : r.hasPoints ? '<div class="ovl">Chargement du tracé…</div>' : '<div class="ovl">Pas de tracé GPS pour cette sortie.</div>') + '</div>';
  if (r.points && r.points.length > 1) h += '<div class="legend" style="margin:-4px 4px 8px;align-items:center"><span>Allure plus lente</span>' + PACE_COLS.map((c) => '<i style="--c:' + c + ';margin:0"></i>').join('') + '<span>plus rapide</span></div>';
  h += '<div class="kv three rise" style="margin:8px 2px 4px"><div><small>Distance</small><b>' + fmt(r.dist / 1000, 2) + '<em>km</em></b></div><div><small>Temps</small><b>' + clock(r.moving) + '</b></div><div><small>Allure</small><b>' + pace(s.pace) + '<em>/km</em></b></div></div>';
  const cell = (k, label, val, ctx) => val == null ? '' : '<button data-act="rstat" data-k="' + k + '" data-id="' + esc(r.id) + '"><small>' + esc(label) + '</small><b>' + val + '</b>' + (ctx ? '<span class="ctx">' + esc(ctx) + '</span>' : '') + '</button>';
  let g = '';
  g += cell('speed', 'Vitesse moyenne', s.speed != null ? fmt(s.speed, 1) + '<em>km/h</em>' : null);
  g += cell('best', 'Meilleur km', s.best != null ? pace(s.best) + '<em>/km</em>' : null);
  g += cell('regularity', 'Régularité', s.cv != null ? fmt(s.cv, 1) + '<em>%</em>' : null, s.cv != null ? (s.cv < 4 ? 'très régulière' : s.cv < 8 ? 'régulière' : 'irrégulière') : '');
  g += cell('split', 'Deux moitiés', s.half ? sgn(s.half.diff, 1) + '<em>%</em>' : null, s.half ? (s.half.diff < -1 ? 'finie plus vite' : s.half.diff > 3 ? 'finie plus lentement' : 'allure constante') : '');
  g += cell('elev', 'Dénivelé', s.gain != null && r.points ? '+' + fmt(s.gain) + '<em>m</em>' : null, s.loss ? '−' + fmt(s.loss) + ' m en descente' : '');
  g += cell('kcal', 'Calories', s.kcal != null ? fmt(s.kcal) + '<em>kcal</em>' : null);
  g += cell('fatg', 'Gras brûlé', s.fatg != null ? fmt(s.fatg) + '<em>g</em>' : null, r.fasted ? 'à jeun : part de gras élevée' : 'estimation');
  g += cell('hr', 'Cœur moyen', s.hr ? fmt(s.hr.avg) + '<em>bpm</em>' : null, s.hr && s.hr.max ? 'max ' + s.hr.max + ' bpm' : '');
  g += cell('efficiency', 'Efficacité', s.eff != null ? fmt(s.eff, 2) + '<em>m/batt.</em>' : null);
  g += cell('drift', 'Dérive cardiaque', s.drift != null ? sgn(s.drift, 1) + '<em>%</em>' : null);
  g += cell('vdot', 'Forme (VDOT)', s.vdot != null ? fmt(s.vdot, 1) : null);
  g += cell('predict', 'Prédiction 5 km', s.pred5 != null ? clock(s.pred5) : null, s.pred10 ? '10 km en ' + clock(s.pred10) : '');
  h += pane(ph('Toutes les stats', '<span class="small dim">touche une stat</span>') + '<div class="kv">' + g + '</div>', '', 1);
  const full = (s.splits || []);
  if (full.length) {
    const mx = Math.max(...full.map((x) => x.sec)), mnS = Math.min(...full.filter((x) => !x.part).map((x) => x.sec));
    h += pane(ph('Kilomètre par kilomètre') + full.map((x) => '<div class="split"><span class="dim">' + (x.part ? fmt(x.part / 1000, 2) : x.km) + '</span><span class="bar' + (!x.part && x.sec === mnS ? ' best' : '') + '" style="--w:' + ((x.sec / mx) * 100).toFixed(1) + '%;--c:' + (!x.part && x.sec === mnS ? 'var(--c-hrv)' : 'var(--c-kcal)') + '"></span><span style="text-align:right">' + pace(x.sec) + (x.elev != null ? ' <span class="xs dim">' + (x.elev >= 0 ? '+' : '−') + Math.abs(x.elev) + ' m</span>' : '') + '</span></div>').join('') + '<p class="xs dim" style="margin-top:8px">Barre plus longue = kilomètre plus lent. Le meilleur est entouré.</p>', '', 2);
  }
  if (r.points && r.points.length > 10) {
    const pts = r.points, sp = speedsOf(pts); let cum = 0; const prof = [], alt = [];
    for (let i = 0; i < pts.length; i++) { if (i && pts[i][4] === pts[i - 1][4]) cum += hav(pts[i - 1], pts[i]); if (sp[i] > 0.6 && i % 3 === 0) prof.push([cum / 1000, 1000 / sp[i]]); if (pts[i][3] != null && i % 3 === 0) alt.push([cum / 1000, pts[i][3]]); }
    if (prof.length > 5) h += pane(ph('Allure au fil de la sortie') + chart({ type: 'xy', pts: smoothXY(prof, 5), color: 'var(--c-kcal)', invert: true, tick: (v) => pace(v), tickX: (v) => fmt(v, 1) + ' km', fmtX: (v) => fmt(v, 2) + ' km', fmtV: (v) => pace(v) + ' /km' }, 'm'), '', 3);
    if (alt.length > 5 && Math.max(...alt.map((x) => x[1])) - Math.min(...alt.map((x) => x[1])) > 3) h += pane(ph('Profil d’altitude') + chart({ type: 'xy', pts: smoothXY(alt, 7), color: 'var(--c-air)', tickX: (v) => fmt(v, 1) + ' km', fmtX: (v) => fmt(v, 2) + ' km', fmtV: (v) => fmt(v) + ' m' }, 'm'), '', 4);
  }
  if (r.hr && r.hr.length > 10) {
    h += pane(ph('Ton cœur pendant la sortie') + chart({ type: 'xy', pts: r.hr.map((x) => [x[0] / 60, x[1]]), color: 'var(--c-heart)', tickX: (v) => fmt(v, 0) + ' min', fmtX: (v) => fmt(v, 1) + ' min', fmtV: (v) => fmt(v) + ' bpm' }, 'm') + (s.zones ? zonesHtml(s.zones) : ''), '', 5);
  } else if (r.src === 'app') h += pane('<p class="small mut">Le cardio de ta montre n’est pas encore là. La montre se synchronise toutes les quelques minutes.</p><div class="btns"><button class="btn" data-act="runhr" data-id="' + esc(r.id) + '">' + IC.heart + 'Récupérer le cardio</button></div>', '', 5);
  h += pane(ph('Lecture de ta sortie') + readList(readRun(r)) + (r.analysis && r.analysis.text ? '<div style="margin-top:14px">' + aiBox('Analyse de Claude', r.analysis.text) + '</div>' : '<p class="xs dim" style="margin-top:12px">Claude analyse tes sorties chaque soir vers 23:07, en les comparant à tes autres sorties et à ta récupération.</p>'), '', 6);
  h += qaBlock('run:' + r.id) + askBtn('run:' + r.id, 'Poser une question sur cette sortie');
  h += '<div class="btns" style="margin-top:8px"><button class="btn red wide" data-act="rundel" data-id="' + esc(r.id) + '">Supprimer cette sortie</button></div>';
  return { title: r.name || kindW, body: h, mount: () => mountRunMap(r) };
};
function smoothXY(p, w) { return p.map((x, i) => [x[0], mean(p.slice(Math.max(0, i - w), i + w + 1).map((y) => y[1]))]); }
function zonesHtml(z) {
  const tot = sum(z) || 1, cols = ['var(--c-air)', 'var(--c-hrv)', 'var(--z-fat)', 'var(--z-cardio)', 'var(--z-peak)'];
  return '<div style="margin-top:14px">' + ZONES.map((x, i) => '<div class="split" style="grid-template-columns:132px minmax(0,1fr) 54px"><span class="small mut">' + esc(x[0]) + '</span><span class="bar" style="--w:' + ((z[i] / tot) * 100).toFixed(1) + '%;--c:' + cols[i] + '"></span><span style="text-align:right">' + Math.round(z[i] / 60) + ' min</span></div>').join('') + '<p class="xs dim" style="margin-top:6px">Zones calculées avec une fréquence maximale estimée à ' + hrMax() + ' bpm (modifiable dans les réglages).</p></div>';
}
ACT.runhr = async (b) => {
  const r = S.runs[b.dataset.id]; if (!r || !r.start) return; b.disabled = true;
  try {
    const res = await api('GET', '/hr?from=' + encodeURIComponent(r.start) + '&to=' + encodeURIComponent(r.end || new Date(Date.parse(r.start) + (r.elapsed + 10) * 1000).toISOString()));
    const hr = (res && res.points) || [];
    if (hr.length < 10) { toast('Pas encore de cardio pour ce créneau'); b.disabled = false; return; }
    if (!r.points && r.hasPoints) await fetchRunPoints(r.id);
    const cur = S.runs[r.id], doc = buildRunDoc({ id: cur.id, src: cur.src, start: cur.start, pts: cur.points || [], hr, name: cur.name });
    if (cur.analysis) doc.analysis = cur.analysis;
    S.runs[r.id] = doc; putDoc('runs/' + r.id, doc); toast('Cardio ajouté'); render();
  } catch (_) { toast('Cardio indisponible pour le moment'); b.disabled = false; }
};
ACT.rundel = (b) => openSheet('<h2>Supprimer cette sortie ?</h2><p class="small mut">Le tracé et toutes ses stats seront effacés.</p><div class="btns"><button class="btn red" data-act="rundel2" data-id="' + esc(b.dataset.id) + '">Supprimer</button><button class="btn" data-act="close">Annuler</button></div>');
ACT.rundel2 = (b) => {
  const id = b.dataset.id; closeSheet(); delete S.runs[id];
  if (id.startsWith('fit-')) { S.runs[id + '-x'] = { id: id + '-x', hidden: true }; putDoc('runs/' + id + '-x', { hidden: true }, true); }
  delDoc('runs/' + id); history.back(); toast('Sortie supprimée');
};
ACT.rstat = (b) => {
  const r = S.runs[b.dataset.id], k = b.dataset.k, info = RUN_INFO[k], st = RUN_STAT[k]; if (!r || !info) return;
  const ctx = runContext(r, k);
  let h = '<h2>' + esc(info.name) + '</h2>';
  if (ctx) h += '<div class="big" style="margin:10px 0 4px">' + esc(st.f(ctx.v)) + '</div><p class="small mut">' + esc(ctx.txt) + '</p>';
  if (ctx && ctx.series && ctx.series.length >= 2) h += chart({ type: 'bars', pts: ctx.series.map((x) => [x.r.id, st.get(x.r)]), color: 'var(--c-kcal)', hi: r.id, lab: (id) => { const z = S.runs[id]; return z ? dMed(z.date) : ''; }, xl: (id) => { const z = S.runs[id]; return z ? String(Number(z.date.slice(8))) : ''; }, fmtV: (v) => st.f(v) }, 'm');
  h += '<h3>Pourquoi c’est utile</h3><p class="prose">' + esc(info.why) + '</p><h3>Comment la lire</h3><p class="prose">' + esc(info.read) + '</p>';
  openSheet(h);
};
INFO.runs = { name: 'Sorties' };

