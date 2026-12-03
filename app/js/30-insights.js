// Lecture des chiffres : signaux du matin, interprétation de chaque mesure,
// découvertes (comparaisons honnêtes), et toutes les statistiques de course.

const unitOf = (id) => (INFO[id] && INFO[id].unit) || '';
/** Valeur formatée avec son unité (« 46 ms », « 7 h 12 »). */
function fv(id, v, withUnit = true) {
  if (v == null || !isFinite(v)) return '–';
  const I = INFO[id] || {};
  if (I.fmt === 'dur') return dur(v);
  const s = fmt(v, I.dec || 0);
  return withUnit && I.unit ? s + ' ' + I.unit : s;
}
const firstSentence = (t) => { const m = /^(.+?[.!?])(\s|$)/.exec(String(t || '')); return m ? m[1] : String(t || ''); };
const TARGET = {
  steps: { min: 10000, txt: '10 000 pas' }, sleep: { min: 450, txt: '7 h 30' }, azm: { min: 22, txt: '22 minutes' },
  efficiency: { min: 85, txt: '85 %' }, debt: { max: 120, txt: 'moins de 2 h' }, bedtime: { max: 30, txt: 'moins de 30 min' },
  protein: { min: 150, txt: '150 g' }, deep: { min: 60, txt: '1 h' },
};

// ---------- signaux du matin (à la place d'un score) ----------
function sigDate(upTo = today()) {
  const ds = [...series('hrv'), ...series('rhr'), ...series('sleep')].map((x) => x[0]).filter((d) => d <= upTo).sort();
  return ds.pop() || null;
}
function signals(date) {
  if (!date) return { items: [], decision: { k: 'na', word: 'En attente', c: 'var(--ink3)' } };
  const items = [];
  const hv = valOn('hrv', date), hn = norm('hrv', date);
  if (hv != null) { const pct = hn ? ((hv - hn.m) / hn.m) * 100 : null; items.push({ k: 'hrv', label: 'VFC', val: fmt(hv, 0) + ' ms', st: pct == null ? 'ok' : pct >= 8 ? 'good' : pct <= -12 ? 'alert' : 'ok', txt: pct == null ? 'normale en calcul' : sgn(pct, 0) + ' %' }); }
  const rv = valOn('rhr', date), rn = norm('rhr', date);
  if (rv != null) { const d = rn ? rv - rn.m : null; items.push({ k: 'rhr', label: 'Cœur', val: fmt(rv, 0) + ' bpm', st: d == null ? 'ok' : d >= 4 ? 'alert' : d <= -2 ? 'good' : 'ok', txt: d == null ? 'normale en calcul' : sgn(d, 0) + ' bpm' }); }
  const sv = valOn('sleep', date);
  if (sv != null) items.push({ k: 'sleep', label: 'Sommeil', val: dur(sv), st: sv < 360 ? 'alert' : sv >= 450 ? 'good' : 'ok', txt: sv < 360 ? 'court' : sv >= 450 ? 'complet' : 'correct' });
  const bv = valOn('resp', date), bn = norm('resp', date);
  if (bv != null) { const d = bn ? bv - bn.m : null; items.push({ k: 'resp', label: 'Souffle', val: fmt(bv, 1), st: d != null && d >= 1 ? 'alert' : 'ok', txt: d == null ? 'normale en calcul' : sgn(d, 1) + ' /min' }); }
  const alerts = items.filter((x) => x.st === 'alert').length;
  let decision;
  if (items.length < 2) decision = { k: 'na', word: 'En attente', c: 'var(--ink3)', sub: 'Il faut au moins deux mesures de ta nuit.' };
  else if (alerts === 0) decision = { k: 'go', word: 'Feu vert', c: 'var(--good)' };
  else if (alerts === 1) decision = { k: 'normal', word: 'Normal', c: 'var(--ink)' };
  else decision = { k: 'easy', word: 'Allège', c: 'var(--warn)' };
  if (decision.k !== 'na') {
    const t = dayType(date).k, fasting = t === 'water' || t === 'refeed';
    decision.sub = decision.k === 'go' ? (fasting ? 'Séance complète en mode jeûne, séance du soir complète. Rien ne justifie de lever le pied aujourd’hui.' : 'Séance complète, et cherche à battre tes charges. Aucune série sautée.')
      : decision.k === 'normal' ? 'Séance complète comme prévue. Pas de record forcé, mais aucune série sautée.'
      : 'Fatigue réelle mesurée : tu fais la séance quand même, une série de moins par exercice et des charges à 85 %. Séance du soir faite, au bas de ta zone de cœur, couché tôt. On adapte, on ne saute pas.';
  }
  return { date, items, alerts, decision };
}

