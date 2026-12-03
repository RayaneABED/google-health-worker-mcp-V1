// Outils de base : dates, formats, état, serveur, navigation, feuilles.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const pad = (n) => String(n).padStart(2, '0');
const TZ = 'Europe/Paris';
const DF = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const TF = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
const today = () => DF.format(new Date());
const dateOf = (ms) => DF.format(new Date(ms));
const minOf = (ms) => { const [h, m] = TF.format(new Date(ms)).split(':').map(Number); return (h % 24) * 60 + m; };
const nowMin = () => minOf(Date.now());
const addD = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dow = (s) => new Date(s + 'T12:00:00Z').getUTCDay();
const diff = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const JL = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const JC = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const J1 = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const MO = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const ML = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const dShort = (s) => { const [, m, d] = s.split('-').map(Number); return d + ' ' + MO[m - 1]; };
const dMed = (s) => JC[dow(s)] + ' ' + dShort(s);
const dLong = (s) => { const [, m, d] = s.split('-').map(Number); return JL[dow(s)] + ' ' + d + ' ' + ML[m - 1]; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Minuscule initiale, sauf pour un sigle (KAATSU, VO₂max…). */
const low1 = (s) => (/^[A-ZÀ-Ý]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
const hm = (m) => { m = Math.round(m); m = ((m % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
const dur = (m) => { m = Math.max(0, Math.round(m)); if (m < 60) return m + ' min'; const h = Math.floor(m / 60), r = m % 60; return h + ' h' + (r ? ' ' + pad(r) : ''); };
const fmt = (v, dec = 0) => Number(v).toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const sgn = (v, dec = 0) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), dec);
const pace = (sPerKm) => { if (!(sPerKm > 0) || !isFinite(sPerKm)) return '–'; const s = Math.round(sPerKm); return Math.floor(s / 60) + ':' + pad(s % 60); };
const clock = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(s); };
const pnum = (v) => parseFloat(String(v ?? '').trim().replace(/\s/g, '').replace(',', '.'));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sum = (a) => a.reduce((s, x) => s + x, 0);
const mean = (a) => (a.length ? sum(a) / a.length : NaN);
const sd = (a) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - 1)); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const nb = (s) => String(s).replace(/ ([:;?!»])/g, ' $1').replace(/« /g, '« ').replace(/(janv|févr|avr|juil|sept|oct|nov|déc|lun|mar|mer|jeu|ven|sam|dim)\.\./g, '$1.');
/** Régression linéaire sur [[x, y]] : pente par unité de x. */
function linreg(pts) {
  const n = pts.length; if (n < 2) return null;
  const mx = mean(pts.map((p) => p[0])), my = mean(pts.map((p) => p[1]));
  let a = 0, b = 0; for (const [x, y] of pts) { a += (x - mx) * (y - my); b += (x - mx) ** 2; }
  if (!b) return null; const slope = a / b; return { slope, icpt: my - slope * mx };
}

const IC = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="7"/><path d="M12 10v3.8l2.4 1.6M10 3h4"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6.5" y="5" width="3.6" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.9" y="5" width="3.6" height="14" rx="1" fill="currentColor" stroke="none"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
  ref: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/></svg>',
  ask: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M9.5 9a2.5 2.5 0 1 1 3 2.4c-.5.2-.5.6-.5 1.1M12 14.3v.2"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20"/></svg>',
  euro: '<svg viewBox="0 0 24 24"><path d="M17 6.5a6.5 6.5 0 1 0 0 11M4.5 10.5h9M4.5 13.5h9"/></svg>',
  run: '<svg viewBox="0 0 24 24"><circle cx="14" cy="4.5" r="2"/><path d="M6 21l4-6 3 3 2-6M9 9l3-2 3 3 3 1M10 15l-2-4"/></svg>',
  dumb: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  pulse: '<svg viewBox="0 0 24 24"><path d="M3 12h4l2.5-6 4 12 2.5-6H21"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  dark: '<svg viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10 18.5h4"/></svg>',
  drop: '<svg viewBox="0 0 24 24"><path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/></svg>',
  scale: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8.5 9a4.5 4.5 0 0 1 7 0l-2.2 2.6"/></svg>',
  bed: '<svg viewBox="0 0 24 24"><path d="M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="10.5" r="1.6"/></svg>',
  flame: '<svg viewBox="0 0 24 24"><path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-3 5-3 8a6 6 0 0 0 6 6z"/></svg>',
  steps: '<svg viewBox="0 0 24 24"><path d="M8 3.5c1.7 0 2.5 2 2.5 4.5S9.7 12.5 8 12.5 5.5 10.5 5.5 8 6.3 3.5 8 3.5zM6 15.5h4v2a2 2 0 0 1-4 0zM16 7.5c1.7 0 2.5 2 2.5 4.5s-.8 4.5-2.5 4.5-2.5-2-2.5-4.5.8-4.5 2.5-4.5zM14 19.5h4v.5a2 2 0 0 1-4 0z"/></svg>',
};

