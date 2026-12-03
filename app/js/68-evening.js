// Le soir du guerrier : des épreuves qui mesurent ce que tu vaux, et des séances
// calculées sur ces mesures. Une séance non faite passe au soir suivant.

const EVE_FAST = ['ruck', 'endu'];
const EVE_CUT = ['i3030', 'circuit', 'hills', 'ruck', 'tabata', 'circuit', 'touareg'];
const eveDone = (d) => { const x = S.days[d]; return !!(x && x.checks && x.checks.cardio); };
const testDone = (d) => { const x = S.days[d]; return !!(x && x.tests && (x.tests.cooper || x.tests.pushups || x.tests.plank)); };
const testDates = () => { const C = cal(); return [P.gymStart, C.s1[0], C.s1[1], '2027-01-17', P.end]; };
/** Une épreuve maximale n'a lieu ni après le 2e jour d'un jeûne à l'eau, ni pendant les premiers jours de reprise. */
function testAllowed(d) {
  const dt = dayType(d);
  if (dt.k === 'water') return dt.ph === 'fast1' && dt.n <= 2;
  if (dt.k === 'refeed') return dt.n >= 4;
  return dt.k === 'seat' || dt.k === 'sfast';
}
/** Pour chaque épreuve : le soir où elle est (ou a été) passée. Une épreuve ratée glisse au soir autorisé suivant. */
function testPlan() {
  return cached('tplan:' + today(), () => {
    const t = today(), tds = testDates(), out = [];
    tds.forEach((from, i) => {
      const to = tds[i + 1] || '2099-01-01';
      let done = null; for (let d = from; d < to && d <= t; d = addD(d, 1)) if (testDone(d)) { done = d; break; }
      if (done) return out.push({ i, from, on: done, done: true });
      let d = from < t ? t : from; while (d < to && !testAllowed(d)) d = addD(d, 1);
      out.push({ i, from, on: d < to ? d : null, done: false, late: from < t });
    });
    return out;
  });
}
function testOn(s) {
  const tp = testPlan();
  if (s < today()) return tp.find((x) => x.on === s || (!x.done && x.from === s)) || null;
  return tp.find((x) => x.on === s) || null;
}
const nextTest = () => testPlan().find((x) => !x.done && x.on) || null;

// ---------- ton profil, calculé sur la dernière épreuve ----------
function lastTests(s = today()) {
  const out = {};
  for (const x of Object.values(S.days).filter((y) => y && y.date <= s && y.tests).sort((a, b) => a.date.localeCompare(b.date))) for (const k of ['cooper', 'pushups', 'plank', 'pullups']) if (Number(x.tests[k]) > 0) out[k] = { v: Number(x.tests[k]), d: x.date };
  return out;
}
const vo2Of = (m) => Math.max(15, (m - 504.9) / 44.73); // Cooper, 1968
function profile(s = today()) {
  const L = lastTests(s), c = L.cooper ? L.cooper.v : null, vo2 = c ? vo2Of(c) : null;
  return { L, vo2, vma: vo2 ? clamp(vo2 / 3.5, 6, 22) : 8.5, pm: L.pushups ? L.pushups.v : 15, pl: L.plank ? L.plank.v : 60, pu: L.pullups ? L.pullups.v : 0, def: !c, hr: hrMax(), from: c ? L.cooper.d : null };
}
const paceAt = (v, p) => pace(3600 / (v * p)); // allure en min/km
const kmh = (v, p) => fmt(v * p, 1);
function cooperLevel(m) {
  const a = age(), T = a < 30 ? [1600, 2200, 2400, 2800] : a < 40 ? [1500, 1900, 2300, 2700] : [1400, 1700, 2100, 2500];
  const L = ['Très faible', 'Faible', 'Moyen', 'Bon', 'Excellent']; let i = 0; while (i < 4 && m >= T[i]) i++;
  return { word: L[i], next: i < 4 ? T[i] : null };
}
function pushLevel(n) {
  const a = age(), T = a < 30 ? [17, 22, 29, 36] : a < 40 ? [12, 17, 22, 30] : [10, 13, 17, 25];
  const L = ['Faible', 'Moyen', 'Bon', 'Très bon', 'Excellent']; let i = 0; while (i < 4 && n >= T[i]) i++;
  return { word: L[i], next: i < 4 ? T[i] : null };
}