// ---------- interprétation d'une mesure ----------
function readMetric(id, range = 30) {
  const I = INFO[id], all = complete(id), arr = inRange(all, range), out = [], pt = partialToday(id);
  if (pt) out.push({ t: 'Aujourd’hui, en cours : ' + fv(id, pt[1]) + '. Les comparaisons ci-dessous portent sur les journées complètes.' });
  if (!all.length) return out.length ? out : [{ t: 'Pas encore de données pour cette mesure. Garde la montre au poignet, jour et nuit.' }];
  const last = lastOf(all), nm = norm(id, last[0]);
  const when = last[0] === today() ? 'aujourd’hui' : last[0] === addD(today(), -1) ? 'hier' : 'le ' + dShort(last[0]);
  if (nm) {
    const d = last[1] - nm.m, z = nm.s ? d / nm.s : 0, pct = nm.m ? (d / nm.m) * 100 : 0;
    const good = I.better === 'up' ? d > 0 : I.better === 'down' ? d < 0 : null;
    const close = Math.abs(z) < 0.5, showPct = Math.abs(pct) >= 1 && !['%', '°C'].includes(I.unit) && I.fmt !== 'dur';
    const rel = close ? 'dans ta normale' : showPct ? sgn(pct, 0) + ' % par rapport à ta normale' : (d > 0 ? 'au-dessus de' : 'en dessous de') + ' ta normale';
    out.push({ t: cap(when) + ' : ' + fv(id, last[1]) + ', ' + rel + ' (' + fv(id, nm.m) + ' en moyenne sur ' + nm.n + ' jours).', tone: close || good == null ? '' : good ? 'good' : 'bad' });
  } else if (TRENDY.has(id)) {
    const first = all.find(([d]) => d >= P.start) || all[0], ch = last[1] - first[1];
    out.push({ t: cap(when) + ' : ' + fv(id, last[1]) + '.' });
    if (first[0] !== last[0] && id !== 'protein') out.push({ t: 'Depuis le ' + dShort(first[0]) + ' : ' + (ch >= 0 ? '+' : '−') + fv(id, Math.abs(ch)) + '.', tone: INFO[id].better === 'none' ? '' : (INFO[id].better === 'up') === ch > 0 ? 'good' : 'bad' });
  } else {
    out.push({ t: cap(when) + ' : ' + fv(id, last[1]) + '. Ta normale se calcule à partir de 4 jours de données (' + all.length + ' pour l’instant).' });
  }
  if (arr.length >= 5) {
    const x0 = arr[0][0], r = linreg(arr.map(([d, v]) => [diff(x0, d), v]));
    const span = diff(x0, lastOf(arr)[0]) || 1, vals = arr.map((x) => x[1]), s = sd(vals) || 1;
    if (r) {
      const change = r.slope * span;
      if (Math.abs(change) > 0.6 * s) {
        const up = change > 0, good = I.better === 'up' ? up : I.better === 'down' ? !up : null;
        out.push({ t: (up ? 'En hausse' : 'En baisse') + ' sur la période : ' + (up ? '+' : '−') + fv(id, Math.abs(r.slope * 7)) + ' par semaine depuis le ' + dShort(x0) + '.', tone: good == null ? '' : good ? 'good' : 'bad' });
      } else out.push({ t: 'Stable sur la période (' + arr.length + ' mesures depuis le ' + dShort(x0) + ').' });
    }
    const hi = arr.reduce((a, b) => (b[1] > a[1] ? b : a)), lo = arr.reduce((a, b) => (b[1] < a[1] ? b : a));
    const best = I.better === 'down' ? lo : hi, worst = I.better === 'down' ? hi : lo;
    if (I.better !== 'none' && best[0] !== worst[0]) out.push({ t: 'Ton meilleur jour : ' + fv(id, best[1]) + ' le ' + dShort(best[0]) + '. Le plus faible : ' + fv(id, worst[1]) + ' le ' + dShort(worst[0]) + '.' });
  }
  const before = all.filter(([d]) => d < P.start).map((x) => x[1]), since = all.filter(([d]) => d >= P.start).map((x) => x[1]);
  if (before.length >= 3 && since.length >= 2) {
    const a = mean(before), b = mean(since), d = b - a;
    out.push({ t: 'Depuis le début du programme : ' + fv(id, b) + ' en moyenne, contre ' + fv(id, a) + ' avant (' + (d >= 0 ? '+' : '−') + fv(id, Math.abs(d)) + ').' });
  }
  const tg = TARGET[id];
  if (tg && arr.length >= 3) {
    const ok = arr.filter(([, v]) => (tg.min != null ? v >= tg.min : v <= tg.max)).length;
    out.push({ t: 'Objectif (' + tg.txt + ') atteint ' + ok + ' jour' + (ok > 1 ? 's' : '') + ' sur ' + arr.length + '.', tone: ok / arr.length >= 0.7 ? 'good' : ok / arr.length < 0.4 ? 'bad' : '' });
  }
  return out;
}

