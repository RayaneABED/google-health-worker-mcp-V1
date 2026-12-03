// Le ciel du jour au-dessus d'Argenteuil : la vraie hauteur du soleil et de la lune
// minute par minute, les crépuscules qui fixent le fajr (−18°) et le ʿishāʾ (−17°),
// et la lune avec sa phase réelle. Formules de position simplifiées (type SunCalc).

const J2000 = 946728000000, RADS = Math.PI / 180, OBL = 23.4397 * RADS;
const dJ = (ms) => (ms - J2000) / 864e5;
function raDec(l, b) { return { ra: Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)), dec: Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l)) }; }
function altOf(d, c) { const th = RADS * (280.16 + 360.9856235 * d) + RADS * LNG, H = th - c.ra, phi = RADS * LAT; return Math.asin(Math.sin(phi) * Math.sin(c.dec) + Math.cos(phi) * Math.cos(c.dec) * Math.cos(H)) / RADS; }
function sunEcl(d) { const M = RADS * (357.5291 + 0.98560028 * d), C = RADS * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)); return M + C + RADS * 102.9372 + Math.PI; }
function sunAlt(ms) { const d = dJ(ms); return altOf(d, raDec(sunEcl(d), 0)); }
function moonPos(ms) {
  const d = dJ(ms), L = RADS * (218.316 + 13.176396 * d), M = RADS * (134.963 + 13.064993 * d), F = RADS * (93.272 + 13.22935 * d);
  const c = raDec(L + RADS * 6.289 * Math.sin(M), RADS * 5.128 * Math.sin(F));
  return { ...c, dist: 385001 - 20905 * Math.cos(M), alt: altOf(d, c) };
}
function moonIllum(ms) {
  const d = dJ(ms), s = raDec(sunEcl(d), 0), m = moonPos(ms), sd = 149598000;
  const phi = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
  const inc = Math.atan2(sd * Math.sin(phi), m.dist - sd * Math.cos(phi));
  const ang = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
  return { f: (1 + Math.cos(inc)) / 2, phase: 0.5 + (0.5 * inc * (ang < 0 ? -1 : 1)) / Math.PI };
}
/** La lune avec sa partie éclairée : à droite quand elle croît, à gauche quand elle décroît. */
function moonShape(cx, cy, r, f, waxing, fill) {
  const rx = Math.abs(1 - 2 * f) * r, cr = f < 0.5, top = cx.toFixed(1) + ' ' + (cy - r).toFixed(1), bot = cx.toFixed(1) + ' ' + (cy + r).toFixed(1);
  const limb = waxing ? 1 : 0, term = waxing ? (cr ? 0 : 1) : cr ? 1 : 0;
  return '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r + '" fill="rgba(150,165,230,.16)" stroke="none"/><path d="M' + top + ' A' + r + ' ' + r + ' 0 0 ' + limb + ' ' + bot + ' A' + rx.toFixed(2) + ' ' + r + ' 0 0 ' + term + ' ' + top + 'Z" fill="' + fill + '" stroke="none"/>';
}
function drawSky(sp, W, H) {
  const s = sp.s, pr = prayers(s), id = 'k' + ++chN, d0 = parisMs(s, 0), at = (m) => d0 + m * 60000;
  const sun = [], moon = [];
  for (let m = 0; m <= 1440; m += 6) sun.push([m, sunAlt(at(m))]);
  for (let m = 0; m <= 1440; m += 12) moon.push([m, moonPos(at(m)).alt]);
  const maxA = Math.max(14, ...sun.map((x) => x[1]), ...moon.map((x) => x[1])) + 3;
  const top = 30, hz = Math.round(H * 0.6), bot = H - 22, X = (m) => 12 + (m / 1440) * (W - 24);
  const Y = (a) => (a >= 0 ? hz - (a / maxA) * (hz - top) : hz + (1 - Math.exp(a / 15)) * (bot - hz - 2));
  const sunAt = (m) => { const i = clamp(Math.floor(m / 6), 0, sun.length - 2), u = (m - sun[i][0]) / 6; return sun[i][1] + (sun[i + 1][1] - sun[i][1]) * u; };
  const path = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
  const off = (a) => clamp((Y(a) - top) / (bot - top), 0, 1).toFixed(3);
  const now = sp.now, nA = now != null ? sunAlt(at(now)) : null, night = nA == null ? 0 : clamp((-nA - 4) / 10, 0, 1);
  let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><defs>';
  g += '<linearGradient id="' + id + 's" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + top + '" y2="' + bot + '"><stop offset="0" stop-color="#FFF6D8"/><stop offset="' + off(maxA * 0.45) + '" stop-color="#FFD670"/><stop offset="' + off(1) + '" stop-color="#FF9D4D"/><stop offset="' + off(-5) + '" stop-color="#F0607A"/><stop offset="' + off(-11) + '" stop-color="#A77BFF"/><stop offset="' + off(-18) + '" stop-color="#5D6CFF"/><stop offset="1" stop-color="rgba(93,108,255,.25)"/></linearGradient>';
  g += '<linearGradient id="' + id + 't" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + Y(maxA) + '" y2="' + hz + '"><stop offset="0" stop-color="#FFE3A3" stop-opacity=".42"/><stop offset=".6" stop-color="#FFB46B" stop-opacity=".18"/><stop offset="1" stop-color="#FF8F6B" stop-opacity=".05"/></linearGradient>';
  g += '<radialGradient id="' + id + 'g"><stop offset="0" stop-color="#FFF7DF"/><stop offset=".25" stop-color="#FFD98A" stop-opacity=".85"/><stop offset=".6" stop-color="#FFAA55" stop-opacity=".25"/><stop offset="1" stop-color="#FF8A3D" stop-opacity="0"/></radialGradient>';
  g += '<radialGradient id="' + id + 'm"><stop offset="0" stop-color="#E9EEFF" stop-opacity=".55"/><stop offset="1" stop-color="#E9EEFF" stop-opacity="0"/></radialGradient>';
  g += '<radialGradient id="' + id + 'd"><stop offset="0" stop-color="#FFA36B" stop-opacity=".62"/><stop offset=".4" stop-color="#EE6F8C" stop-opacity=".26"/><stop offset="1" stop-color="#8E6BFF" stop-opacity="0"/></radialGradient>';
  g += '<linearGradient id="' + id + 'h" gradientUnits="userSpaceOnUse" x1="0" x2="' + W + '" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".12" stop-color="#fff" stop-opacity=".38"/><stop offset=".88" stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>';
  g += '<linearGradient id="' + id + 'a" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + (hz - 30) + '" y2="' + hz + '"><stop offset="0" stop-color="' + (nA != null && nA > 4 ? '#9FC2FF' : '#B48CFF') + '" stop-opacity="0"/><stop offset="1" stop-color="' + (nA != null && nA > 4 ? '#9FC2FF' : '#B48CFF') + '" stop-opacity="' + (nA != null && nA > 4 ? '.16' : '.12') + '"/></linearGradient>';
  g += '<linearGradient id="' + id + 'u" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + hz + '" y2="' + H + '"><stop offset="0" stop-color="#03051A" stop-opacity="0"/><stop offset=".35" stop-color="#03051A" stop-opacity=".16"/><stop offset="1" stop-color="#03051A" stop-opacity=".4"/></linearGradient>';
  g += '<linearGradient id="' + id + 'e" gradientUnits="userSpaceOnUse" x1="0" x2="' + W + '" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".22" stop-color="#fff"/><stop offset=".78" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>';
  g += '<mask id="' + id + 'k"><rect width="' + W + '" height="' + H + '" fill="url(#' + id + 'e)" stroke="none"/></mask><clipPath id="' + id + 'c"><rect x="0" y="0" width="' + W + '" height="' + hz + '"/></clipPath>';
  g += '<filter id="' + id + 'b" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="3.5"/></filter></defs>';
  // étoiles de la nuit en cours
  if (night > 0) { let seed = Number(s.replace(/-/g, '')) % 9973; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 26; i++) { const x = 8 + rnd() * (W - 16), y = 6 + rnd() * (hz - 30), r = rnd() < 0.2 ? 1.3 : 0.8; g += '<circle class="st" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="#fff" style="opacity:' + (night * (0.35 + rnd() * 0.6)).toFixed(2) + ';animation-delay:' + (rnd() * 3).toFixed(2) + 's" stroke="none"/>'; } }
  // le sol sous l'horizon, la brume au ras de l'horizon, la lueur du crépuscule
  g += '<g mask="url(#' + id + 'k)"><rect x="0" y="' + hz + '" width="' + W + '" height="' + (H - hz) + '" fill="url(#' + id + 'u)" stroke="none"/><rect x="0" y="' + (hz - 30) + '" width="' + W + '" height="30" fill="url(#' + id + 'a)" stroke="none"/></g>';
  const dome = sun.filter((p) => p[1] >= 0);
  if (dome.length > 1) g += '<path d="' + path(dome) + 'L' + X(lastOf(dome)[0]).toFixed(1) + ' ' + hz + 'L' + X(dome[0][0]).toFixed(1) + ' ' + hz + 'Z" fill="url(#' + id + 't)" opacity="' + (1 - night * 0.45).toFixed(2) + '" stroke="none"/>';
  if (now != null && nA > -13 && nA < 7) { const k = clamp(1 - Math.abs(nA + 3) / 10, 0, 1); g += '<ellipse cx="' + X(now).toFixed(1) + '" cy="' + hz + '" rx="' + (W * 0.24).toFixed(1) + '" ry="' + ((hz - top) * 0.62).toFixed(1) + '" fill="url(#' + id + 'd)" opacity="' + k.toFixed(2) + '" clip-path="url(#' + id + 'c)" stroke="none"/>'; }
  g += '<line x1="0" x2="' + W + '" y1="' + Y(-18).toFixed(1) + '" y2="' + Y(-18).toFixed(1) + '" stroke="rgba(160,170,255,.22)" stroke-dasharray="2 4"/>' + T(W - 6, Y(-18) - 4, '−18°', { a: 'end', fs: 9.5, c: 'rgba(190,195,255,.55)' });
  g += '<line x1="0" x2="' + W + '" y1="' + hz + '" y2="' + hz + '" stroke="url(#' + id + 'h)" stroke-width="1"/>';
  // la lune, puis le soleil
  g += '<path d="' + path(moon) + '" stroke="rgba(214,222,255,.38)" stroke-width="1.6" stroke-dasharray="0.1 5" stroke-linecap="round" fill="none"/>';
  const day = sun.filter((p) => p[1] >= -1.5);
  if (day.length > 1) g += '<path d="' + path(day) + '" stroke="#FFC766" stroke-width="7" opacity=".45" filter="url(#' + id + 'b)" fill="none"/>';
  g += '<path d="' + path(sun) + '" stroke="url(#' + id + 's)" stroke-width="2.6" stroke-linecap="round" fill="none"/>';
  if (now != null) g += '<path class="draw" pathLength="1" d="' + path(sun.filter((p) => p[0] <= now).concat([[now, nA]])) + '" stroke="#fff" stroke-width="1.1" opacity=".55" fill="none"/>';
  // lever et coucher
  // au-dessus de l'horizon, du côté où la courbe est sous l'horizon : rien ne se croise
  const lab = (m, t, side) => T(X(m) + (side < 0 ? -6 : 6), hz - 6, t, { a: side < 0 ? 'end' : 'start', fs: 10, c: 'rgba(255,255,255,.7)' });
  g += lab(pr.sunrise, 'lever ' + hm(pr.sunrise), -1) + lab(pr.sunset, 'coucher ' + hm(pr.sunset), 1);
  // les cinq prières sur la courbe du soleil
  const np = now != null ? nextPrayer() : null;
  for (const k of PRAYERS) {
    const m = pr[k], x = X(m), y = Y(sunAt(m)), done = now != null && now >= m, nxt = np && np.k === k && np.date === s;
    if (nxt) g += '<circle class="pulse" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5" fill="none" stroke="#FFE7A8" stroke-width="1.5"/>';
    g += '<rect x="' + (x - 4).toFixed(1) + '" y="' + (y - 4).toFixed(1) + '" width="8" height="8" rx="1.5" transform="rotate(45 ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')" fill="' + (done ? '#FFE3A0' : 'rgba(7,10,28,.92)') + '" stroke="#FFE3A0" stroke-width="1.4"/>';
    if (nxt) { const near = now != null && Math.abs(X(now) - x) < 46, below = y < top + 30 || near, ly = below ? y + 24 : y - 14, a = x < 60 ? 'start' : x > W - 60 ? 'end' : 'middle'; g += T(x, ly, PNAME[k] + ' ' + hm(m), { a, fs: 11.5, fw: 600, c: '#FFE7A8', halo: true }); }
  }
  // maintenant : le soleil et la lune à leur vraie place
  if (now != null) {
    const x = X(now), ys = Y(nA), mp = moonPos(at(now)), ym = Y(mp.alt), il = moonIllum(at(now)), wax = il.phase < 0.5;
    g += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (top - 8) + '" y2="' + (bot + 2) + '" stroke="rgba(255,255,255,.22)" stroke-dasharray="2 3"/>';
    g += T(x, H - 5, hm(now), { a: x < 24 ? 'start' : x > W - 24 ? 'end' : 'middle', fs: 10.5, fw: 600, c: 'rgba(255,255,255,.8)' });
    const mUp = mp.alt > 0;
    g += (mUp ? '<circle cx="' + x.toFixed(1) + '" cy="' + ym.toFixed(1) + '" r="22" fill="url(#' + id + 'm)" stroke="none"/>' : '') + '<g opacity="' + (mUp ? 1 : 0.45) + '">' + moonShape(x, ym, 8, il.f, wax, '#EEF2FF') + '</g>';
    if (nA > -2) g += '<circle cx="' + x.toFixed(1) + '" cy="' + ys.toFixed(1) + '" r="30" fill="url(#' + id + 'g)" stroke="none"/><circle cx="' + x.toFixed(1) + '" cy="' + ys.toFixed(1) + '" r="7" fill="#FFF7E2" stroke="none"/>';
    else if (nA > -18) g += '<circle cx="' + x.toFixed(1) + '" cy="' + ys.toFixed(1) + '" r="4" fill="#FFB766" opacity=".5" stroke="none"/>';
    const sw = Math.round(nA), info = 'Soleil ' + (sw > 0 ? '+' : sw < 0 ? '−' : '') + Math.abs(sw) + '°, lune ' + Math.round(il.f * 100) + ' %, ' + (wax ? 'croissante' : 'décroissante');
    g += T(12, 14, info, { fs: 10.5, c: 'rgba(255,255,255,.62)' });
  }
  const dl = pr.sunset - pr.sunrise;
  g += T(W - 12, 14, 'jour ' + Math.floor(dl / 60) + ' h ' + pad(Math.round(dl % 60)), { a: 'end', fs: 10.5, c: 'rgba(255,255,255,.62)' });
  for (const hh of [0, 6, 12, 18, 24]) if (now == null || Math.abs(X(hh * 60) - X(now)) > 32) g += T(X(hh * 60), H - 5, hh + ' h', { a: hh === 0 ? 'start' : hh === 24 ? 'end' : 'middle', fs: 9.5, c: 'rgba(255,255,255,.38)' });
  return g + '</svg>';
}
DRAW.sky = drawSky;
