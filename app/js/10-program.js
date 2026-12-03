// Heures de prière (méthode PrayTimes) et le programme du 2 déc. au 31 janv.

const LAT = 48.9472, LNG = 2.2467; // Argenteuil
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
const sin = (d) => Math.sin(rad(d)), cos = (d) => Math.cos(rad(d)), tan = (d) => Math.tan(rad(d));
const asin = (x) => deg(Math.asin(x)), acos = (x) => deg(Math.acos(clamp(x, -1, 1))), atan2 = (y, x) => deg(Math.atan2(y, x)), acot = (x) => deg(Math.atan(1 / x));
const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };
function tzOffset(s) { const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(new Date(s + 'T12:00:00Z')); return Number(p) - 12; }
/** Instant (ms) d'une heure locale de Paris. */
const parisMs = (s, min) => Date.parse(s + 'T00:00:00Z') + min * 60000 - tzOffset(s) * 3600000;
const prCache = {};
function prayers(s, cfg = S.cfg) {
  const key = s + ':' + (cfg.fajrAngle || 18) + ':' + (cfg.ishaAngle || 17);
  if (prCache[key]) return prCache[key];
  const [y, m, d] = s.split('-').map(Number); let Y = y, M = m; if (M <= 2) { Y -= 1; M += 12; }
  const A = Math.floor(Y / 100), B = 2 - A + Math.floor(A / 4);
  const jd = Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + d + B - 1524.5 - LNG / (15 * 24);
  const sun = (t) => {
    const D = jd + t - 2451545, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360),
      L = fix(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D, RA = atan2(cos(e) * sin(L), cos(L)) / 15;
    return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - fix(RA, 24) };
  };
  const noon = (t) => fix(12 - sun(t).eqt, 24);
  const angleT = (a, t, ccw) => { const dc = sun(t).decl, x = acos((-sin(a) - sin(dc) * sin(LAT)) / (cos(dc) * cos(LAT))) / 15; return noon(t) + (ccw ? -x : x); };
  const asrT = (f, t) => { const dc = sun(t).decl; return angleT(-acot(f + tan(Math.abs(LAT - dc))), t); };
  const fa = Number(cfg.fajrAngle) || 18, ia = Number(cfg.ishaAngle) || 17, af = Number(cfg.asrFactor) || 1;
  const t = { fajr: angleT(fa, 5 / 24, 1), sunrise: angleT(0.833, 6 / 24, 1), dhuhr: noon(12 / 24), asr: asrT(af, 13 / 24), maghrib: angleT(0.833, 18 / 24), isha: angleT(ia, 18 / 24) };
  const adj = tzOffset(s) - LNG / 15, out = {};
  for (const k in t) out[k] = (t[k] + adj) * 60;
  out.sunset = out.maghrib; out.noon = out.dhuhr; out.dhuhr += 2; out.maghrib += 2;
  out.lastThird = (out.maghrib + ((out.fajr + 1440 - out.maghrib) * 2) / 3) % 1440;
  prCache[key] = out; return out;
}
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const PNAME = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'ʿAṣr', maghrib: 'Maghrib', isha: 'ʿIshāʾ' };
/** Prochaine prière à partir de maintenant : { k, t (min), date }. */
function nextPrayer() {
  const t = today(), n = nowMin(), pr = prayers(t);
  for (const k of PRAYERS) if (Math.round(pr[k]) > n) return { k, t: pr[k], date: t, inMin: Math.round(pr[k]) - n };
  const t2 = addD(t, 1), p2 = prayers(t2);
  return { k: 'fajr', t: p2.fajr, date: t2, inMin: Math.round(p2.fajr) + 1440 - n };
}