// ---------- état ----------
const S = {
  tab: 'jour', view: today(), stack: [], ready: false,
  days: {}, tasks: {}, runs: {}, questions: {}, progress: {}, cfg: {},
  F: null, fitAt: 0, fitErr: null, fitBusy: false, ai: false,
  sel: { dur: 30, src: 'FedEx', range: 30, sport: 'course' },
  open: new Set(), pending: false, scroll: {},
};
const day = (s) => S.days[s] || { date: s };

// ---------- serveur ----------
const KEY = ($('meta[name="app-key"]') || {}).content || '';
const API = '/api/' + KEY;
const isRec = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
async function api(method, path, body) {
  let r;
  try {
    r = await fetch(API + path, {
      method, cache: 'no-store',
      headers: body !== undefined ? { 'content-type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (_) { throw { code: 'offline' }; }
  let j = null; try { j = await r.json(); } catch (_) {}
  if (!r.ok) throw { code: (j && j.error) || 'http_' + r.status, message: (j && j.message) || '', status: r.status };
  return j;
}
const LS = {
  get(k) { try { const v = localStorage.getItem('p3:' + k); return v ? JSON.parse(v) : null; } catch (_) { return null; } },
  set(k, v) { try { localStorage.setItem('p3:' + k, JSON.stringify(v)); } catch (_) {} },
  del(k) { try { localStorage.removeItem('p3:' + k); } catch (_) {} },
};
const queues = {};
let inflight = 0;
function enqueue(key, fn, quiet) {
  inflight++;
  queues[key] = (queues[key] || Promise.resolve()).then(fn)
    .catch((e) => { console.error(e); if (!quiet) toast(e && e.code === 'offline' ? 'Hors ligne : modification non enregistrée' : 'Enregistrement impossible (' + ((e && e.code) || 'erreur') + ')'); })
    .finally(() => { inflight--; S.lastWrite = Date.now(); });
  return queues[key];
}
const putDoc = (path, data, quiet) => enqueue(path, () => api('PUT', '/doc', { path, data }), quiet);
const delDoc = (path) => enqueue(path, () => api('DELETE', '/doc?path=' + encodeURIComponent(path)));
const dayTimers = {};
function saveDay(s, mut, opt = {}) {
  const d = JSON.parse(JSON.stringify(day(s))); d.date = s; mut(d); S.days[s] = d; serCache.clear();
  if (!opt.silent) render();
  clearTimeout(dayTimers[s]);
  dayTimers[s] = setTimeout(() => { dayTimers[s] = null; const snap = JSON.parse(JSON.stringify(S.days[s])); putDoc('days/' + s, snap); }, 400);
}
function saveTask(t, silent) { S.tasks[t.id] = t; if (!silent) render(); putDoc('tasks/' + t.id, t); }
function delTask(id) { delete S.tasks[id]; render(); delDoc('tasks/' + id); }
function saveCfg(p) { S.cfg = { ...S.cfg, ...p }; serCache.clear(); render(); putDoc('config/main', JSON.parse(JSON.stringify(S.cfg))); }
function saveProgress(name, data) { S.progress[name] = data; putDoc('progress/' + name, data); }
function saveQuestion(q) { S.questions[q.id] = q; putDoc('questions/' + q.id, q); }
const pendingWrites = () => inflight > 0 || Object.values(dayTimers).some(Boolean);

// ---------- messages ----------
function toast(t) {
  const e = $('#toast'); e.textContent = nb(t); e.classList.add('on');
  clearTimeout(toast.k); toast.k = setTimeout(() => e.classList.remove('on'), 2800);
}

// ---------- actions (délégation) ----------
const ACT = {};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const f = ACT[b.dataset.act]; if (!f) return;
  e.preventDefault(); f(b, e);
});
const pop = (el) => { if (RM || !el) return; el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }); };

