// Onglet Sport, segment « Salle » : la séance complète du matin, chaque exercice
// avec son schéma, la charge du jour calculée, le journal des séries et le repos.

function gymMode(s) {
  const dt = dayType(s);
  if (dt.k === 'water' || (dt.k === 'refeed' && dt.n <= 3) || (dt.k === 'refeedS' && dt.n === 1)) return 'fast';
  if (s >= '2026-12-23' && dt.k !== 'refeed' && dt.k !== 'refeedS') return 'max';
  return 'build';
}
// Les séances s'enchaînent dans un ordre fixe : une séance non faite n'est pas sautée,
// elle passe au lendemain et tout le calendrier recule d'un jour.
const CYCLE = ['pushA', 'pullA', 'legsA', 'pushB', 'pullB', 'legsB', 'mob'];
const gymDone = (d) => { const x = S.days[d]; return !!(x && ((x.checks && x.checks.gym) || (x.gym && Object.values(x.gym).some((a) => Array.isArray(a) && a.some(validSet))))); };
function gymSeq(s) {
  return cached('gseq:' + s + ':' + today(), () => {
    const t = today(); let k = CYCLE.indexOf(WEEK[dow(P.gymStart)]), carried = null; const missed = [];
    for (let d = P.gymStart; d < s; d = addD(d, 1)) { if (d >= t || gymDone(d)) { k++; carried = null; } else { missed.push(d); carried = carried || d; } }
    return { key: CYCLE[((k % CYCLE.length) + CYCLE.length) % CYCLE.length], missed, carried };
  });
}
/** La séance d'un jour, adaptée au mode de la phase. */
function sessionFor(s) {
  if (s < P.gymStart) return null;
  const key = gymSeq(s).key, base = SESSIONS[key]; if (!base) return null;
  const mode = gymMode(s);
  const items = base.items.map((it) => {
    const x = { ...it };
    if (mode === 'fast') {
      if (it.ex === 'boxJump' || it.ex === 'broadJump') { x.ex = 'swing'; x.r = '8'; x.swap = 'Pas de sauts pendant le jeûne : swing à la place.'; }
      if (it.main) { x.s = 4; x.pct = 0.85; }
      else if (!it.w && !it.k && it.s > 2) x.s = it.s - 1;
      if (it.rest) x.rest = it.rest + 30;
    }
    return x;
  });
  return { key, ...base, items, mode };
}
const repsRange = (r) => { const m = /^(\d+)(?:-(\d+))?$/.exec(String(r)); return m ? [Number(m[1]), Number(m[2] || m[1])] : null; };
const validSet = (x) => Array.isArray(x) && Number(x[0]) >= 0 && Number(x[1]) > 0;
const e1 = (kg, reps) => { kg = Number(kg); reps = Number(reps); return kg > 0 && reps > 0 ? kg * (1 + reps / 30) : 0; };
function exHistory(id) {
  const out = [];
  for (const d of Object.values(S.days).filter((x) => x && x.date && x.gym && x.gym[id]).sort((a, b) => a.date.localeCompare(b.date))) {
    const sets = (d.gym[id] || []).filter(validSet); if (!sets.length) continue;
    out.push({ d: d.date, sets, mode: d.gymMode || 'build', top: Math.max(...sets.map((x) => Number(x[0]))), e1: Math.round(Math.max(...sets.map((x) => e1(x[0], x[1]))) * 10) / 10, best: Math.max(...sets.map((x) => Number(x[1]))) });
  }
  return out;
}
/** Charge du jour : progression automatique d'une séance à l'autre. */
function loadFor(it, s, mode) {
  const E = EX[it.ex]; if (!E || E.u !== 'kg' || it.w) return null;
  if (it.k) return { kg: null, why: 'Charge très légère : 20 à 30 % de ton maximum.' };
  const rr = repsRange(it.r), hist = exHistory(it.ex).filter((x) => x.d < s);
  if (!hist.length) {
    const st = START[it.ex], top = rr ? rr[1] : 8, inc0 = E.inc || 2.5;
    if (!st) return { kg: null, why: 'Première fois : monte par paliers jusqu’à une charge que tu pourrais soulever ' + (top + 2) + ' fois, puis fais toutes tes séries avec. Note-la : la prochaine fois, l’app te donnera la charge.' };
    const cap = Math.round((st[0] + st[1]) / 2 / inc0) * inc0, mach = /pile|disques/.test(st[2] || '');
    return { kg: st[0], unit: st[2], why: 'Première séance : commence à ' + fmt(st[0], st[0] % 1 ? 1 : 0) + ' kg (' + st[2] + '). Pour un débutant de ton gabarit, le départ se situe entre ' + fmt(st[0], st[0] % 1 ? 1 : 0) + ' et ' + fmt(st[1], st[1] % 1 ? 1 : 0) + ' kg. Si la première série est facile (tu en ferais ' + (top + 3) + ' ou plus), ajoute ' + fmt(inc0, inc0 % 1 ? 1 : 0) + ' kg à la suivante' + (mode === 'fast' ? ', sans dépasser ' + fmt(cap, cap % 1 ? 1 : 0) + ' kg aujourd’hui : tu es à jeun.' : '.') + (mach ? ' Les machines varient d’une salle à l’autre : ajuste au ressenti.' : '') + ' Note tes séries : la prochaine fois, l’app calcule ta charge.' };
  }
  const ref = (mode === 'fast' ? null : hist.filter((x) => x.mode !== 'fast').pop()) || hist[hist.length - 1];
  const inc = E.inc || 2.5, round = (v) => Math.round(v / inc) * inc;
  const work = ref.sets.filter((x) => Number(x[0]) === ref.top);
  const hitAll = rr && ref.sets.length >= Math.min(it.s, 3) && work.every((x) => x[1] >= rr[1]);
  const missed = rr && work.some((x) => x[1] < rr[0]);
  if (mode === 'fast') return { kg: round(ref.top * 0.85), why: '85 % de ta dernière charge (' + fmt(ref.top, 1) + ' kg) : mode jeûne, aucune série à l’échec.' };
  if (hitAll) return { kg: ref.top + inc, why: 'Toutes les répétitions réussies à ' + fmt(ref.top, 1) + ' kg le ' + dShort(ref.d) + ' : +' + fmt(inc, 1) + ' kg.' };
  if (missed) return { kg: ref.top, why: 'Répétitions manquées à ' + fmt(ref.top, 1) + ' kg : même charge, termine toutes les répétitions avant de monter.' };
  return { kg: ref.top, why: 'Même charge qu’au ' + dShort(ref.d) + ' : vise le haut de la fourchette.' };
}
const restTxt = (sec) => (sec >= 60 ? (sec % 60 ? Math.floor(sec / 60) + ' min ' + pad(sec % 60) : sec / 60 + ' min') : sec + ' s');
const presc = (it) => (it.w ? it.r + (it.note ? ', ' + it.note : '') : it.s + ' × ' + it.r + (it.note ? ' ' + it.note : '')) + (it.rest ? ', repos ' + restTxt(it.rest) : '');