// ---------- le programme ----------
// Tout part du début du jeûne : le 2 déc. à 22:00 (Paris). Les phases se recalculent
// si un jeûne commence ou se termine à une autre heure (réglage ou rupture anticipée).
const P = {
  start: '2026-12-02', end: '2027-01-31', gymStart: '2026-12-03',
  fast1Start: ['2026-12-02', 1320], fast1H: 240, re1N: 5,
  fast2Start: ['2027-01-02', 1320], fast2H: 120, re2N: 2,
  white: ['2026-12-23', '2026-12-24', '2026-12-25'], ramadan: '2027-02-08',
};
let CAL = null, CALK = '';
function cal() {
  const cf = S.cfg || {}, f = cf.fasts || {}, b = cf.fastEnd || {}, key = JSON.stringify([f, b]);
  if (CAL && CALK === key) return CAL;
  const f1s = f.fast1 ? Date.parse(f.fast1) : parisMs(P.fast1Start[0], P.fast1Start[1]), f1e = b.fast1 ? Date.parse(b.fast1) : f1s + P.fast1H * 3.6e6;
  const f2s = f.fast2 ? Date.parse(f.fast2) : parisMs(P.fast2Start[0], P.fast2Start[1]), f2e = b.fast2 ? Date.parse(b.fast2) : f2s + P.fast2H * 3.6e6;
  // Le jour de la rupture reste un jour de jeûne si elle a lieu le soir (après 18:00).
  const lastWater = (e) => (minOf(e) >= 1080 ? dateOf(e) : addD(dateOf(e), -1));
  const fast1 = [addD(dateOf(f1s), 1), lastWater(f1e)], re1 = [addD(fast1[1], 1), addD(fast1[1], P.re1N)];
  const fast2 = [addD(dateOf(f2s), 1), lastWater(f2e)], s1 = [addD(re1[1], 1), addD(fast2[0], -1)];
  const re2 = [addD(fast2[1], 1), addD(fast2[1], P.re2N)], s2 = [addD(re2[1], 1), P.end];
  CAL = { f1s, f1e, f2s, f2e, fast1, re1, s1, fast2, re2, s2, checks: [P.start, s1[0], s1[1], '2027-01-17', P.end] };
  CALK = key;
  for (const ph of PHASES) { const r = CAL[ph.id]; if (r) { ph.from = ph.id === 'fast1' ? P.start : r[0]; ph.to = r[1]; } }
  return CAL;
}
for (const k of ['fast1', 're1', 's1', 'fast2', 're2', 's2', 'checks']) Object.defineProperty(P, k, { get: () => cal()[k], enumerable: true });
const inR = (s, r) => s >= r[0] && s <= r[1];
const progDays = () => diff(P.start, P.end) + 1;
function dayType(s) {
  const C = cal();
  if (s < P.start) return { k: 'avant', label: 'Avant le programme', ph: null };
  if (s < C.fast1[0]) return { k: 'eve', label: 'Dernier repas, jeûne à ' + hm(minOf(C.f1s)), ph: 'fast1' };
  if (inR(s, C.fast1)) return { k: 'water', n: diff(C.fast1[0], s) + 1, of: Math.round(P.fast1H / 24), label: 'Jeûne à l’eau', ph: 'fast1', endMs: C.f1e, last: s === C.fast1[1] };
  if (inR(s, C.re1)) return { k: 'refeed', n: diff(C.re1[0], s) + 1, of: P.re1N, label: 'Reprise', ph: 're1' };
  if (inR(s, C.s1)) { const f = dow(s) === 1 || dow(s) === 4 || P.white.includes(s); return { k: f ? 'sfast' : 'seat', label: 'Sèche 1', ph: 's1', why: P.white.includes(s) ? 'jour blanc' : f ? (dow(s) === 1 ? 'lundi' : 'jeudi') : '' }; }
  if (inR(s, C.fast2)) return { k: 'water', n: diff(C.fast2[0], s) + 1, of: Math.round(P.fast2H / 24), label: 'Jeûne à l’eau n° 2', ph: 'fast2', endMs: C.f2e, last: s === C.fast2[1] };
  if (inR(s, C.re2)) return { k: 'refeedS', n: diff(C.re2[0], s) + 1, of: P.re2N, label: 'Reprise courte', ph: 're2' };
  if (inR(s, C.s2)) { const f = diff(C.s2[0], s) % 2 === 1; return { k: f ? 'sfast' : 'seat', label: 'Sèche 2', ph: 's2', why: f ? 'jeûne de Dāwūd' : '' }; }
  return { k: 'apres', label: 'Programme terminé', ph: null };
}
const phaseOf = (s) => (cal(), PHASES.find((p) => s >= p.from && s <= p.to) || null);
/** Libellé court de la journée : « Jeûne à l’eau, jour 3 sur 10 ». */
function dayLabel(s) {
  const dt = dayType(s);
  if (dt.n) return dt.label + ', jour ' + dt.n + ' sur ' + dt.of;
  if (dt.k === 'sfast') return dt.label + ', jour de jeûne (' + dt.why + ')';
  if (dt.k === 'seat') return dt.label + ', deux repas';
  return dt.label;
}
function gymPlan(s) {
  const se = sessionFor(s); if (!se) return null;
  const nEx = se.items.filter((i) => !i.w).length, g = gymSeq(s);
  const title = se.key === 'mob' ? 'Salle : mobilité et gainage' : 'Salle : ' + low1(se.n);
  const detail = [se.focus, nEx + ' exercices, environ ' + se.min + ' minutes', MODES[se.mode].n + ' : ' + MODES[se.mode].txt];
  if (g.carried) detail.unshift('Séance non faite le ' + dShort(g.carried) + ' : elle passe aujourd’hui, tout le calendrier recule d’un jour.');
  return { title, name: se.n, se, min: se.min, carried: g.carried, it: { k: se.mode, txt: MODES[se.mode].n + ', ' + se.focus.toLowerCase() }, detail, blocks: se.items };
}

