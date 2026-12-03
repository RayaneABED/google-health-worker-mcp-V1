// Manger et boire : le plan du jour, les recettes illustrées, les courses de la
// veille et la préparation des repas à l'avance.

function buyKey(d) {
  const dt = dayType(d);
  if (dt.k === 'seat' || dt.k === 'sfast') return dt.k;
  if (dt.k === 'refeed') return dt.n >= 5 ? 'seat' : 'rf' + dt.n;
  if (dt.k === 'refeedS') return dt.n >= 2 ? 'seat' : 'rfs1';
  return null;
}
const needsBroth = (d) => ['rf1', 'rf2', 'rfs1'].includes(buyKey(d));
/** Les courses : la veille de chaque bloc de 3 jours où l'on mange. */
function shopTrips() {
  return cached('trips', () => {
    const eat = [], trips = []; let chunk = [];
    for (let d = P.start; d <= addD(P.end, 1); d = addD(d, 1)) if (d > P.start && buyKey(d)) eat.push(d);
    const flush = () => { if (chunk.length) trips.push({ date: addD(chunk[0], -1), days: chunk.slice() }); chunk = []; };
    for (const d of eat) { if (chunk.length && (diff(lastOf(chunk), d) !== 1 || chunk.length === 3)) flush(); chunk.push(d); }
    flush();
    return trips;
  });
}
const tripOn = (s) => shopTrips().find((t) => t.date === s) || null;
function shopList(trip) {
  const tot = {};
  for (const d of trip.days) for (const [k, q] of BUY[buyKey(d)] || []) tot[k] = (tot[k] || 0) + q;
  if (trip.days.some(needsBroth)) for (const [k, q] of BUY.broth) tot[k] = (tot[k] || 0) + q;
  return Object.entries(tot).map(([k, q]) => {
    const [label, u] = ITEM[k]; let qty;
    if (k === 'eggs') { const n = Math.ceil(q / 6) * 6; qty = n + ' (' + n / 6 + ' boîte' + (n > 6 ? 's' : '') + ' de 6)'; }
    else if (u === 'g') qty = q >= 1000 ? fmt(q / 1000, q % 1000 ? 1 : 0) + ' kg' : q + ' g';
    else qty = q + (u ? ' ' + u : '');
    return { k, label, qty };
  });
}
function prepOf(trip) {
  const keys = trip.days.map(buyKey), r = [];
  if (trip.days.some(needsBroth)) r.push('broth');
  if (keys.some((k) => k === 'seat' || k === 'sfast' || k === 'rf4' || k === 'rf3' || k === 'rf2' || k === 'rfs1')) r.push('prepEggs');
  if (keys.some((k) => k === 'seat' || k === 'sfast' || k === 'rf4')) r.push('prepChicken');
  return r;
}
/** Éléments ajoutés au planning : courses et préparation, la veille. */
function foodItems(s, pr) {
  const t = tripOn(s); if (!t) return [];
  const n = t.days.length, span = n === 1 ? 'demain' : 'les ' + n + ' prochains jours', preps = prepOf(t);
  const out = [{ id: 'shop', t: Math.round(pr.asr + 20), dur: 45, cat: 'food', title: 'Courses pour ' + span, detail: shopList(t).map((x) => x.label + ' : ' + x.qty), kind: 'fixed', shop: true }];
  if (preps.length) out.push({ id: 'prep', t: Math.round(pr.maghrib + 20), dur: preps.includes('broth') ? 30 : 40, cat: 'food', title: 'Préparer les repas', detail: preps.map((k) => RECIPES[k].n + ' (' + RECIPES[k].time + ')'), kind: 'fixed', preps });
  return out;
}

