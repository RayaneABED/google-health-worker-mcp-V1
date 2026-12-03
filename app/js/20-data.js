// Chargement des données et toutes les séries : mesures de la montre et
// statistiques créées par l'app (poids tendance, bilan énergétique, etc.).

function applyState(st) {
  const docs = isRec(st && st.docs) ? st.docs : {};
  const days = {}, tasks = {}, runs = {}, questions = {}, progress = {}; let cfg = {};
  for (const [p, v] of Object.entries(docs)) {
    if (!isRec(v)) continue;
    if (p.startsWith('days/')) days[p.slice(5)] = { ...v, date: p.slice(5) };
    else if (p.startsWith('tasks/')) tasks[p.slice(6)] = v;
    else if (p.startsWith('runs/')) runs[p.slice(5)] = { ...v, id: p.slice(5) };
    else if (p.startsWith('questions/')) questions[p.slice(10)] = { ...v, id: p.slice(10) };
    else if (p.startsWith('progress/')) progress[p.slice(9)] = v;
    else if (p === 'config/main') cfg = v;
  }
  for (const [id, r] of Object.entries(runs)) { const old = S.runs[id]; if (old && old.points && !r.points) r.points = old.points; }
  Object.assign(S, { days, tasks, runs, questions, progress, cfg, ai: !!(st && st.ai), loadedAt: Date.now() });
  serCache.clear();
}
async function loadState() { const st = await api('GET', '/state'); applyState(st); LS.set('state', st); return st; }
const FERR = { offline: 'pas de connexion internet.', unauthorized: 'lien de l’app invalide.', not_connected: 'connexion Google à refaire : Programme, puis Réglages.', google_error: 'Google ne répond pas, réessaie dans un instant.', bad_payload: 'réponse inattendue du serveur.' };
const fitErrText = () => { const e = S.fitErr; if (!e) return ''; return FERR[e.code] || (e.message ? String(e.message).slice(0, 140) : 'actualisation impossible (' + e.code + ')'); };
async function loadFit(force) {
  if (S.fitBusy) return; S.fitBusy = true; if (force) render();
  try {
    const F = await api('GET', '/dashboard?days=120&today=' + today() + (force ? '&fresh=1' : ''));
    if (!isRec(F) || !F.sleep) throw { code: 'bad_payload' };
    S.F = F; S.fitAt = Date.now(); S.fitErr = null; LS.set('fit', { at: S.fitAt, F }); serCache.clear();
  } catch (e) { S.fitErr = e || { code: 'erreur' }; if (force) toast('Montre : ' + fitErrText()); }
  S.fitBusy = false; render();
  importFitRuns();
}