// Repas fixes : contenu, calories et protéines estimées.
const MEAL = {
  R1: { items: ['6 œufs durs', '250 g de fromage blanc 0 %', '1 concombre et 1 c. à s. de vinaigre de cidre', 'Un morceau de gingembre', 'Créatine 5 g'], kcal: 565, prot: 58 },
  R2: { items: ['500 g de poulet cuit', '1 boîte de sardines ou de maquereau', '400 g de légumes verts', 'Vinaigre, piment, ail, gingembre', '100 g de kimchi, si tu en trouves', '250 g de fromage blanc et cannelle'], kcal: 1260, prot: 205 },
  R2S: { items: ['500 g de poulet cuit', '400 g de légumes verts', 'Vinaigre, piment, ail, gingembre', '100 g de kimchi, si tu en trouves', '250 g de fromage blanc et cannelle'], kcal: 1060, prot: 185 },
};
const REFEED = [
  { items: ['Bouillon de poulet salé, 2 à 3 bols'], kcal: 120, prot: 10 },
  { items: ['Bouillon de poulet', '2 œufs'], kcal: 270, prot: 22 },
  { items: ['4 œufs', '250 g de fromage blanc', 'Légumes bien cuits'], kcal: 460, prot: 48 },
  { items: ['250 g de poulet', 'Légumes', '4 œufs'], kcal: 750, prot: 106 },
  { full: true },
];
const REFEEDS = [{ items: ['Bouillon de poulet', '2 à 4 œufs'], kcal: 340, prot: 28 }, { full: true }];
/** Apport estimé d'une journée selon sa phase : { kcal, prot } ou null. */
function intake(s) {
  const dt = dayType(s), full = { kcal: MEAL.R1.kcal + MEAL.R2.kcal, prot: MEAL.R1.prot + MEAL.R2.prot };
  if (s === P.start) return null; // jour 1 : repas normaux jusqu'au début du jeûne (22:00)
  if (dt.k === 'water') return { kcal: 0, prot: 0 };
  if (dt.k === 'seat') return full;
  if (dt.k === 'sfast') return { kcal: MEAL.R1.kcal + MEAL.R2S.kcal, prot: MEAL.R1.prot + MEAL.R2S.prot };
  if (dt.k === 'refeed' || dt.k === 'refeedS') { const m = (dt.k === 'refeed' ? REFEED : REFEEDS)[dt.n - 1]; return m.full ? full : { kcal: 2 * m.kcal, prot: 2 * m.prot }; }
  return null;
}