// ---------- la séance du soir ----------
function eveSeq(s) {
  return cached('eseq:' + s + ':' + today(), () => {
    const t = today(); let kf = 0, kc = 0, carried = null;
    for (let d = P.gymStart; d < s; d = addD(d, 1)) {
      if (testOn(d)) continue;
      const fast = eveMode(d) === 'fast';
      if (d >= t || eveDone(d)) { if (fast) kf++; else kc++; carried = null; } else carried = carried || d;
    }
    return { kf, kc, carried };
  });
}
function eveMode(s) { const k = dayType(s).k; return k === 'water' || k === 'refeed' || k === 'refeedS' ? 'fast' : 'cut'; }
function evePlan(s) {
  if (s < P.gymStart || s > P.end) return null;
  const T = testOn(s); if (T) return eveTest(s, T);
  const mode = eveMode(s), q = eveSeq(s), rot = mode === 'fast' ? EVE_FAST : EVE_CUT, k = mode === 'fast' ? q.kf : q.kc;
  const se = eveSession(rot[k % rot.length], s, mode, Math.floor(k / rot.length));
  if (q.carried) { se.detail.unshift('Séance non faite le ' + dShort(q.carried) + ' : elle passe ce soir.'); se.carried = q.carried; }
  return se;
}
function eveTest(s, T) {
  const dt = dayType(s), fasted = dt.k === 'water', n = T.i + 1;
  const steps = [
    'Échauffement : 10 minutes de marche rapide, puis 3 accélérations de 20 secondes.',
    'Cooper : 12 minutes, la plus grande distance possible. Cours. Quand tu ne peux plus, marche, puis recours. Lance le chrono GPS de l’épreuve : il s’arrête seul à 12:00.',
    'Après la ligne, marche encore 5 minutes : ne t’arrête jamais net.',
    'Pompes : une seule série, le maximum. Corps gainé, poitrine à un poing du sol, bras tendus en haut, 2 secondes de pause au plus.',
    '5 minutes de récupération.',
    'Gainage sur les avant-bras : jusqu’à ce que le bassin tombe. Chrono dans l’app.',
    'Si une barre est là : tractions au maximum, bras tendus en bas, menton au-dessus de la barre.',
  ];
  if (fasted) steps.unshift('Tu es à jeun : une pincée de sel avant. Vertige, vision trouble ou douleur dans la poitrine : stop immédiat, assieds-toi.');
  return { key: 'test', test: true, gps: true, dur: 50, title: 'Épreuve n° ' + n + ' : Cooper, pompes, gainage', detail: ['Cooper : 12 minutes, la plus grande distance possible', 'Pompes : une série, le maximum', 'Gainage : jusqu’à ce que le bassin tombe', 'Tes résultats recalculent tout le programme du soir'].concat(T.late ? ['Épreuve prévue le ' + dShort(T.from) + ', pas encore passée : elle passe ce soir'] : []), steps, why: 'On ne programme pas un guerrier au hasard. Ces trois chiffres disent où tu en es vraiment : ton moteur (la VO₂max tirée du Cooper), ta force-endurance et ton gainage. Chaque séance du soir est calculée dessus, et chaque épreuve suivante montre si tu as avancé ou reculé.' };
}
function eveSession(key, s, mode, lvl) {
  const p = profile(s), fast = mode === 'fast', cap = Math.round(p.hr * (fast ? 0.7 : 0.75)), V = p.vma;
  const fin = fast ? 'Au retour : 3 séries de ' + Math.ceil(p.pm * 0.4) + ' pompes et ' + Math.round(p.pl * 0.4) + ' s de gainage, sans aller à l’échec.' : 'Au retour : 4 séries de ' + Math.ceil(p.pm * 0.5) + ' pompes.';
  const cold = 'Douche froide de 2 à 3 minutes en rentrant.';
  if (key === 'ruck' || key === 'touareg') {
    const long = key === 'touareg', kg = Math.min(fast ? 12 : 15, (long ? 10 : fast ? 8 : 10) + lvl), min = Math.min(long ? 100 : fast ? 60 : 75, (long ? 75 : fast ? 45 : 50) + 5 * lvl);
    return { key, gps: true, dur: min + 10, title: (long ? 'Marche du Touareg ' : 'Marche commando ') + min + ' min, sac de ' + kg + ' kg', detail: ['Allure rapide, 5,5 à 6,5 km/h, sans courir', 'Cœur sous ' + cap + ' bpm', fin], steps: ['Sac serré, la charge haute dans le dos : bouteilles d’eau, livres ou disques. ' + kg + ' kg.', 'Allure rapide, 5,5 à 6,5 km/h, sans courir. ' + (long ? 'Cherche les montées.' : 'Le même rythme du début à la fin.'), 'Cœur sous ' + cap + ' bpm : au-dessus, ralentis sans t’arrêter.', 'Les 5 dernières minutes : accélère.', fin, cold], why: long ? 'La frugalité et les longues marches des Touaregs, version soldat : l’effort qui use le gras sans user le corps, et qui forge la tête.' : 'La marche des Touaregs, chargée comme un soldat : l’effort long et modéré brûle le gras directement, sans faire monter la faim, et construit le dos, les jambes et le mental.' };
  }
  if (key === 'endu') {
    const min = Math.min(fast ? 45 : 50, (fast ? 30 : 35) + 5 * lvl), pct = fast ? 0.65 : 0.7, R = Math.min(8, 3 + lvl), rw = fast && R < 8;
    const pc = paceAt(V, pct);
    return { key, gps: true, dur: min + 10, title: 'Endurance ' + min + ' min à ' + pc + ' /km', detail: ['Course lente à ' + pc + ' /km (' + kmh(V, pct) + ' km/h)' + (rw ? ', ' + R + ' min de course et 1 min de marche' : ''), 'Cœur sous ' + cap + ' bpm', fin], steps: ['5 minutes de marche rapide.', 'Course lente à ' + pc + ' /km, soit ' + kmh(V, pct) + ' km/h' + (rw ? ', par blocs de ' + R + ' minutes de course et 1 minute de marche.' : ', sans t’arrêter.'), 'Tu dois pouvoir parler en courant : c’est l’allure où le corps puise le plus dans le gras.', 'Cœur sous ' + cap + ' bpm.', '5 minutes de marche pour finir.', fin, cold], why: 'L’endurance fondamentale construit le moteur sans t’épuiser. À jeun, elle pioche directement dans tes graisses et pousse la fabrication de cétones.' };
  }
  if (key === 'i3030') {
    const reps = Math.min(12, 8 + lvl), bl = lvl >= 2 ? 3 : 2, d30 = Math.round((V / 3.6) * 30);
    return { key, gps: true, dur: 45, title: 'Fractionné 30/30 : ' + bl + ' × ' + reps, detail: ['30 s à ' + kmh(V, 1) + ' km/h (environ ' + d30 + ' m), 30 s en marchant', bl + ' blocs de ' + reps + ', 3 min entre les blocs'], steps: ['10 minutes d’endurance à ' + paceAt(V, 0.65) + ' /km, puis 3 accélérations.', bl + ' blocs de ' + reps + ' fois : 30 secondes vite, 30 secondes en marchant.', 'Vite = ta VMA, ' + kmh(V, 1) + ' km/h : environ ' + d30 + ' m en 30 secondes. Chaque répétition à la même distance.', '3 minutes de marche entre les blocs.', '10 minutes de retour au calme.', cold], why: 'Courir à ta vitesse maximale aérobie par petites doses : c’est ce qui fait monter le plus vite la VO₂max, sans casser les articulations.' };
  }
  if (key === 'hills') {
    const reps = Math.min(14, 8 + lvl);
    return { key, gps: true, dur: 40, title: 'Côtes : ' + reps + ' sprints de 15 s', detail: [reps + ' × 15 s en montée à fond, redescente en marchant', 'Échauffement 10 min'], steps: ['10 minutes d’endurance à ' + paceAt(V, 0.65) + ' /km jusqu’à une côte (ou un parking à étages, ou des escaliers).', reps + ' sprints de 15 secondes en montée, à fond, genoux hauts, bras qui poussent.', 'Redescente en marchant, environ 1 minute : la récupération, c’est la descente.', '10 minutes de retour au calme.', cold], why: 'La côte oblige les fessiers, les ischios et le cœur à donner tout, et elle pardonne plus aux genoux que le sprint à plat.' };
  }
  if (key === 'tabata') {
    const bl = Math.min(4, 2 + lvl), EX = ['burpees', 'squats sautés', 'montées de genoux', 'pompes'];
    return { key, gps: false, dur: 10 + bl * 4 + (bl - 1) * 2 + 5, title: 'Tabata : ' + bl + ' blocs de 4 min', detail: [bl + ' blocs de 8 × (20 s à fond, 10 s de repos)', EX.slice(0, bl).join(', ')], steps: ['10 minutes d’échauffement : corde ou montées de genoux, puis mobilité.'].concat(EX.slice(0, bl).map((e, i) => 'Bloc ' + (i + 1) + ' : ' + e + ', 8 fois 20 secondes à fond et 10 secondes de repos.'), ['2 minutes de récupération entre les blocs.', 'Note tes répétitions au dernier tour de chaque bloc : elles doivent monter d’une semaine à l’autre.', cold]), why: 'Le protocole japonais du Dr Tabata (1996) : 20 secondes à fond, 10 de repos, huit fois. En 6 semaines, il a fait monter la VO₂max et la capacité anaérobie.' };
  }
  // circuit guerrier
  const rounds = Math.min(8, 5 + lvl), pu = p.pu > 0 ? Math.ceil(p.pu * 0.5) : 0;
  const per = [Math.ceil(p.pm * 0.5) + ' pompes', '20 squats', '10 burpees', Math.round(p.pl * 0.5) + ' s de gainage', '10 fentes par jambe'].concat(pu ? [pu + ' tractions'] : []);
  return { key: 'circuit', gps: false, dur: rounds * 5 + 10, title: 'Circuit guerrier : ' + rounds + ' tours', detail: ['Par tour : ' + per.join(', '), 'Chrono : ton temps doit baisser'], steps: ['5 minutes d’échauffement articulaire.', rounds + ' tours, sans repos entre les exercices, 1 minute entre les tours :'].concat(per.map((x) => '• ' + x), ['Chrono du premier au dernier tour : note ton temps, il doit baisser chaque semaine.', cold]), why: 'Force, cardio et mental dans la même heure : le circuit des préparations commando, calibré sur tes pompes et ton gainage de l’épreuve.' };
}