/** Ce que la valeur du moment veut dire pour le programme, selon la phase. */
function meaning(id) {
  const t = today(), dt = dayType(t), last = lastOf(complete(id)); if (!last) return '';
  const nm = norm(id, last[0]), z = nm && nm.s ? (last[1] - nm.m) / nm.s : 0, water = dt.k === 'water', early = water && dt.n <= 3;
  switch (id) {
    case 'hrv':
      if (early && z < -0.5) return 'Début de jeûne : une VFC plus basse est attendue, le corps s’adapte au manque de sucre. La séance reste au programme, en mode jeûne : charges un peu plus basses, toutes les séries.';
      if (z <= -1) return 'Ton système nerveux est sous tension. Allège la séance, ajoute la sieste du dhuhr et couche-toi tôt ce soir.';
      if (z >= 1) return 'Tu récupères très bien : c’est le jour pour faire ta séance complète.';
      return 'Dans ta zone normale : suis le plan tel quel.';
    case 'rhr':
      if (water && z > 0.5) return 'Pendant le jeûne, le cœur au repos monte souvent de 2 à 5 bpm (moins de volume sanguin). Bois tes 3 litres et sale ton eau.';
      if (z >= 1.5) return 'Nettement au-dessus de ta normale : fatigue, début de maladie ou manque d’eau. Allège aujourd’hui.';
      return 'Un cœur au repos qui baisse sur plusieurs semaines est l’un des meilleurs signes de progrès.';
    case 'sleep': case 'debt':
      return 'Ton planning prévoit au plus 6 h de nuit (00:00 → 06:00). La sieste du dhuhr et un coucher à 23:00 quand c’est possible comblent la différence.';
    case 'steps': case 'distance': case 'activeKcal':
      return water ? 'Pendant le jeûne, la séance du soir fait à elle seule 5 000 pas ou plus. Vise 12 000 sur la journée : marche pendant tes appels.' : 'Chaque tranche de 2 000 pas brûle environ 100 kcal de plus pour toi : c’est le levier le plus simple pour creuser le déficit.';
    case 'kcal': case 'deficit': case 'fat':
      return water ? 'En jeûne à l’eau, tout ce que tu brûles est puisé dans tes réserves : environ 0,3 kg de gras par jour.' : 'Le gras perdu dépend du déficit cumulé : 7 700 kcal de déficit font environ 1 kg de gras.';
    case 'weight': case 'rate':
      if (early) return 'Les 3 premiers jours de jeûne, la balance chute vite : c’est surtout de l’eau et du glycogène. Le gras suit le bilan énergétique, environ 0,3 kg par jour.';
      if (dt.k === 'refeed') return 'À la reprise, le poids remonte d’1 à 2 kg : c’est l’eau et le glycogène qui reviennent, pas du gras.';
      return 'Regarde la tendance, pas la pesée du jour : l’eau et le sel font varier la balance d’un kilo sans changer ton gras.';
    case 'temp':
      return z >= 1.5 ? 'Plus chaude que d’habitude : surveille fièvre et fatigue, et regarde les autres signaux.' : 'Dans ta zone habituelle.';
    case 'resp':
      return z >= 1.5 ? 'Une respiration plus rapide la nuit peut annoncer une maladie ou une grosse fatigue.' : 'Stable : bon signe de récupération.';
    default: return '';
  }
}

