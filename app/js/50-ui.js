// Le ciel vivant, et les composants partagés par les onglets.

// ---------- le ciel ----------
const SKY = {
  night: ['#04060F', '#0A1030', '#141A3E', '#2A2160'],
  dawn: ['#0B1133', '#2B2563', '#7A4A7E', '#C0607A'],
  sunrise: ['#14306A', '#4C5E9E', '#C98A6A', '#FFB36B'],
  morning: ['#0C3470', '#22609F', '#4C8CC4', '#FFE2A8'],
  noon: ['#07306A', '#185896', '#3A7DB8', '#FFF1C9'],
  golden: ['#0D2C5E', '#36598C', '#C9965E', '#FFC46B'],
  sunset: ['#191446', '#55285F', '#C95B55', '#FF8A5B'],
  dusk: ['#090E2C', '#241E56', '#4D2C66', '#7A3D7A'],
};
const hex2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, f) => '#' + hex2(a).map((x, i) => Math.round(x + (hex2(b)[i] - x) * f).toString(16).padStart(2, '0')).join('');
function skyAt(min) {
  const pr = prayers(today());
  const stops = [[pr.fajr - 45, 'night'], [pr.fajr + 10, 'dawn'], [pr.sunrise - 10, 'sunrise'], [pr.sunrise + 70, 'morning'], [pr.noon, 'noon'], [pr.maghrib - 60, 'golden'], [pr.maghrib, 'sunset'], [pr.maghrib + 40, 'dusk'], [pr.isha + 25, 'night']];
  let cols = SKY.night;
  if (min > stops[0][0] && min < stops[stops.length - 1][0]) {
    for (let i = 0; i < stops.length - 1; i++) {
      const [a, ka] = stops[i], [b, kb] = stops[i + 1];
      if (min >= a && min <= b) { const f = (min - a) / (b - a || 1); cols = SKY[ka].map((c, j) => mix(c, SKY[kb][j], f)); break; }
    }
  }
  const dayF = (min - pr.sunrise) / (pr.sunset - pr.sunrise), up = dayF > -0.08 && dayF < 1.08;
  const alt = Math.max(0, Math.sin(Math.PI * clamp(dayF, 0, 1)));
  const stars = min < pr.fajr - 10 || min > pr.isha ? 1 : min < pr.sunrise - 20 ? clamp((pr.sunrise - 20 - min) / 40, 0, 1) : min > pr.maghrib + 15 ? clamp((min - pr.maghrib - 15) / 40, 0, 1) : 0;
  return { cols, sunX: 8 + clamp(dayF, 0, 1) * 84, sunY: 86 - alt * 64, sunO: up ? 0.55 + 0.25 * (1 - alt) : 0, stars };
}
function paintSky() {
  const k = skyAt(nowMin()), st = document.documentElement.style;
  ['--sky1', '--sky2', '--sky3', '--glow'].forEach((v, i) => st.setProperty(v, k.cols[i]));
  st.setProperty('--sun-x', k.sunX.toFixed(1) + '%'); st.setProperty('--sun-y', k.sunY.toFixed(1) + '%');
  st.setProperty('--sun-o', k.sunO.toFixed(2)); st.setProperty('--stars', k.stars.toFixed(2));
  const m = $('meta[name="theme-color"]'); if (m) m.setAttribute('content', k.cols[0]);
}
function makeStars() {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sh = (n, big) => Array.from({ length: n }, () => (rnd() * 100).toFixed(2) + 'vw ' + (rnd() * 72).toFixed(2) + 'vh 0 ' + (big ? 0.7 : rnd() * 0.5).toFixed(2) + 'px rgba(255,255,255,' + (0.35 + rnd() * 0.6).toFixed(2) + ')').join(',');
  $('#sky .stars.a').style.boxShadow = sh(110, false);
  $('#sky .stars.b').style.boxShadow = sh(26, true);
}

