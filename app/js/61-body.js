// Onglet « Corps » et pages de détail : chaque mesure, signaux, jeûne, découvertes.

VIEWS.corps = () => {
  let h = viewHead('Corps', 'Chaque mesure comparée à ta propre normale', '<button class="ibtn" data-act="fit" aria-label="Actualiser la montre">' + IC.ref + '</button>');
  h += fitNote();
  // poids
  const w = weights(), last = lastOf(w), st = startW(), tr = trendW(), lt = lastOf(tr), r = rateNow(), et = eta();
  let wb = '<button data-act="open" data-p="metric" data-id="weight" style="width:100%;text-align:left"><div class="ph"><h2>Poids</h2><span class="more">Détails' + IC.chev + '</span></div>';
  if (last) {
    wb += '<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px"><div class="hero" style="font-size:60px">' + fmt(last.v, 1) + '<small>kg</small></div><div style="text-align:right">' + (st && st.d !== last.d ? '<div class="val" style="color:var(--c-body)">' + sgn(last.v - st.v, 1) + '<small>kg</small></div><div class="xs dim">depuis le ' + dShort(st.d) + '</div>' : '<div class="xs dim">' + dShort(last.d) + '</div>') + '</div></div>';
    wb += chart({ type: 'line', pts: w.slice(-30).map((x) => [x.d, x.v]), trend: tr.slice(-30), color: 'var(--c-body)', fmtV: (v) => fmt(v, 1) + ' kg' }, 'm');
    const bits = []; if (lt) bits.push('Tendance ' + fmt(lt[1], 1) + ' kg'); if (r != null) bits.push((r <= 0 ? '−' : '+') + fmt(Math.abs(r), 2) + ' kg par semaine'); if (et) bits.push('objectif ' + goalW() + ' kg vers le ' + dShort(et.date));
    wb += '<p class="small mut" style="margin-top:8px">' + esc(cap(bits.join(', '))) + '</p>';
  } else wb += '<p class="mut">Pas encore de pesée. Pèse-toi demain matin à jeun.</p>';
  h += pane(wb + '</button>', '', 1);
  // bilan énergétique
  const fat = lastOf(series('fat')), def = series('deficit'), lastDef = lastOf(def);
  let eb = '<button data-act="open" data-p="metric" data-id="fat" style="width:100%;text-align:left"><div class="ph"><h2>Gras perdu estimé</h2><span class="more">Comprendre' + IC.chev + '</span></div>';
  eb += '<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px"><div class="big" style="color:var(--c-kcal)">' + (fat ? fmt(fat[1], 2) : '0') + '<small>kg</small></div><div style="text-align:right">' + (lastDef ? '<div class="val">' + fmt(lastDef[1]) + '<small>kcal</small></div><div class="xs dim">déficit du ' + dShort(lastDef[0]) + '</div>' : '<div class="xs dim">dès la première journée complète</div>') + '</div></div>';
  eb += chart({ type: 'bars', pts: def.slice(-14), color: 'var(--c-kcal)', fmtV: (v) => fmt(v) + ' kcal', empty: 'Le bilan commence après ta première journée complète' }, 'm');
  h += pane(eb + '</button>', '', 2);
  BODY_GROUPS.forEach((g, i) => { h += pane(ph(g.t) + '<div class="rows">' + g.ids.map(metricRow).join('') + '</div>', '', 3 + i); });
  // découvertes
  const dc = discoveries(), found = dc.filter((x) => !x.pending);
  let db = ph('Découvertes', moreBtn('Toutes', 'data-act="open" data-p="disc"'));
  if (found.length) db += '<div class="rows">' + found.slice(0, 3).map((x) => '<button class="row" data-act="open" data-p="disc"><span class="tx"><span class="tt">' + esc(x.title) + '</span><span class="ds">' + esc(x.txt) + '</span></span><span class="tag" style="--c:' + (x.strength === 'nette' ? 'var(--good)' : x.strength === 'moyenne' ? 'var(--warn)' : 'var(--ink3)') + '"><i></i>' + esc(x.strength) + '</span></button>').join('') + '</div>';
  else db += '<p class="small mut">L’app compare tes journées entre elles (séance ou repos, nuit courte ou longue, jeûne ou repas) pour trouver ce qui agit vraiment sur ton corps. Il faut au moins 3 jours dans chaque groupe : les premières découvertes arrivent dans quelques jours.</p>';
  h += pane(db, '', 8);
  h += checkpointsPane(9);
  h += watchPane(10);
  return h;
};
ACT.fit = () => loadFit(true);

