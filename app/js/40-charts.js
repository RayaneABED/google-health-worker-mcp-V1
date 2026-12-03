// Graphiques en SVG : courbes, barres, mini-courbes, hypnogramme, arc du soleil,
// profils de course et tracés. Survol au doigt : réticule + bulle.

const CH = new Map(); let chN = 0;
function chart(spec, cls = '') {
  if (CH.size > 400) for (const k of CH.keys()) { if (!document.querySelector('[data-ch="' + k + '"]')) CH.delete(k); }
  const id = 'c' + ++chN; CH.set(id, spec); return '<div class="fig ' + cls + '" data-ch="' + id + '" style="touch-action:pan-y"></div>';
}
function drawCharts(root = document) {
  $$('[data-ch]', root).forEach((el) => {
    const sp = CH.get(el.dataset.ch); if (!sp) return;
    const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
    if (el._w === W && el._h === H && el.firstChild) return;
    el._w = W; el._h = H;
    try { el.innerHTML = DRAW[sp.type](sp, W, H, el) || ''; } catch (e) { console.error(e); el.innerHTML = ''; }
    if (sp.type === 'line' || sp.type === 'bars' || sp.type === 'xy') hover(el);
  });
}
if (window.ResizeObserver) { const ro = new ResizeObserver(() => drawCharts()); addEventListener('DOMContentLoaded', () => { ro.observe($('#view')); ro.observe($('#page')); }); }
const T = (x, y, t, o = {}) => '<text x="' + (+x).toFixed(1) + '" y="' + (+y).toFixed(1) + '"' + (o.a ? ' text-anchor="' + o.a + '"' : '') + ' font-size="' + (o.fs || 11) + '"' + (o.fw ? ' font-weight="' + o.fw + '"' : '') + ' fill="' + (o.c || 'var(--ink3)') + '"' + (o.halo ? ' stroke="rgba(7,10,28,.9)" stroke-width="4" paint-order="stroke"' : ' stroke="none"') + '>' + esc(t) + '</text>';
function niceTicks(mn, mx, n = 4) {
  const span = mx - mn || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
  const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag, out = [];
  for (let v = Math.ceil(mn / step) * step; v <= mx + 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}
/** Courbe monotone (Fritsch–Carlson) : lisse sans dépasser les points. */
function mono(p) {
  const n = p.length; if (n < 2) return n ? 'M' + p[0][0].toFixed(1) + ',' + p[0][1].toFixed(1) : '';
  if (n === 2) return 'M' + p[0][0].toFixed(1) + ',' + p[0][1].toFixed(1) + 'L' + p[1][0].toFixed(1) + ',' + p[1][1].toFixed(1);
  const dx = [], dy = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx.push(p[i + 1][0] - p[i][0]); dy.push(p[i + 1][1] - p[i][1]); m.push(dx[i] ? dy[i] / dx[i] : 0); }
  t.push(m[0]); for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i])); t.push(m[n - 2]);
  let d = 'M' + p[0][0].toFixed(1) + ',' + p[0][1].toFixed(1);
  for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3; d += 'C' + (p[i][0] + h).toFixed(1) + ',' + (p[i][1] + h * t[i]).toFixed(1) + ' ' + (p[i + 1][0] - h).toFixed(1) + ',' + (p[i + 1][1] - h * t[i + 1]).toFixed(1) + ' ' + p[i + 1][0].toFixed(1) + ',' + p[i + 1][1].toFixed(1); }
  return d;
}
const fmtTick = (v, sp) => (sp.tick ? sp.tick(v) : Math.abs(v) >= 1000 ? fmt(v / 1000, v % 1000 ? 1 : 0) + ' k' : fmt(v, Math.abs(v) < 10 && v % 1 ? 1 : 0));

