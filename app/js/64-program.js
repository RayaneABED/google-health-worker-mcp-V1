// Onglet « Programme » : les phases jusqu'au 31 janvier, le calendrier,
// l'argent, les questions à Claude, la bibliothèque et les réglages.

VIEWS.prog = () => {
  const t = today(), n = clamp(diff(P.start, t) + 1, 0, progDays()), ph0 = phaseOf(t), dt = dayType(t);
  let h = viewHead('Programme', '2 déc. à 22 h → 31 janvier', '<button class="ibtn" data-act="open" data-p="settings" aria-label="Réglages">' + IC.gear + '</button>');
  // récapitulatif
  const left = diff(t, P.end);
  let r = '<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px"><div><div class="small mut">' + (t < P.start ? 'Début dans ' + diff(t, P.start) + ' jours' : t > P.end ? 'Programme terminé' : 'Jour') + '</div><div class="hero">' + (t >= P.start && t <= P.end ? n + '<small>sur ' + progDays() + '</small>' : '') + '</div></div><div style="text-align:right" class="small mut">' + (left > 0 ? 'encore ' + left + ' jours' : '') + '<br>Ramadan vers le ' + dShort(P.ramadan) + '</div></div>';
  r += phaseBand(t);
  if (ph0) {
    const nx = PHASES[PHASES.indexOf(ph0) + 1], ck = P.checks.find((x) => x >= t);
    r += '<div class="kv" style="margin-top:14px;border-top:1px solid var(--line)"><button data-act="open" data-p="phase" data-id="' + ph0.id + '"><small>En ce moment</small><b style="font-size:17px;white-space:normal">' + esc(ph0.name) + '</b><span class="ctx">' + esc(dt.n ? 'jour ' + dt.n + ' sur ' + dt.of : 'jusqu’au ' + dShort(ph0.to)) + '</span></button>' + (nx ? '<button data-act="open" data-p="phase" data-id="' + nx.id + '"><small>Ensuite</small><b style="font-size:17px;white-space:normal">' + esc(nx.name) + '</b><span class="ctx">dès le ' + esc(dShort(nx.from)) + '</span></button>' : '<div><small>Ensuite</small><b style="font-size:17px">Ramadan</b></div>') + '</div>';
    if (ck) r += '<p class="small mut" style="margin-top:10px">Prochain point de contrôle : ' + esc(ck === t ? 'aujourd’hui' : dMed(ck)) + '.</p>';
  }
  h += pane(r, '', 1);
  // phases
  h += pane(ph('Les six phases') + '<div class="rows">' + PHASES.map((p) => { const cur = t >= p.from && t <= p.to, past = t > p.to; return '<button class="row" data-act="open" data-p="phase" data-id="' + p.id + '"><span class="ic" style="--c:' + p.color + ';background:color-mix(in srgb,' + p.color + ' 20%,transparent)">' + (past ? IC.check : '<span style="font-weight:600;font-size:13px">' + (diff(p.from, p.to) + 1) + ' j</span>') + '</span><span class="tx"><span class="tt">' + esc(p.name) + (cur ? ' <span class="tag" style="--c:' + p.color + '"><i></i>en cours</span>' : '') + '</span><span class="ds">' + esc(dShort(p.from) + ' → ' + dShort(p.to)) + '</span></span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>'; }).join('') + '</div>', '', 2);
  h += pane('<button class="row first" data-act="open" data-p="sources"><span class="ic" style="--c:var(--c-fast)">' + IC.book + '</span><span class="tx"><span class="tt">Les sources du programme</span><span class="ds">Tohoku, Chine, Buchinger, Pietzner, Kondo, Nagao, Touaregs, Sunna, KAATSU, Tabata</span></span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>', 'tight', 3);
  h += pane(ph('Calendrier', '<span class="small dim">touche un jour</span>') + calendar(t), '', 3);
  // argent
  const md = Object.values(S.days).filter((x) => x && x.date >= P.start && (x.money || []).length), tot = sum(md.map(moneyOf)), days = Math.max(1, Math.min(n, progDays()));
  h += pane('<button data-act="open" data-p="money" style="width:100%;text-align:left"><div class="ph"><h2>Argent</h2><span class="more">Détails' + IC.chev + '</span></div><div class="kv three"><div><small>Depuis le 2 déc.</small><b>' + fmt(tot) + '<em>€</em></b></div><div><small>Par jour</small><b>' + fmt(tot / days) + '<em>€</em></b></div><div><small>Jours à 100 €</small><b>' + md.filter((x) => moneyOf(x) >= 100).length + '</b></div></div></button>', '', 4);
  // Claude
  const qs = Object.values(S.questions).filter((q) => q && q.q), open = qs.filter((q) => !q.answer).length;
  h += pane('<div class="ph"><h2>Tes questions à Claude</h2>' + (qs.length ? moreBtn(qs.length + ' question' + (qs.length > 1 ? 's' : ''), 'data-act="open" data-p="questions"') : '') + '</div><p class="small mut">' + (S.ai ? 'Claude répond tout de suite.' : 'Claude répond à chaque passage, vers 06:53 et 23:07.') + (open ? ' ' + open + ' en attente.' : '') + '</p>' + askBtn('general'), '', 5);
  h += pane('<button class="row first" data-act="open" data-p="learn"><span class="ic" style="--c:var(--c-faith)">' + IC.book + '</span><span class="tx"><span class="tt">Bibliothèque</span><span class="ds">Toutes les explications : mesures, course, jeûne, signaux</span></span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button><button class="row" data-act="open" data-p="settings"><span class="ic">' + IC.gear + '</span><span class="tx"><span class="tt">Réglages</span><span class="ds">Prières, objectif, jeûne, montre</span></span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>', 'accp', 6);
  return h;
};
function phaseBand(t) {
  const tot = progDays(), x = clamp(diff(P.start, t) + 0.5, 0, tot) / tot * 100;
  return '<div class="band">' + PHASES.map((p) => '<span class="' + (t >= p.from && t <= p.to ? 'cur' : t > p.to ? 'past' : '') + '" style="--d:' + (diff(p.from, p.to) + 1) + ';--c:' + p.color + '"></span>').join('') + (t >= P.start && t <= P.end ? '<span class="tdy" style="--x:' + x.toFixed(2) + '%"></span>' : '') + '</div><div class="bandl">' + PHASES.map((p) => { const n = diff(p.from, p.to) + 1; return '<span style="--d:' + n + '">' + (n >= 9 ? esc(p.k === 'water' ? 'Jeûne' : p.k === 'refeed' ? 'Reprise' : 'Sèche') : '') + '</span>'; }).join('') + '</div>';
}
function calendar(t) {
  let d = '2026-11-30', h = '<div class="cal">' + ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => '<span class="h">' + x + '</span>').join('');
  while (d <= '2027-01-31') {
    const ph0 = phaseOf(d), out = d < P.start, past = d < t, dd = day(d);
    let pct = null;
    if (past && !out && S.days[d]) { const items = buildPlan(d).items.filter((i) => i.dur > 0 && i.kind !== 'marker'); const ok = items.filter((i) => entryDone(d, i)).length; pct = items.length ? ok / items.length : 0; }
    h += '<button class="' + (out ? 'out' : '') + (d === t ? ' today' : '') + (past ? ' past' : '') + (P.checks.includes(d) ? ' chk' : '') + '" style="--c:' + (ph0 ? ph0.color : 'transparent') + '" data-act="gotoday" data-d="' + d + '" aria-label="' + esc(dLong(d)) + '">' + Number(d.slice(8)) + (pct != null ? '<i><b style="--w:' + Math.round(pct * 100) + '%"></b></i>' : '') + '</button>';
    d = addD(d, 1);
  }
  return h + '</div><div class="legend"><span><i style="--c:var(--p-water)"></i>Jeûne à l’eau</span><span><i style="--c:var(--p-refeed)"></i>Reprise</span><span><i style="--c:var(--p-cut)"></i>Sèche</span><span><i style="--c:var(--c-body);border-radius:50%"></i>Contrôle</span></div><p class="xs dim" style="margin-top:6px">La barre sous chaque jour passé montre la part du planning cochée.</p>';
}
ACT.gotoday = (b) => { S.view = b.dataset.d; go('jour'); };