// ---------- feuille du bas ----------
let sheetFocus = null;
function openSheet(html) {
  sheetFocus = document.activeElement;
  const sh = $('#sheet'); sh.innerHTML = '<div class="grab"></div>' + nb(html); sh.scrollTop = 0;
  sh.classList.add('open'); $('#sbg').classList.add('open');
  drawCharts(sh);
}
function closeSheet() {
  const sh = $('#sheet'); if (!sh.classList.contains('open')) return;
  sh.classList.remove('open'); $('#sbg').classList.remove('open');
  const f = sheetFocus; sheetFocus = null; if (f && f.focus && document.body.contains(f)) f.focus({ preventScroll: true });
  if (S.pending) setTimeout(render, 50);
}
ACT.close = () => closeSheet();
const sheetOpen = () => $('#sheet').classList.contains('open');

// ---------- navigation ----------
const TABS = ['jour', 'corps', 'sport', 'foi', 'prog'];
const VIEWS = {};
const PAGES = {};
function transition(fn) {
  if (!RM && document.startViewTransition && S.ready) { try { document.startViewTransition(fn); return; } catch (_) {} }
  fn();
}
function go(tab) {
  if (S.stack.length) { closePages(); }
  if (tab === S.tab) { try { scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); } catch (_) {} return; }
  S.scroll[S.tab] = scrollY;
  transition(() => {
    S.tab = tab; try { history.replaceState(history.state, '', '#' + tab); } catch (_) {}
    renderTab(true); scrollTo(0, S.scroll[tab] || 0);
  });
}
ACT.tab = (b) => go(b.dataset.tab);
function openPage(p) {
  S.stack.push(p);
  try { history.pushState({ d: S.stack.length }, ''); } catch (_) {}
  renderPage(true);
}
function closePages() {
  const n = S.stack.length; if (!n) return;
  S.stack = []; renderPage();
  S.skipPop = 1;
  try { history.go(-n); } catch (_) { S.skipPop = 0; }
}
window.addEventListener('popstate', (e) => {
  if (S.skipPop) { S.skipPop--; return; }
  const d = (e.state && e.state.d) || 0;
  if (d < S.stack.length) { S.stack = S.stack.slice(0, d); renderPage(); }
});
ACT.open = (b) => { const p = { p: b.dataset.p }; for (const k of ['id', 'k', 'd']) if (b.dataset[k] !== undefined) p[k] = b.dataset[k]; openPage(p); };
ACT.back = () => { if (S.stack.length) history.back(); };