S.gd = {}; S.extra = {};
function gymView() {
  const s = S.view, se = sessionFor(s), cur = day(s).gym || {}, D = S.gd[s] || {};
  let h = '';
  if (!se) {
    h += pane(ph('Pas encore de séance') + '<p class="small mut">La salle commence le ' + esc(dLong(P.gymStart)) + '. Chaque matin, une séance complète t’attend ici.</p>', '', 2);
  } else {
    const M = MODES[se.mode], nEx = se.items.filter((i) => !i.w).length;
    const mob = se.key === 'mob';
    let top = '<div class="ph"><h2>' + esc(se.n) + '</h2><span class="tag" style="--c:' + (se.mode === 'fast' ? 'var(--c-fast)' : mob ? 'var(--c-hrv)' : se.mode === 'max' ? 'var(--bad)' : 'var(--c-sport)') + '"><i></i>' + esc(mob && se.mode !== 'fast' ? 'Récupération' : M.n) + '</span></div>';
    top += '<p class="lead" style="color:var(--ink)">' + esc(se.focus) + '</p><p class="small mut" style="margin-top:4px">' + nEx + ' exercices, environ ' + se.min + ' minutes, ' + (s === today() ? 'ce matin' : esc(dMed(s))) + '</p>';
    top += '<p class="small" style="margin-top:10px;line-height:1.55">' + esc(mob ? 'Récupération active : amplitude, respiration, gainage. Aucune série à l’échec, aucune série sautée : c’est cette séance qui te permet d’enchaîner les six autres jours.' : M.txt) + '</p>';
    const gs = gymSeq(s);
    if (gs.carried) top += '<div class="warnbox"><b>Séance non faite le ' + esc(dShort(gs.carried)) + '</b><p class="small" style="line-height:1.5">Elle n’est pas sautée : elle passe ' + (s === today() ? 'aujourd’hui' : 'ce jour-là') + ' et tout le calendrier recule d’un jour. ' + (gs.missed.length > 1 ? gs.missed.length + ' séances non faites depuis le début.' : '') + '</p></div>';
    if (M.before) top += '<div class="warnbox"><b>Avant de commencer</b>' + ulist(M.before, 'var(--warn)') + '</div>';
    h += pane(top, '', 2);
    let num = 0;
    se.items.forEach((it, idx) => {
      const E = EX[it.ex]; if (!E) return;
      if (!it.w) num++;
      const ld = loadFor(it, s, se.mode), base = cur[it.ex] || [], dr = D[it.ex] || [];
      const n = it.w ? 0 : Math.max(it.s, base.length, dr.length) + (S.extra[it.ex] || 0);
      let b = '<button class="exrow" data-act="open" data-p="ex" data-id="' + it.ex + '" data-d="' + s + '"><span class="exfig">' + figSvg(E.fig, { still: true }) + '</span><span class="tx">' + (it.w ? '<span class="no w">Échauffement</span>' : '<span class="no">' + num + '</span>') + '<span class="tt">' + esc(E.n) + (it.k ? ' <span class="tag" style="--c:var(--c-hrv)"><i></i>KAATSU</span>' : '') + '</span><span class="ds">' + esc(presc(it)) + '</span>' + (ld && ld.kg ? '<span class="ld">Charge du jour : <b>' + esc(fmt(ld.kg, ld.kg % 1 ? 1 : 0)) + ' kg</b>' + (ld.unit ? ' ' + esc(ld.unit) : '') + '</span>' : '') + (it.swap ? '<span class="ds warn">' + esc(it.swap) + '</span>' : '') + '</span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>';
      if (n) {
        const kgIn = E.u === 'kg', lab = E.u === 'time' ? 'secondes' : 'rép.';
        for (let i = 0; i < n; i++) {
          const v = (f) => { const x = dr[i] && dr[i][f] != null ? dr[i][f] : base[i] && base[i][f] != null && (f === 1 || kgIn) ? String(base[i][f]).replace('.', ',') : ''; return esc(x); };
          b += '<div class="setrow"><span class="sn">' + (i + 1) + '</span>' + (kgIn ? '<input inputmode="decimal" placeholder="' + esc(ld && ld.kg ? fmt(ld.kg, ld.kg % 1 ? 1 : 0) : 'kg') + '" aria-label="' + esc(E.n) + ', série ' + (i + 1) + ', charge en kg" data-ex="' + it.ex + '" data-i="' + i + '" data-f="0" value="' + v(0) + '"><span class="dim">×</span>' : '') + '<input inputmode="numeric" placeholder="' + esc(lab) + '" aria-label="' + esc(E.n) + ', série ' + (i + 1) + ', ' + lab + '" data-ex="' + it.ex + '" data-i="' + i + '" data-f="1" value="' + v(1) + '"' + (kgIn ? '' : ' style="grid-column:span 3"') + '>' + (it.rest ? '<button class="ibtn plain rbtn" data-act="rest" data-s="' + it.rest + '" aria-label="Lancer le repos de ' + esc(restTxt(it.rest)) + '">' + IC.timer + clock(it.rest) + '</button>' : '<span></span>') + '</div>';
        }
        b += '<button class="lnk" data-act="addset" data-ex="' + it.ex + '">' + IC.plus + 'Une série</button>';
      }
      h += '<section class="pane rise exblock" style="--i:' + (3 + idx) + '">' + b + '</section>';
    });
    h += '<div class="btns"><button class="btn pri wide" data-act="gsave">' + IC.check + 'Enregistrer la séance</button></div>';
  }
  // la semaine
  const ws = Array.from({ length: 7 }, (_, i) => addD(s, i - ((dow(s) + 6) % 7)));
  h += pane(ph('Ta semaine') + '<div class="rows">' + ws.map((d) => { const x = sessionFor(d); const done = !!(day(d).checks || {}).gym; return '<button class="row" data-act="gymday" data-d="' + d + '"><span class="ic" style="--c:' + (done ? 'var(--good)' : 'var(--c-sport)') + '">' + (done ? IC.check : '<span style="font-weight:600;font-size:12px">' + J1[dow(d)] + '</span>') + '</span><span class="tx"><span class="tt">' + esc(x ? x.n : '–') + (d === today() ? ' <span class="tag" style="--c:var(--c-sport)"><i></i>aujourd’hui</span>' : '') + '</span><span class="ds">' + esc(x ? x.focus + ', ' + MODES[x.mode].n.toLowerCase() : 'Avant le début de la salle') + '</span></span></button>'; }).join('') + '</div>', '', 20);
  // progression
  const MAINS = ['bench', 'hexDl', 'squat', 'ohp', 'row', 'hipThrust'];
  let pr = ph('Ta force') + '<p class="small mut" style="margin-bottom:6px">Ton maximum estimé sur une répétition, calculé à partir de ta meilleure série : charge × (1 + répétitions ÷ 30).</p>';
  for (const id of MAINS) { const hs = exHistory(id); pr += '<button class="row" data-act="open" data-p="ex" data-id="' + id + '"><span class="tx"><span class="tt">' + esc(EX[id].n) + '</span><span class="ds">' + (hs.length ? hs.length + ' séance' + (hs.length > 1 ? 's' : '') : 'pas encore de série') + '</span></span><span class="sp">' + (hs.length >= 2 ? chart({ type: 'spark', pts: hs.map((x) => [x.d, x.e1]), color: 'var(--c-sport)' }, 's') : '') + '</span><span class="rv">' + (hs.length ? fmt(lastOf(hs).e1, 1) + ' kg' : '–') + '</span></button>'; }
  h += pane(pr, '', 21);
  return h;
}
ACT.gymday = (b) => { S.view = b.dataset.d; renderTab(true); scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); };

