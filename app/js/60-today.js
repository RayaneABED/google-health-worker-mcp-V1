// Onglet « Aujourd'hui » : le ciel, le moment présent, les signaux de la nuit,
// l'activité, le planning sans trou et l'argent du jour.

const SRC = ['FedEx', 'Vinted', 'Parfums', 'Commandes clients', 'Diag auto', 'PS5', 'Freelance', 'Salaire', 'Autre'];
function entryDone(s, e) {
  if (e.kind === 'task') return e.task && e.task.status === 'done';
  if (e.kind === 'money' || e.kind === 'marker') return false;
  if (e.kind === 'prayer') return !!(day(s).faith || {})[e.prayer] || !!(day(s).checks || {})[e.id];
  if (e.weigh) return !!(day(s).body && day(s).body.weight) || !!(day(s).checks || {}).weigh;
  return !!(day(s).checks || {})[e.id];
}
function shortDesc(e) {
  if (e.kind === 'money') return '';
  if (e.kind === 'task') return dur(e.dur);
  if (e.shop) return (e.detail || []).length + ' articles, touche pour la liste';
  if (e.preps) return (e.detail || []).join(', ');
  if (e.recipe && RECIPES[e.recipe]) return RECIPES[e.recipe].n + ', ' + fmt(RECIPES[e.recipe].kcal) + ' kcal';
  if (e.meal && MEAL[e.meal]) return 'Environ ' + fmt(MEAL[e.meal].kcal) + ' kcal, ' + MEAL[e.meal].prot + ' g de protéines';
  if (e.gym) { const g = gymPlan(S.view); return g ? (g.carried ? 'Rattrapage de la séance du ' + dShort(g.carried) : g.blocks.length ? g.it.txt : g.detail[0]) : ''; }
  if (e.cardio) return Array.isArray(e.detail) ? e.detail[0] : '';
  if (e.kind === 'prayer') return Array.isArray(e.detail) ? e.detail[0] : '';
  return Array.isArray(e.detail) ? e.detail[0] || '' : e.detail || '';
}

VIEWS.jour = () => {
  const s = S.view, t = today(), isT = s === t, d = day(s), dt = dayType(s), ph = phaseOf(s);
  const title = isT ? 'Aujourd’hui' : s === addD(t, -1) ? 'Hier' : s === addD(t, 1) ? 'Demain' : cap(dMed(s));
  const sub = '<span class="phase" style="--c:' + (ph ? ph.color : 'var(--ink3)') + '"><i></i>' + esc(dayLabel(s)) + '</span>';
  let h = viewHead(title, sub, '<button class="ibtn" data-act="day" data-n="-1" aria-label="Jour précédent">' + IC.back + '</button>' + (isT ? '' : '<button class="ibtn" data-act="day" data-n="0" aria-label="Revenir à aujourd’hui">' + IC.sun + '</button>') + '<button class="ibtn" data-act="day" data-n="1" aria-label="Jour suivant">' + IC.chev + '</button>');
  h += reportCard(s, isT);
  h += skyHero(s, isT);
  if (isT) h += fastCard();
  const line = dayLine(s);
  if (isT) { h += nowCard(s, line); setTimeout(saveSnap, 0); }
  h += signalsCard(s);
  h += activityCard(s);
  if (s <= today()) h += heartCard(s);
  h += '<div class="tiles rise" style="--i:4">' + metricTile('hrv') + metricTile('rhr') + metricTile('sleep') + weightTile(s) + '</div>';
  h += fitNote();
  if (isT) { const dp = dailyPoint(); h += pane('<div class="ph"><h2>À savoir aujourd’hui</h2>' + moreBtn('Comprendre', 'data-act="open" data-p="metric" data-id="' + dp.id + '"') + '</div><p class="small mut" style="margin-bottom:4px">' + esc(dp.title) + '</p><p class="lead" style="color:var(--ink)">' + esc(dp.text) + '</p>', '', 5); }
  if (isT && !(d.body && d.body.weight) && nowMin() >= 300 && nowMin() < 720) h += weighCard(s);
  else if (d.body && d.body.comment) h += pane(aiBox('Ta pesée, vue par Claude', d.body.comment), '', 5);
  h += planningCard(s, line, isT);
  h += moneyCard(s);
  if (isT && !(d.analysis && d.analysis.text) && nowMin() >= 1260) h += pane('<p class="small mut">Ton rapport du soir arrive vers 23:10, en haut de cette page.</p>' + (S.ai ? '<div class="btns"><button class="btn" data-act="analyse">' + IC.spark + 'Analyser maintenant</button></div>' : ''), '', 8);
  return h;
};