const CATC = { faith: 'var(--c-faith)', sport: 'var(--c-sport)', food: 'var(--c-food)', body: 'var(--c-body)', life: 'var(--c-life)', sleep: 'var(--c-sleep)', task: 'var(--c-task)', money: 'var(--c-money)' };
function buildPlan(s, cfg = S.cfg) {
  const pr = prayers(s, cfg), dt = dayType(s), g = gymPlan(s), c = evePlan(s), items = [], water = dt.k === 'water';
  const add = (id, t, dur, cat, title, detail, kind = 'fixed', extra = {}) => items.push({ id, t, dur, cat, title, detail, kind, ...extra });
  add('wake', 360, 15, 'faith', 'Debout : wuḍūʾ et qiyām', ['Deux rakʿa au moins, puis le witr si tu ne l’as pas fait', '100 istighfār', 'Le dernier tiers de la nuit : le moment où les invocations sont exaucées'], 'fixed', { sunnah: 'qiyam' });
  add('weigh', 375, 5, 'body', 'Pesée à jeun', ['Après les toilettes, avant de boire', 'Note-la ici : l’analyse arrive tout de suite'], 'fixed', { weigh: true });
  // Prières non cochées la veille : rattrapage en tête de journée.
  const qd = s === today() ? qadaFor(s) : [];
  if (qd.length) add('qada', 380, 5 * qd.length, 'faith', 'Rattrapage : ' + qd.map((k) => PNAME[k]).join(', '), ['Non cochée' + (qd.length > 1 ? 's' : '') + ' hier. Si tu l’as manquée, prie-la maintenant, dans l’ordre, avant le fajr.', '« Celui qui oublie une prière ou s’endort pendant son heure : son expiation est de la prier dès qu’il s’en souvient » (al-Bukhārī, Muslim).', 'Si tu l’as faite sans la cocher : coche-la dans la journée d’hier.'], 'fixed', { qada: qd });
  if (P.checks.includes(s)) add('check', 385, 10, 'body', 'Point de contrôle', [CHECKS_INFO, 'Prise de sang : testostérone totale et libre (pas en plein jeûne à l’eau)'], 'fixed', { check: true });
  if (dt.k === 'sfast') add('suhur', 385, 25, 'food', 'Suḥūr, repas 1', MEAL.R1.items.concat(['Termine avant le fajr (' + hm(pr.fajr) + ')']), 'fixed', { meal: 'R1', recipe: 'r1' });
  else add('tea', 385, 15, 'faith', water ? 'Une page de Coran' : 'Thé vert, une page de Coran', ['Lis une page, puis son explication'], 'fixed', { sunnah: 'quran' });
  add('fajr', pr.fajr, 20, 'faith', 'Fajr et sa sunna', ['Deux rakʿa de sunna avant', 'Adhkār du matin, sayyid al-istighfār, invocation du rizq'], 'prayer', { prayer: 'fajr' });
  const gymT = Math.max(440, Math.ceil((pr.fajr + 25) / 5) * 5);
  if (g) add('gym', gymT, g.min || 75, 'sport', g.title, g.detail, 'fixed', { gym: true });
  const m1 = g ? gymT + (g.min || 75) + 5 : 525;
  const rfR = (k, n) => (k === 'refeed' ? [null, 'broth', 'rf2', 'rf3', 'rf4'][n - 1] : n === 1 ? 'rfs1' : null);
  if (dt.k === 'seat') add('meal1', m1, 20, 'food', 'Repas 1', MEAL.R1.items, 'fixed', { meal: 'R1', recipe: 'r1' });
  else if (dt.k === 'refeed' || dt.k === 'refeedS') { const m = (dt.k === 'refeed' ? REFEED : REFEEDS)[dt.n - 1]; add('meal1', m1, 20, 'food', 'Reprise, repas 1', (m.full ? MEAL.R1.items : m.items).concat(['Créatine 5 g']), 'fixed', { meal: m.full ? 'R1' : 'refeed', recipe: m.full ? 'r1' : rfR(dt.k, dt.n) }); }
  add('dhuhr', pr.dhuhr, 30, 'faith', 'Dhuhr, sunna, sieste', ['4 rakʿa de sunna avant, 2 après', 'Sieste de 15 à 20 minutes'], 'prayer', { prayer: 'dhuhr' });
  add('asr', pr.asr, 15, 'faith', 'ʿAṣr, adhkār du soir', ['Adhkār du soir et sayyid al-istighfār'], 'prayer', { prayer: 'asr' });
  if (!water) add('caf', 960, 0, 'life', 'Dernière caféine', [], 'marker');
  add('maghrib', pr.maghrib, 15, 'faith', dt.k === 'sfast' ? 'Maghrib et ifṭār' : 'Maghrib et sa sunna', dt.k === 'sfast' ? ['Romps à l’eau, puis la boîte de sardines', 'Deux rakʿa de sunna après'] : ['Deux rakʿa de sunna après'], 'prayer', { prayer: 'maghrib' });
  add('isha', pr.isha, 15, 'faith', 'ʿIshāʾ et sa sunna', ['Deux rakʿa de sunna après', 'Le witr avant de dormir si tu ne te lèves pas la nuit'], 'prayer', { prayer: 'isha' });
  const cT = Math.max(1140, Math.ceil((pr.isha + 20) / 5) * 5);
  if (c) add('cardio', cT, c.dur, 'sport', c.title, c.detail, 'fixed', { cardio: true, walk: !!c.gps, eve: c.key, test: !!c.test });
  const m2 = c ? Math.max(1215, cT + c.dur + 5) : 1215;
  if (dt.k === 'seat') add('meal2', m2, 20, 'food', 'Repas 2', MEAL.R2.items, 'fixed', { meal: 'R2', recipe: 'r2' });
  else if (dt.k === 'sfast') add('meal2', m2, 20, 'food', 'Repas 2, sans les sardines', MEAL.R2S.items, 'fixed', { meal: 'R2S', recipe: 'r2s' });
  else if (dt.k === 'refeed' || dt.k === 'refeedS') { const m = (dt.k === 'refeed' ? REFEED : REFEEDS)[dt.n - 1]; add('meal2', m2, 20, 'food', 'Reprise, repas 2', m.full ? MEAL.R2.items : m.items, 'fixed', { meal: m.full ? 'R2' : 'refeed', recipe: m.full ? 'r2' : rfR(dt.k, dt.n) }); }
  if (water && dt.last) { const t = minOf(dt.endMs); add('rupture', t, 20, 'food', 'Rupture du jeûne : eau, puis bouillon', ['Romps à l’eau, comme le Prophète ﷺ quand il n’avait pas de dattes (Abū Dāwūd, at-Tirmidhī)', '300 ml de bouillon chaud, bu lentement, en 15 minutes', 'Rien d’autre ce soir : les paliers protègent tout ce que tu as gagné'], 'fixed', { meal: 'refeed', recipe: 'broth' }); }
  for (const f of foodItems(s, pr)) items.push(f);
  add('recap', 1380, 15, 'life', 'Rapport du soir', ['Ton rapport arrive ici vers 23:10 : lis-le en entier', 'Il te dit ce que tes manquements changent pour la suite'], 'fixed', { recap: true });
  add('night', 1395, 15, 'faith', 'Al-Mulk, Āyat al-Kursī, les 3 dernières sourates', ['Téléphone hors de la chambre'], 'fixed', { sunnah: 'mulk' });
  add('sleep', 1440, 0, 'sleep', 'Coucher', [], 'marker');
  items.sort((a, b) => a.t - b.t);
  return { items, dt, pr, gym: g, cardio: c };
}
/** Prières obligatoires non cochées la veille (à partir du début du programme). */
function qadaFor(s) {
  const y = addD(s, -1); if (y < P.start) return [];
  const m = prayedMap(y);
  return PRAYERS.filter((k) => !m[k]);
}
/** Argent : 100 € par jour depuis le 3 déc. ; la dette se répartit sur les 7 jours suivants. */
function moneyDebt(s) { const t = today(); let d = 0; for (let x = P.gymStart; x < s && x < t; x = addD(x, 1)) d += 100 - moneyOf(day(x)); return Math.max(0, Math.round(d)); }
const moneyGoal = (s) => { const debt = moneyDebt(s); return { debt, goal: 100 + Math.ceil(debt / 7 / 5) * 5 }; };