// ---------- page de la séance du soir ----------
PAGES.eve = (p) => {
  const s = p.d || S.view, e = evePlan(s); if (!e) return { title: 'Le soir', body: '<p class="mut">Pas de séance ce soir.</p>' };
  if (e.test) return PAGES.test({ d: s });
  const pf = profile(s), done = eveDone(s);
  let h = '<div class="pgh"><div class="sub" style="margin:0 0 6px">' + esc(cap(dLong(s))) + ', le soir</div><h1>' + esc(e.title) + '</h1></div>';
  h += '<div class="chips" style="margin:0 2px 6px"><span class="chip" style="--c:var(--c-sport)"><i></i>' + esc(dur(e.dur)) + '</span><span class="chip" style="--c:' + (pf.def ? 'var(--warn)' : 'var(--good)') + '"><i></i>' + esc(pf.def ? 'valeurs par défaut' : 'calculée sur ton épreuve du ' + dShort(pf.from)) + '</span></div>';
  if (e.carried) h += '<div class="warnbox" style="margin:10px 0 0"><b>Rattrapage</b><p class="small" style="line-height:1.5">Séance non faite le ' + esc(dShort(e.carried)) + '. Elle n’est pas annulée : elle passe ce soir, et le reste recule d’un soir.</p></div>';
  h += pane(ph('Le déroulé') + '<ol class="steps">' + e.steps.filter((x) => !x.startsWith('•')).map((x) => '<li>' + esc(x) + (x.endsWith(':') ? '<ul class="ls" style="margin-top:8px;--c:var(--c-sport)">' + e.steps.filter((y) => y.startsWith('•')).map((y) => '<li>' + esc(y.slice(2)) + '</li>').join('') + '</ul>' : '') + '</li>').join('') + '</ol>', '', 1);
  h += pane(ph('Pourquoi') + '<p class="prose">' + esc(e.why) + '</p>' + (pf.def ? '<p class="small warn" style="margin-top:10px">Ces chiffres sont des valeurs de départ prudentes : passe l’épreuve et tout se recalcule sur toi.</p>' : ''), '', 2);
  if (eveMode(s) === 'fast') h += pane('<div class="ph"><h2 class="warn">À jeun</h2></div><p class="small" style="line-height:1.55">Effort modéré, jamais maximal. Vertige, vision trouble, palpitations ou douleur dans la poitrine : tu t’arrêtes, tu t’assieds, tu prends ton sel. Si ça ne passe pas, médecin.</p>', '', 3);
  let b = '';
  if (e.gps) b += '<button class="btn pri" data-act="runstart">' + IC.play + 'Lancer au GPS</button>';
  b += '<button class="btn' + (done || e.gps ? '' : ' pri') + '" data-act="evedone" data-d="' + s + '">' + (done ? 'Faite' : IC.check + 'Séance faite') + '</button>';
  h += '<div class="btns">' + b + '</div>';
  h += '<div style="margin-top:12px">' + askBtn('eve:' + e.key, 'Poser une question sur cette séance') + '</div>';
  return { title: 'Le soir', body: h };
};
ACT.eve = (b) => openPage({ p: 'eve', d: b.dataset.d || S.view });
ACT.evedone = (b) => { const s = b.dataset.d || S.view, on = !eveDone(s); saveDay(s, (d) => { d.checks = { ...(d.checks || {}), cardio: on }; }, { silent: true }); toast(on ? 'Séance du soir validée' : 'Séance remise à faire'); renderPage(true); };