PAGES.phase = (p) => {
  const x = PHASES.find((q) => q.id === p.id); if (!x) return { title: 'Phase', body: '' };
  const t = today(), cur = t >= x.from && t <= x.to, n = diff(x.from, x.to) + 1;
  let h = '<div class="pgh"><h1>' + esc(x.name) + '</h1><div class="sub">' + esc(cap(dLong(x.from))) + ' → ' + esc(dLong(x.to)) + ', ' + n + ' jours' + (cur ? ', en cours' : t > x.to ? ', terminée' : '') + '</div></div>';
  if (cur) { const k = diff(x.from, t) + 1; h += '<div class="meter" style="--c:' + x.color + ';--w:' + ((k / n) * 100).toFixed(1) + '%;margin:0 2px 6px"><i></i></div><p class="small mut" style="margin:0 2px 10px">Jour ' + k + ' sur ' + n + '</p>'; }
  h += pane(ph('Le but') + '<p class="prose">' + esc(x.goal) + '</p>', '', 1);
  h += pane(ph('Ce que tu manges') + ulist(x.food, x.color), '', 2);
  h += pane(ph('Ton entraînement') + ulist(x.train, x.color), '', 3);
  h += pane(ph('À quoi t’attendre') + '<p class="prose">' + esc(x.expect) + '</p>', '', 4);
  h += pane('<div class="ph"><h2 class="warn">À surveiller</h2></div><p class="prose">' + esc(x.watch) + '</p>', '', 5);
  if (x.k === 'water') h += '<div class="btns"><button class="btn wide" data-act="open" data-p="fast">Les paliers du jeûne</button></div>';
  return { title: x.name, body: h + askBtn('phase:' + x.id) };
};