// ---------- courbe dans le temps ----------
function drawLine(sp, W, H, el) {
  const pts = sp.pts || []; if (!pts.length) return '<svg viewBox="0 0 ' + W + ' ' + H + '">' + T(W / 2, H / 2, sp.empty || 'Pas encore de données', { a: 'middle', fs: 13 }) + '</svg>';
  const L = 38, R = 12, Tp = 14, B = 24, from = sp.from || pts[0][0], lp0 = lastOf(pts)[0], pe = sp.proj && sp.proj.length ? lastOf(sp.proj)[0] : lp0, to = sp.to || (pe > lp0 ? pe : lp0), span = Math.max(1, diff(from, to));
  const X = (d) => L + (diff(from, d) / span) * (W - L - R);
  let ys = pts.map((p) => p[1]); if (sp.band) ys.push(sp.band.lo, sp.band.hi); if (sp.goal != null) ys.push(sp.goal); if (sp.trend) ys = ys.concat(sp.trend.map((p) => p[1])); if (sp.proj) ys = ys.concat(sp.proj.map((p) => p[1]));
  let mn = Math.min(...ys), mx = Math.max(...ys); if (sp.min0) mn = Math.min(0, mn); const pad = (mx - mn) * 0.1 || Math.abs(mx) * 0.05 || 1; mn -= sp.min0 && mn === 0 ? 0 : pad; mx += pad;
  const Y = (v) => Tp + (1 - (v - mn) / (mx - mn)) * (H - Tp - B), c = sp.color || 'var(--ink)';
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">';
  for (const v of niceTicks(mn, mx, 4)) { const y = Y(v); if (y < Tp - 2 || y > H - B + 2) continue; s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="var(--line)" stroke-width="1"/>' + T(L - 8, y + 3.5, fmtTick(v, sp), { a: 'end' }); }
  const xl = [from, to]; if (span >= 6) xl.splice(1, 0, addD(from, Math.round(span / 2)));
  xl.forEach((d, i) => { s += T(X(d), H - 6, dShort(d), { a: i === 0 ? 'start' : i === xl.length - 1 ? 'end' : 'middle' }); });
  if (sp.band) s += '<rect x="' + L + '" y="' + Y(sp.band.hi).toFixed(1) + '" width="' + (W - L - R) + '" height="' + Math.max(1, Y(sp.band.lo) - Y(sp.band.hi)).toFixed(1) + '" fill="' + c + '" opacity=".1" rx="4"/>';
  if (sp.goal != null) { const y = Y(sp.goal); s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="var(--ink2)" stroke-width="1"/>' + T(W - R, y - 5, sp.goalLabel || 'objectif', { a: 'end', c: 'var(--ink)', halo: true }); }
  const P2 = pts.map((p) => [X(p[0]), Y(p[1])]);
  if (sp.proj && sp.proj.length > 1) s += '<path d="' + mono(sp.proj.map((p) => [X(p[0]), Y(p[1])])) + '" stroke="' + c + '" stroke-width="1.5" opacity=".45"/>';
  if (sp.trend) {
    s += P2.map((p) => '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3" fill="' + c + '" opacity=".55" stroke="none"/>').join('');
    const tp = sp.trend.map((p) => [X(p[0]), Y(p[1])]);
    s += '<path class="draw" pathLength="1" d="' + mono(tp) + '" stroke="var(--ink)" stroke-width="2"/>';
  } else {
    if (sp.area !== false && P2.length > 1) s += '<path d="' + mono(P2) + 'L' + P2[P2.length - 1][0].toFixed(1) + ',' + (H - B) + 'L' + P2[0][0].toFixed(1) + ',' + (H - B) + 'Z" fill="' + c + '" opacity=".1" stroke="none"/>';
    if (P2.length > 1) s += '<path class="draw" pathLength="1" d="' + mono(P2) + '" stroke="' + c + '" stroke-width="2"/>';
    if (P2.length <= 20) s += P2.map((p) => '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.5" fill="' + c + '" stroke="none"/>').join('');
  }
  const lp = P2[P2.length - 1]; s += '<circle cx="' + lp[0].toFixed(1) + '" cy="' + lp[1].toFixed(1) + '" r="4.5" fill="' + c + '" stroke="rgba(7,10,28,.95)" stroke-width="2"/>';
  el._pts = pts.map((p, i) => ({ x: P2[i][0], y: P2[i][1], lab: dMed(p[0]), v: sp.fmtV ? sp.fmtV(p[1], p[0]) : fmt(p[1], 1) }));
  el._geo = { T: Tp, B: H - B, c };
  return s + '</svg>';
}
// ---------- courbe x/y (profil de course) ----------
function drawXY(sp, W, H, el) {
  const pts = sp.pts || []; if (pts.length < 2) return '<svg viewBox="0 0 ' + W + ' ' + H + '">' + T(W / 2, H / 2, sp.empty || 'Pas encore de données', { a: 'middle', fs: 13 }) + '</svg>';
  const L = 38, R = 12, Tp = 12, B = 22, x0 = sp.xmin != null ? sp.xmin : pts[0][0], x1 = sp.xmax != null ? sp.xmax : lastOf(pts)[0] || 1;
  const X = (x) => L + ((x - x0) / (x1 - x0 || 1)) * (W - L - R);
  const ys = pts.map((p) => p[1]).concat(sp.ref ? [sp.ref.v] : []);
  let mn = Math.min(...ys), mx = Math.max(...ys); const pad = (mx - mn) * 0.12 || 1; mn -= pad; mx += pad;
  const Y = sp.invert ? (v) => Tp + ((v - mn) / (mx - mn)) * (H - Tp - B) : (v) => Tp + (1 - (v - mn) / (mx - mn)) * (H - Tp - B), c = sp.color || 'var(--ink)';
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">';
  for (const v of niceTicks(mn, mx, 3)) { const y = Y(v); if (y < Tp - 2 || y > H - B + 2) continue; s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="var(--line)"/>' + T(L - 8, y + 3.5, sp.tick ? sp.tick(v) : fmt(v, 0), { a: 'end' }); }
  for (const v of sp.xt || niceTicks(x0, x1, 4)) s += T(X(v), H - 5, (sp.tickX ? sp.tickX(v) : fmt(v, 0)), { a: v === x0 ? 'start' : v === x1 ? 'end' : 'middle' });
  const segs = []; let cur = [];
  for (const p of pts) { if (cur.length && sp.gap && p[0] - cur[cur.length - 1][0] > sp.gap) { segs.push(cur); cur = []; } cur.push(p); }
  if (cur.length) segs.push(cur);
  const base = H - B;
  for (const g of segs) {
    const P2 = g.map((p) => [X(p[0]), Y(p[1])]); if (P2.length < 2) { s += '<circle cx="' + P2[0][0].toFixed(1) + '" cy="' + P2[0][1].toFixed(1) + '" r="1.5" fill="' + c + '" stroke="none"/>'; continue; }
    const d = sp.raw ? 'M' + P2.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') : mono(P2);
    s += '<path d="' + d + 'L' + P2[P2.length - 1][0].toFixed(1) + ',' + base + 'L' + P2[0][0].toFixed(1) + ',' + base + 'Z" fill="' + c + '" opacity=".12" stroke="none"/>';
    s += '<path class="draw" pathLength="1" d="' + d + '" stroke="' + c + '" stroke-width="' + (sp.sw || 2) + '"/>';
  }
  if (sp.ref) { const y = Y(sp.ref.v); s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="var(--ink2)" stroke-width="1"/>' + T(W - R, y - 5, sp.ref.label, { a: 'end', c: 'var(--ink)', halo: true }); }
  el._pts = pts.map((p) => ({ x: X(p[0]), y: Y(p[1]), lab: sp.fmtX ? sp.fmtX(p[0]) : fmt(p[0], 2), v: sp.fmtV ? sp.fmtV(p[1], p) : fmt(p[1], 0) }));
  el._geo = { T: Tp, B: base, c };
  return s + '</svg>';
}
// ---------- barres ----------
function barPath(x, w, y0, y1, r) { r = Math.min(r, w / 2, Math.max(0, y0 - y1)); return 'M' + x.toFixed(1) + ',' + y0.toFixed(1) + 'V' + (y1 + r).toFixed(1) + 'Q' + x.toFixed(1) + ',' + y1.toFixed(1) + ' ' + (x + r).toFixed(1) + ',' + y1.toFixed(1) + 'H' + (x + w - r).toFixed(1) + 'Q' + (x + w).toFixed(1) + ',' + y1.toFixed(1) + ' ' + (x + w).toFixed(1) + ',' + (y1 + r).toFixed(1) + 'V' + y0.toFixed(1) + 'Z'; }
function drawBars(sp, W, H, el) {
  const pts = sp.pts || []; if (!pts.length) return '<svg viewBox="0 0 ' + W + ' ' + H + '">' + T(W / 2, H / 2, sp.empty || 'Pas encore de données', { a: 'middle', fs: 13 }) + '</svg>';
  const L = 38, R = 10, Tp = 14, B = 24, n = pts.length, slot = (W - L - R) / n, bw = Math.max(3, Math.min(24, slot - 2));
  const tot = (v) => (Array.isArray(v) ? sum(v) : v);
  const mx = Math.max(sp.goal || 0, ...pts.map((p) => tot(p[1])), sp.max || 0) * 1.08 || 1;
  const Y = (v) => Tp + (1 - v / mx) * (H - Tp - B), base = H - B, cols = sp.colors || [sp.color || 'var(--ink)'];
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">';
  for (const v of niceTicks(0, mx, 3)) { const y = Y(v); if (y < Tp - 2) continue; s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="var(--line)"/>' + T(L - 8, y + 3.5, fmtTick(v, sp), { a: 'end' }); }
  el._pts = [];
  pts.forEach((p, i) => {
    const x = L + i * slot + (slot - bw) / 2, segs = Array.isArray(p[1]) ? p[1] : [p[1]], hi = sp.hi === p[0];
    let acc = 0; const op = sp.hi && !hi ? ' opacity=".72"' : '';
    segs.forEach((v, j) => {
      if (!(v > 0)) return; const y0 = Y(acc) - (acc > 0 ? 1 : 0), y1 = Y(acc + v) + (j < segs.length - 1 && segs.slice(j + 1).some((z) => z > 0) ? 1 : 0); acc += v;
      const top = !segs.slice(j + 1).some((z) => z > 0);
      s += '<path d="' + (top ? barPath(x, bw, y0, y1, 4) : 'M' + x.toFixed(1) + ',' + y0.toFixed(1) + 'V' + y1.toFixed(1) + 'H' + (x + bw).toFixed(1) + 'V' + y0.toFixed(1) + 'Z') + '" fill="' + (cols[j] || cols[0]) + '" stroke="none"' + op + '/>';
    });
    el._pts.push({ x: x + bw / 2, y: Y(tot(p[1])), lab: sp.lab ? sp.lab(p[0]) : /^\d{4}-/.test(p[0]) ? dMed(p[0]) : String(p[0]), v: sp.fmtV ? sp.fmtV(p[1], p[0]) : fmt(tot(p[1]), 0) });
  });
  if (sp.goal != null) { const y = Y(sp.goal); s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="var(--ink2)" stroke-width="1"/>' + T(W - R, y - 5, sp.goalLabel || 'objectif', { a: 'end', c: 'var(--ink)', halo: true }); }
  const every = sp.every || Math.ceil(n / (W < 400 ? 7 : 10));
  pts.forEach((p, i) => { if (n > 1 && i % every && i !== n - 1) return; const x = L + i * slot + slot / 2; s += T(x, H - 6, sp.xl ? sp.xl(p[0]) : /^\d{4}-/.test(p[0]) ? (n <= 10 ? J1[dow(p[0])] + ' ' + Number(p[0].slice(8)) : String(Number(p[0].slice(8)))) : String(p[0]), { a: 'middle', c: sp.hi === p[0] ? 'var(--ink)' : 'var(--ink3)' }); });
  el._geo = { T: Tp, B: base, c: cols[0] };
  return s + '</svg>';
}
// ---------- mini-courbe ----------
function drawSpark(sp, W, H) {
  const p = (sp.pts || []).slice(-14); if (p.length < 2) return '';
  const vs = p.map((x) => x[1]), mn = Math.min(...vs), mx = Math.max(...vs), r = mx - mn || 1;
  const P2 = p.map((x, i) => [3 + (i / (p.length - 1)) * (W - 6), 3 + (1 - (x[1] - mn) / r) * (H - 6)]);
  const l = P2[P2.length - 1];
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><path d="' + mono(P2) + '" stroke="' + sp.color + '" stroke-width="1.6" opacity=".9"/><circle cx="' + l[0].toFixed(1) + '" cy="' + l[1].toFixed(1) + '" r="2.8" fill="' + sp.color + '" stroke="none"/></svg>';
}
// ---------- hypnogramme ----------
const STG = [['AWAKE', 'Éveil', 'var(--c-awake)'], ['REM', 'Paradoxal', 'var(--c-rem)'], ['LIGHT', 'Léger', 'var(--c-light)'], ['DEEP', 'Profond', 'var(--c-deep)']];
const STG_ALIAS = { RESTLESS: 'AWAKE', OUT_OF_BED: 'AWAKE', ASLEEP: 'LIGHT' };
function drawHyp(sp, W, H) {
  const last = sp.last, tot = Math.max(1, (Date.parse(last.end) - Date.parse(last.start)) / 60000), L = 70, lane = (H - 24) / 4, pw = W - L - 4;
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">';
  STG.forEach(([, n], i) => { s += T(0, i * lane + lane / 2 + 4, n, { fs: 12, c: 'var(--ink2)' }) + '<line x1="' + L + '" x2="' + (W - 4) + '" y1="' + ((i + 1) * lane).toFixed(1) + '" y2="' + ((i + 1) * lane).toFixed(1) + '" stroke="var(--line)"/>'; });
  for (const [type, a, d] of last.stages || []) {
    const k = STG_ALIAS[type] || type, i = STG.findIndex((x) => x[0] === k); if (i < 0) continue;
    s += '<rect x="' + (L + (a / tot) * pw).toFixed(1) + '" y="' + (i * lane + 3).toFixed(1) + '" width="' + Math.max(1.5, (d / tot) * pw).toFixed(1) + '" height="' + (lane - 6).toFixed(1) + '" rx="3" fill="' + STG[i][2] + '" stroke="none"/>';
  }
  const lh = (iso) => hm(localMin(iso, last.offsetSec));
  s += T(L, H - 4, lh(last.start), { c: 'var(--ink2)' }) + T(W - 4, H - 4, lh(last.end), { a: 'end', c: 'var(--ink2)' });
  return s + '</svg>';
}
// ---------- arc du soleil et des prières ----------
function drawArc(sp, W, H) {
  const pr = prayers(sp.s), rise = pr.sunrise, set = pr.sunset, a0 = pr.fajr - 35, a1 = pr.isha + 35;
  const hz = H * 0.66, A = H * 0.5, padX = 26;
  const X = (t) => padX + ((t - a0) / (a1 - a0)) * (W - 2 * padX);
  const Y = (t) => { const v = Math.sin((Math.PI * (t - rise)) / (set - rise)); return hz - (v >= 0 ? A * v : A * 0.3 * v); };
  const path = (t0, t1) => { let d = ''; for (let t = t0, i = 0; t <= t1 + 0.01; t += (t1 - t0) / 60, i++) d += (i ? 'L' : 'M') + X(t).toFixed(1) + ',' + Y(t).toFixed(1); return d; };
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><defs><radialGradient id="sg"><stop offset="0" stop-color="#FFF4D6"/><stop offset=".35" stop-color="#FFD27A" stop-opacity=".9"/><stop offset="1" stop-color="#FFB547" stop-opacity="0"/></radialGradient></defs>';
  s += '<line x1="0" x2="' + W + '" y1="' + hz + '" y2="' + hz + '" stroke="var(--line2)"/>';
  s += '<path d="' + path(a0, a1) + '" stroke="var(--ink4)" stroke-width="1.5"/>';
  const now = sp.now;
  if (now != null && now > a0) s += '<path class="draw" pathLength="1" d="' + path(a0, Math.min(now, a1)) + '" stroke="var(--ink)" stroke-width="2"/>';
  const lab = { fajr: 'below', dhuhr: 'above', asr: 'above', maghrib: 'above', isha: 'below' };
  for (const k of PRAYERS) {
    const t = pr[k], x = X(t), y = Y(t), done = now != null && now >= t, up = lab[k] === 'above';
    s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.5" fill="' + (done ? 'var(--c-faith)' : 'rgba(7,10,28,.9)') + '" stroke="var(--c-faith)" stroke-width="1.6"/>';
    const side = k === 'asr' || k === 'maghrib', ly = side ? y - 22 : up ? y - 24 : y + 20, anchor = k === 'fajr' || side ? 'start' : k === 'isha' ? 'end' : 'middle', lx = k === 'fajr' ? x - 6 : k === 'isha' ? x + 6 : side ? x + 9 : x;
    s += T(lx, ly, PNAME[k], { a: anchor, fs: 11.5, c: 'var(--ink2)' }) + T(lx, ly + 13, hm(t), { a: anchor, fs: 12, fw: 600, c: 'var(--ink)' });
  }
  s += T(X(rise), hz + 16, 'lever ' + hm(rise), { a: 'middle', fs: 10.5 }) ;
  if (now != null) {
    const tn = clamp(now, a0, a1), x = X(tn), y = Y(tn), day = now >= rise && now <= set;
    if (day) s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="22" fill="url(#sg)" stroke="none"/><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="6.5" fill="#FFF4D6" stroke="none"/>';
    else s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="7" fill="#E8ECFF" stroke="none"/><circle cx="' + (x + 3.5).toFixed(1) + '" cy="' + (y - 2.5).toFixed(1) + '" r="6" fill="var(--sky2)" stroke="none"/>';
  }
  return s + '</svg>';
}
const DRAW = { line: drawLine, xy: drawXY, bars: drawBars, spark: drawSpark, hyp: drawHyp, arc: drawArc };

// ---------- survol : réticule et bulle ----------
function hover(el) {
  if (el._hov) return; el._hov = true; let k = 0;
  const show = (cx) => {
    const pts = el._pts; if (!pts || !pts.length) return;
    let best = pts[0]; for (const p of pts) if (Math.abs(p.x - cx) < Math.abs(best.x - cx)) best = p;
    const svg = el.querySelector('svg'); if (!svg) return;
    let g = svg.querySelector('.hv'); if (!g) { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'hv'); svg.appendChild(g); }
    const G = el._geo || { T: 0, B: el.clientHeight, c: 'var(--ink)' };
    g.innerHTML = '<line class="xh" x1="' + best.x + '" x2="' + best.x + '" y1="' + G.T + '" y2="' + G.B + '"/><circle cx="' + best.x + '" cy="' + best.y + '" r="5" fill="' + G.c + '" stroke="rgba(7,10,28,.95)" stroke-width="2"/>';
    let tip = el.querySelector('.tip'); if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; el.appendChild(tip); }
    tip.innerHTML = '<b>' + esc(best.v) + '</b><span>' + esc(best.lab) + '</span>';
    const w = tip.offsetWidth || 90; tip.style.left = clamp(best.x, w / 2, el.clientWidth - w / 2) + 'px'; tip.style.top = Math.max(-46, best.y - 58) + 'px'; tip.style.opacity = '1';
  };
  const hide = () => { const g = el.querySelector('.hv'), tip = el.querySelector('.tip'); if (g) g.innerHTML = ''; if (tip) tip.style.opacity = '0'; };
  const pos = (e) => e.clientX - el.getBoundingClientRect().left;
  el.addEventListener('pointerdown', (e) => { clearTimeout(k); show(pos(e)); });
  el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons || e.pressure) { clearTimeout(k); show(pos(e)); } });
  el.addEventListener('pointerup', () => { clearTimeout(k); k = setTimeout(hide, 2200); });
  el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
}

// ---------- tracé miniature ----------
function routeSvg(shape, color = 'var(--c-kcal)', size = 100) {
  if (!shape || shape.length < 2) return '<svg viewBox="0 0 24 24" style="width:34px;height:34px;color:var(--ink3)"><circle cx="14" cy="4.5" r="2"/><path d="M6 21l4-6 3 3 2-6M9 9l3-2 3 3 3 1M10 15l-2-4"/></svg>';
  const k = Math.cos(rad(mean(shape.map((p) => p[0]))));
  const xs = shape.map((p) => p[1] * k), ys = shape.map((p) => -p[0]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), sc = (size - 20) / Math.max(x1 - x0, y1 - y0, 1e-9);
  const ox = (size - (x1 - x0) * sc) / 2, oy = (size - (y1 - y0) * sc) / 2;
  const P2 = shape.map((p, i) => [ox + (xs[i] - x0) * sc, oy + (ys[i] - y0) * sc]);
  const d = P2.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
  const a = P2[0], b = P2[P2.length - 1];
  return '<svg viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true"><path d="' + d + '" stroke="' + color + '" stroke-width="3" vector-effect="non-scaling-stroke"/><circle cx="' + a[0].toFixed(1) + '" cy="' + a[1].toFixed(1) + '" r="4" fill="var(--ink)" stroke="none"/><circle cx="' + b[0].toFixed(1) + '" cy="' + b[1].toFixed(1) + '" r="4" fill="' + color + '" stroke="rgba(7,10,28,.9)" stroke-width="2"/></svg>';
}