function skyHero(s, isT) {
  const pr = prayers(s), np = isT ? nextPrayer() : null, ch = prayedMap(s), n = isT ? nowMin() : -1;
  let h = '<section class="skyhero rise" style="--i:1">';
  if (np) h += '<div class="when"><div><div class="nx">Prochaine prière</div><div class="big" style="margin-top:6px">' + esc(PNAME[np.k]) + '</div></div><div style="text-align:right"><div class="mid">' + esc(np.inMin >= 60 ? Math.floor(np.inMin / 60) + ' h ' + pad(np.inMin % 60) : np.inMin + ' min') + '</div><div class="nx" style="margin-top:4px">à <b>' + hm(np.t) + '</b></div></div></div>';
  h += chart({ type: 'sky', s, now: isT ? n : null }, 'sky');
  h += '<div class="prow">' + PRAYERS.map((k) => { const on = !!ch[k], past = isT && n >= pr[k]; return '<button class="pr' + (on ? ' on' : '') + (np && np.k === k && np.date === s ? ' nx' : '') + (past ? ' past' : '') + '" data-act="prayer" data-k="' + k + '" aria-pressed="' + on + '"><span class="n">' + esc(PNAME[k]) + '</span><span class="t">' + hm(pr[k]) + '</span><span class="d">' + IC.check + '</span></button>'; }).join('') + '</div>';
  return h + '</section>';
}
const prayedMap = (s) => { const f = day(s).faith || {}, c = day(s).checks || {}, o = {}; for (const k of PRAYERS) o[k] = !!(f[k] || c[k]); return o; };
ACT.prayer = (b) => { const k = b.dataset.k, s = S.view, on = !prayedMap(s)[k]; b.classList.toggle('on', on); pop(b.querySelector('.d')); saveDay(s, (d) => { d.faith = d.faith || {}; d.faith[k] = on; d.checks = d.checks || {}; d.checks[k] = on; }, { silent: true }); setTimeout(render, 700); };
ACT.day = (b) => { const n = Number(b.dataset.n); transition(() => { S.view = n === 0 ? today() : addD(S.view, n); renderTab(true); }); };

function fastCard() {
  const f = fastInfo(); if (!f || f.eating) return '';
  if (f.upcoming) return pane('<button class="fastbar" data-act="open" data-p="fast" style="width:100%;text-align:left">' + ring(0, 'var(--c-fast)', 58, 6, '<b style="font-size:13px">' + hm(minOf(f.start)) + '</b>') + '<div style="flex:1"><div class="small mut">Jeûne à l’eau</div><div style="font-size:17px;font-weight:600;line-height:1.25;margin-top:2px">Commence à ' + hm(minOf(f.start)) + '</div><div class="small dim" style="margin-top:3px">Dernier repas avant : protéines, légumes, beaucoup d’eau</div></div></button>', 'tight', 2);
  if (!f.water) return f.hours < 12 ? '' : pane('<button class="fastbar" data-act="open" data-p="fast" style="width:100%;text-align:left">' + ring(Math.min(1, f.hours / 16), 'var(--c-fast)', 58, 6, '<b style="font-size:15px">' + Math.floor(f.hours) + ' h</b>') + '<div style="flex:1"><div class="small mut">Sans manger depuis</div><div style="font-size:17px;font-weight:600;line-height:1.25;margin-top:2px">' + esc(f.stage.name) + '</div></div></button>', 'tight', 2);
  const frac = clamp(f.hours / f.planned, 0, 1), amp = FAST_AMP[(f.day - 1) % FAST_AMP.length];
  let h = '<button class="fastbar" data-act="open" data-p="fast" style="width:100%;text-align:left">' + ring(frac, 'var(--c-fast)', 64, 6, '<b style="font-size:15px">' + Math.floor(f.hours) + ' h</b>') + '<div style="flex:1"><div class="small mut">Jeûne à l’eau, jour ' + f.day + ' sur ' + f.of + '</div><div style="font-size:17px;font-weight:600;line-height:1.25;margin-top:2px">' + esc(f.stage.name) + '</div><div class="small dim" style="margin-top:3px">Rupture ' + esc(dateOf(f.end) === today() ? 'ce soir' : 'le ' + dShort(dateOf(f.end))) + ' à ' + hm(minOf(f.end)) + ' (dans ' + esc(f.left >= 48 ? Math.floor(f.left / 24) + '\u00a0j ' + Math.floor(f.left % 24) + '\u00a0h' : dur(f.left * 60)) + ')</div></div><svg class="chev" viewBox="0 0 24 24" style="width:18px;height:18px;color:var(--ink3)"><path d="M9 6l6 6-6 6"/></svg></button>';
  h += '<div class="okrow"><span class="small mut">Tu as le droit à</span><div class="chips">' + FAST_OK.slice(0, 6).map((x) => '<span class="chip" style="--c:var(--c-fast)"><i></i>' + esc(x.n) + '</span>').join('') + '</div></div>';
  h += '<button class="amp" data-act="open" data-p="fast"><b>' + esc(amp.t) + '</b><span>' + esc(amp.d) + '</span></button>';
  return pane(h, 'tight', 2);
}