// ---------- l'épreuve ----------
const SW = { t0: 0, k: 0 };
PAGES.test = (p) => {
  const s = p.d || today(), x = day(s).tests || {}, T = testOn(s), pf = profile(s), fasted = dayType(s).k === 'water';
  let h = '<div class="pgh"><div class="sub" style="margin:0 0 6px">' + esc(T ? 'Épreuve n° ' + (T.i + 1) + ', ' + dLong(T.on || s) : 'Épreuve') + '</div><h1>Ce que tu vaux ce soir</h1></div>';
  h += '<p class="lead" style="margin:0 2px 6px">Trois chiffres, sans tricher. Ils recalculent toutes tes séances du soir jusqu’à la prochaine épreuve.</p>';
  if (fasted) h += '<div class="warnbox"><b>À jeun</b><p class="small" style="line-height:1.5">Une pincée de sel avant. Vertige, vision trouble ou douleur dans la poitrine : stop immédiat. Marche 5 minutes après le Cooper, ne t’arrête jamais net.</p></div>';
  // 1. Cooper
  let c = ph('1. Cooper, 12 minutes') + '<p class="small mut" style="line-height:1.5">Échauffe-toi 10 minutes. Puis la plus grande distance possible en 12 minutes : cours, marche quand tu ne peux plus, recours. Le chrono GPS s’arrête seul à 12:00 et note ta distance.</p>';
  c += '<div class="btns"><button class="btn pri" data-act="cooper" data-d="' + s + '">' + IC.play + 'Lancer le Cooper au GPS</button></div>';
  c += '<div class="f"><label for="tco">Distance en 12 minutes (mètres)</label><input id="tco" inputmode="numeric" placeholder="ex. 1850" value="' + esc(x.cooper || '') + '"></div>';
  h += pane(c, '', 1);
  // 2. Pompes
  h += pane(ph('2. Pompes, une série') + '<p class="small mut" style="line-height:1.5">Corps gainé de la tête aux talons, poitrine à un poing du sol, bras tendus en haut. Une répétition ratée ou une pause de plus de 2 secondes : c’est fini.</p><div class="f"><label for="tpu">Pompes</label><input id="tpu" inputmode="numeric" placeholder="ex. 18" value="' + esc(x.pushups || '') + '"></div>', '', 2);
  // 3. Gainage
  h += pane(ph('3. Gainage sur les avant-bras') + '<p class="small mut" style="line-height:1.5">Coudes sous les épaules, corps droit. Le chrono s’arrête quand le bassin tombe ou monte.</p><div class="sw"><b id="swv">' + (x.plank ? clock(x.plank) : '0:00') + '</b><button class="btn" data-act="sw" id="swb">' + IC.play + 'Chrono</button></div><div class="f"><label for="tpl">Gainage (secondes)</label><input id="tpl" inputmode="numeric" placeholder="ex. 75" value="' + esc(x.plank || '') + '"></div>', '', 3);
  // 4. Tractions
  h += pane(ph('4. Tractions, si une barre est là') + '<div class="f"><label for="tpx">Tractions (0 si aucune)</label><input id="tpx" inputmode="numeric" placeholder="facultatif" value="' + esc(x.pullups != null ? x.pullups : '') + '"></div>', '', 4);
  h += '<div class="btns"><button class="btn pri wide" data-act="tsave" data-d="' + s + '">' + IC.check + 'Enregistrer l’épreuve</button></div>';
  // Résultats et ce qu'ils changent
  if (!pf.def || pf.L.pushups) h += testResults(s);
  h += testHistory();
  return { title: 'Épreuve', body: h };
};
function testResults(s) {
  const pf = profile(s), L = pf.L;
  let h = ph('Ton profil');
  const kv = [];
  if (L.cooper) { const lv = cooperLevel(L.cooper.v); kv.push(['Cooper', fmt(L.cooper.v) + '<em>m</em>', lv.word + (lv.next ? ', ' + fmt(lv.next) + ' m pour le niveau suivant' : '')]); kv.push(['VO₂max estimée', fmt(pf.vo2, 1) + '<em>ml/kg/min</em>', 'VMA ' + kmh(pf.vma, 1) + ' km/h']); }
  if (L.pushups) { const lv = pushLevel(L.pushups.v); kv.push(['Pompes', fmt(L.pushups.v), lv.word + (lv.next ? ', ' + lv.next + ' pour le niveau suivant' : '')]); }
  if (L.plank) kv.push(['Gainage', clock(L.plank.v), L.plank.v >= 180 ? 'Solide' : L.plank.v >= 120 ? 'Correct' : 'À construire']);
  if (L.pullups) kv.push(['Tractions', fmt(L.pullups.v), '']);
  h += '<div class="kv">' + kv.map(([a, b, c]) => '<div><small>' + esc(a) + '</small><b>' + b + '</b><span class="ctx">' + esc(c) + '</span></div>').join('') + '</div>';
  const V = pf.vma, cap = Math.round(pf.hr * 0.7);
  h += '<h3 style="margin:16px 0 8px;font-size:15px">Ce que ça change dans ton programme</h3>' + ulist([
    'Endurance : ' + paceAt(V, 0.65) + ' /km à jeun, ' + paceAt(V, 0.7) + ' /km nourri',
    'Fractionné 30/30 : ' + kmh(V, 1) + ' km/h, environ ' + Math.round((V / 3.6) * 30) + ' m par répétition',
    'Marche commando : cœur sous ' + cap + ' bpm à jeun',
    'Circuit guerrier : ' + Math.ceil(pf.pm * 0.5) + ' pompes et ' + Math.round(pf.pl * 0.5) + ' s de gainage par tour',
  ], 'var(--c-sport)');
  const nt = nextTest(); if (nt) h += '<p class="small mut" style="margin-top:10px">Prochaine épreuve : ' + esc(dLong(nt.on)) + '.</p>';
  return pane(h, '', 5);
}
function testHistory() {
  const rows = Object.values(S.days).filter((x) => x && x.tests && (x.tests.cooper || x.tests.pushups || x.tests.plank)).sort((a, b) => a.date.localeCompare(b.date));
  if (rows.length < 2) return '';
  return pane(ph('Épreuve après épreuve') + '<div class="rows">' + rows.map((x) => '<div class="row"><span class="tx"><span class="tt">' + esc(cap(dMed(x.date))) + '</span><span class="ds">' + esc([x.tests.cooper ? fmt(x.tests.cooper) + ' m' : null, x.tests.pushups ? x.tests.pushups + ' pompes' : null, x.tests.plank ? clock(x.tests.plank) + ' de gainage' : null].filter(Boolean).join(', ')) + '</span></span></div>').join('') + '</div>', '', 6);
}
ACT.sw = () => {
  const b = $('#swb'), v = $('#swv');
  if (SW.t0) { const sec = Math.round((Date.now() - SW.t0) / 1000); SW.t0 = 0; clearInterval(SW.k); const i = $('#tpl'); if (i) i.value = sec; if (b) b.innerHTML = IC.play + 'Chrono'; toast('Gainage : ' + clock(sec)); try { navigator.vibrate && navigator.vibrate(150); } catch (_) {} return; }
  SW.t0 = Date.now(); if (b) b.innerHTML = IC.stop + 'Stop';
  clearInterval(SW.k); SW.k = setInterval(() => { const e = $('#swv'); if (!e || !SW.t0) return clearInterval(SW.k); e.textContent = clock((Date.now() - SW.t0) / 1000); }, 250);
  if (v) v.textContent = '0:00';
};
ACT.tsave = (b) => {
  const s = b.dataset.d || today(), rd = (id) => { const v = pnum(($(id) || {}).value); return isFinite(v) && v >= 0 ? Math.round(v) : null; };
  const t = { cooper: rd('#tco'), pushups: rd('#tpu'), plank: rd('#tpl'), pullups: rd('#tpx') };
  if (!t.cooper && !t.pushups && !t.plank) return toast('Note au moins un résultat');
  if (t.cooper && (t.cooper < 300 || t.cooper > 5000)) return toast('Distance Cooper invalide');
  saveDay(s, (d) => { d.tests = { ...(d.tests || {}), ...Object.fromEntries(Object.entries(t).filter(([, v]) => v != null)), at: new Date().toISOString() }; d.checks = { ...(d.checks || {}), cardio: true }; }, { silent: true });
  toast('Épreuve enregistrée : le programme est recalculé'); renderPage(true); $('#page').scrollTop = 1e6;
};
ACT.cooper = (b) => { if (RUN.on) return toast('Une sortie est déjà en cours'); RUN.pendingTest = { k: 'cooper', sec: 720, d: b.dataset.d || today() }; ACT.runstart(); };
ACT.testopen = (b) => openPage({ p: 'test', d: b.dataset.d || today() });