// ---------- rendu ----------
const isTyping = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT') && !a.closest('#sheet'); };
function render() {
  if (!S.ready) return;
  if (isTyping()) { S.pending = true; return; }
  S.pending = false;
  renderTab(); renderPage();
}
function renderTab(entering) {
  const v = $('#view'), fn = VIEWS[S.tab]; if (!fn) return;
  if (S.tab !== 'sport') sportLeave();
  let html = '';
  try { html = fn(); } catch (e) { console.error(e); html = '<div class="pane"><p>Cette section n’a pas pu s’afficher : ' + esc(e && e.message) + '</p></div>'; }
  v.innerHTML = nb(html);
  document.body.classList.toggle('boot-anim', !!entering && !RM);
  if (entering) setTimeout(() => document.body.classList.remove('boot-anim'), 1600);
  $$('#nav button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === S.tab)));
  $('#nav .ind').style.transform = 'translateX(' + TABS.indexOf(S.tab) * 100 + '%)';
  drawCharts(v);
  const m = MOUNT[S.tab]; if (m) m(v);
}
const MOUNT = {};
function renderPage(entering) {
  const pg = $('#page'), top = S.stack[S.stack.length - 1];
  if (!top) {
    if (pg.classList.contains('open')) { pg.classList.remove('open'); document.body.classList.remove('paged'); setTimeout(() => { if (!S.stack.length) pg.innerHTML = ''; }, 450); }
    return;
  }
  const fn = PAGES[top.p]; if (!fn) { S.stack.pop(); return; }
  const key = JSON.stringify(top), same = pg.dataset.key === key;
  const st = same ? pg.scrollTop : 0;
  let r;
  try { r = fn(top) || {}; } catch (e) { console.error(e); r = { title: 'Erreur', body: '<div class="pane"><p>' + esc(e && e.message) + '</p></div>' }; }
  pg.innerHTML = '<div class="wrap"><div class="pgbar"><button class="ibtn" data-act="back" aria-label="Retour">' + IC.back + '</button><div class="tt">' + esc(r.title || '') + '</div><span style="width:44px"></span></div><div class="pgbody">' + nb(r.body || '') + '</div></div>';
  pg.dataset.key = key;
  pg.classList.add('open'); document.body.classList.add('paged');
  pg.classList.toggle('page-in', !!entering && !RM);
  if (entering) setTimeout(() => pg.classList.remove('page-in'), 1600);
  pg.scrollTop = st;
  drawCharts(pg);
  if (r.mount) r.mount(pg);
}
$('#page') && $('#page').addEventListener('scroll', (e) => { const bar = $('.pgbar', e.target); if (bar) bar.classList.toggle('stuck', e.target.scrollTop > 40); }, { passive: true });

// ---------- petits composants ----------
const pane = (body, cls = '', i = 0) => '<section class="pane rise ' + cls + '" style="--i:' + i + '">' + body + '</section>';
const ph = (title, more) => '<div class="ph"><h2>' + esc(title) + '</h2>' + (more || '') + '</div>';
const moreBtn = (label, act) => '<button class="more" ' + act + '>' + esc(label) + IC.chev + '</button>';
const ulist = (items, c) => '<ul class="ls"' + (c ? ' style="--c:' + c + '"' : '') + '>' + items.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>';
function acc(id, title, inner, open) {
  const o = open !== undefined ? open : S.open.has(id);
  return '<div class="acc' + (o ? ' open' : '') + '" data-acc="' + esc(id) + '"><button data-act="acc" aria-expanded="' + o + '">' + esc(title) + IC.down + '</button><div class="in"><div><div>' + inner + '</div></div></div></div>';
}
ACT.acc = (b) => {
  const a = b.closest('.acc'), id = a.dataset.acc, on = !a.classList.contains('open');
  a.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on));
  if (on) S.open.add(id); else S.open.delete(id);
  if (on) setTimeout(() => drawCharts(a), 60);
};
const seg = (act, opts, cur, cls = '') => '<div class="seg ' + cls + '" role="tablist">' + opts.map(([v, l]) => '<button role="tab" data-act="' + act + '" data-v="' + esc(v) + '" class="' + (String(v) === String(cur) ? 'on' : '') + '" aria-selected="' + (String(v) === String(cur)) + '">' + esc(l) + '</button>').join('') + '</div>';
const aiBox = (title, text, wait) => '<div class="ai' + (wait ? ' wait' : '') + '"><div class="h">' + IC.spark + esc(title) + '</div><div class="b">' + esc(text) + '</div></div>';
function ring(frac, color, size = 58, sw = 6, inner = '') {
  const r = (size - sw) / 2, c = 2 * Math.PI * r, o = c * (1 - clamp(frac || 0, 0, 1));
  return '<div class="ring" style="width:' + size + 'px;height:' + size + 'px;position:relative"><svg viewBox="0 0 ' + size + ' ' + size + '"><circle class="bg" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke-width="' + sw + '"/><circle class="fg" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke="' + color + '" stroke-width="' + sw + '" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + o.toFixed(2) + '"/></svg>' + (inner ? '<div style="position:absolute;inset:0;display:grid;place-items:center">' + inner + '</div>' : '') + '</div>';
}