function nowCard(s, line) {
  const { cur, next } = nowEntry(line), n = nowMin();
  if (!cur) {
    const msg = n < DAY_A ? 'Nuit. Debout à 06:00.' : 'Journée terminée. Coucher, téléphone hors de la chambre.';
    return pane('<div class="now"><div class="top"><span class="live" style="--c:var(--c-sleep)"><i></i>Maintenant</span></div><div class="ti">' + esc(msg) + '</div>' + (next ? '<div class="nextline"><span>Ensuite</span><b>' + hm(next.t) + ' ' + esc(next.title) + '</b></div>' : '') + '</div>', '', 2);
  }
  const frac = clamp((n - cur.t) / (cur.dur || 1), 0, 1), done = entryDone(s, cur), c = CATC[cur.cat] || 'var(--ink)';
  let act = '';
  if (cur.kind === 'money') act = '<button class="btn gold" data-act="money">' + IC.plus + 'Ajouter un gain</button>';
  else if (cur.kind === 'task') act = '<button class="btn pri" data-act="tdone" data-id="' + esc(cur.id) + '">' + IC.check + 'Fait</button>';
  else if (cur.weigh) act = '<button class="btn pri" data-act="weigh">Noter mon poids</button>';
  else if (cur.cardio && cur.test) act = '<button class="btn pri" data-act="testopen" data-d="' + s + '">Ouvrir l’épreuve</button>';
  else if (cur.cardio) act = (cur.walk ? '<button class="btn pri" data-act="runstart">' + IC.play + 'Lancer au GPS</button>' : '') + '<button class="btn' + (cur.walk ? '' : ' pri') + '" data-act="eve" data-d="' + s + '">La séance</button>';
  else if (cur.gym) act = '<button class="btn pri" data-act="gymopen">Ouvrir la séance</button>';
  else act = '<button class="btn ' + (done ? '' : 'pri') + '" data-act="chk" data-id="' + esc(cur.id) + '">' + (done ? 'Fait' : IC.check + 'Marquer fait') + '</button>';
  const left = endOf(cur) - n;
  let body = '<div class="now"><div class="top"><span class="live" style="--c:' + c + '"><i></i>Maintenant</span><span class="small dim num">' + hm(cur.t) + ' → ' + hm(endOf(cur)) + '</span></div>';
  const mg = moneyGoal(s);
  body += '<button data-act="' + (cur.kind === 'money' ? 'blk' : 'item') + '" data-id="' + esc(cur.id) + '" style="text-align:left"><div class="ti">' + esc(cur.kind === 'money' ? 'Bloc ' + cur.title : cur.title) + '</div>' + (cur.kind === 'money' ? '<div class="small mut" style="margin-top:4px">' + esc(fmt(moneyOf(day(s)))) + ' € sur ' + mg.goal + ' aujourd’hui, encore ' + esc(dur(left)) + ' dans ce bloc</div>' : '') + '</button>';
  body += '<div><div class="meter" style="--c:' + c + ';--w:' + (frac * 100).toFixed(1) + '%"><i></i></div><div class="pg"><span>' + esc(dur(n - cur.t)) + ' écoulées</span><span>reste ' + esc(dur(left)) + '</span></div></div>';
  body += '<div class="btns" style="margin-top:0">' + act + '</div>';
  if (next) body += '<div class="nextline"><span>Ensuite</span><b>' + hm(next.t) + ' ' + esc(next.kind === 'money' ? 'Bloc ' + next.title : next.title) + '</b></div>';
  return pane(body + '</div>', '', 2);
}

function signalsCard(s) {
  const d = sigDate(s); if (!d) return '';
  const sg = signals(d), dec = sg.decision;
  const when = d === today() ? 'cette nuit' : d === addD(today(), -1) ? 'la nuit dernière' : 'nuit du ' + dShort(d);
  let h = '<button data-act="open" data-p="signals" data-d="' + d + '" style="width:100%;text-align:left"><div class="ph"><h2>Signaux, ' + esc(when) + '</h2><span class="more">Détails' + IC.chev + '</span></div>';
  h += '<div class="sig"><div><div class="word" style="--c:' + dec.c + '"><i></i>' + esc(dec.word) + '</div><p class="small mut" style="margin-top:8px">' + esc(dec.sub || '') + '</p></div></div>';
  h += '<div class="sigs">' + sg.items.map((x) => '<div class="sg ' + (x.st === 'alert' ? 's-alert' : x.st === 'good' ? 's-good' : '') + '"><small>' + esc(x.label) + '</small><b>' + esc(x.val) + '</b><em>' + esc(x.txt) + '</em></div>').join('') + '</div></button>';
  return pane(h, '', 3);
}