// ---------- découvertes ----------
function compare(title, a, b, la, lb, id) {
  const na = a.length, nbb = b.length;
  if (na < 3 || nbb < 3) return { title, pending: true, na, nb: nbb, need: Math.max(0, 3 - na) + Math.max(0, 3 - nbb) };
  const ma = mean(a), mb = mean(b), sp = Math.sqrt(((na - 1) * sd(a) ** 2 + (nbb - 1) * sd(b) ** 2) / (na + nbb - 2)) || 1, d = (ma - mb) / sp;
  const strength = Math.abs(d) >= 0.8 ? 'nette' : Math.abs(d) >= 0.5 ? 'moyenne' : 'faible';
  return { title, d, ma, mb, na, nb: nbb, la, lb, id, strength, txt: la + ' : ' + fv(id, ma) + ' en moyenne (' + na + ' jours). ' + cap(lb) + ' : ' + fv(id, mb) + ' (' + nbb + ' jours).' };
}
function discoveries() {
  return cached('disc:' + (S.fitAt || 0) + ':' + (S.loadedAt || 0), () => {
    const H = series('hrv'), R = series('rhr'), SL = Object.fromEntries(series('sleep')), ST = Object.fromEntries(series('steps'));
    const gym = (d) => !!(day(d).checks || {}).gym, water = (d) => dayType(d).k === 'water';
    const out = [];
    const hv = H.filter(([d]) => S.days[addD(d, -1)]);
    out.push(compare('La salle et ta VFC du lendemain', hv.filter(([d]) => gym(addD(d, -1))).map((x) => x[1]), hv.filter(([d]) => !gym(addD(d, -1))).map((x) => x[1]), 'Après une séance', 'après un jour sans séance', 'hrv'));
    out.push(compare('La durée de ta nuit et ta VFC', H.filter(([d]) => SL[d] >= 420).map((x) => x[1]), H.filter(([d]) => SL[d] != null && SL[d] < 390).map((x) => x[1]), 'Après 7 h ou plus', 'après moins de 6 h 30', 'hrv'));
    out.push(compare('Le jeûne à l’eau et ta VFC', H.filter(([d]) => water(d)).map((x) => x[1]), H.filter(([d]) => !water(d)).map((x) => x[1]), 'Pendant le jeûne', 'les autres jours', 'hrv'));
    out.push(compare('Le jeûne à l’eau et ton cœur au repos', R.filter(([d]) => water(d)).map((x) => x[1]), R.filter(([d]) => !water(d)).map((x) => x[1]), 'Pendant le jeûne', 'les autres jours', 'rhr'));
    const sl = series('sleep');
    out.push(compare('Tes pas et ta nuit suivante', sl.filter(([d]) => ST[addD(d, -1)] >= 10000).map((x) => x[1]), sl.filter(([d]) => ST[addD(d, -1)] != null && ST[addD(d, -1)] < 7000).map((x) => x[1]), 'Après 10 000 pas ou plus', 'après moins de 7 000 pas', 'sleep'));
    const late = nights().filter((n) => bedRel(n) > 390), early = nights().filter((n) => bedRel(n) <= 330);
    const hO = Object.fromEntries(H);
    out.push(compare('L’heure du coucher et ta VFC', early.filter((n) => hO[n.date] != null).map((n) => hO[n.date]), late.filter((n) => hO[n.date] != null).map((n) => hO[n.date]), 'Couché avant 23:30', 'couché après 00:30', 'hrv'));
    const money = Object.values(S.days).filter((x) => x && x.money && x.money.length);
    out.push(compare('Ta nuit et l’argent gagné', money.filter((x) => SL[x.date] >= 420).map(moneyOf), money.filter((x) => SL[x.date] != null && SL[x.date] < 390).map(moneyOf), 'Après 7 h de sommeil ou plus', 'après moins de 6 h 30', 'money'));
    return out.sort((a, b) => (a.pending ? 1 : 0) - (b.pending ? 1 : 0) || Math.abs(b.d || 0) - Math.abs(a.d || 0));
  });
}
INFO.money = { name: 'Argent', unit: '€', dec: 0, better: 'up' };

