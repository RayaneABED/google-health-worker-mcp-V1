// Le cœur minute par minute, comme dans l'app de la montre.

S.hrd = {};
async function loadHrDay(d, force) {
  const c = S.hrd[d];
  if (c && c.busy) return;
  if (c && !force && (d < today() ? !c.err : Date.now() - c.at < 4 * 60000)) return;
  S.hrd[d] = { ...(c || {}), busy: true };
  try { const r = await api('GET', '/hrday?date=' + d + (force ? '&fresh=1' : '')); S.hrd[d] = { at: Date.now(), points: (r && r.points) || [] }; }
  catch (e) { S.hrd[d] = { at: Date.now(), err: (e && e.code) || 'erreur', points: (c && c.points) || [] }; }
  const top = S.stack[S.stack.length - 1];
  if ((S.tab === 'jour' && !S.stack.length) || (top && top.p === 'heart')) render();
}
const mHm = (m) => hm(m);
function hrStats(pts) {
  if (!pts.length) return null;
  let lo = pts[0], hi = pts[0];
  for (const p of pts) { if (p[2] < lo[2]) lo = p; if (p[3] > hi[3]) hi = p; }
  return { last: lastOf(pts), lo, hi, avg: Math.round(mean(pts.map((p) => p[1]))) };
}
const HR_XT = [0, 360, 720, 1080, 1440];
function hrChart(d, pts, cls) {
  const rest = valOn('rhr', d);
  return chart({ type: 'xy', pts: pts.map((p) => [p[0], p[1]]), xmin: 0, xmax: 1440, xt: HR_XT, tickX: (v) => (v === 1440 ? '24 h' : Math.round(v / 60) + ' h'), fmtX: (v) => mHm(v), fmtV: (v) => fmt(v) + ' bpm', color: 'var(--c-heart)', gap: 12, sw: 1.6, raw: 1, ref: rest ? { v: rest, label: 'repos ' + fmt(rest) } : null }, cls);
}
function heartCard(s) {
  const c = S.hrd[s]; if (!c || (s === today() && Date.now() - c.at > 4 * 60000)) loadHrDay(s);
  const pts = (c && c.points) || [], st = hrStats(pts);
  let h = '<button data-act="open" data-p="heart" data-d="' + s + '" style="width:100%;text-align:left"><div class="ph"><h2>Ton cœur</h2><span class="more">Minute par minute' + IC.chev + '</span></div>';
  if (!st) h += '<p class="small mut">' + (c && c.err ? 'Cœur indisponible pour le moment : ' + esc(FERR[c.err] || c.err) : 'Lecture du cœur…') + '</p>';
  else {
    h += '<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px"><div class="mid" style="color:var(--c-heart)">' + st.last[1] + '<small>bpm</small></div><div class="small mut" style="text-align:right">à ' + mHm(st.last[0]) + '<br>min ' + st.lo[2] + ', max ' + st.hi[3] + '</div></div>';
    h += hrChart(s, pts, 'm');
  }
  return pane(h + '</button>', '', 4);
}
PAGES.heart = (p) => {
  const d = p.d || today(), c = S.hrd[d]; if (!c) loadHrDay(d);
  const pts = (c && c.points) || [], st = hrStats(pts), rest = valOn('rhr', d);
  let h = '<div class="pgh"><h1>Fréquence cardiaque</h1><div class="sub">' + esc(cap(dLong(d))) + ', minute par minute</div></div>';
  h += '<div class="btns" style="margin:0 0 8px"><button class="btn" data-act="hrday" data-d="' + addD(d, -1) + '">' + IC.back + 'Veille</button>' + (d < today() ? '<button class="btn" data-act="hrday" data-d="' + addD(d, 1) + '">Lendemain' + IC.chev + '</button>' : '<button class="btn" data-act="hrref" data-d="' + d + '">' + IC.ref + 'Actualiser</button>') + '</div>';
  if (!st) return { title: 'Cœur', body: h + pane('<p class="mut">' + (c && c.err ? 'Pas de données : ' + esc(FERR[c.err] || c.err) : c && !c.busy ? 'Aucune mesure ce jour-là : la montre n’était pas portée.' : 'Lecture du cœur…') + '</p>', '', 1) };
  h += '<div class="kv three" style="margin:0 2px 6px"><div><small>Dernière mesure</small><b style="color:var(--c-heart)">' + st.last[1] + '<em>bpm</em></b><span class="ctx">à ' + mHm(st.last[0]) + '</span></div><div><small>Minimum</small><b>' + st.lo[2] + '<em>bpm</em></b><span class="ctx">à ' + mHm(st.lo[0]) + '</span></div><div><small>Maximum</small><b>' + st.hi[3] + '<em>bpm</em></b><span class="ctx">à ' + mHm(st.hi[0]) + '</span></div></div>';
  h += pane(hrChart(d, pts, 'l') + '<p class="xs dim" style="margin-top:8px">Glisse le doigt sur la courbe pour lire chaque minute. La ligne « repos » est ton cœur au repos du jour' + (rest ? ' (' + fmt(rest) + ' bpm)' : '') + '.</p>', '', 1);
  // zones
  const mx = hrMax(), zt = ZONES.map(() => 0);
  for (const q of pts) { const f = q[1] / mx, zi = ZONES.findIndex((z) => f >= z[1] && f < z[2]); if (zi >= 0) zt[zi]++; }
  const cols = ['var(--c-air)', 'var(--c-hrv)', 'var(--z-fat)', 'var(--z-cardio)', 'var(--z-peak)'], totZ = sum(zt) || 1;
  h += pane(ph('Temps dans chaque zone') + ZONES.map((z, i) => '<div class="split" style="grid-template-columns:132px minmax(0,1fr) 64px"><span class="small mut">' + esc(z[0]) + '</span><span class="bar" style="--w:' + ((zt[i] / totZ) * 100).toFixed(1) + '%;--c:' + cols[i] + '"></span><span style="text-align:right">' + dur(zt[i]) + '</span></div>').join('') + '<p class="xs dim" style="margin-top:6px">Zones calculées avec une fréquence maximale de ' + mx + ' bpm : moins de 60 % = récupération, 60 à 70 % = endurance (zone 2, idéale pour brûler le gras), 70 à 80 % = tempo, 80 à 90 % = seuil, au-delà = maximum.</p>', '', 2);
  // heure par heure
  const hours = Array.from({ length: 24 }, (_, i) => { const q = pts.filter((x) => x[0] >= i * 60 && x[0] < i * 60 + 60); return [String(i), q.length ? Math.round(mean(q.map((x) => x[1]))) : 0]; });
  h += pane(ph('Heure par heure') + chart({ type: 'bars', pts: hours, color: 'var(--c-heart)', every: 1, xl: (v) => (Number(v) % 6 ? '' : v + ' h'), lab: (v) => v + ' h à ' + (Number(v) + 1) + ' h', fmtV: (v) => (v ? v + ' bpm en moyenne' : 'pas de mesure') }, 'm'), '', 3);
  h += pane(acc('hr-what', 'Ce que ça t’apprend', '<p class="prose">La courbe montre comment ton cœur répond à chaque moment de ta journée : il descend la nuit (c’est là qu’on lit ton cœur au repos), monte pendant la séance et la marche, et redescend plus ou moins vite après l’effort. Plus il redescend vite après un effort, meilleure est ta forme. Pendant le jeûne, un cœur qui reste haut au repos signale souvent un manque d’eau ou de sel : bois et sale ton eau.</p>', true), 'accp', 4);
  return { title: 'Cœur', body: h };
};
ACT.hrday = (b) => { const d = b.dataset.d; S.stack[S.stack.length - 1] = { p: 'heart', d }; loadHrDay(d); renderPage(); };
ACT.hrref = (b) => loadHrDay(b.dataset.d, true);