PAGES.money = () => {
  const t = today(), rows = [];
  for (let d = P.start; d <= t && d <= P.end; d = addD(d, 1)) rows.push([d, moneyOf(day(d))]);
  const tot = sum(rows.map((x) => x[1])), best = rows.reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]);
  const by = {}; for (const x of Object.values(S.days)) for (const m of (x && x.money) || []) by[m.src || 'Autre'] = (by[m.src || 'Autre'] || 0) + (Number(m.amt) || 0);
  const src = Object.entries(by).sort((a, b) => b[1] - a[1]), mx = src.length ? src[0][1] : 1;
  let h = '<div class="pgh"><h1>Argent</h1><div class="sub">Objectif : 100 € par jour</div></div>';
  h += '<div class="hero" style="color:var(--c-money);margin:0 2px 8px">' + fmt(tot) + '<small>€ depuis le 2 déc.</small></div>';
  h += pane('<div class="kv three"><div><small>Par jour</small><b>' + fmt(tot / Math.max(1, rows.length)) + '<em>€</em></b></div><div><small>Jours à 100 €</small><b>' + rows.filter((x) => x[1] >= 100).length + '<em>/ ' + rows.length + '</em></b></div><div><small>Meilleur jour</small><b>' + fmt(best[1]) + '<em>€</em></b><span class="ctx">' + (best[0] ? esc(dShort(best[0])) : '') + '</span></div></div>' + chart({ type: 'bars', pts: rows.slice(-31), color: 'var(--c-money)', goal: 100, goalLabel: '100 €', hi: t, fmtV: (v) => fmt(v) + ' €' }, 'l'), '', 1);
  if (src.length) h += pane(ph('Par source') + src.map(([k, v]) => '<div class="split" style="grid-template-columns:120px minmax(0,1fr) 70px"><span class="small mut">' + esc(k) + '</span><span class="bar" style="--w:' + ((v / mx) * 100).toFixed(1) + '%;--c:var(--c-money)"></span><span style="text-align:right">' + fmt(v) + ' €</span></div>').join(''), '', 2);
  const ent = []; for (const x of Object.values(S.days)) for (const m of (x && x.money) || []) ent.push({ ...m, d: x.date });
  ent.sort((a, b) => (b.t || 0) - (a.t || 0));
  if (ent.length) h += pane(ph('Derniers gains') + '<div class="rows">' + ent.slice(0, 25).map((m) => '<div class="row"><span class="tx"><span class="tt">' + esc(m.src || 'Autre') + '</span><span class="ds">' + esc(dShort(m.d) + (m.note ? ', ' + m.note : '')) + '</span></span><span class="rv">+' + fmt(m.amt, m.amt % 1 ? 2 : 0) + ' €</span></div>').join('') + '</div>', '', 3);
  return { title: 'Argent', body: h + '<div class="btns"><button class="btn gold wide" data-act="money">' + IC.plus + 'Ajouter un gain</button></div>' };
};