// ---------- séries ----------
const NOWATCH = 2184.5376; // dépense de repos que Google remplit quand la montre n'est pas portée
const FS = (k) => (S.F && Array.isArray(S.F[k]) ? S.F[k] : []);
const validKcal = (v) => v > 1000 && Math.abs(v - NOWATCH) > 1;
function nights() {
  const by = {};
  for (const n of (S.F && S.F.sleep && S.F.sleep.nights) || []) {
    if (!n || n.main === false || !n.date || !(n.asleep > 0)) continue;
    if (!by[n.date] || n.asleep > by[n.date].asleep) by[n.date] = n;
  }
  return Object.values(by).sort((a, b) => a.date.localeCompare(b.date));
}
const localMin = (iso, off) => { const t = new Date(Date.parse(iso) + (off || 0) * 1000); return t.getUTCHours() * 60 + t.getUTCMinutes(); };
/** Heure d'endormissement en minutes après 18:00 (pour franchir minuit). */
const bedRel = (n) => (localMin(n.start, n.offsetSec) - 1080 + 1440) % 1440;
function weights() {
  return Object.values(S.days).filter((x) => x && x.date && x.body && Number(x.body.weight) > 0)
    .map((x) => ({ d: x.date, v: Number(x.body.weight) })).sort((a, b) => a.d.localeCompare(b.d));
}
const goalW = () => Number(S.cfg.goalWeight) || 92;
const heightM = () => (Number(S.cfg.heightCm) || 187) / 100;
function startW() { const w = weights(); return w.find((x) => x.d >= P.start) || w[0] || null; }
/** Poids tendance : moyenne mobile exponentielle, qui efface l'eau et le sel du jour. */
function trendW() {
  const w = weights(); if (!w.length) return [];
  const by = Object.fromEntries(w.map((x) => [x.d, x.v])), out = [];
  let t = w[0].v;
  for (let d = w[0].d; d <= w[w.length - 1].d; d = addD(d, 1)) { if (by[d] != null) { t += 0.25 * (by[d] - t); out.push([d, Math.round(t * 100) / 100]); } }
  return out;
}
const serCache = new Map();
const cached = (k, fn) => { if (!serCache.has(k)) serCache.set(k, fn()); return serCache.get(k); };
function rolling(nts, fn, min = 3) {
  const out = [];
  for (let i = 0; i < nts.length; i++) {
    const win = nts.filter((n) => n.date <= nts[i].date && n.date > addD(nts[i].date, -7));
    if (win.length >= min) out.push([nts[i].date, fn(win)]);
  }
  return out;
}
const SER = {
  hrv: () => FS('hrv'), rhr: () => FS('rhr'), nremHr: () => FS('nremHr'), hrvDeep: () => FS('hrvDeep'),
  sleep: () => nights().map((n) => [n.date, n.asleep]),
  deep: () => nights().filter((n) => n.deep != null).map((n) => [n.date, n.deep]),
  rem: () => nights().filter((n) => n.rem != null).map((n) => [n.date, n.rem]),
  efficiency: () => nights().filter((n) => n.inBed > 0).map((n) => [n.date, Math.round((100 * n.asleep) / n.inBed)]),
  bedtime: () => rolling(nights(), (w) => Math.round(sd(w.map(bedRel)))),
  debt: () => rolling(nights(), (w) => sum(w.map((n) => Math.max(0, 480 - n.asleep)))),
  resp: () => FS('resp'), spo2: () => FS('spo2'), temp: () => FS('tempDelta'),
  steps: () => FS('steps').filter(([, v]) => v >= 100),
  kcal: () => FS('calories').filter(([, v]) => validKcal(v)),
  activeKcal: () => { const ok = new Set(SER.kcal().map((x) => x[0])); return FS('activeKcal').filter(([d, v]) => v > 0 && ok.has(d)); },
  azm: () => FS('azm').filter((r) => r[1] > 0).map((r) => [r[0], r[1]]),
  distance: () => FS('distanceKm').filter(([, v]) => v > 0),
  weight: () => weights().map((w) => [w.d, w.v]),
  waist: () => Object.values(S.days).filter((x) => x && x.body && Number(x.body.waist) > 0).map((x) => [x.date, Number(x.body.waist)]).sort((a, b) => a[0].localeCompare(b[0])),
  rate: () => {
    const w = weights(), out = [];
    for (const x of w) {
      const win = w.filter((y) => y.d <= x.d && y.d > addD(x.d, -14));
      if (win.length < 5) continue;
      const r = linreg(win.map((y) => [diff(win[0].d, y.d), y.v])); if (r) out.push([x.d, Math.round(r.slope * 7 * 100) / 100]);
    }
    return out;
  },
  deficit: () => { const t = today(); return SER.kcal().filter(([d]) => d >= P.start && d < t && intake(d)).map(([d, v]) => [d, Math.round(v - intake(d).kcal)]); },
  fat: () => { let c = 0; return SER.deficit().map(([d, v]) => { c += v; return [d, Math.round((c / 7700) * 100) / 100]; }); },
  protein: () => { const out = [], t = today(); for (let d = P.start; d <= t && d <= P.end; d = addD(d, 1)) { const i = intake(d); if (i) out.push([d, i.prot]); } return out; },
};
const series = (id) => cached('s:' + id + ':' + (S.fitAt || 0) + ':' + (S.loadedAt || 0) + ':' + Object.keys(S.days).length, () => (SER[id] ? SER[id]() : []));
const lastOf = (arr) => (arr.length ? arr[arr.length - 1] : null);
const CUMUL = new Set(['steps', 'kcal', 'activeKcal', 'azm', 'distance']);
/** Pour les cumuls de la journée, le jour en cours n'est pas fini : on le met de côté. */
const complete = (id) => { const a = series(id); return CUMUL.has(id) && a.length && lastOf(a)[0] === today() ? a.slice(0, -1) : a; };
const partialToday = (id) => { const a = series(id), l = lastOf(a); return CUMUL.has(id) && l && l[0] === today() ? l : null; };
const valOn = (id, d) => { const x = series(id).find((p) => p[0] === d); return x ? x[1] : null; };
/** Ta normale : moyenne et écart-type des 30 jours avant `date`. */
const TRENDY = new Set(['weight', 'fat', 'waist', 'rate', 'protein']);
function norm(id, date, days = 30) {
  if (TRENDY.has(id)) return null;
  const from = addD(date, -days), v = series(id).filter(([d]) => d < date && d >= from).map((x) => x[1]);
  return v.length >= 4 ? { m: mean(v), s: sd(v), n: v.length } : null;
}
const inRange = (arr, range) => (range === 'all' ? arr : arr.filter(([d]) => d > addD(today(), -Number(range))));
function latestFitDate() { if (!S.F) return null; const ds = [...FS('hrv').map((x) => x[0]), ...FS('rhr').map((x) => x[0]), ...nights().map((n) => n.date)]; return ds.sort().pop() || null; }
const fitStale = () => { const ld = latestFitDate(); return ld ? diff(ld, today()) : null; };
const moneyOf = (d) => (d.money || []).reduce((a, m) => a + (Number(m.amt) || 0), 0);