function checkpointsPane(i) {
  const rows = [['Poids', 'body', 'weight', 'kg', 1], ['Tour de taille', 'body', 'waist', 'cm', 1], ['Pompes', 'checkpoint', 'pushups', '', 0], ['Tractions', 'checkpoint', 'pullups', '', 0], ['Squat 5 rép.', 'checkpoint', 'squat5', 'kg', 1], ['Saut', 'checkpoint', 'jump', 'cm', 0], ['Rameur 500 m', 'checkpoint', 'row500', 's', 0]];
  const t = today();
  let h = ph('Points de contrôle', '<button class="more" data-act="cpedit">' + IC.plus + 'Mesures</button>') + '<div style="overflow-x:auto;margin:0 -4px;padding:0 4px"><table style="width:100%;border-collapse:collapse;font-size:13.5px;min-width:440px"><tr><th style="text-align:left;color:var(--ink3);font-weight:500;padding:6px 4px"></th>' + P.checks.map((d) => '<th style="text-align:right;color:' + (d === t ? 'var(--ink)' : 'var(--ink3)') + ';font-weight:500;padding:6px 4px;white-space:nowrap">' + esc(dShort(d)) + '</th>').join('') + '</tr>';
  for (const [l, g, k, u, dec] of rows) h += '<tr><td style="color:var(--ink2);padding:9px 4px;border-top:1px solid var(--line);white-space:nowrap">' + esc(l) + '</td>' + P.checks.map((d) => { const v = (day(d)[g] || {})[k]; return '<td class="num" style="text-align:right;padding:9px 4px;border-top:1px solid var(--line);white-space:nowrap">' + (v != null ? esc(fmt(v, dec)) + (u ? '<span class="dim"> ' + u + '</span>' : '') : '<span class="dim">–</span>') + '</td>'; }).join('') + '</tr>';
  return pane(h + '</table></div><p class="xs dim" style="margin-top:10px">' + esc(CHECKS_INFO) + '</p>', '', i);
}
ACT.cpedit = () => { const t = today(), d = [...P.checks].reverse().find((x) => x <= t) || P.checks[0]; sheetWeight(true, d); };
function watchPane(i) {
  const F = S.F, c = F && F.connection, dv = F && F.device;
  let h = ph('Ta montre');
  if (!F) return pane(h + '<p class="small mut">' + (S.fitBusy ? 'Lecture en cours…' : esc(fitErrText() || 'Pas encore de données.')) + '</p>', '', i);
  const rows = [];
  if (dv) { rows.push(['Appareil', dv.name || 'Fitbit']); if (dv.battery != null) rows.push(['Batterie', dv.battery + ' %']); if (dv.lastSync) rows.push(['Dernière synchro', new Date(dv.lastSync).toLocaleString('fr-FR', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })]); }
  rows.push(['Connexion Google', c && c.connected ? 'active' : 'à refaire']);
  if (c && c.daysLeftIfTesting != null && c.daysLeftIfTesting < 3) rows.push(['Reconnexion conseillée', 'dans ' + fmt(c.daysLeftIfTesting, 1) + ' j']);
  h += '<div class="rows">' + rows.map(([a, b]) => '<div class="row" style="min-height:46px"><span class="tx"><span class="ds">' + esc(a) + '</span></span><span class="rv" style="font-weight:500">' + esc(b) + '</span></div>').join('') + '</div>';
  h += '<div class="btns"><button class="btn" data-act="fit">' + IC.ref + 'Actualiser</button><a class="btn" href="/app/' + esc(KEY) + '/reconnect" style="text-decoration:none;color:var(--ink)">Reconnecter Google</a></div>';
  return pane(h, '', i);
}