function activityCard(s) {
  const st = valOn('steps', s), kc = valOn('kcal', s), ak = valOn('activeKcal', s), az = valOn('azm', s), km = valOn('distance', s);
  const isT = s === today();
  const big = (id, v, label, extra) => '<button data-act="open" data-p="metric" data-id="' + id + '" style="text-align:left;display:flex;flex-direction:column;gap:6px"><span class="small mut">' + label + '</span><span class="mid">' + (v != null ? esc(fmt(v)) : '–') + (id === 'kcal' && v != null ? '<small>kcal</small>' : '') + '</span>' + extra + '</button>';
  const sf = st != null ? clamp(st / 10000, 0, 1) : 0;
  let h = '<div class="ph"><h2>Activité' + (isT ? ' du jour' : '') + '</h2><span class="small dim">' + (isT ? 'en cours' : esc(dShort(s))) + '</span></div>';
  h += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px">';
  h += big('steps', st, 'Pas', '<div class="meter" style="--c:var(--c-steps);--w:' + (sf * 100).toFixed(1) + '%"><i></i></div><span class="xs dim">' + (st != null ? Math.round(sf * 100) + ' % de 10 000' : 'pas encore synchronisé') + '</span>');
  h += big('kcal', kc, 'Calories brûlées', '<div class="meter" style="--c:var(--c-kcal);--w:' + (kc && ak ? clamp(ak / kc, 0, 1) * 100 : 0).toFixed(1) + '%"><i></i></div><span class="xs dim">' + (ak != null ? 'dont ' + fmt(ak) + ' par le mouvement' : 'dépense totale du jour') + '</span>');
  h += '</div><div class="kv" style="margin-top:14px;border-top:1px solid var(--line)">';
  h += '<button data-act="open" data-p="metric" data-id="azm"><small>Minutes en zone</small><b>' + (az != null ? fmt(az) : '–') + '<em>/ 22</em></b></button>';
  h += '<button data-act="open" data-p="metric" data-id="distance"><small>Distance</small><b>' + (km != null ? fmt(km, 1) : '–') + '<em>km</em></b></button>';
  const it = intake(s); if (it && kc != null && s < today()) h += '<button data-act="open" data-p="metric" data-id="deficit" style="grid-column:1/-1;border-left:0;padding-left:2px"><small>Déficit estimé</small><b>' + fmt(kc - it.kcal) + '<em>kcal, soit ' + fmt(((kc - it.kcal) / 7700) * 1000) + ' g de gras</em></b></button>';
  return pane(h + '</div>', '', 3);
}

function weightTile(s) {
  const w = weights(), last = w.filter((x) => x.d <= s).pop(), st = startW();
  const dl = last && st && last.d !== st.d ? sgn(last.v - st.v, 1) + ' kg depuis le ' + dShort(st.d) : last ? dShort(last.d) : 'pas encore de pesée';
  return '<button class="tile" data-act="open" data-p="metric" data-id="weight" style="--c:var(--c-body)"><span class="lb"><i></i>Poids</span><span class="val">' + (last ? esc(fmt(last.v, 1)) + '<small>kg</small>' : '–') + '</span><span class="dl">' + esc(dl) + '</span>' + chart({ type: 'spark', pts: w.map((x) => [x.d, x.v]), color: 'var(--c-body)' }, 's') + '</button>';
}
function weighCard(s) {
  const prev = weights().filter((x) => x.d < s).pop();
  return pane('<div class="ph"><h2>Pesée du matin</h2><span class="small dim">à jeun, après les toilettes</span></div><div class="stepper"><button data-act="wstep" data-n="-0.1" aria-label="Moins 100 g">−</button><input id="wq" inputmode="decimal" value="' + (prev ? esc(fmt(prev.v, 1)) : '') + '" aria-label="Poids en kg"><button data-act="wstep" data-n="0.1" aria-label="Plus 100 g">+</button></div><button class="btn pri wide" data-act="wsave">Enregistrer</button>' + (prev ? '<p class="xs dim" style="margin-top:8px">Dernière pesée : ' + esc(fmt(prev.v, 1)) + ' kg le ' + esc(dShort(prev.d)) + '</p>' : ''), '', 5);
}
ACT.weigh = () => sheetWeight();
ACT.wstep = (b) => { const i = $('#wq'), cur = pnum(i.value), base = isFinite(cur) ? cur : (weights().pop() || { v: 115 }).v; i.value = fmt(Math.round((base + Number(b.dataset.n)) * 10) / 10, 1); };
ACT.wsave = () => {
  const v = pnum($('#wq').value), s = S.view; if (!(v > 30 && v < 300)) return toast('Poids invalide');
  saveDay(s, (d) => { d.body = { ...(d.body || {}), weight: Math.round(v * 10) / 10, comment: null, at: new Date().toISOString() }; d.checks = { ...(d.checks || {}), weigh: true }; });
  closeSheet(); toast('Pesée enregistrée'); weightComment(s);
};