// ---------- Claude ----------
async function aiCall(prompt, tier) { const r = await api('POST', '/ai', { prompt, tier }); return String((r && r.text) || '').trim(); }
function ctxSnap(ctx) {
  const [kind, id] = String(ctx).split(':'), t = today(), out = { date: t, phase: dayLabel(t), objectif_kg: goalW() };
  const lastW = lastOf(weights()); if (lastW) out.poids = lastW;
  const sg = signals(sigDate()); if (sg.items.length) out.signaux = { decision: sg.decision.word, mesures: sg.items.map((x) => x.label + ' ' + x.val + ' (' + x.txt + ')') };
  if (kind === 'metric' && INFO[id]) { out.mesure = INFO[id].full; out.valeurs = series(id).slice(-30); const nm = norm(id, t); if (nm) out.normale = { moyenne: Math.round(nm.m * 10) / 10, ecart: Math.round(nm.s * 10) / 10 }; }
  if (kind === 'run' && S.runs[id]) { const r = S.runs[id]; out.sortie = { date: r.date, type: r.kind, km: Math.round(r.dist) / 1000, temps_s: r.moving, a_jeun: r.fasted, stats: { ...(r.stats || {}), splits: (r.stats && r.stats.splits || []).map((x) => Math.round(x.sec)) } }; out.autres_sorties = runsList().filter((x) => x.id !== id).slice(0, 8).map((x) => ({ date: x.date, km: Math.round(x.dist) / 1000, allure: x.stats && Math.round(x.stats.pace) })); }
  if (kind === 'lesson') { const l = allLessons().find((x) => x.id === id); if (l) out.lecon = { module: l.mod.t, titre: l.t, points: l.p }; }
  if (kind === 'phase') { const p = PHASES.find((x) => x.id === id); if (p) out.phase_detail = { nom: p.name, du: p.from, au: p.to }; }
  if (kind === 'fast') { const f = fastInfo(); if (f) out.jeune = { heures: Math.round(f.hours), palier: f.stage.name }; }
  if (kind === 'ex' && EX[id]) { const E = EX[id], se = sessionFor(t), it = se && se.items.find((x) => x.ex === id), ld = it ? loadFor(it, t, se.mode) : null; out.exercice = { nom: E.n, muscles: E.m, aujourd_hui: it ? { seance: se.n, mode: MODES[se.mode].n, prescription: presc(it), charge_kg: ld && ld.kg, raison: ld && ld.why } : null, historique: exHistory(id).slice(-8).map((x) => ({ date: x.d, series: x.sets, max_estime: x.e1 })) }; }
  if (kind === 'eve') { const e = evePlan(t), pf = profile(t); out.seance_du_soir = e ? { titre: e.title, deroule: e.steps } : null; out.profil = { vma_kmh: pf.def ? null : Math.round(pf.vma * 10) / 10, cooper_m: pf.L.cooper ? pf.L.cooper.v : null, pompes: pf.L.pushups ? pf.L.pushups.v : null, gainage_s: pf.L.plank ? pf.L.plank.v : null }; }
  if (kind === 'recipe' && RECIPES[id]) { const R = RECIPES[id]; out.recette = { nom: R.n, kcal: R.kcal, proteines: R.prot, ingredients: R.ing.map((x) => x.join(' ')) }; out.type_de_jour = dayType(t).label; }
  return out;
}
const CTXL = (ctx) => { const [k, id] = String(ctx).split(':'); if (k === 'metric' && INFO[id]) return INFO[id].name; if (k === 'run') return 'cette sortie'; if (k === 'lesson') { const l = allLessons().find((x) => x.id === id); return l ? 'la leçon « ' + l.t + ' »' : 'cette leçon'; } if (k === 'phase') { const p = PHASES.find((x) => x.id === id); return p ? p.name : 'cette phase'; } if (k === 'fast') return 'ton jeûne'; if (k === 'signals') return 'tes signaux'; if (k === 'ex' && EX[id]) return 'l’exercice « ' + EX[id].n + ' »'; if (k === 'recipe' && RECIPES[id]) return 'la recette « ' + RECIPES[id].n + ' »'; if (k === 'eve') return 'la séance du soir'; return ''; };
ACT.ask = (b) => {
  const ctx = b.dataset.ctx || 'general', about = CTXL(ctx);
  openSheet('<h2>Poser une question</h2><p class="small mut">' + (about ? 'À propos de ' + esc(about) + '. ' : '') + (S.ai ? 'Claude répond tout de suite, avec tes données.' : 'Claude répond avec tes données au prochain passage (06:53 ou 23:07).') + '</p><div class="f"><textarea id="aq" placeholder="Par exemple : pourquoi ma VFC baisse depuis deux jours ?" aria-label="Ta question"></textarea></div><button class="btn pri wide" data-act="asksend" data-ctx="' + esc(ctx) + '">Envoyer</button>');
  setTimeout(() => { const t = $('#aq'); if (t) t.focus({ preventScroll: true }); }, 420);
};
ACT.asksend = async (b) => {
  const q = String($('#aq').value || '').trim().slice(0, 1000); if (q.length < 3) return toast('Écris ta question');
  const ctx = b.dataset.ctx || 'general', qd = { id: 'q' + Date.now().toString(36), q, ctx, at: new Date().toISOString(), snap: ctxSnap(ctx) };
  saveQuestion(qd); closeSheet(); render();
  if (!S.ai) { toast('Question envoyée. Réponse au prochain passage de Claude.'); return; }
  toast('Claude réfléchit…');
  try {
    const text = await aiCall('Tu es le coach de Rayane (1,87 m, programme du 2 déc. 2026 au 31 janv. 2027 : jeûnes à l’eau, sèche, musculation, objectif 100 € par jour, musulman pratiquant, suivi médical chaque semaine). Réponds en français, ton factuel, clair et précis, sans emoji ni vocabulaire de jeu, 8 lignes maximum. Appuie-toi sur ses données. Pour les questions de religion, reste fidèle au Coran, à la Sunna et à la compréhension des pieux prédécesseurs, et renvoie vers un savant pour toute question de jugement. Données : ' + JSON.stringify(qd.snap) + '\nQuestion : ' + q, 'default');
    if (text) { saveQuestion({ ...qd, answer: text, answeredAt: new Date().toISOString(), by: 'Claude' }); render(); toast('Claude a répondu'); }
  } catch (e) { toast(e && e.code === 'ai_disabled' ? 'Réponse au prochain passage de Claude' : 'Réponse impossible pour le moment'); }
};
function qaBlock(ctx) {
  const qs = Object.values(S.questions).filter((q) => q && q.ctx === ctx).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  if (!qs.length) return '';
  return pane(ph('Tes questions') + qs.map((q) => '<div class="qa"><div class="q">' + esc(q.q) + '</div>' + (q.answer ? '<div class="a">' + esc(q.answer) + '</div>' : '<div class="w">En attente de Claude…</div>') + '</div>').join(''), '', 7);
}
PAGES.questions = () => {
  const qs = Object.values(S.questions).filter((q) => q && q.q).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  let h = '<div class="pgh"><h1>Tes questions</h1><div class="sub">' + (S.ai ? 'Claude répond tout de suite' : 'Claude répond vers 06:53 et 23:07') + '</div></div>';
  h += pane(qs.length ? qs.map((q) => '<div class="qa"><div class="xs dim">' + esc(new Date(q.at).toLocaleString('fr-FR', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + (CTXL(q.ctx) ? ', à propos de ' + esc(CTXL(q.ctx)) : '') + '</div><div class="q" style="margin-top:4px">' + esc(q.q) + '</div>' + (q.answer ? '<div class="a">' + esc(q.answer) + '</div>' : '<div class="w">En attente…</div>') + '</div>').join('') : '<p class="mut">Aucune question pour l’instant.</p>', '', 1);
  return { title: 'Questions', body: h + askBtn('general') };
};
async function weightComment(s) {
  if (!S.ai) return;
  const W = weights().slice(-10).map((x) => x.d + ' : ' + x.v + ' kg').join(', '), b = day(s).body || {};
  try {
    const t = await aiCall('Tu es le coach de Rayane (1,87 m, programme du 2 déc. 2026 au 31 janv. 2027 avec deux jeûnes à l’eau, objectif ' + goalW() + ' kg, suivi médical chaque semaine). Phase du ' + s + ' : ' + dayLabel(s) + '. Pesées : ' + W + (b.waist ? '. Tour de taille : ' + b.waist + ' cm' : '') + '. Réponds en français, 2 phrases courtes, ton factuel, sans emoji : ce que la variation signifie (eau, glycogène, sel ou gras) vu la phase, puis le cap pour demain.', 'quick');
    if (t) saveDay(s, (d) => { d.body = { ...(d.body || {}), comment: t.slice(0, 600), commentAt: new Date().toISOString() }; });
  } catch (_) {}
}
ACT.analyse = async (b) => {
  if (!S.ai) return; b.disabled = true; toast('Claude analyse ta journée…');
  const s = S.view, d = day(s), line = dayLine(s), sg = signals(sigDate(s));
  const data = { date: s, phase: dayLabel(s), faites: line.entries.filter((e) => e.kind !== 'money' && e.kind !== 'marker' && entryDone(s, e)).map((e) => e.title), ratees: line.entries.filter((e) => e.kind !== 'money' && e.kind !== 'marker' && !entryDone(s, e)).map((e) => hm(e.t) + ' ' + e.title), poids: d.body || null, argent: moneyOf(d), foi: d.faith || {}, signaux: sg.items.map((x) => x.label + ' ' + x.val), pas: valOn('steps', s), calories: valOn('kcal', s), sorties: runsList().filter((r) => r.date === s).map((r) => ({ km: r.dist / 1000, allure: r.stats && r.stats.pace })) };
  try { const t = await aiCall('Tu es le coach de Rayane. Ton factuel, direct, en français, sans emoji ni vocabulaire de jeu. Analyse sa journée (texte brut, 8 lignes maximum) : ce qui a été fait et raté, récupération, poids, argent, puis UNE seule correction précise pour demain. Données : ' + JSON.stringify(data), 'default'); if (t) saveDay(s, (x) => { x.analysis = { text: t, by: 'Claude', at: new Date().toISOString() }; }); }
  catch (_) { toast('Analyse impossible pour le moment'); b.disabled = false; }
};

// ---------- bibliothèque ----------
PAGES.learn = () => {
  let h = '<div class="pgh"><h1>Bibliothèque</h1><div class="sub">Tout ce que l’app sait expliquer</div></div>';
  for (const g of BODY_GROUPS) h += pane(ph(g.t) + '<div class="rows">' + g.ids.map((id) => '<button class="row" data-act="open" data-p="metric" data-id="' + id + '"><span class="tx"><span class="tt">' + esc(INFO[id].full) + '</span><span class="ds">' + esc(firstSentence(INFO[id].what)) + '</span></span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>').join('') + '</div>', '', 1);
  h += pane(ph('Le jeûne') + '<div class="rows"><button class="row" data-act="open" data-p="fast"><span class="tx"><span class="tt">Les paliers du jeûne</span><span class="ds">De 0 à 216 heures : ce qui se passe dans ton corps</span></span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button><button class="row" data-act="open" data-p="signals"><span class="tx"><span class="tt">Les signaux de la nuit</span><span class="ds">Comment l’app décide feu vert ou allège</span></span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button></div>', '', 2);
  h += pane(ph('La course') + '<div class="rows">' + Object.entries(RUN_INFO).map(([k, x]) => '<button class="row" data-act="runinfo" data-k="' + k + '"><span class="tx"><span class="tt">' + esc(x.name) + '</span><span class="ds">' + esc(firstSentence(x.why)) + '</span></span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>').join('') + '</div>', '', 3);
  return { title: 'Bibliothèque', body: h };
};
ACT.runinfo = (b) => { const x = RUN_INFO[b.dataset.k]; if (x) openSheet('<h2>' + esc(x.name) + '</h2><h3>Pourquoi c’est utile</h3><p class="prose">' + esc(x.why) + '</p><h3>Comment la lire</h3><p class="prose">' + esc(x.read) + '</p>'); };

// ---------- réglages ----------
PAGES.settings = () => {
  const c = S.cfg, f = c.fasts || {}, loc = (iso) => { if (!iso) return ''; const d = new Date(Date.parse(iso)); const p = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(d); return p.replace(' ', 'T'); };
  const sel = (id, opts, cur) => '<select id="' + id + '">' + opts.map((a) => '<option' + (Number(cur) === a ? ' selected' : '') + '>' + a + '</option>').join('') + '</select>';
  let h = '<div class="pgh"><h1>Réglages</h1></div>';
  h += pane(ph('Heures de prière') + '<div class="kv" style="gap:0 14px"><div class="f" style="margin:0;border:0"><label for="sfa">Angle du fajr</label>' + sel('sfa', [12, 15, 18], c.fajrAngle || 18) + '</div><div class="f" style="margin:0;border:0;padding-left:0"><label for="sia">Angle du ʿishāʾ</label>' + sel('sia', [12, 15, 17, 18], c.ishaAngle || 17) + '</div></div><p class="xs dim" style="margin-top:8px">Si ta mosquée affiche d’autres horaires, ajuste les angles jusqu’à coller à son calendrier.</p>', '', 1);
  h += pane(ph('Toi') + '<div class="kv" style="gap:0 14px"><div class="f" style="margin:0"><label for="sgw">Objectif de poids (kg)</label><input id="sgw" inputmode="decimal" value="' + esc(fmt(goalW(), 1)) + '"></div><div class="f" style="margin:0"><label for="sht">Taille (cm)</label><input id="sht" inputmode="numeric" value="' + esc(Math.round(heightM() * 100)) + '"></div><div class="f" style="margin:0"><label for="sag">Âge</label><input id="sag" inputmode="numeric" value="' + esc(age()) + '"></div><div class="f" style="margin:0"><label for="shm">Fréquence max. (bpm)</label><input id="shm" inputmode="numeric" value="' + esc(hrMax()) + '"></div></div>', '', 2);
  h += pane(ph('Début des jeûnes à l’eau') + '<p class="small mut" style="margin-bottom:8px">L’heure de ton dernier repas avant chaque jeûne. Elle règle le compteur d’heures et les paliers.</p><div class="f"><label for="sf1">Jeûne 1 : ' + P.fast1H + ' h, rupture le ' + esc(dShort(dateOf(cal().f1e))) + ' à ' + hm(minOf(cal().f1e)) + '</label><input id="sf1" type="datetime-local" value="' + esc(loc(f.fast1 || new Date(cal().f1s).toISOString())) + '"></div><div class="f"><label for="sf2">Jeûne 2 : ' + P.fast2H + ' h, rupture le ' + esc(dShort(dateOf(cal().f2e))) + ' à ' + hm(minOf(cal().f2e)) + '</label><input id="sf2" type="datetime-local" value="' + esc(loc(f.fast2 || new Date(cal().f2s).toISOString())) + '"></div><p class="xs dim">Tout le programme part de ces heures : changer un début décale la reprise et les sèches.</p>', '', 3);
  h += '<div class="btns"><button class="btn pri wide" data-act="cfgsave">Enregistrer</button></div>';
  h += watchPane(4);
  return { title: 'Réglages', body: h };
};
function localToIso(v) { if (!v) return null; const [d, tm] = v.split('T'); const [hh, mm] = tm.split(':').map(Number); return new Date(parisMs(d, hh * 60 + mm)).toISOString(); }
ACT.cfgsave = () => {
  const n = (id) => pnum(($(id) || {}).value), gw = n('#sgw'), ht = n('#sht'), ag = n('#sag'), hmx = n('#shm');
  const fasts = { ...(S.cfg.fasts || {}) }; const a = ($('#sf1') || {}).value, b = ($('#sf2') || {}).value; if (a) fasts.fast1 = localToIso(a); if (b) fasts.fast2 = localToIso(b);
  saveCfg({ fajrAngle: Number($('#sfa').value), ishaAngle: Number($('#sia').value), ...(gw > 40 && gw < 250 ? { goalWeight: gw } : {}), ...(ht > 120 && ht < 230 ? { heightCm: ht } : {}), ...(ag > 12 && ag < 90 ? { age: ag } : {}), ...(hmx > 120 && hmx < 230 ? { hrMax: hmx } : {}), fasts });
  for (const k in prCache) delete prCache[k]; serCache.clear(); toast('Réglages enregistrés'); history.back();
};