// ---------- carte « Manger et boire » ----------
function foodCard(s) {
  const dt = dayType(s), plan = buildPlan(s), k = dt.k === 'water' ? 'water' : dt.k === 'sfast' ? 'sfast' : dt.k === 'seat' ? 'seat' : dt.k === 'refeed' || dt.k === 'refeedS' ? 'refeed' : null;
  if (!k) return '';
  if (s === P.start) return '';
  const D = DRINKS[k], meals = plan.items.filter((i) => i.recipe && RECIPES[i.recipe]);
  let h = '<div class="ph"><h2>Manger et boire</h2>' + (meals.length ? '<span class="small dim">' + fmt(sum(meals.map((m) => RECIPES[m.recipe].kcal))) + ' kcal, ' + sum(meals.map((m) => RECIPES[m.recipe].prot)) + ' g de protéines</span>' : '') + '</div>';
  h += '<p class="lead" style="color:var(--ink);font-weight:500">' + esc(D.title) + '</p>';
  if (meals.length) h += '<div class="rows" style="margin-top:6px">' + meals.map((m) => { const R = RECIPES[m.recipe]; return '<button class="row" data-act="open" data-p="recipe" data-id="' + m.recipe + '"><span class="mealpic">' + plateSvg(R.plate) + '</span><span class="tx"><span class="tt">' + esc(hm(m.t) + '  ' + m.title) + '</span><span class="ds">' + esc(R.n + ', ' + R.kcal + ' kcal, ' + R.prot + ' g de protéines') + '</span></span><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>'; }).join('') + '</div>';
  h += '<div class="drinks">' + D.lines.map(([t, x]) => '<div><span class="num">' + esc(t) + '</span><span>' + esc(x) + '</span></div>').join('') + '</div>';
  h += '<p class="small" style="margin-top:10px"><b>' + esc(D.total) + '</b></p>' + ulist(D.rules, 'var(--warn)').replace('class="ls"', 'class="ls small" style="margin-top:8px;color:var(--ink2)"');
  const t = tripOn(s); if (t) h += '<button class="lesson" data-act="shop" style="margin-top:14px"><span class="md">Courses aujourd’hui vers ' + hm(plan.pr.asr + 20) + '</span><div class="lt" style="font-size:17px">' + shopList(t).length + ' articles pour ' + (t.days.length === 1 ? 'demain' : 'les ' + t.days.length + ' prochains jours') + '</div><div class="lp">Touche pour voir la liste</div></button>';
  return pane(h, '', 4);
}
ACT.shop = () => {
  const s = S.view, t = tripOn(s); if (!t) return;
  const got = day(s).shop || {}, list = shopList(t), preps = prepOf(t);
  let h = '<h2>Courses</h2><p class="small mut">Pour ' + esc(t.days.map(dMed).join(', ')) + '.</p><div class="rows" style="margin-top:8px">';
  h += list.map((x) => '<button class="row" data-act="shopck" data-k="' + x.k + '"><span class="ck' + (got[x.k] ? ' on' : '') + '" style="width:30px;height:30px;border-radius:50%;border:1.5px solid ' + (got[x.k] ? 'var(--c-food)' : 'var(--ink4)') + ';background:' + (got[x.k] ? 'var(--c-food)' : 'none') + ';display:grid;place-items:center;flex:none;color:#0A0E22">' + (got[x.k] ? IC.check.replace('<svg ', '<svg style="width:14px;height:14px;stroke-width:3" ') : '') + '</span><span class="tx"><span class="tt"' + (got[x.k] ? ' style="text-decoration:line-through;color:var(--ink3)"' : '') + '>' + esc(x.label) + '</span></span><span class="rv">' + esc(x.qty) + '</span></button>').join('') + '</div>';
  h += '<h3>À avoir dans le placard</h3><p class="small mut">' + esc(STAPLES.join(', ')) + '.</p>';
  if (preps.length) h += '<h3>Ce soir, prépare</h3><div class="rows">' + preps.map((k) => '<button class="row" data-act="recipe" data-id="' + k + '"><span class="mealpic">' + plateSvg(RECIPES[k].plate) + '</span><span class="tx"><span class="tt">' + esc(RECIPES[k].n) + '</span><span class="ds">' + esc(RECIPES[k].time) + '</span></span></button>').join('') + '</div>';
  openSheet(h);
};
ACT.shopck = (b) => { const k = b.dataset.k, s = S.view, on = !((day(s).shop || {})[k]); saveDay(s, (d) => { d.shop = { ...(d.shop || {}), [k]: on }; }, { silent: true }); ACT.shop(); };
ACT.recipe = (b) => { closeSheet(); openPage({ p: 'recipe', id: b.dataset.id }); };

