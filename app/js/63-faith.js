// Onglet « Foi » : les prières, chaque sunna expliquée, les adhkār et le
// parcours du tawhid, leçon après leçon.

const faithOf = (s) => day(s).faith || {};
const allLessons = () => PATH.flatMap((m) => m.lessons.map((l) => ({ ...l, mod: m })));
const doneMap = () => (S.progress.faith && S.progress.faith.done) || {};
function nextLesson() { const dm = doneMap(); return allLessons().find((l) => !dm[l.id]) || null; }
function prayerStreak() {
  let n = 0, d = today(); const all = (x) => PRAYERS.every((k) => prayedMap(x)[k]);
  if (!all(d)) d = addD(d, -1);
  while (d >= P.start && all(d)) { n++; d = addD(d, -1); }
  return n;
}

VIEWS.foi = () => {
  const s = S.view, t = today(), isT = s === t, f = { ...faithOf(s), ...prayedMap(s) }, np = nextPrayer(), pr = prayers(s);
  let h = viewHead('Foi', isT ? esc(PNAME[np.k]) + ' dans ' + esc(np.inMin >= 60 ? Math.floor(np.inMin / 60) + ' h ' + pad(np.inMin % 60) : np.inMin + ' min') : esc(cap(dMed(s))));
  // prières
  const nDone = PRAYERS.filter((k) => f[k]).length, streak = prayerStreak();
  let p = '<div class="ph"><h2>Les cinq prières</h2><span class="small dim">' + nDone + ' sur 5</span></div>';
  p += '<div class="prow">' + PRAYERS.map((k) => '<button class="pr' + (f[k] ? ' on' : '') + (isT && np.k === k && np.date === s ? ' nx' : '') + '" data-act="prayer" data-k="' + k + '" aria-pressed="' + !!f[k] + '"><span class="n">' + esc(PNAME[k]) + '</span><span class="t">' + hm(pr[k]) + '</span><span class="d">' + IC.check + '</span></button>').join('') + '</div>';
  p += '<div class="kv three" style="margin-top:14px;border-top:1px solid var(--line)"><div><small>Lever du soleil</small><b>' + hm(pr.sunrise) + '</b></div><div><small>Dernier tiers</small><b>' + hm(pr.lastThird) + '</b></div><div><small>Série complète</small><b>' + streak + '<em>j</em></b></div></div>';
  p += '<button class="lnk" data-act="prinfo">' + IC.book + 'Le sens de chaque prière</button>';
  h += pane(p, '', 1);
  // sunnas
  const nS = FAITH_ORDER.filter((k) => f[k]).length;
  let sn = '<div class="ph"><h2>Les sunnas du jour</h2><span class="small dim">' + nS + ' sur ' + FAITH_ORDER.length + '</span></div><div class="meter" style="--c:var(--c-faith);--w:' + ((nS / FAITH_ORDER.length) * 100).toFixed(1) + '%;margin-bottom:6px"><i></i></div><div class="rows">';
  for (const k of FAITH_ORDER) { const x = SUNNAH[k], on = !!f[k]; sn += '<div class="row" style="gap:10px"><button class="ck' + (on ? ' on' : '') + '" data-act="faith" data-k="' + k + '" aria-pressed="' + on + '" aria-label="' + esc(x.t) + '" style="width:36px;height:36px;border-radius:50%;border:1.5px solid ' + (on ? 'var(--c-faith)' : 'var(--ink4)') + ';background:' + (on ? 'var(--c-faith)' : 'none') + ';display:grid;place-items:center;flex:none;color:#2A1F00">' + (on ? IC.check.replace('<svg ', '<svg style="width:16px;height:16px;stroke-width:2.8" ') : '') + '</button><button class="tx" data-act="sunnah" data-k="' + k + '" style="text-align:left"><span class="tt">' + esc(x.t) + '</span><span class="ds">' + esc(firstSentence(x.when)) + '</span></button><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></div>'; }
  h += pane(sn + '</div>', '', 2);
  // adhkār
  let dk = '<div class="ph"><h2>Adhkār</h2><span class="small dim">touche le cercle pour compter</span></div><div class="dk">';
  for (const [k, x] of Object.entries(DHIKR)) {
    const v = Number(f[k]) || 0, frac = clamp(v / x.target, 0, 1);
    dk += '<div class="dkc"><button class="rb" data-act="cnt" data-k="' + k + '" data-n="1" aria-label="' + esc(x.t) + ' : ajouter 1">' + ring(frac, v >= x.target ? 'var(--good)' : 'var(--c-faith)', 84, 7) + '<span class="in">' + v + '</span></button>' + (x.target >= 100 ? '<button class="pl" data-act="cnt" data-k="' + k + '" data-n="10">+10</button>' : '') + '<button class="nm" data-act="dhikr" data-k="' + k + '">' + esc(x.t) + '<br><span class="xs dim">objectif ' + x.target + '</span></button></div>';
  }
  h += pane(dk + '</div>', '', 3);
  // parcours
  const all = allLessons(), dm = doneMap(), nd = all.filter((l) => dm[l.id]).length, nl = nextLesson();
  let tw = '<div class="ph"><h2>Parcours du tawhid</h2><span class="small dim">' + nd + ' leçon' + (nd > 1 ? 's' : '') + ' sur ' + all.length + '</span></div><div class="meter" style="--c:var(--c-faith);--w:' + ((nd / all.length) * 100).toFixed(1) + '%"><i></i></div>';
  if (nl) tw += '<button class="lesson" data-act="open" data-p="lesson" data-id="' + nl.id + '" style="margin-top:14px"><span class="md">' + esc(nl.mod.t) + ', leçon ' + (nl.mod.lessons.indexOf(nl.mod.lessons.find((x) => x.id === nl.id)) + 1) + ' sur ' + nl.mod.lessons.length + '</span><div class="lt">' + esc(nl.t) + '</div><div class="lp">' + esc(nl.p[0]) + '</div></button>';
  else tw += '<p class="prose" style="margin-top:12px">Parcours terminé. Relis les leçons avant le Ramadan, inshāʾ Allāh.</p>';
  tw += '<div class="mods" style="margin-top:12px">' + PATH.map((m, i) => { const n = m.lessons.filter((l) => dm[l.id]).length, done = n === m.lessons.length; return '<button class="mod' + (done ? ' done' : '') + '" data-act="open" data-p="mod" data-id="' + m.id + '"><span class="no">' + (done ? IC.check.replace('<svg ', '<svg style="width:18px;height:18px;stroke-width:2.6" ') : i + 1) + '</span><span><span class="tt" style="font-weight:500;display:block">' + esc(m.t) + '</span><span class="pr2">' + esc(m.src) + '</span></span><span class="small dim">' + n + '/' + m.lessons.length + '</span></button>'; }).join('') + '</div>';
  h += pane(tw, '', 4);
  // semaine
  const ds = Array.from({ length: 7 }, (_, i) => addD(t, i - 6));
  let wk = ph('Ta semaine') + '<div class="grid7"><span></span>' + ds.map((d) => '<span class="h">' + J1[dow(d)] + '<br>' + Number(d.slice(8)) + '</span>').join('');
  for (const k of [...PRAYERS, 'qiyam', 'duha']) wk += '<span class="l">' + esc(k === 'qiyam' ? 'Qiyām' : k === 'duha' ? 'Duḥā' : PNAME[k]) + '</span>' + ds.map((d) => '<span class="c' + ((PRAYERS.includes(k) ? prayedMap(d)[k] : faithOf(d)[k]) ? ' on' : d < P.start && !S.days[d] ? ' na' : '') + '"></span>').join('');
  h += pane(wk + '</div>', '', 5);
  return h;
};
ACT.faith = (b) => {
  const k = b.dataset.k, s = S.view, on = !faithOf(s)[k];
  pop(b); saveDay(s, (d) => { d.faith = d.faith || {}; d.faith[k] = on; }, { silent: true }); setTimeout(render, 450);
};
ACT.cnt = (b) => {
  const k = b.dataset.k, n = Number(b.dataset.n), x = DHIKR[k], s = S.view, v = Math.max(0, (Number(faithOf(s)[k]) || 0) + n);
  saveDay(s, (d) => { d.faith = d.faith || {}; d.faith[k] = v; }, { silent: true });
  const card = b.closest('.dkc'); if (card) { const inn = $('.in', card), fg = $('.fg', card); if (inn) inn.textContent = String(v); if (fg) { const c = Number(fg.getAttribute('stroke-dasharray')); fg.setAttribute('stroke-dashoffset', (c * (1 - clamp(v / x.target, 0, 1))).toFixed(2)); if (v >= x.target) fg.setAttribute('stroke', 'var(--good)'); } pop($('.rb', card)); }
  if (v >= x.target && v - n < x.target) { toast('Objectif atteint. Qu’Allah accepte.'); try { navigator.vibrate && navigator.vibrate(60); } catch (_) {} }
};
ACT.dhikr = (b) => {
  const k = b.dataset.k, x = DHIKR[k], v = Number(faithOf(S.view)[k]) || 0;
  openSheet('<h2>' + esc(x.t) + '</h2><p class="small mut">' + v + ' sur ' + x.target + ' aujourd’hui</p>' + (x.ar ? '<p class="ar" style="margin-top:14px">' + esc(x.ar) + '</p>' : '') + '<p class="prose" style="margin-top:8px">' + esc(x.tr) + '</p><h3>Les preuves</h3>' + x.proof.map((q) => '<div class="quote">' + esc(q) + '</div>').join('') + '<div class="btns"><button class="btn" data-act="cntreset" data-k="' + k + '">Remettre à zéro</button><button class="btn pri" data-act="close">Fermer</button></div>');
};
ACT.cntreset = (b) => { const k = b.dataset.k; saveDay(S.view, (d) => { d.faith = d.faith || {}; d.faith[k] = 0; }); closeSheet(); };
ACT.sunnah = (b) => {
  const k = b.dataset.k, x = SUNNAH[k]; if (!x) return; const on = !!faithOf(S.view)[k];
  let h = '<h2>' + esc(x.t) + '</h2><h3>Quand</h3><p class="prose">' + esc(x.when) + '</p><h3>Comment</h3><p class="prose">' + esc(x.how) + '</p>';
  if (x.ar) h += '<h3>Le texte</h3><p class="ar">' + esc(x.ar) + '</p><p class="prose mut" style="margin-top:6px">' + esc(x.tr) + '</p>';
  h += '<h3>Les preuves</h3>' + x.proof.map((q) => '<div class="quote">' + esc(q) + '</div>').join('');
  h += '<h3>Ce que tu y gagnes</h3><p class="prose">' + esc(x.benefit) + '</p>';
  h += '<div class="btns"><button class="btn ' + (on ? '' : 'pri') + '" data-act="faith2" data-k="' + k + '">' + (on ? 'Faite aujourd’hui' : IC.check + 'Je l’ai faite') + '</button></div>';
  openSheet(h);
};
ACT.faith2 = (b) => { const k = b.dataset.k, s = S.view, on = !faithOf(s)[k]; saveDay(s, (d) => { d.faith = d.faith || {}; d.faith[k] = on; }); closeSheet(); if (on) toast('Qu’Allah accepte'); };
ACT.prinfo = () => openSheet('<h2>Les cinq prières</h2><div class="quote" style="margin-top:12px">' + esc(PRAYER_WHY) + '</div>' + PRAYERS.map((k) => '<h3>' + esc(PRAYER_INFO[k].t) + ', ' + hm(prayers(S.view)[k]) + '</h3><p class="prose">' + esc(PRAYER_INFO[k].note) + '</p>').join('') + '<p class="xs dim" style="margin-top:16px">Horaires calculés pour Argenteuil : fajr à ' + (S.cfg.fajrAngle || 18) + '°, ʿishāʾ à ' + (S.cfg.ishaAngle || 17) + '°, ʿaṣr standard. Ajustables dans les réglages pour coller à ta mosquée.</p>');