// ---------- carte du profil (onglet Sport) ----------
function profileCard() {
  const pf = profile(), nt = nextTest(), L = pf.L;
  let h = '<div class="ph"><h2>Ton profil de guerrier</h2><button class="more" data-act="testopen" data-d="' + (nt && nt.on === today() ? today() : today()) + '">Épreuve' + IC.chev + '</button></div>';
  if (pf.def && !L.pushups) h += '<p class="small mut" style="line-height:1.5">Pas encore d’épreuve. Tant que tu ne l’as pas passée, le soir tourne sur des valeurs de départ prudentes.</p>';
  else h += '<div class="kv three"><div><small>VMA</small><b>' + (L.cooper ? kmh(pf.vma, 1) : '–') + '<em>km/h</em></b><span class="ctx">' + (L.cooper ? fmt(L.cooper.v) + ' m au Cooper' : 'pas de Cooper') + '</span></div><div><small>Pompes</small><b>' + (L.pushups ? L.pushups.v : '–') + '</b><span class="ctx">' + (L.pushups ? pushLevel(L.pushups.v).word : '') + '</span></div><div><small>Gainage</small><b>' + (L.plank ? clock(L.plank.v) : '–') + '</b><span class="ctx">' + (L.plank ? dShort(L.plank.d) : '') + '</span></div></div>';
  if (nt) h += '<p class="small" style="margin-top:10px">Prochaine épreuve : <b>' + esc(nt.on === today() ? 'ce soir' : dLong(nt.on)) + '</b>' + (nt.late ? ' (en retard)' : '') + '.</p>';
  return pane(h, '', 3);
}