// ---------- page d'une mesure ----------
const BARS = { steps: { goal: 10000, gl: 'objectif 10 000' }, kcal: {}, activeKcal: {}, distance: {}, deficit: {}, protein: { goal: 150, gl: '150 g' }, azm: { goal: 22, gl: '22 par jour' }, sleep: { goal: 450, gl: '7 h 30' } };
const REL = { hrv: ['hrvDeep', 'nremHr', 'rhr', 'sleep'], rhr: ['nremHr', 'hrv'], sleep: ['deep', 'rem', 'efficiency', 'debt', 'bedtime'], deep: ['sleep', 'hrvDeep'], steps: ['distance', 'activeKcal', 'azm'], kcal: ['activeKcal', 'deficit', 'fat'], weight: ['rate', 'fat', 'waist'], fat: ['deficit', 'weight'], deficit: ['kcal', 'fat'], resp: ['spo2', 'temp'] };
PAGES.metric = (p) => {
  const id = p.id; if (id === 'fast') return PAGES.fast(p);
  const I = INFO[id]; if (!I) return { title: 'Mesure', body: '<p>Mesure inconnue.</p>' };
  const all = series(id), last = lastOf(all), range = S.sel.range, arr = inRange(all, range), nm = last ? norm(id, last[0]) : null;
  let h = '<div class="pgh"><h1>' + esc(I.name) + '</h1><div class="sub">' + esc(I.full) + ', ' + (I.src === 'calc' ? 'calculée par l’app' : 'mesurée par ta montre') + '</div></div>';
  if (last) {
    const unit = I.fmt === 'dur' ? '' : I.unit;
    h += '<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin:4px 2px 0"><div class="hero" style="color:' + I.color + '">' + esc(fv(id, last[1], false)) + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</div><div style="text-align:right" class="small mut">' + esc(last[0] === today() ? 'aujourd’hui' : dMed(last[0])) + (nm ? '<br>normale : ' + esc(fv(id, nm.m)) : '') + '</div></div>';
  }
  let ch;
  if (id === 'weight') ch = chart({ type: 'line', pts: arr, trend: inRange(trendW(), range), proj: projection(range), color: I.color, fmtV: (v) => fmt(v, 1) + ' kg' }, 'l');
  else if (id === 'sleep') { const ns = nights().filter((n) => range === 'all' || n.date > addD(today(), -Number(range))); ch = chart({ type: 'bars', pts: ns.map((n) => [n.date, [n.deep || 0, n.light || 0, n.rem || 0, n.awake || 0].some((x) => x) ? [n.deep || 0, n.light || 0, n.rem || 0, n.awake || 0] : [n.asleep]]), colors: ['var(--c-deep)', 'var(--c-light)', 'var(--c-rem)', 'var(--c-awake)'], goal: 450, goalLabel: '7 h 30', tick: (v) => Math.round(v / 60) + ' h', fmtV: (v) => (Array.isArray(v) ? dur(v[0] + v[1] + v[2]) + ' endormi' : dur(v)) }, 'l') + '<div class="legend"><span><i style="--c:var(--c-deep)"></i>Profond</span><span><i style="--c:var(--c-light)"></i>Léger</span><span><i style="--c:var(--c-rem)"></i>Paradoxal</span><span><i style="--c:var(--c-awake)"></i>Éveil</span></div>'; }
  else if (id === 'azm') { const z = FS('azm').filter((r) => r[1] > 0 && (range === 'all' || r[0] > addD(today(), -Number(range)))); ch = chart({ type: 'bars', pts: z.map((r) => [r[0], [r[2], 2 * r[3], 2 * r[4]]]), colors: ['var(--z-fat)', 'var(--z-cardio)', 'var(--z-peak)'], goal: 22, goalLabel: '22 par jour', fmtV: (v) => sum(v) + ' min en zone', hi: today() }, 'l') + '<div class="legend"><span><i style="--c:var(--z-fat)"></i>Brûle-graisse</span><span><i style="--c:var(--z-cardio)"></i>Cardio (compte double)</span><span><i style="--c:var(--z-peak)"></i>Maximum (compte double)</span></div>'; }
  else if (BARS[id]) ch = chart({ type: 'bars', pts: arr, color: I.color, goal: BARS[id].goal, goalLabel: BARS[id].gl, hi: today(), fmtV: (v) => fv(id, v) }, 'l');
  else ch = chart({ type: 'line', pts: arr, band: nm && nm.s ? { lo: nm.m - nm.s, hi: nm.m + nm.s } : null, color: I.color, fmtV: (v) => fv(id, v) }, 'l') + (nm && nm.s ? '<div class="legend"><span><i style="--c:' + I.color + ';opacity:.35"></i>Ta normale : ' + esc(fv(id, nm.m - nm.s)) + ' à ' + esc(fv(id, nm.m + nm.s)) + '</span></div>' : '');
  h += pane(seg('range', [[7, '7 j'], [30, '30 j'], [90, '90 j'], ['all', 'Tout']], range) + '<div style="margin-top:14px">' + ch + '</div>', '', 1);
  if (id === 'sleep' && S.F && S.F.sleep && S.F.sleep.last) h += pane(ph('Ta dernière nuit, phase par phase') + chart({ type: 'hyp', last: S.F.sleep.last }, 'hyp'), '', 2);
  const mn = meaning(id);
  h += pane(ph('Ce que disent tes chiffres') + readList(readMetric(id, range)) + (mn ? '<div class="ai" style="margin-top:16px"><div class="h">' + IC.spark + 'Pour ton programme</div><div class="b">' + esc(mn) + '</div></div>' : ''), '', 3);
  let ex = acc('w-' + id, 'Ce que c’est', '<p class="prose">' + esc(I.what) + '</p>', true);
  ex += acc('y-' + id, 'Pourquoi c’est important pour toi', '<p class="prose">' + esc(I.why) + '</p>');
  ex += acc('r-' + id, 'Comment la lire', '<p class="prose">' + esc(I.read) + '</p>');
  if (I.improve && I.improve.length) ex += acc('i-' + id, 'Comment l’améliorer', ulist(I.improve, I.color));
  if (I.deep) ex += acc('d-' + id, 'Pour aller plus loin', '<p class="prose">' + esc(I.deep) + '</p>');
  h += pane(ex, 'accp', 4);
  if (REL[id]) h += pane(ph('Mesures liées') + '<div class="rows">' + REL[id].filter((k) => INFO[k]).map(metricRow).join('') + '</div>', '', 5);
  h += qaBlock('metric:' + id);
  h += askBtn('metric:' + id);
  return { title: I.name, body: h };
};
ACT.range = (b) => { S.sel.range = b.dataset.v === 'all' ? 'all' : Number(b.dataset.v); render(); };
function projection(range) {
  const tr = lastOf(trendW()), r = rateNow(), e = eta(); if (!tr || r == null || r >= 0 || !e) return null;
  const end = addD(tr[0], Math.min(range === 'all' ? 60 : Math.round(Number(range) / 2), diff(tr[0], e.date)));
  return [[tr[0], tr[1]], [end, tr[1] + (r / 7) * diff(tr[0], end)]];
}