function planningCard(s, line, isT) {
  const n = isT ? nowMin() : -1, d = day(s), earned = moneyOf(d);
  let h = '<div class="ph"><h2>Planning</h2><button class="more" data-act="addtasks">' + IC.plus + 'Tâches</button></div><div class="tl">';
  for (const e of line.entries) {
    const c = CATC[e.cat] || 'var(--ink)', done = entryDone(s, e), cur = isT && e.t <= n && n < endOf(e), late = isT && !done && endOf(e) <= n && e.kind !== 'money' && e.kind !== 'marker';
    if (e.kind === 'marker') { h += '<div class="ev mk" style="--c:' + c + '"><span class="tm">' + hm(e.t) + '</span><span class="rl"><i></i></span><div class="bd"><span class="tt">' + esc(e.title) + '</span></div><span></span></div>'; continue; }
    if (e.kind === 'money') {
      const p = cur ? clamp((n - e.t) / e.dur, 0, 1) : 0, past = isT && endOf(e) <= n, hgt = Math.round(clamp(54 + (e.dur / 60) * 18, 64, 150));
      h += '<div class="ev" style="--c:' + c + '"><span class="tm">' + hm(e.t) + '</span><span class="rl"><i></i></span><button class="blk" data-act="blk" data-id="' + e.id + '" style="min-height:' + hgt + 'px;' + (past ? 'opacity:.55;' : '') + '--p:' + (p * 100).toFixed(1) + '%">' + (cur ? '<span class="fill"></span><span class="nowl"></span>' : '') + '<span class="bt"><b>' + esc(e.title) + '</b><span>' + esc(dur(e.dur)) + '</span></span><span class="bs num">jusqu’à ' + hm(endOf(e)) + '</span>' + (e.notes.length ? '<span class="bs">' + esc(e.notes.join('. ')) + '</span>' : '') + (cur ? '<span class="bs" style="color:var(--ink)">' + esc(fmt(earned)) + ' € gagnés aujourd’hui</span>' : '') + '</button><span></span></div>';
      continue;
    }
    const ck = e.kind === 'task' ? '<button class="ck' + (done ? ' on' : '') + '" data-act="tdone" data-id="' + esc(e.id) + '" aria-label="Fait">' + IC.check + '</button>' : e.kind === 'prayer' ? '<button class="ck' + (done ? ' on' : '') + '" data-act="prayer2" data-k="' + e.prayer + '" aria-label="Fait">' + IC.check + '</button>' : '<button class="ck' + (done ? ' on' : '') + '" data-act="chk" data-id="' + esc(e.id) + '" aria-label="Fait">' + IC.check + '</button>';
    h += '<div class="ev' + (done ? ' done' : '') + (cur ? ' cur' : '') + (late ? ' late' : '') + (e.kind === 'task' ? ' task' : '') + '" style="--c:' + c + '"><span class="tm">' + hm(e.t) + '</span><span class="rl"><i></i></span><button class="bd" data-act="item" data-id="' + esc(e.id) + '"><span class="tt">' + esc(e.title) + '</span>' + (shortDesc(e) ? '<span class="ds">' + esc(shortDesc(e)) + '</span>' : '') + '</button>' + ck + '</div>';
  }
  h += '</div>';
  if (line.over.length) h += '<p class="over">' + line.over.length + ' tâche' + (line.over.length > 1 ? 's ne rentrent' : ' ne rentre') + ' plus aujourd’hui : ' + esc(line.over.map((t) => t.title).join(', ')) + '. Elle' + (line.over.length > 1 ? 's passeront' : ' passera') + ' demain.</p>';
  const doneT = Object.values(S.tasks).filter((t) => t && t.status === 'done' && t.doneDate === s);
  if (doneT.length) h += '<p class="small dim" style="margin-top:10px">Faites aujourd’hui : ' + esc(doneT.map((t) => t.title).join(', ')) + '</p>';
  return pane(h, '', 6);
}
ACT.chk = (b) => {
  const s = S.view, id = b.dataset.id, on = !((day(s).checks || {})[id]);
  $$('[data-act="chk"][data-id="' + id + '"]').forEach((x) => { x.classList.toggle('on', on); const ev = x.closest('.ev'); if (ev) ev.classList.toggle('done', on); });
  pop(b); saveDay(s, (d) => { d.checks = d.checks || {}; d.checks[id] = on; }, { silent: true }); closeSheet(); setTimeout(render, 650);
};
ACT.prayer2 = (b) => { const k = b.dataset.k, s = S.view, on = !prayedMap(s)[k]; b.classList.toggle('on', on); pop(b); saveDay(s, (d) => { d.faith = d.faith || {}; d.faith[k] = on; d.checks = d.checks || {}; d.checks[k] = on; }, { silent: true }); closeSheet(); setTimeout(render, 650); };