// ---------- module et leçon ----------
PAGES.mod = (p) => {
  const m = PATH.find((x) => x.id === p.id); if (!m) return { title: 'Module', body: '' };
  const dm = doneMap(), i = PATH.indexOf(m);
  let h = '<div class="pgh"><h1>' + esc(m.t) + '</h1><div class="sub">Module ' + (i + 1) + ' sur ' + PATH.length + ', d’après ' + esc(m.src) + '</div></div>';
  h += pane('<p class="prose">' + esc(m.intro) + '</p>', '', 1);
  h += pane('<div class="mods">' + m.lessons.map((l, j) => '<button class="mod' + (dm[l.id] ? ' done' : '') + '" data-act="open" data-p="lesson" data-id="' + l.id + '"><span class="no">' + (dm[l.id] ? IC.check.replace('<svg ', '<svg style="width:18px;height:18px;stroke-width:2.6" ') : j + 1) + '</span><span><span style="font-weight:500;display:block">' + esc(l.t) + '</span><span class="pr2">' + esc(firstSentence(l.p[0])) + '</span></span>' + '<svg class="chev" viewBox="0 0 24 24" style="width:16px;height:16px;color:var(--ink4)"><path d="M9 6l6 6-6 6"/></svg></button>').join('') + '</div>', '', 2);
  return { title: m.t, body: h };
};
PAGES.lesson = (p) => {
  const all = allLessons(), idx = all.findIndex((l) => l.id === p.id), l = all[idx]; if (!l) return { title: 'Leçon', body: '' };
  const dm = doneMap(), m = l.mod, j = m.lessons.findIndex((x) => x.id === l.id), nxt = all[idx + 1];
  let h = '<div class="pgh"><div class="sub" style="margin:0 0 6px">' + esc(m.t) + ', leçon ' + (j + 1) + ' sur ' + m.lessons.length + '</div><h1>' + esc(l.t) + '</h1></div>';
  const D = DEEP[l.id];
  h += pane(ph('L’essentiel') + ulist(l.p, 'var(--c-faith)').replace('class="ls"', 'class="ls" style="gap:14px;font-size:15.5px;line-height:1.6"'), '', 1);
  if (D) {
    const words = [...D.x, ...D.now, ...D.cons].join(' ').split(/\s+/).length;
    h += pane(ph('L’explication', '<span class="xs dim">' + Math.max(2, Math.round(words / 200)) + ' min de lecture</span>') + '<div class="deep">' + D.x.map((t) => '<p class="prose">' + esc(t) + '</p>').join('') + '</div>', '', 2);
    h += pane(ph('Dans ta vie, aujourd’hui') + '<ul class="ls nowl" style="--c:var(--c-faith)">' + D.now.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>', '', 3);
    h += pane(ph('Ce que ça coûte') + '<ul class="ls cons">' + D.cons.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>', 'gravity', 4);
  }
  h += pane(ph('Les preuves') + l.ev.map((q) => '<div class="quote">' + esc(q) + '</div>').join(''), '', 5);
  h += pane(ph('À faire aujourd’hui') + '<p class="prose">' + esc(l.a) + '</p>', '', 6);
  const shown = S.open.has('ans-' + l.id);
  h += pane(ph('Vérifie que tu as compris') + '<p class="prose" style="font-weight:500">' + esc(l.q) + '</p>' + (shown ? '<div class="reveal"><p class="prose">' + esc(l.r) + '</p></div>' : '<div class="btns"><button class="btn" data-act="reveal" data-id="' + l.id + '">Voir la réponse</button></div>'), '', 7);
  h += '<div class="btns">' + (dm[l.id] ? '<button class="btn" data-act="lundone" data-id="' + l.id + '">Leçon lue le ' + esc(dShort(dm[l.id])) + '</button>' : '<button class="btn pri" data-act="ldone" data-id="' + l.id + '">' + IC.check + 'Leçon comprise</button>') + (nxt ? '<button class="btn" data-act="lnext" data-id="' + nxt.id + '">Leçon suivante</button>' : '') + '</div>';
  h += '<div style="margin-top:12px">' + askBtn('lesson:' + l.id, 'Poser une question sur cette leçon') + '</div>' + qaBlock('lesson:' + l.id);
  h += '<p class="xs dim" style="margin:16px 4px">Ce parcours résume les textes de l’imam Muḥammad ibn ʿAbd al-Wahhāb et leurs preuves. Pour aller plus loin, étudie-les avec un enseignant de confiance et leurs explications par les savants (Ibn Bāz, Ibn ʿUthaymīn, al-Fawzān).</p>';
  return { title: l.t, body: h };
};
ACT.reveal = (b) => { S.open.add('ans-' + b.dataset.id); render(); };
ACT.ldone = (b) => {
  const id = b.dataset.id, cur = S.progress.faith || { done: {} };
  saveProgress('faith', { ...cur, done: { ...(cur.done || {}), [id]: today() } });
  toast('Leçon comprise. Qu’Allah te fasse profiter.');
  const all = allLessons(), i = all.findIndex((l) => l.id === id), nx = all[i + 1];
  if (nx) { S.stack[S.stack.length - 1] = { p: 'lesson', id: nx.id }; renderPage(true); $('#page').scrollTop = 0; } else render();
};
ACT.lundone = (b) => { const id = b.dataset.id, cur = S.progress.faith || { done: {} }, done = { ...(cur.done || {}) }; delete done[id]; saveProgress('faith', { ...cur, done }); render(); };
ACT.lnext = (b) => { S.stack[S.stack.length - 1] = { p: 'lesson', id: b.dataset.id }; renderPage(true); $('#page').scrollTop = 0; };