// ---------- signaux ----------
PAGES.signals = (p) => {
  const d = p.d || sigDate(), sg = signals(d), dec = sg.decision;
  let h = '<div class="pgh"><h1>Signaux de la nuit</h1><div class="sub">' + esc(d ? 'Nuit du ' + dLong(addD(d, -1)) + ' au ' + dShort(d) : 'Pas encore de nuit mesurée') + '</div></div>';
  h += pane('<div class="sig"><div class="word" style="--c:' + dec.c + ';font-size:40px"><i></i>' + esc(dec.word) + '</div></div><p class="lead" style="margin-top:10px">' + esc(dec.sub || '') + '</p>', '', 1);
  const ids = { hrv: 'hrv', rhr: 'rhr', sleep: 'sleep', resp: 'resp' };
  let rows = '';
  for (const x of sg.items) {
    const id = ids[x.k], nm = norm(id, d), v = valOn(id, d);
    let bar = '';
    if (nm && nm.s) { const lo = nm.m - 2.5 * nm.s, hi = nm.m + 2.5 * nm.s, pos = clamp((v - lo) / (hi - lo), 0, 1) * 100, bl = clamp(((nm.m - nm.s - lo) / (hi - lo)) * 100, 0, 100), br = clamp(((nm.m + nm.s - lo) / (hi - lo)) * 100, 0, 100); bar = '<div style="position:relative;height:8px;border-radius:4px;background:var(--glass4);margin-top:10px"><span style="position:absolute;top:0;bottom:0;left:' + bl + '%;width:' + (br - bl) + '%;background:' + INFO[id].color + ';opacity:.35;border-radius:4px"></span><span style="position:absolute;top:-4px;width:4px;height:16px;border-radius:2px;margin-left:-2px;left:' + pos + '%;background:' + (x.st === 'alert' ? 'var(--warn)' : 'var(--ink)') + '"></span></div><div class="xs dim" style="display:flex;justify-content:space-between;margin-top:4px"><span>ta normale : ' + esc(fv(id, nm.m - nm.s)) + ' à ' + esc(fv(id, nm.m + nm.s)) + '</span></div>'; }
    rows += '<button class="row" data-act="open" data-p="metric" data-id="' + id + '" style="flex-direction:column;align-items:stretch;gap:0"><span style="display:flex;justify-content:space-between;gap:10px"><span class="tt">' + esc(INFO[id].name) + '</span><span><b>' + esc(x.val) + '</b> <span class="small ' + (x.st === 'alert' ? 'warn' : x.st === 'good' ? 'good' : 'dim') + '">' + esc(x.txt) + '</span></span></span>' + bar + '</button>';
  }
  h += pane(ph('Les quatre mesures') + '<div class="rows">' + (rows || '<p class="mut">Pas de mesure pour cette nuit.</p>') + '</div>', '', 2);
  // les 14 dernières nuits
  const ds = [...new Set([...series('hrv'), ...series('sleep')].map((x) => x[0]))].sort().slice(-14);
  if (ds.length >= 2) h += pane(ph('Tes 14 dernières nuits') + '<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px">' + ds.map((x) => { const q = signals(x).decision; return '<button data-act="open" data-p="signals" data-d="' + x + '" style="display:flex;flex-direction:column;align-items:center;gap:5px;padding:8px 0;border-radius:12px;background:var(--glass3)' + (x === d ? ';box-shadow:inset 0 0 0 1px var(--ink)' : '') + '"><i style="width:12px;height:12px;border-radius:50%;background:' + q.c + '"></i><span class="xs dim">' + esc(dShort(x)) + '</span></button>'; }).join('') + '</div><div class="legend"><span><i style="--c:var(--good)"></i>Feu vert</span><span><i style="--c:var(--ink)"></i>Normal</span><span><i style="--c:var(--warn)"></i>Allège</span></div>', '', 3);
  h += pane(acc('sig-how', 'Comment l’app décide', '<p class="prose">' + esc(SIGNALS_INFO) + '</p>', true), 'accp', 4);
  return { title: 'Signaux', body: h + askBtn('signals:' + d) };
};