// ---------- détails d'un élément du planning ----------
ACT.item = (b) => {
  const s = S.view, e = dayLine(s).entries.find((x) => x.id === b.dataset.id); if (!e) return;
  if (e.kind === 'task') return sheetTask(e.id);
  if (e.shop) return ACT.shop();
  if (e.recipe && RECIPES[e.recipe]) return openPage({ p: 'recipe', id: e.recipe });
  if (e.gym) { S.sel.sport = 'salle'; return go('sport'); }
  if (e.cardio) return openPage(e.test ? { p: 'test', d: s } : { p: 'eve', d: s });
  if (e.recap) return reportOpen(s);
  if (e.weigh) return sheetWeight();
  if (e.check) return sheetWeight(true);
  const done = entryDone(s, e), c = CATC[e.cat];
  let h = '<h2>' + esc(e.title) + '</h2><p class="small mut num">' + hm(e.t) + (e.dur ? ' → ' + hm(endOf(e)) + ', ' + esc(dur(e.dur)) : '') + '</p>';
  if (e.kind === 'prayer') {
    const pi = PRAYER_INFO[e.prayer];
    h += '<p class="prose" style="margin-top:14px">' + esc(pi ? pi.note : '') + '</p><div class="quote" style="margin-top:14px">' + esc(PRAYER_WHY) + '</div>';
    h += '<div class="btns"><button class="btn ' + (done ? '' : 'pri') + '" data-act="prayer2" data-k="' + e.prayer + '">' + (done ? 'Faite' : IC.check + 'Prière faite') + '</button><button class="btn" data-act="tab" data-tab="foi">Les sunnas</button></div>';
    return openSheet(h);
  }
  const det = Array.isArray(e.detail) ? e.detail : e.detail ? [e.detail] : [];
  if (det.length) h += '<h3>Au programme</h3>' + ulist(det, c);
  if (e.meal && MEAL[e.meal]) h += '<p class="small mut" style="margin-top:12px">Environ ' + fmt(MEAL[e.meal].kcal) + ' kcal et ' + MEAL[e.meal].prot + ' g de protéines.</p>';
  if (e.preps) h += '<div class="rows" style="margin-top:8px">' + e.preps.map((k) => '<button class="row" data-act="recipe" data-id="' + k + '"><span class="mealpic">' + plateSvg(RECIPES[k].plate) + '</span><span class="tx"><span class="tt">' + esc(RECIPES[k].n) + '</span><span class="ds">' + esc(RECIPES[k].time) + '</span></span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>').join('') + '</div>';
  if (e.sunnah && SUNNAH[e.sunnah]) { const sn = SUNNAH[e.sunnah]; h += '<h3>Pourquoi</h3><p class="prose">' + esc(sn.benefit) + '</p><div class="btns" style="margin-top:10px"><button class="btn" data-act="sunnah" data-k="' + e.sunnah + '">' + IC.book + 'Les preuves</button></div>'; }
  let btns = '<button class="btn ' + (done ? '' : 'pri') + '" data-act="chk" data-id="' + esc(e.id) + '">' + (done ? 'Fait' : IC.check + 'Marquer fait') + '</button>';
  if (e.gym) btns = '<button class="btn pri" data-act="gymopen">Ouvrir la séance</button>' + btns.replace(' pri', '');

  openSheet(h + '<div class="btns">' + btns + '</div>');
};
ACT.blk = (b) => {
  const s = S.view, e = dayLine(s).entries.find((x) => x.id === b.dataset.id) || nowEntry(dayLine(s)).cur; if (!e) return;
  const earned = moneyOf(day(s));
  const mg = moneyGoal(s);
  openSheet('<h2>Bloc ' + esc(e.title) + '</h2><p class="small mut num">' + hm(e.t) + ' → ' + hm(endOf(e)) + ', ' + esc(dur(e.dur)) + '</p><p class="prose" style="margin-top:12px">Tant qu’aucune tâche n’occupe ce créneau, il sert à gagner ton objectif du jour : ' + mg.goal + ' €' + (mg.debt ? ' (100 € et ta dette de ' + fmt(mg.debt) + ' € répartie sur 7 jours)' : '') + '. Ajoute une tâche et elle prendra sa place.</p>' + (e.notes && e.notes.length ? ulist(e.notes, 'var(--c-money)') : '') + '<div class="kv" style="margin-top:14px"><div><small>Gagné aujourd’hui</small><b>' + fmt(earned) + '<em>€</em></b></div><div><small>Reste pour ' + mg.goal + ' €</small><b>' + fmt(Math.max(0, mg.goal - earned)) + '<em>€</em></b></div></div>' + moneyForm());
};