// ---------- statistiques de poids ----------
function rateNow() { const r = series('rate'); return r.length ? r[r.length - 1][1] : null; }
function eta() {
  const tr = lastOf(trendW()), r = rateNow(), dt = dayType(today());
  if (!tr || r == null || r > -0.05 || dt.k === 'water' || dt.k === 'refeed' || dt.k === 'refeedS') return null;
  const weeks = (tr[1] - goalW()) / -r; if (!(weeks > 0) || weeks > 200) return null;
  return { date: addD(today(), Math.round(weeks * 7)), weeks };
}

// ---------- courses ----------
const RUN_TYPES = /RUN|JOG|WALK|HIK/i;
function runsList() { return Object.values(S.runs).filter((r) => r && r.start).sort((a, b) => b.start.localeCompare(a.start)); }
/** Une sortie de la montre déjà suivie au GPS par l'app (même créneau) n'est pas importée deux fois. */
const dupOfApp = (w) => Object.values(S.runs).some((r) => r && r.src === 'app' && r.start && Math.abs(Date.parse(r.start) - Date.parse(w.start)) < 20 * 60000);
function fitWorkouts() { return ((S.F && S.F.workouts) || []).filter((w) => w && w.id && (RUN_TYPES.test(w.type || '') || RUN_TYPES.test(w.name || '')) && (w.km || 0) >= 0.3 && !dupOfApp(w)); }
let importing = false;
/** Importe les sorties enregistrées par la montre (avec leur tracé GPS s'il existe). */
async function importFitRuns() {
  if (importing || !S.F) return; importing = true;
  try {
    const todo = fitWorkouts().filter((w) => !S.runs['fit-' + w.id] && !S.runs['fit-' + w.id + '-x']).slice(0, 4);
    for (const w of todo) {
      let tr = null; try { tr = await api('GET', '/route/' + encodeURIComponent(w.id)); } catch (e) { if (e && e.status === 404) tr = null; else continue; }
      const rows = tr && Array.isArray(tr.track) ? tr.track.filter((p) => Array.isArray(p) && typeof p[2] === 'number') : [];
      const pts = rows.filter((p) => typeof p[0] === 'number' && typeof p[1] === 'number').map((p) => [p[0], p[1], p[2], typeof p[3] === 'number' ? p[3] : null, 0]);
      const hr = rows.filter((p) => typeof p[4] === 'number' && p[4] > 0).map((p) => [p[2], p[4]]);
      const run = buildRunDoc({ id: 'fit-' + w.id, src: 'fitbit', start: (tr && tr.start) || w.start, pts, hr, name: w.name, fit: w });
      S.runs[run.id] = run; putDoc('runs/' + run.id, run, true);
    }
  } finally { importing = false; }
  if (S.tab === 'sport') render();
}