// ---------- jeûne ----------
PAGES.fast = () => {
  const f = fastInfo(), I = INFO.fast, C = cal();
  const sub = f && f.water && !f.upcoming ? 'Jeûne à l’eau, jour ' + f.day + ' sur ' + f.of : f && f.upcoming ? 'Jeûne à l’eau à venir' : 'Heures depuis ton dernier repas';
  let h = '<div class="pgh"><h1>Le jeûne</h1><div class="sub">' + esc(sub) + '</div></div>';
  const fmtDT = (ms) => new Date(ms).toLocaleString('fr-FR', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  if (f && f.upcoming) h += '<p class="lead" style="color:var(--ink)">Le jeûne commence ' + (dateOf(f.start) === today() ? 'aujourd’hui' : 'le ' + dShort(dateOf(f.start))) + ' à ' + hm(minOf(f.start)) + '.</p>';
  else if (f && !f.eating) {
    h += '<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin:4px 2px 0"><div class="hero" style="color:var(--c-fast)">' + Math.floor(f.hours) + '<small>h ' + pad(Math.floor((f.hours % 1) * 60)) + '</small></div><div class="small mut" style="text-align:right">depuis le<br>' + esc(fmtDT(f.start)) + '</div></div>';
    if (f.water) h += '<div class="meter" style="--c:var(--c-fast);--w:' + (clamp(f.hours / f.planned, 0, 1) * 100).toFixed(1) + '%;margin:14px 2px 6px;height:8px"><i></i></div><div class="small mut" style="display:flex;justify-content:space-between;margin:0 2px"><span>' + Math.round(f.hours) + ' h sur ' + f.planned + '</span><span>rupture ' + esc(fmtDT(f.end)) + '</span></div>';
  } else if (f && f.eating) h += '<p class="lead">Tu es dans ton créneau de repas.</p>';
  if (!f || f.water || f.upcoming) {
    h += pane(ph('Ce que tu as le droit de prendre') + '<p class="small mut" style="margin:-4px 0 10px">Rien d’autre. Tu choisis quand.</p><div class="okl">' + FAST_OK.map((x) => '<div><b>' + esc(x.n) + '</b><span>' + esc(x.d) + '</span></div>').join('') + '</div><h3 style="margin:16px 0 8px;font-size:15px">Interdit, même un peu</h3>' + ulist(FAST_NO, 'var(--bad)'), '', 1);
    h += pane(ph('Les multiplicateurs') + '<p class="small mut" style="margin:-4px 0 10px">Ce qui rend chaque heure de jeûne plus puissante, tiré des sources du programme.</p><div class="okl amps">' + FAST_AMP.map((x) => '<div><b>' + esc(x.t) + '</b><span>' + esc(x.d) + '</span></div>').join('') + '</div>', '', 2);
  }
  let tl = '';
  FAST_PHASES.forEach((x, i) => {
    const reached = f && !f.eating && f.hours >= x.h, cur = f && f.stage === x;
    tl += '<div class="ev' + (reached ? ' done' : '') + (cur ? ' cur' : '') + '" style="--c:var(--c-fast)"><span class="tm">' + (x.h >= 48 ? fmt(x.h / 24, x.h % 24 ? 1 : 0) + ' j' : x.h + ' h') + '</span><span class="rl"><i style="' + (reached ? '' : 'background:var(--glass4)') + '"></i></span><div class="bd" style="padding-bottom:14px"><span class="tt" style="text-decoration:none;color:' + (reached ? 'var(--ink)' : 'var(--ink2)') + '">' + esc(x.name) + (x.h >= 48 ? ' <span class="dim" style="font-weight:400">(' + x.h + ' h)</span>' : '') + '</span>' + (cur || (!f && i === 0) ? '<p class="small" style="margin-top:6px;line-height:1.55">' + esc(x.body) + '</p><p class="small mut" style="margin-top:6px;line-height:1.55">' + esc(x.feel) + '</p>' : '<span class="ds">' + esc(firstSentence(x.body)) + '</span>') + (f && f.next === x ? '<span class="ds" style="color:var(--c-fast)">dans ' + esc(dur(f.nextIn * 60)) + '</span>' : '') + '</div><span></span></div>';
  });
  h += pane(ph('Les paliers') + '<div class="tl">' + tl + '</div>', '', 3);
  if (f && f.water) {
    const ks = SER.kcal().filter(([d]) => d >= P[f.ph][0] && d < today());
    if (ks.length) { const tot = sum(ks.map((x) => x[1])); h += pane(ph('Ce que ce jeûne a déjà puisé') + '<div class="kv"><div><small>Énergie dépensée</small><b>' + fmt(tot) + '<em>kcal</em></b></div><div><small>Gras estimé</small><b>' + fmt(tot / 7700, 2) + '<em>kg</em></b></div></div><p class="xs dim" style="margin-top:8px">Sur ' + ks.length + ' journée' + (ks.length > 1 ? 's' : '') + ' complète' + (ks.length > 1 ? 's' : '') + ' mesurée' + (ks.length > 1 ? 's' : '') + ' par la montre.</p>', '', 4); }
  }
  h += pane(ph('Les sources') + '<div class="rows">' + SCIENCE.slice(0, 4).concat(SCIENCE.filter((x) => /Café|Gingembre|Touaregs|Sunna/.test(x.w))).map(sciRow).join('') + '</div><div class="btns" style="margin-top:6px"><button class="btn" data-act="open" data-p="sources">Toutes les sources du programme</button></div>', '', 5);
  h += pane('<div class="ph"><h2 class="warn">Quand arrêter</h2></div><p class="prose">' + esc(FAST_ALERT) + '</p>' + (f && f.water ? '<div class="btns"><button class="btn red" data-act="fastbreak" data-ph="' + f.ph + '">J’ai rompu le jeûne</button></div><p class="xs dim" style="margin-top:8px">Si ton médecin te fait arrêter, enregistre l’heure : la reprise, les sèches et tout le reste se recalculent à partir de là.</p>' : '') + ((S.cfg.fastEnd || {}).fast1 || (S.cfg.fastEnd || {}).fast2 ? '<div class="btns"><button class="btn" data-act="fastunbreak">Annuler la rupture enregistrée</button></div>' : ''), '', 6);
  h += pane(acc('f-w', 'Ce que c’est', '<p class="prose">' + esc(I.what) + '</p>', true) + acc('f-y', 'Pourquoi c’est important pour toi', '<p class="prose">' + esc(I.why) + '</p>') + acc('f-r', 'Comment le lire', '<p class="prose">' + esc(I.read) + '</p>') + (I.deep ? acc('f-d', 'Pour aller plus loin', '<p class="prose">' + esc(I.deep) + '</p>') : ''), 'accp', 7);
  return { title: 'Jeûne', body: h + askBtn('fast') };
};
const sciRow = (x) => '<div class="row" style="align-items:flex-start"><span class="ic" style="font-size:18px;background:none">' + x.o + '</span><span class="tx"><span class="tt">' + esc(x.w) + ' : ' + esc(low1(x.take)) + '</span><span class="ds">' + esc(x.why) + '</span><span class="ds" style="color:var(--ink)">' + esc(x.apply) + '</span></span></div>';
ACT.fastbreak = (b) => openSheet('<h2>Rompre le jeûne ?</h2><p class="prose" style="margin-top:8px">Un guerrier ne rompt pas avant l’heure. Mais si ton corps ou ton médecin l’impose, note-le : la reprise commence, et tout le programme se recalcule à partir de là.</p><div class="f"><label for="fbt">Heure de la rupture</label><input id="fbt" type="datetime-local" value="' + new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) + '"></div><div class="btns"><button class="btn red" data-act="fastbreakok" data-ph="' + b.dataset.ph + '">Enregistrer la rupture</button><button class="btn" data-act="close">Je continue</button></div>');
ACT.fastbreakok = (b) => { const v = $('#fbt').value, ms = v ? new Date(v).getTime() : Date.now(); if (!(ms > 0) || ms > Date.now() + 60000) return toast('Heure invalide'); saveCfg({ fastEnd: { ...(S.cfg.fastEnd || {}), [b.dataset.ph]: new Date(ms).toISOString() } }); closeSheet(); toast('Rupture enregistrée : programme recalculé'); };
ACT.fastunbreak = () => { saveCfg({ fastEnd: {} }); toast('Rupture annulée'); };
PAGES.sources = () => {
  let h = '<div class="pgh"><h1>Les sources</h1><div class="sub">Ce qu’on a pris à chaque tradition et à chaque étude, et ce que ça donne dans ton programme</div></div>';
  h += pane('<div class="rows">' + SCIENCE.map(sciRow).join('') + '</div>', '', 1);
  return { title: 'Sources', body: h };
};