// ---------- tâches ----------
ACT.addtasks = () => sheetTasks();
function sheetTasks() {
  openSheet('<h2>Ajouter des tâches</h2><p class="small mut">Une par ligne. Elles sont placées au plus tôt dans ta journée ; le reste du temps libre reste en blocs +100 €. Une tâche non faite passe au lendemain.</p><div class="f"><textarea id="tt" placeholder="Courses&#10;Appeler le client FedEx&#10;Devoir du master RH" aria-label="Tâches, une par ligne"></textarea></div><p class="small mut">Durée de chaque tâche</p><div class="chips" style="margin-top:8px">' + [15, 30, 45, 60, 90, 120].map((v) => '<button class="chip' + (S.sel.dur === v ? ' on' : '') + '" data-act="dchip" data-v="' + v + '">' + dur(v) + '</button>').join('') + '</div><div class="f"><label for="tdl">Échéance (facultatif)</label><input id="tdl" type="date"></div><button class="btn pri wide" data-act="tadd">Placer au plus tôt</button>');
  setTimeout(() => { const t = $('#tt'); if (t) t.focus({ preventScroll: true }); }, 420);
}
ACT.dchip = (b) => { S.sel.dur = Number(b.dataset.v); $$('[data-act=dchip]').forEach((x) => x.classList.toggle('on', x === b)); };
ACT.tadd = () => {
  const lines = $('#tt').value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 30); if (!lines.length) return toast('Écris au moins une tâche');
  const dl = $('#tdl').value || null, base = Date.now(), dt = S.view < today() ? today() : S.view;
  lines.forEach((title, i) => saveTask({ id: uid(), title: title.slice(0, 140), dur: S.sel.dur, deadline: dl, date: dt, status: 'todo', postponed: 0, createdAt: base + i }, true));
  closeSheet(); render(); toast(lines.length + (lines.length > 1 ? ' tâches placées' : ' tâche placée'));
};
function sheetTask(id) {
  const t = S.tasks[id]; if (!t) return;
  const meta = [dur(t.dur || 30)]; if (t.postponed) meta.push('reportée ' + t.postponed + ' fois'); if (t.deadline) meta.push('échéance le ' + dShort(t.deadline));
  openSheet('<h2>' + esc(t.title) + '</h2><p class="small mut">' + esc(cap(meta.join(', '))) + '</p>' + (t.postponed >= 3 ? '<div class="pane tight" style="margin-top:12px"><p class="small"><b class="warn">Reportée ' + t.postponed + ' fois.</b> Fais-la maintenant, découpe-la en plus petit, ou supprime-la.</p></div>' : '') + '<div class="btns"><button class="btn pri" data-act="tdone" data-id="' + esc(id) + '">' + IC.check + 'Fait</button><button class="btn" data-act="tmove" data-id="' + esc(id) + '">Demain</button><button class="btn red" data-act="tdel" data-id="' + esc(id) + '">Supprimer</button></div>');
}
ACT.topen = (b) => sheetTask(b.dataset.id);
ACT.tdone = (b) => { const t = S.tasks[b.dataset.id]; if (!t) return; const on = t.status !== 'done'; b.classList.toggle('on', on); pop(b); closeSheet(); saveTask(on ? { ...t, status: 'done', doneDate: S.view } : { ...t, status: 'todo', doneDate: null }, true); setTimeout(render, 650); };
ACT.tmove = (b) => { const t = S.tasks[b.dataset.id]; if (t) { saveTask({ ...t, date: addD(S.view, 1), postponed: (t.postponed || 0) + 1 }); closeSheet(); toast('Reportée à demain'); } };
ACT.tdel = (b) => { delTask(b.dataset.id); closeSheet(); };