// ---------- page d'un exercice ----------
PAGES.ex = (p) => {
  const E = EX[p.id]; if (!E) return { title: 'Exercice', body: '' };
  const s = p.d || S.view, se = sessionFor(s), it = se && se.items.find((x) => x.ex === p.id), ld = it ? loadFor(it, s, se.mode) : null;
  let h = '<div class="pgh"><h1>' + esc(E.n) + '</h1><div class="sub">' + esc(E.eq) + '</div></div>';
  h += '<div class="figbig">' + figSvg(E.fig) + '</div>';
  h += '<div class="chips" style="margin:2px 2px 6px">' + E.m.map((m) => '<span class="chip" style="--c:var(--c-sport)"><i></i>' + esc(m) + '</span>').join('') + '</div>';
  if (it) {
    let t = ph('Aujourd’hui', '<span class="small dim">' + esc(MODES[se.mode].n) + '</span>') + '<div class="kv"><div><small>Séries × répétitions</small><b style="font-size:19px;white-space:normal">' + esc(it.w ? it.r : it.s + ' × ' + it.r) + '</b>' + (it.note ? '<span class="ctx">' + esc(it.note) + '</span>' : '') + '</div><div><small>Repos</small><b>' + (it.rest ? esc(restTxt(it.rest)) : '–') + '</b></div></div>';
    if (ld) t += '<div class="ai" style="margin-top:12px"><div class="h">' + IC.spark + (ld.kg ? 'Charge du jour : ' + fmt(ld.kg, ld.kg % 1 ? 1 : 0) + ' kg' : 'Ta charge') + '</div><div class="b">' + esc(ld.why) + '</div></div>';
    if (it.k) t += '<p class="small" style="margin-top:12px;line-height:1.55">' + esc(KAATSU) + '</p>';
    if (it.main && se.mode === 'max') t += '<p class="small warn" style="margin-top:10px">Dernière série : le maximum de répétitions propres. Garde 1 répétition en réserve si la technique se dégrade.</p>';
    h += pane(t, '', 1);
  }
  h += pane(ph('Mise en place') + ulist(E.set, 'var(--c-sport)'), '', 2);
  h += pane(ph('Le mouvement') + '<ol class="steps">' + E.do.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol><p class="small" style="margin-top:12px"><b>Respiration.</b> <span class="mut">' + esc(E.br) + '</span></p>', '', 3);
  h += pane('<div class="ph"><h2 class="warn">Erreurs à éviter</h2></div>' + ulist(E.err, 'var(--warn)') + '<p class="prose" style="margin-top:12px">' + esc(E.tip) + '</p>', '', 4);
  const hs = exHistory(p.id);
  if (hs.length) {
    const isKg = E.u === 'kg';
    h += pane(ph('Ton historique') + (hs.length >= 2 ? chart({ type: 'line', pts: hs.map((x) => [x.d, isKg ? x.e1 : x.best]), color: 'var(--c-sport)', fmtV: (v) => (isKg ? fmt(v, 1) + ' kg (max estimé)' : fmt(v) + (E.u === 'time' ? ' s' : ' rép.')) }, 'm') : '') + '<div class="rows" style="margin-top:6px">' + hs.slice(-6).reverse().map((x) => '<div class="row" style="min-height:44px"><span class="tx"><span class="tt">' + esc(cap(dMed(x.d))) + '</span><span class="ds">' + esc(x.sets.map((q) => (isKg ? fmt(q[0], q[0] % 1 ? 1 : 0) + ' × ' : '') + q[1]).join(', ')) + '</span></span>' + (isKg ? '<span class="rv">' + fmt(x.e1, 1) + ' kg</span>' : '') + '</div>').join('') + '</div>', '', 5);
  }
  return { title: E.n, body: h + askBtn('ex:' + p.id, 'Poser une question sur cet exercice') };
};

// ---------- journal des séries ----------
function gymCollect() {
  const s = S.view, D = S.gd[s] || {}, cur = day(s).gym || {}, out = {};
  for (const ex of new Set([...Object.keys(cur), ...Object.keys(D)])) {
    const E = EX[ex], kgIn = !E || E.u === 'kg', base = cur[ex] || [], dr = D[ex] || [], n = Math.max(base.length, dr.length), arr = [];
    for (let k = 0; k < n; k++) {
      const b = base[k] || [], d = dr[k] || [];
      const g = (f) => String(d[f] != null ? d[f] : b[f] != null ? b[f] : '').trim().replace(',', '.');
      const kg = kgIn ? g(0) : '0', rp = g(1);
      arr.push(kg !== '' && rp !== '' && isFinite(kg) && isFinite(rp) && Number(kg) >= 0 && Number(rp) > 0 ? [Number(kg), Number(rp)] : null);
    }
    while (arr.length && !arr[arr.length - 1]) arr.pop(); if (arr.length) out[ex] = arr;
  }
  return out;
}
function gymSave(mark) {
  const s = S.view, g = gymCollect(), any = Object.values(g).some((a) => a.some(validSet)), se = sessionFor(s);
  saveDay(s, (d) => { d.gym = g; if (se) d.gymMode = se.mode; if (mark && any) d.checks = { ...(d.checks || {}), gym: true }; }, { silent: !mark });
  if (mark) { S.gd[s] = {}; S.extra = {}; toast(any ? 'Séance enregistrée' : 'Note au moins une série complète'); }
}
document.addEventListener('input', (e) => { const i = e.target; if (!i || i.tagName !== 'INPUT' || !i.dataset.ex) return; const s = S.view, D = (S.gd[s] = S.gd[s] || {}), ex = i.dataset.ex, k = +i.dataset.i, f = +i.dataset.f; D[ex] = D[ex] || []; D[ex][k] = D[ex][k] || [null, null]; D[ex][k][f] = i.value; });
document.addEventListener('change', (e) => { const i = e.target; if (i && i.tagName === 'INPUT' && i.dataset.ex) gymSave(false); });
ACT.gsave = () => gymSave(true);
ACT.addset = (b) => { const ex = b.dataset.ex; S.extra[ex] = (S.extra[ex] || 0) + 1; render(); };
ACT.gymopen = () => { closeSheet(); S.sel.sport = 'salle'; if (S.tab === 'sport') renderTab(true); else go('sport'); };

// ---------- minuteur de repos ----------
const REST = { end: 0, k: 0 };
function tickRest() {
  let el = $('#rest');
  if (!el) { el = document.createElement('button'); el.id = 'rest'; el.className = 'restpill'; el.dataset.act = 'reststop'; document.body.appendChild(el); }
  const left = Math.ceil((REST.end - Date.now()) / 1000);
  if (left <= 0) { el.remove(); toast('Repos terminé : série suivante'); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (_) {} return; }
  el.textContent = 'Repos ' + clock(left) + ', touche pour arrêter';
  clearTimeout(REST.k); REST.k = setTimeout(tickRest, 500);
}
ACT.rest = (b) => { REST.end = Date.now() + Number(b.dataset.s) * 1000; tickRest(); };
ACT.reststop = () => { REST.end = 0; clearTimeout(REST.k); const el = $('#rest'); if (el) el.remove(); };