// ---------- découvertes ----------
PAGES.disc = () => {
  const dc = discoveries();
  let h = '<div class="pgh"><h1>Découvertes</h1><div class="sub">Ce qui agit vraiment sur ton corps, d’après tes propres jours</div></div>';
  const found = dc.filter((x) => !x.pending), wait = dc.filter((x) => x.pending);
  if (found.length) h += found.map((x, i) => { const mx = Math.max(Math.abs(x.ma), Math.abs(x.mb)) || 1, c = INFO[x.id] ? INFO[x.id].color || 'var(--c-money)' : 'var(--ink)'; return pane('<div class="ph"><h2>' + esc(x.title) + '</h2><span class="tag" style="--c:' + (x.strength === 'nette' ? 'var(--good)' : x.strength === 'moyenne' ? 'var(--warn)' : 'var(--ink3)') + '"><i></i>différence ' + esc(x.strength) + '</span></div>' + [[x.la, x.ma, x.na], [cap(x.lb), x.mb, x.nb]].map(([l, v, n]) => '<div style="margin-top:10px"><div class="small" style="display:flex;justify-content:space-between;gap:10px"><span class="mut">' + esc(l) + ' <span class="dim">(' + n + ' j)</span></span><b>' + esc(fv(x.id, v)) + '</b></div><div class="meter" style="margin-top:6px;height:10px;--c:' + c + ';--w:' + ((Math.abs(v) / mx) * 100).toFixed(1) + '%"><i></i></div></div>').join(''), '', i); }).join('');
  else h += pane('<p class="prose">Pas encore assez de jours pour conclure. Chaque comparaison a besoin d’au moins 3 jours de chaque côté.</p>', '', 0);
  if (wait.length) h += pane(ph('En attente de données') + '<div class="rows">' + wait.map((x) => '<div class="row"><span class="tx"><span class="tt">' + esc(x.title) + '</span><span class="ds">' + x.na + ' et ' + x.nb + ' jours pour l’instant</span></span></div>').join('') + '</div>', '', 5);
  h += pane(acc('disc-how', 'Comment c’est calculé', '<p class="prose">L’app sépare tes jours en deux groupes (par exemple : avec ou sans séance la veille) et compare la moyenne de chaque groupe. La force de la différence est l’écart des moyennes divisé par la variation habituelle (le d de Cohen) : faible sous 0,5, moyenne de 0,5 à 0,8, nette au-delà. Avec peu de jours, c’est une piste, pas une preuve : une différence peut venir d’autre chose (une maladie, un jour de chaleur). Plus tu portes la montre, plus les découvertes deviennent fiables.</p>', true), 'accp', 6);
  return { title: 'Découvertes', body: h };
};