// ---------- page d'une recette ----------
PAGES.recipe = (p) => {
  const R = RECIPES[p.id]; if (!R) return { title: 'Recette', body: '' };
  let h = '<div class="pgh"><div class="sub" style="margin:0 0 6px">' + esc(R.meal) + '</div><h1>' + esc(R.n) + '</h1></div>';
  h += '<div class="platebig">' + plateSvg(R.plate) + '</div>';
  h += '<div class="chips" style="margin:4px 2px 4px"><span class="chip"><i style="--c:var(--ink3)"></i>' + esc(R.time) + '</span>' + (R.kcal ? '<span class="chip" style="--c:var(--c-kcal)"><i></i>' + R.kcal + ' kcal</span><span class="chip" style="--c:var(--c-body)"><i></i>' + R.prot + ' g de protéines</span>' : '') + '</div>';
  h += pane(ph('Ingrédients') + '<div class="rows">' + R.ing.map(([a, q]) => '<div class="row" style="min-height:44px"><span class="tx"><span class="tt" style="font-weight:400">' + esc(a) + '</span></span><span class="rv">' + esc(q) + '</span></div>').join('') + '</div>', '', 1);
  h += pane(ph('Préparation') + '<ol class="steps">' + R.steps.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol>', '', 2);
  if (R.tips && R.tips.length) h += pane(ph('Conseils') + ulist(R.tips, 'var(--c-food)'), '', 3);
  return { title: R.n, body: h + askBtn('recipe:' + p.id, 'Poser une question sur cette recette') };
};

// ---------- illustrations des assiettes ----------
const SV = {
  egg: (x, y, r = 0) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><ellipse rx="12.5" ry="9.5" fill="#FFFDF6" stroke="#E2DED2" stroke-width="1"/><circle cx="2" r="5.4" fill="#F4B63A"/><circle cx="3.4" cy="-1.4" r="1.6" fill="#FAD47E"/></g>',
  whole: (x, y) => '<ellipse cx="' + x + '" cy="' + y + '" rx="8" ry="10" fill="#EBD3B0" stroke="#D3B78F" stroke-width="1"/>',
  cuc: (x, y) => '<g transform="translate(' + x + ' ' + y + ')"><circle r="8.5" fill="#5E9E45"/><circle r="6.8" fill="#D8EFC4"/><circle r="3" fill="#BFE0A3"/><circle cx="1.6" cy="-1" r=".9" fill="#F4FAEC"/><circle cx="-1.4" cy="1" r=".9" fill="#F4FAEC"/></g>',
  bowl: (x, y, r, cin) => '<g transform="translate(' + x + ' ' + y + ')"><circle r="' + r + '" fill="#FFFFFF" stroke="#CDD3E2" stroke-width="3"/><circle r="' + (r - 5) + '" fill="#F8F8F3"/>' + (cin ? [[-6, -4], [4, -7], [7, 3], [-3, 6], [0, -1], [-8, 3]].map(([a, b]) => '<circle cx="' + a + '" cy="' + b + '" r="1.6" fill="#A0622D"/>').join('') : '<ellipse cx="-4" cy="-5" rx="6" ry="3" fill="#FFFFFF"/>') + '</g>',
  chick: (x, y, r = -20, w = 34) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><rect x="' + -w / 2 + '" y="-7.5" width="' + w + '" height="15" rx="7.5" fill="#D4924E"/><rect x="' + (-w / 2 + 3) + '" y="-5" width="' + (w - 6) + '" height="5" rx="2.5" fill="#E2AC6F"/>' + [-8, 0, 8].map((a) => '<line x1="' + (a - 3) + '" y1="-6" x2="' + (a + 3) + '" y2="6" stroke="#8E5326" stroke-width="2.4" stroke-linecap="round"/>').join('') + '</g>',
  sard: (x, y, r = 0) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><path d="M-16 0 L-25 -6 L-23 0 L-25 6 Z" fill="#8094AC"/><ellipse rx="16.5" ry="5.5" fill="#AFC0D3"/><path d="M-12 -2.4 Q0 -5 13 -2" stroke="#6B7F97" stroke-width="1.6" fill="none"/><circle cx="11" cy="-1" r="1.1" fill="#2B3445"/></g>',
  broc: (x, y) => '<g transform="translate(' + x + ' ' + y + ')"><rect x="-2.5" y="2" width="5" height="9" rx="2" fill="#8CC66B"/><circle cx="0" cy="-3" r="6" fill="#3F944C"/><circle cx="-6" cy="0" r="5" fill="#357F41"/><circle cx="6" cy="0" r="5" fill="#46A055"/><circle cx="-2" cy="-7" r="4" fill="#4CA85A"/><circle cx="3" cy="-6" r="3.5" fill="#3B8A47"/></g>',
  bean: (x, y, r = 0) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><path d="M-15 0 Q0 -5 15 0" stroke="#58AE55" stroke-width="5" stroke-linecap="round" fill="none"/></g>',
  ginger: (x, y) => '<path transform="translate(' + x + ' ' + y + ')" d="M-8 2 Q-9 -5 -2 -4 Q2 -9 6 -4 Q11 -2 7 3 Q3 7 -3 5 Q-7 6 -8 2 Z" fill="#E2BE86" stroke="#C99E62" stroke-width="1"/>',
  courg: (x, y) => '<g transform="translate(' + x + ' ' + y + ')"><circle r="7.5" fill="#6E9F4A"/><circle r="5.8" fill="#E6F0C4"/><circle r="2.2" fill="#D7E6A9"/></g>',
  scram: (x, y) => '<g transform="translate(' + x + ' ' + y + ')">' + [[0, 0, 12], [-12, 4, 9], [11, 5, 9], [-3, -10, 8], [6, -8, 7], [-8, 12, 7], [7, 14, 6]].map(([a, b, r]) => '<circle cx="' + a + '" cy="' + b + '" r="' + r + '" fill="#F6CF55"/>').join('') + [[-4, -2], [5, 3], [-9, 6], [2, -9]].map(([a, b]) => '<circle cx="' + a + '" cy="' + b + '" r="2.4" fill="#FBE29A"/>').join('') + '</g>',
  soup: (x, y, r, extra = '') => '<g transform="translate(' + x + ' ' + y + ')"><circle r="' + r + '" fill="#2E3550" stroke="#CDD3E2" stroke-width="4"/><circle r="' + (r - 7) + '" fill="#E0A63E"/><circle r="' + (r - 12) + '" fill="#E8B44E"/>' + [[-14, -10, 3], [10, -16, 2.4], [18, 8, 3.2], [-6, 16, 2.2], [-22, 6, 2.6]].map(([a, b, rr]) => '<circle cx="' + a + '" cy="' + b + '" r="' + rr + '" fill="#F5D27E"/>').join('') + [[-4, -20], [14, -2], [-16, 18], [4, 12]].map(([a, b]) => '<circle cx="' + a + '" cy="' + b + '" r="1.8" fill="#4E9A43"/>').join('') + extra + '</g>',
};
function plateSvg(kind) {
  const plate = '<ellipse cx="110" cy="170" rx="80" ry="7" fill="rgba(0,0,0,.35)"/><circle cx="110" cy="92" r="82" fill="#E3E7F0"/><circle cx="110" cy="92" r="70" fill="#F4F6FA"/>';
  let s = '';
  if (kind === 'r1') { [[70, 66, -15], [88, 60, 10], [74, 86, 20], [92, 80, -5], [78, 106, -10], [96, 100, 15], [60, 96, 30], [58, 76, -30], [110, 120, 0], [88, 122, 20], [68, 120, -20], [104, 62, 0]].forEach(([x, y, r]) => { s += SV.egg(x, y, r); }); s += SV.bowl(146, 72, 24, false); [[134, 118], [150, 112], [164, 104], [146, 130], [162, 124], [132, 136]].forEach(([x, y]) => { s += SV.cuc(x, y); }); s += SV.ginger(118, 140); }
  else if (kind === 'r2' || kind === 'r2s') { [[74, 62], [84, 76], [70, 90], [86, 102], [64, 112]].forEach(([x, y], i) => { s += SV.chick(x, y, -25 + i * 6, 34); }); [[132, 60], [146, 70], [128, 78], [158, 84], [140, 90]].forEach(([x, y]) => { s += SV.broc(x, y); }); [[132, 114, -20], [146, 120, -10], [138, 130, 5], [152, 106, -30], [124, 126, 15]].forEach(([x, y, r]) => { s += SV.bean(x, y, r); }); if (kind === 'r2') [[92, 132, 10], [100, 146, -5], [80, 142, 25]].forEach(([x, y, r]) => { s += SV.sard(x, y, r); }); s += SV.bowl(176, 38, 20, true); }
  else if (kind === 'broth') s += SV.soup(110, 92, 66, SV.chick(-6, 4, 20, 22) + '<circle cx="18" cy="-6" r="6" fill="#EC8A3C"/><circle cx="20" cy="20" r="5" fill="#EC8A3C"/><circle cx="-24" cy="-20" r="5" fill="#EC8A3C"/>');
  else if (kind === 'rf2') s += SV.soup(110, 92, 66, '<ellipse cx="-12" cy="2" rx="15" ry="12" fill="#FFFDF6"/><circle cx="-11" cy="2" r="6" fill="#F4B63A"/><ellipse cx="16" cy="10" rx="14" ry="11" fill="#FFFDF6"/><circle cx="17" cy="10" r="5.6" fill="#F4B63A"/>');
  else if (kind === 'rf3') { s += SV.scram(82, 82); s += SV.scram(80, 110); [[132, 104], [146, 112], [138, 124], [154, 126], [126, 120], [148, 98]].forEach(([x, y]) => { s += SV.courg(x, y); }); s += SV.bowl(146, 62, 22, false); }
  else if (kind === 'rf4') { [[78, 70], [90, 86], [76, 100]].forEach(([x, y], i) => { s += SV.chick(x, y, -20 + i * 8, 32); }); [[134, 64], [148, 76], [130, 82]].forEach(([x, y]) => { s += SV.broc(x, y); }); [[120, 118, 0], [138, 124, 20], [102, 124, -15], [120, 138, 10], [86, 128, 25], [104, 144, -10], [140, 142, 0], [154, 110, 30]].forEach(([x, y, r]) => { s += SV.egg(x, y, r); }); }
  else if (kind === 'eggs') return '<svg viewBox="0 0 220 180" aria-hidden="true"><rect x="22" y="44" width="176" height="96" rx="12" fill="#C7A27A"/><rect x="28" y="50" width="164" height="84" rx="8" fill="#B48D63"/>' + [0, 1, 2].map((r) => [0, 1, 2, 3, 4, 5].map((c) => SV.whole(44 + c * 26.5, 66 + r * 26)).join('')).join('') + '</svg>';
  else if (kind === 'chicken') return '<svg viewBox="0 0 220 180" aria-hidden="true"><rect x="18" y="40" width="184" height="104" rx="10" fill="#3A3F52"/><rect x="26" y="48" width="168" height="88" rx="6" fill="#2A2E3E"/>' + [[56, 70, -10], [104, 66, 8], [152, 72, -6], [60, 104, 12], [108, 108, -8], [156, 106, 6]].map(([x, y, r]) => SV.chick(x, y, r, 40)).join('') + '</svg>';
  return '<svg viewBox="0 0 220 180" aria-hidden="true">' + plate + s + '</svg>';
}