// ---------- composants ----------
function viewHead(title, sub, right = '') {
  return '<header class="vh rise"><div><h1>' + esc(title) + '</h1>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div><div style="display:flex;gap:8px">' + right + '</div></header>';
}
/** Tuile d'une mesure : nom, dernière valeur, écart à la normale, mini-courbe. */
function metricTile(id, opt = {}) {
  const I = INFO[id], arr = series(id), last = lastOf(arr), pt = partialToday(id);
  const isToday = last && last[0] === today();
  let dl = '';
  if (last) {
    const nm = norm(id, last[0]);
    if (opt.note) dl = opt.note;
    else if (pt) dl = 'aujourd’hui, en cours';
    else if (nm && nm.s) { const d = last[1] - nm.m, z = d / nm.s; dl = Math.abs(z) < 0.5 ? 'dans ta normale' : (d > 0 ? '+' : '−') + fv(id, Math.abs(d)) + ' vs normale'; }
    else dl = last[0] === today() ? 'aujourd’hui' : dShort(last[0]);
  }
  const v = last ? fv(id, last[1], false) : '–', unit = I.fmt === 'dur' ? '' : I.unit;
  return '<button class="tile" data-act="open" data-p="metric" data-id="' + id + '" style="--c:' + I.color + '"><span class="lb"><i></i>' + esc(opt.label || I.name) + '</span><span class="val">' + esc(v) + (last && unit ? '<small>' + esc(unit) + '</small>' : '') + '</span><span class="dl">' + esc(dl || (isToday ? 'en cours' : 'pas de donnée')) + '</span>' + chart({ type: 'spark', pts: complete(id), color: I.color }, 's') + '</button>';
}
/** Ligne de liste d'une mesure. */
function metricRow(id) {
  const I = INFO[id], arr = series(id), last = lastOf(arr), nm = last ? norm(id, last[0]) : null;
  let sub = I.full;
  if (partialToday(id)) sub = 'En cours aujourd’hui';
  else if (last && nm && nm.s) { const z = (last[1] - nm.m) / nm.s; sub = Math.abs(z) < 0.5 ? 'Dans ta normale' : (last[1] > nm.m ? 'Au-dessus' : 'En dessous') + ' de ta normale (' + fv(id, nm.m) + ')'; }
  return '<button class="row" data-act="open" data-p="metric" data-id="' + id + '" style="--c:' + I.color + '"><span class="tx"><span class="tt">' + esc(I.name) + '</span><span class="ds">' + esc(sub) + '</span></span><span class="sp">' + chart({ type: 'spark', pts: complete(id), color: I.color }, 's') + '</span><span class="rv">' + esc(last ? fv(id, last[1]) : '–') + (last ? '<small>' + (last[0] === today() ? 'aujourd’hui' : dShort(last[0])) + '</small>' : '') + '</span>' + '<svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>';
}
const readList = (items) => '<div class="read">' + items.map((x) => '<div class="it ' + (x.tone ? 't-' + x.tone : '') + '"><i></i><span>' + esc(x.t) + '</span></div>').join('') + '</div>';
/** Bouton pour poser une question à Claude sur ce qu'on regarde. */
const askBtn = (ctx, label = 'Poser une question à Claude') => '<button class="btn wide" data-act="ask" data-ctx="' + esc(ctx) + '" style="margin-top:4px">' + IC.ask + esc(label) + '</button>';
function fitNote() {
  if (S.fitBusy && !S.F) return '<p class="small dim" style="margin:8px 4px">Lecture de la montre…</p>';
  if (S.fitErr && !S.F) return '<div class="pane tight"><p class="small"><b>Montre indisponible.</b> <span class="mut">' + esc(fitErrText()) + '</span></p></div>';
  const st = fitStale();
  if (st != null && st >= 2) return '<p class="small warn" style="margin:8px 4px">Dernière nuit reçue le ' + esc(dShort(latestFitDate())) + ' : ouvre l’app Fitbit pour synchroniser la montre.</p>';
  return '';
}