// ---------- le point du jour ----------
function dailyPoint() {
  const d = sigDate(); let best = null;
  if (d && diff(d, today()) <= 1) {
    for (const id of ['hrv', 'rhr', 'sleep', 'resp', 'temp', 'deep']) {
      const v = valOn(id, d), nm = norm(id, d); if (v == null || !nm || !nm.s) continue;
      const z = (v - nm.m) / nm.s; if (Math.abs(z) >= 1.2 && (!best || Math.abs(z) > Math.abs(best.z))) best = { id, z, v, nm };
    }
  }
  if (best) {
    const I = INFO[best.id], up = best.z > 0;
    return { id: best.id, title: I.name + ' ' + (up ? 'au-dessus' : 'en dessous') + ' de ta normale', text: fv(best.id, best.v) + ' contre ' + fv(best.id, best.nm.m) + ' d’habitude. ' + firstSentence(I.why) };
  }
  const pool = ['hrv', 'sleep', 'deficit', 'rhr', 'azm', 'efficiency', 'fat', 'resp', 'hrvDeep', 'bedtime', 'protein', 'nremHr', 'debt', 'temp', 'spo2'];
  const id = pool[((diff(P.start, today()) % pool.length) + pool.length) % pool.length], I = INFO[id];
  return { id, title: I.full, text: firstSentence(I.why) };
}

// ---------- courses ----------
const hav = (a, b) => { const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]); const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(x)); };
const age = () => Number(S.cfg.age) || 28;
const hrMax = () => Number(S.cfg.hrMax) || Math.round(208 - 0.7 * age());
const ZONES = [['Récupération', 0, 0.6], ['Endurance (zone 2)', 0.6, 0.7], ['Tempo', 0.7, 0.8], ['Seuil', 0.8, 0.9], ['Maximum', 0.9, 2]];
/** VDOT de Jack Daniels à partir d'une distance (m) et d'un temps (min). */
function vdotOf(m, min) {
  const v = m / min, vo2 = -4.6 + 0.182258 * v + 0.000104 * v * v;
  const pct = 0.8 + 0.1894393 * Math.exp(-0.012778 * min) + 0.2989558 * Math.exp(-0.1932605 * min);
  return vo2 / pct;
}
function predictT(vdot, m) { let lo = 5, hi = 600; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (vdotOf(m, mid) > vdot) lo = mid; else hi = mid; } return ((lo + hi) / 2) * 60; }
function downsampleArr(a, max) { if (a.length <= max) return a; const out = [], step = (a.length - 1) / (max - 1); for (let i = 0; i < max; i++) out.push(a[Math.round(i * step)]); return out; }