// ---------- argent ----------
function moneyCard(s) {
  const d = day(s), m = d.money || [], tot = moneyOf(d);
  let h = '<div class="ph"><h2>Argent du jour</h2>' + moreBtn('Le mois', 'data-act="open" data-p="money"') + '</div>';
  const mg = moneyGoal(s);
  h += '<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px"><div class="big" style="color:var(--c-money)">' + fmt(tot) + '<small>€ sur ' + mg.goal + '</small></div>' + (tot >= mg.goal ? '<span class="tag" style="--c:var(--good)"><i></i>objectif atteint</span>' : '') + '</div>';
  h += '<div class="meter" style="--c:var(--c-money);--w:' + clamp((tot / mg.goal) * 100, 0, 100) + '%;margin-top:12px"><i></i></div>';
  if (mg.debt) h += '<p class="small" style="margin-top:10px;line-height:1.5"><b class="warn">Dette : ' + fmt(mg.debt) + ' €.</b> <span class="mut">Les jours à moins de 100 € ne sont pas oubliés : la dette est répartie sur les 7 jours suivants, soit +' + (mg.goal - 100) + ' € par jour.</span></p>';
  if (m.length) h += '<div class="rows" style="margin-top:10px">' + m.map((x, i) => '<div class="row"><span class="tx"><span class="tt">' + esc(x.src || 'Autre') + '</span>' + (x.note ? '<span class="ds">' + esc(x.note) + '</span>' : '') + '</span><span class="rv">+' + esc(fmt(x.amt, x.amt % 1 ? 2 : 0)) + ' €</span><button class="ibtn plain" data-act="mdel" data-i="' + i + '" aria-label="Supprimer">' + IC.x + '</button></div>').join('') + '</div>';
  h += '<div class="btns"><button class="btn gold" data-act="money">' + IC.plus + 'Ajouter un gain</button></div>';
  return pane(h, '', 7);
}
const moneyForm = () => '<h3>Ajouter un gain</h3><div class="stepper" style="grid-template-columns:minmax(0,1fr)"><input id="ma" inputmode="decimal" placeholder="0" aria-label="Montant en euros"></div><div class="chips">' + [10, 20, 50, 100].map((v) => '<button class="chip" data-act="mchip" data-v="' + v + '">+' + v + ' €</button>').join('') + '</div><h3>Source</h3><div class="chips">' + SRC.map((x) => '<button class="chip' + (S.sel.src === x ? ' on' : '') + '" data-act="msrc" data-v="' + esc(x) + '">' + esc(x) + '</button>').join('') + '</div><div class="f"><input id="mn" placeholder="Note (facultatif)" aria-label="Note"></div><button class="btn gold wide" data-act="madd">Ajouter</button>';
ACT.money = () => openSheet('<h2>Ajouter un gain</h2><p class="small mut">' + esc(fmt(moneyOf(day(S.view)))) + ' € gagnés ' + (S.view === today() ? 'aujourd’hui' : 'le ' + dShort(S.view)) + '.</p>' + moneyForm().replace('<h3>Ajouter un gain</h3>', ''));
ACT.mchip = (b) => { const i = $('#ma'); i.value = fmt(Math.round(((pnum(i.value) || 0) + Number(b.dataset.v)) * 100) / 100, 0); };
ACT.msrc = (b) => { S.sel.src = b.dataset.v; $$('[data-act=msrc]').forEach((x) => x.classList.toggle('on', x === b)); };
ACT.madd = () => { const v = pnum($('#ma').value); if (!(v > 0 && v < 100000)) return toast('Montant invalide'); saveDay(S.view, (d) => { d.money = [...(d.money || []), { amt: Math.round(v * 100) / 100, src: S.sel.src, note: String($('#mn').value || '').slice(0, 120), t: Date.now() }]; }); closeSheet(); toast('+' + fmt(v, v % 1 ? 2 : 0) + ' € ajoutés'); };
ACT.mdel = (b) => { const i = Number(b.dataset.i); saveDay(S.view, (d) => { d.money = (d.money || []).filter((_, j) => j !== i); }); };

// ---------- pesée et mesures ----------
function sheetWeight(withChecks, date) {
  const s = (S.sheetDate = date || S.view), d = day(s), b = d.body || {}, c = d.checkpoint || {}, isC = withChecks || P.checks.includes(s);
  const rows = [['pushups', 'Pompes', ''], ['pullups', 'Tractions', ''], ['squat5', 'Squat 5 répétitions', 'kg'], ['jump', 'Saut', 'cm'], ['row500', 'Rameur 500 m', 's']];
  openSheet('<h2>Mesures du ' + esc(dShort(s)) + '</h2><div class="kv" style="margin-top:10px;gap:10px 14px"><div class="f" style="margin:0"><label for="bw">Poids (kg)</label><input id="bw" inputmode="decimal" value="' + esc(b.weight != null ? fmt(b.weight, 1) : '') + '"></div><div class="f" style="margin:0"><label for="bt">Tour de taille (cm)</label><input id="bt" inputmode="decimal" value="' + esc(b.waist != null ? fmt(b.waist, 1) : '') + '"></div></div>' + (isC ? '<h3>Point de contrôle</h3><p class="small mut">' + esc(CHECKS_INFO) + '</p><div class="kv" style="margin-top:6px">' + rows.map(([k, l, u]) => '<div class="f" style="margin:0"><label>' + esc(l) + (u ? ' (' + u + ')' : '') + '</label><input inputmode="decimal" data-cp="' + k + '" value="' + esc(c[k] != null ? String(c[k]).replace('.', ',') : '') + '"></div>').join('') + '</div>' : '') + '<div class="btns"><button class="btn pri" data-act="bsave">Enregistrer</button></div>');
}
ACT.wedit = () => sheetWeight();
ACT.bsave = () => {
  const s = S.sheetDate || S.view, rd = (id) => pnum(($(id) || {}).value), w = rd('#bw'), t = rd('#bt'), cp = {};
  $$('[data-cp]').forEach((i) => { const v = pnum(i.value); if (isFinite(v)) cp[i.dataset.cp] = v; });
  const old = day(s).body && day(s).body.weight, nw = w > 30 && w < 300 ? Math.round(w * 10) / 10 : null;
  saveDay(s, (d) => { d.body = { ...(d.body || {}) }; if (nw) { d.body.weight = nw; d.checks = { ...(d.checks || {}), weigh: true }; if (nw !== old) { d.body.comment = null; d.body.at = new Date().toISOString(); } } if (t > 40 && t < 250) d.body.waist = t; if (Object.keys(cp).length) { d.checkpoint = { ...(d.checkpoint || {}), ...cp }; d.checks = { ...(d.checks || {}), check: true }; } });
  closeSheet(); toast('Mesures enregistrées'); if (nw && nw !== old) weightComment(s);
};