// ---------- la journée sans trou ----------
const DAY_A = 360, DAY_B = 1440;
const taskOrder = (a, b) => (b.postponed || 0) - (a.postponed || 0) || (a.deadline || '9999').localeCompare(b.deadline || '9999') || (a.createdAt || 0) - (b.createdAt || 0);
/** Obligations + tâches placées au plus tôt + un bloc « +100 € » dans chaque trou. */
function dayLine(s) {
  const plan = buildPlan(s), isT = s === today(), from = isT ? Math.max(DAY_A, nowMin()) : DAY_A;
  const busy = plan.items.filter((i) => i.dur > 0).map((i) => [i.t, i.t + i.dur]).sort((a, b) => a[0] - b[0]);
  let free = [[DAY_A, DAY_B]];
  for (const [a, b] of busy) {
    const n = [];
    for (const [x, y] of free) { if (b <= x || a >= y) { n.push([x, y]); continue; } if (a > x) n.push([x, a]); if (b < y) n.push([b, y]); }
    free = n;
  }
  free = free.filter(([a, b]) => b - a >= 10).map((w) => w.slice());
  const todo = Object.values(S.tasks).filter((t) => t && t.status === 'todo' && t.date === s).sort(taskOrder);
  const placed = [], over = [];
  for (const t of todo) {
    const d = t.dur || 30; let ok = false;
    for (const w of free) {
      const st = Math.max(w[0], from); if (w[1] - st < d) continue;
      if (st > w[0]) { free.push([w[0], st]); }
      placed.push({ kind: 'task', id: t.id, t: st, dur: d, cat: 'task', title: t.title, task: t });
      w[0] = st + d; ok = true; break;
    }
    if (!ok) over.push(t);
  }
  free = free.filter(([a, b]) => b - a >= 10).sort((a, b) => a[0] - b[0]);
  const markers = plan.items.filter((i) => i.kind === 'marker' && i.t < DAY_B), mg = moneyGoal(s);
  const blocks = free.map(([a, b]) => {
    const notes = [];
    for (const m of markers) if (m.t > a && m.t < b) notes.push(hm(m.t) + ' : ' + m.title.toLowerCase());
    const pr = plan.pr; if (a < pr.dhuhr - 10 && b > pr.sunrise + 15) notes.push('Duḥā possible jusqu’à ' + hm(pr.dhuhr - 12));
    return { kind: 'money', id: 'm' + a, t: a, dur: b - a, cat: 'money', title: '+' + mg.goal + ' €', notes };
  });
  const inBlock = (t) => blocks.some((b) => t > b.t && t < b.t + b.dur);
  const fixed = plan.items.filter((i) => !(i.kind === 'marker' && inBlock(i.t)));
  const entries = [...fixed, ...placed, ...blocks].sort((a, b) => a.t - b.t || (a.kind === 'money') - (b.kind === 'money'));
  return { plan, entries, over, blocks, placed };
}
const endOf = (e) => e.t + (e.dur || 0);
/** L'élément en cours et le suivant, pour aujourd'hui. */
function nowEntry(line) {
  const n = nowMin(); let cur = null, next = null;
  for (const e of line.entries) {
    if (e.kind === 'marker') continue;
    if (e.t <= n && n < endOf(e)) { if (!cur || e.t >= cur.t) cur = e; }
    else if (e.t > n && !next) next = e;
  }
  return { cur, next };
}