// ---------- ce que l'app a replanifié, pour le rapport du soir ----------
function planSnap(s) {
  const g = gymPlan(s), e = evePlan(s), mg = moneyGoal(s), gs = gymSeq(s), f = fastInfo(), pf = profile(s);
  return {
    gym: g ? g.name : null, gymMode: g ? g.se.mode : null, gymCarriedFrom: gs.carried, gymMissed: gs.missed.length,
    evening: e ? e.title : null, eveningCarriedFrom: e && e.carried ? e.carried : null, test: e ? !!e.test : false,
    moneyGoal: mg.goal, moneyDebt: mg.debt, prayersToMakeUp: qadaFor(s).map((k) => PNAME[k]),
    fastHours: f && f.water && !f.upcoming ? Math.round(f.hours) : null, fastDay: f && f.water && !f.upcoming ? f.day : null,
    vma: pf.def ? null : Math.round(pf.vma * 10) / 10, nextTest: (nextTest() || {}).on || null,
  };
}
let SNAPK = '';
function saveSnap() {
  const t = today(); if (t < P.start || t > P.end) return;
  const snap = planSnap(t), k = JSON.stringify(snap); if (k === SNAPK) return; SNAPK = k;
  if (JSON.stringify(day(t).plan || null) === k) return;
  saveDay(t, (d) => { d.plan = snap; }, { silent: true });
}