/** Toutes les stats d'une sortie. pts : [lat, lon, t, alt, seg] ; hr : [t, bpm]. */
function computeRun(pts, hr, o = {}) {
  const R = { dist: 0, moving: 0, elapsed: 0, splits: [], gain: 0, loss: 0 };
  if (pts.length >= 2) {
    const cum = [0], mt = [0];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dt = b[2] - a[2];
      if (a[4] !== b[4] || dt <= 0) { cum.push(R.dist); mt.push(R.moving); continue; }
      const d = hav(a, b); R.dist += d; if (d / dt >= 0.5) R.moving += dt;
      cum.push(R.dist); mt.push(R.moving);
    }
    R.elapsed = pts[pts.length - 1][2] - pts[0][2];
    // altitude lissée
    const alts = pts.map((p) => p[3]).map((v, i, a) => { const w = a.slice(Math.max(0, i - 3), i + 4).filter((x) => typeof x === 'number'); return w.length ? mean(w) : null; });
    let ref = null; for (const v of alts) { if (v == null) continue; if (ref == null) { ref = v; continue; } const d = v - ref; if (d >= 2) { R.gain += d; ref = v; } else if (d <= -2) { R.loss -= d; ref = v; } }
    // découpage au kilomètre (temps en mouvement)
    let prevT = 0, prevAlt = alts.find((v) => v != null) ?? null, k = 1;
    for (let i = 1; i < pts.length && k <= 200; i++) {
      while (cum[i] >= k * 1000 && k <= 200) {
        const f = (k * 1000 - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), tk = mt[i - 1] + f * (mt[i] - mt[i - 1]);
        const alt = alts[i] ?? prevAlt;
        R.splits.push({ km: k, sec: tk - prevT, elev: alt != null && prevAlt != null ? Math.round(alt - prevAlt) : null });
        prevT = tk; prevAlt = alt; k++;
      }
    }
    const rest = R.dist - (k - 1) * 1000;
    if (rest >= 150 && R.moving - prevT > 0) R.splits.push({ km: k, part: Math.round(rest), sec: ((R.moving - prevT) * 1000) / rest });
    // moitiés
    const half = R.dist / 2; let ih = cum.findIndex((c) => c >= half);
    if (ih > 0 && R.dist >= 1000) { const t1 = mt[ih], t2 = R.moving - t1; R.half = { p1: t1 / (half / 1000), p2: t2 / (half / 1000) }; R.half.diff = ((R.half.p2 - R.half.p1) / R.half.p1) * 100; }
    // vitesse lissée par point (pour colorer le tracé)
    R.speeds = pts.map((p, i) => { let j = i; while (j > 0 && p[2] - pts[j][2] < 20 && pts[j][4] === p[4]) j--; const dd = cum[i] - cum[j], tt = p[2] - pts[j][2]; return tt > 0 ? dd / tt : 0; });
  } else if (o.fit) {
    R.dist = (o.fit.km || 0) * 1000; R.moving = (o.fit.minutes || 0) * 60; R.elapsed = R.moving;
  }
  const km = R.dist / 1000; R.pace = km > 0 ? R.moving / km : null; R.speed = R.moving > 0 ? (R.dist / R.moving) * 3.6 : null;
  const full = R.splits.filter((s) => !s.part);
  if (full.length) R.best = Math.min(...full.map((s) => s.sec));
  if (full.length >= 2) R.cv = (sd(full.map((s) => s.sec)) / mean(full.map((s) => s.sec))) * 100;
  R.kind = R.speed != null && R.speed >= 8 ? 'run' : 'walk';
  const W = o.weight || 110, vmin = R.moving > 0 ? R.dist / (R.moving / 60) : 0, G = R.dist > 0 ? R.gain / R.dist : 0;
  const vo2 = R.kind === 'run' ? 0.2 * vmin + 0.9 * vmin * G + 3.5 : 0.1 * vmin + 1.8 * vmin * G + 3.5;
  R.kcal = R.moving > 0 ? Math.round(((vo2 * W * (R.moving / 60)) / 1000) * 5) : null;
  if (o.fit && o.fit.kcal && !(pts.length >= 2)) R.kcal = Math.round(o.fit.kcal);
  const frac = o.fasted ? 0.7 : R.kind === 'walk' ? 0.55 : 0.4; R.fatFrac = frac;
  R.fatg = R.kcal ? Math.round((R.kcal * frac) / 9) : null;
  if (hr && hr.length >= 10) {
    const b = hr.map((x) => x[1]); R.hr = { avg: Math.round(mean(b)), max: Math.max(...b) };
    const mx = hrMax(), zt = ZONES.map(() => 0);
    for (let i = 1; i < hr.length; i++) { const dt = Math.min(30, hr[i][0] - hr[i - 1][0]); if (dt <= 0) continue; const f = hr[i][1] / mx; const zi = ZONES.findIndex((z) => f >= z[1] && f < z[2]); if (zi >= 0) zt[zi] += dt; }
    R.zones = zt;
    if (vmin > 0) R.eff = Math.round((vmin / R.hr.avg) * 100) / 100;
    if (pts.length >= 2 && R.moving >= 900) {
      const mid = pts[0][2] + R.elapsed / 2, h1 = hr.filter((x) => x[0] < mid).map((x) => x[1]), h2 = hr.filter((x) => x[0] >= mid).map((x) => x[1]);
      if (R.half && h1.length >= 5 && h2.length >= 5) R.drift = Math.round(((mean(h2) / (1 / R.half.p2)) / (mean(h1) / (1 / R.half.p1)) - 1) * 1000) / 10;
    }
  } else if (o.fit && o.fit.avgHr) R.hr = { avg: Math.round(o.fit.avgHr) };
  if (R.kind === 'run' && R.dist >= 1500 && R.moving >= 480) {
    R.vdot = Math.round(vdotOf(R.dist, R.moving / 60) * 10) / 10;
    R.pred5 = predictT(R.vdot, 5000); R.pred10 = predictT(R.vdot, 10000);
  }
  return R;
}
function buildRunDoc({ id, src, start, pts, hr, name, fit }) {
  const d = start ? dateOf(Date.parse(start)) : today(), wb = weights().filter((w) => w.d <= d).pop();
  const dk = dayType(d).k, startMin = start ? minOf(Date.parse(start)) : 0;
  const fasted = dk === 'water' || (dk === 'sfast' && startMin < prayers(d).maghrib) || (dk === 'seat' && startMin < 525);
  const st = computeRun(pts, hr, { weight: wb ? wb.v : 110, fasted, fit });
  const r5 = (x) => Math.round(x * 1e5) / 1e5;
  const points = downsampleArr(pts, 2500).map((p) => [r5(p[0]), r5(p[1]), Math.round(p[2]), p[3] == null ? null : Math.round(p[3]), p[4] || 0]);
  const { speeds, ...stats } = st;
  return {
    id, src, start, end: start ? new Date(Date.parse(start) + (st.elapsed || st.moving || 0) * 1000).toISOString() : null,
    name: name || (st.kind === 'run' ? 'Course' : 'Marche'), date: d, kind: st.kind, fasted,
    dist: Math.round(st.dist), moving: Math.round(st.moving), elapsed: Math.round(st.elapsed),
    stats, shape: downsampleArr(pts, 90).map((p) => [r5(p[0]), r5(p[1])]),
    points, hr: hr && hr.length ? downsampleArr(hr, 700).map((x) => [Math.round(x[0]), Math.round(x[1])]) : undefined,
    fit: fit ? { km: fit.km, minutes: fit.minutes, avgHr: fit.avgHr, kcal: fit.kcal, type: fit.type } : undefined,
    savedAt: new Date().toISOString(),
  };
}
/** Une stat de course comparée aux autres sorties du même type. */
const RUN_STAT = {
  distance: { get: (r) => r.dist / 1000, f: (v) => fmt(v, 2) + ' km', better: 'up' },
  moving: { get: (r) => r.moving, f: (v) => clock(v), better: 'up' },
  pace: { get: (r) => r.stats && r.stats.pace, f: (v) => pace(v) + ' /km', better: 'down' },
  speed: { get: (r) => r.stats && r.stats.speed, f: (v) => fmt(v, 1) + ' km/h', better: 'up' },
  best: { get: (r) => r.stats && r.stats.best, f: (v) => pace(v) + ' /km', better: 'down' },
  regularity: { get: (r) => r.stats && r.stats.cv, f: (v) => fmt(v, 1) + ' %', better: 'down' },
  split: { get: (r) => r.stats && r.stats.half && r.stats.half.diff, f: (v) => sgn(v, 1) + ' %', better: 'down' },
  elev: { get: (r) => r.stats && r.stats.gain, f: (v) => fmt(v, 0) + ' m', better: 'none' },
  kcal: { get: (r) => r.stats && r.stats.kcal, f: (v) => fmt(v, 0) + ' kcal', better: 'up' },
  fatg: { get: (r) => r.stats && r.stats.fatg, f: (v) => fmt(v, 0) + ' g', better: 'up' },
  hr: { get: (r) => r.stats && r.stats.hr && r.stats.hr.avg, f: (v) => fmt(v, 0) + ' bpm', better: 'none' },
  efficiency: { get: (r) => r.stats && r.stats.eff, f: (v) => fmt(v, 2) + ' m/batt.', better: 'up' },
  drift: { get: (r) => r.stats && r.stats.drift, f: (v) => sgn(v, 1) + ' %', better: 'down' },
  vdot: { get: (r) => r.stats && r.stats.vdot, f: (v) => fmt(v, 1), better: 'up' },
  predict: { get: (r) => r.stats && r.stats.pred5, f: (v) => clock(v), better: 'down' },
};
function runContext(run, key) {
  const S_ = RUN_STAT[key]; if (!S_) return null;
  const v = S_.get(run); if (v == null || !isFinite(v)) return null;
  const others = runsList().filter((r) => r.kind === run.kind).map((r) => ({ r, v: S_.get(r) })).filter((x) => x.v != null && isFinite(x.v));
  if (others.length < 2) return { v, n: others.length, txt: 'C’est ta ' + (others.length ? 'première ' : '') + (run.kind === 'run' ? 'course' : 'marche') + ' avec cette mesure : elle servira de point de départ.' };
  const sorted = others.slice().sort((a, b) => (S_.better === 'down' ? a.v - b.v : b.v - a.v));
  const rank = sorted.findIndex((x) => x.r.id === run.id) + 1, avg = mean(others.filter((x) => x.r.id !== run.id).map((x) => x.v));
  const word = run.kind === 'run' ? 'courses' : 'marches';
  const rk = S_.better === 'none' ? '' : (rank === 1 ? 'Ton meilleur résultat' : 'Ton ' + rank + 'e meilleur résultat') + ' sur ' + others.length + ' ' + word + '. ';
  return { v, n: others.length, rank, avg, series: others.sort((a, b) => a.r.start.localeCompare(b.r.start)), txt: rk + 'Moyenne des autres : ' + S_.f(avg) + '.' };
}
/** Lecture rapide d'une sortie. */
function readRun(r) {
  const s = r.stats || {}, out = [];
  if (s.pace) out.push({ t: (r.kind === 'run' ? 'Course' : 'Marche') + ' de ' + fmt(r.dist / 1000, 2) + ' km à ' + pace(s.pace) + ' /km de moyenne' + (r.fasted ? ', à jeun : une bonne part de l’énergie vient de tes graisses.' : '.') });
  if (s.cv != null) out.push({ t: s.cv < 4 ? 'Allure très régulière (' + fmt(s.cv, 1) + ' % de variation entre les kilomètres) : effort bien géré.' : s.cv < 8 ? 'Allure assez régulière (' + fmt(s.cv, 1) + ' %).' : 'Allure irrégulière (' + fmt(s.cv, 1) + ' %) : départ trop rapide, montées ou arrêts.', tone: s.cv < 6 ? 'good' : s.cv > 10 ? 'bad' : '' });
  if (s.half) out.push({ t: s.half.diff < -1 ? 'Deuxième moitié plus rapide (' + sgn(s.half.diff, 1) + ' %) : c’est le signe d’une sortie maîtrisée.' : s.half.diff > 4 ? 'Tu as ralenti de ' + fmt(s.half.diff, 1) + ' % en deuxième moitié : pars un peu plus lentement la prochaine fois.' : 'Les deux moitiés à la même allure : effort constant.', tone: s.half.diff < -1 ? 'good' : s.half.diff > 6 ? 'bad' : '' });
  if (s.drift != null) out.push({ t: s.drift > 5 ? 'Dérive cardiaque de ' + fmt(s.drift, 1) + ' % : ton cœur a dû accélérer pour tenir l’allure (chaleur, manque d’eau ou d’endurance).' : 'Dérive cardiaque faible (' + fmt(s.drift, 1) + ' %) : bonne endurance de base.', tone: s.drift > 5 ? 'bad' : 'good' });
  if (s.kcal) out.push({ t: 'Environ ' + fmt(s.kcal, 0) + ' kcal brûlées, dont ' + fmt(s.fatg || 0, 0) + ' g de gras estimés.' });
  return out;
}