// ---------- le jeûne ----------
/** Jeûne en cours : { hours, day, of, start, end, water, stage, next, nextIn, left } ou null. */
function fastInfo(ms = Date.now()) {
  const C = cal();
  for (const [ph, a, z, h] of [['fast1', C.f1s, C.f1e, P.fast1H], ['fast2', C.f2s, C.f2e, P.fast2H]]) {
    if (ms < a && a - ms < 18 * 3.6e6) return { upcoming: true, start: a, end: z, water: true, ph };
    if (ms >= a && ms < z) return { ...fastState(ms, a, true, ph), end: z, of: Math.round(h / 24), planned: h, left: (z - ms) / 3.6e6 };
  }
  // Hors jeûne à l'eau : temps depuis la fin du dernier repas prévu.
  const t = dateOf(ms); let last = null;
  for (const s of [addD(t, -1), t]) {
    for (const i of buildPlan(s).items) {
      if (!i.meal) continue;
      const a = parisMs(s, i.t), b = parisMs(s, i.t + i.dur);
      if (ms >= a && ms < b) return { eating: true, item: i };
      if (b <= ms && (!last || b > last)) last = b;
    }
  }
  return last ? fastState(ms, last, false) : null;
}
function fastState(ms, start, water, ph) {
  const hours = Math.max(0, (ms - start) / 3.6e6);
  let stage = FAST_PHASES[0], next = null;
  for (const f of FAST_PHASES) { if (f.h <= hours) stage = f; else { next = f; break; } }
  return { hours, day: Math.floor(hours / 24) + 1, start, water, ph, stage, next, nextIn: next ? next.h - hours : null };
}
