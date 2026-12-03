// Schémas animés des exercices : un personnage en traits, vu de profil ou de face,
// qui passe de la position de départ à la position d'arrivée en boucle (SMIL).
// Angles en degrés : 0 = vers le bas, 90 = vers l'avant (droite), 180 = vers le haut, −90 = vers l'arrière.

const SEGL = { torso: 46, neck: 7, head: 9, ua: 27, fa: 25, th: 38, sh: 37, foot: 11 };
const mvp = (p, a, L) => [p[0] + Math.sin(rad(a)) * L, p[1] + Math.cos(rad(a)) * L];
const GROUND = 162;

/** Vue de profil : positions des articulations à partir des angles. */
function poseSide(p) {
  const A = (k, d) => (p[k] != null ? p[k] : d);
  const t = A('t', 180), off = p.rel ? t - 180 : 0;
  const ua = A('ua', 0) + off, fa = A('fa', 0) + off, ua2 = A('ua2', A('ua', 0)) + off, fa2 = A('fa2', A('fa', 0)) + off;
  const th = A('th', 0), sh = A('sh', 0), th2 = A('th2', th), sh2 = A('sh2', sh);
  const an = p.an || 'g';
  let hip;
  if (an === 'g') hip = mvp(mvp([A('ax', 105), A('ay', 158)], sh + 180, SEGL.sh), th + 180, SEGL.th);
  else if (an === 'k') hip = mvp([A('kx', 80), A('ky', 156)], th + 180, SEGL.th);
  else if (an === 'w') { const w = [A('wx', 110), A('wy', 26)]; hip = mvp(mvp(mvp(w, fa + 180, SEGL.fa), ua + 180, SEGL.ua), t + 180, SEGL.torso); }
  else hip = [A('hx', 110), A('hy', 100)];
  const neck = mvp(hip, t, SEGL.torso), sho = [neck[0], neck[1] + A('lift', 0)];
  const head = mvp(neck, A('hd', t), SEGL.neck + SEGL.head);
  const el = mvp(sho, ua, SEGL.ua), wr = mvp(el, fa, SEGL.fa), el2 = mvp(sho, ua2, SEGL.ua), wr2 = mvp(el2, fa2, SEGL.fa);
  const kn = mvp(hip, th, SEGL.th), ak = mvp(kn, sh, SEGL.sh), kn2 = mvp(hip, th2, SEGL.th), ak2 = mvp(kn2, sh2, SEGL.sh);
  const to = mvp(ak, A('ft', 90), SEGL.foot), to2 = mvp(ak2, A('ft2', A('ft', 90)), SEGL.foot);
  const d = [Math.sin(rad(t)), Math.cos(rad(t))], arch = A('arch', 0);
  const mid = [(hip[0] + neck[0]) / 2 + d[1] * arch, (hip[1] + neck[1]) / 2 - d[0] * arch];
  return { hip, neck, sho, head, el, wr, el2, wr2, kn, ak, kn2, ak2, to, to2, mid };
}
/** Vue de face : bras et jambes symétriques (angle positif = vers l'extérieur). */
function poseFront(p) {
  const A = (k, d) => (p[k] != null ? p[k] : d);
  const cx = A('cx', 110), th = A('th', 5), sh = A('sh', 0), ua = A('ua', 8), fa = A('fa', 4);
  const side = (x0, y0, a, L, s) => [x0 + s * Math.sin(rad(a)) * L, y0 + Math.cos(rad(a)) * L];
  let hipY;
  if ((p.an || 'g') === 'g') hipY = A('ay', 158) - Math.cos(rad(th)) * SEGL.th - Math.cos(rad(sh)) * SEGL.sh;
  else if (p.an === 'w') { const shoY = A('wy', 26) - Math.cos(rad(fa)) * SEGL.fa - Math.cos(rad(ua)) * SEGL.ua; hipY = shoY - 5 + SEGL.torso; }
  else hipY = A('hy', 100);
  const neck = [cx, hipY - SEGL.torso], shoY = neck[1] + 5 + A('lift', 0), o = {};
  for (const [s, k] of [[1, 'R'], [-1, 'L']]) {
    const sho = [cx + s * 11, shoY], el = side(sho[0], sho[1], ua, SEGL.ua, s), wr = side(el[0], el[1], fa, SEGL.fa, s);
    const hp = [cx + s * 7, hipY], kn = side(hp[0], hp[1], th, SEGL.th, s), ak = side(kn[0], kn[1], sh, SEGL.sh, s);
    Object.assign(o, { ['sho' + k]: sho, ['el' + k]: el, ['wr' + k]: wr, ['hip' + k]: hp, ['kn' + k]: kn, ['ak' + k]: ak, ['to' + k]: [ak[0] + s * 8, ak[1] + 1] });
  }
  return { ...o, hip: [cx, hipY], neck, head: [cx, neck[1] - SEGL.neck - SEGL.head], wr: o.wrR, wr2: o.wrL, mid: [cx, hipY - SEGL.torso / 2] };
}
const lerpPose = (a, b, u) => { const o = { ...a }; for (const k in b) if (typeof b[k] === 'number') o[k] = (a[k] != null ? a[k] : b[k]) + (b[k] - (a[k] != null ? a[k] : b[k])) * u; else o[k] = b[k]; return o; };
const ptOf = (P, j) => { if (j.includes('+')) { const [x, y] = j.split('+'); return [(P[x][0] + P[y][0]) / 2, (P[x][1] + P[y][1]) / 2]; } return P[j]; };
const f1 = (n) => (Math.round(n * 10) / 10).toString();

/** SVG du schéma. opt.still = image fixe (position d'arrivée). */
function figSvg(F, opt = {}) {
  if (!F) return '';
  const front = F.v === 'front', solve = front ? poseFront : poseSide, N = 8;
  const frames = [];
  for (let k = 0; k <= N; k++) {
    const u = (1 - Math.cos((Math.PI * k) / N)) / 2, P = solve(lerpPose(F.a, F.b, u));
    if (F.arc) { const dy = -F.arc * 4 * u * (1 - u); for (const key in P) if (Array.isArray(P[key])) P[key] = [P[key][0], P[key][1] + dy]; }
    frames.push(P);
  }
  const seq = opt.still ? [frames[N]] : frames.concat(frames.slice(0, -1).reverse());
  const dur = (F.dur || 2.8) + 's', still = seq.length === 1;
  const anim = (attr, vals) => (still ? '' : '<animate attributeName="' + attr + '" values="' + vals.join(';') + '" dur="' + dur + '" repeatCount="indefinite" calcMode="linear"/>');
  const ink = 'var(--fig-ink,#EEF1FF)', far = 'rgba(238,241,255,.38)', hi = 'var(--c-sport)', steel = '#9AA6CF', dim = 'rgba(255,255,255,.2)';
  const H = new Set(F.hi || []);
  const pathOf = (P, js) => 'M' + js.map((j) => { const q = ptOf(P, j); return f1(q[0]) + ' ' + f1(q[1]); }).join(' L');
  const chain = (js, color, w) => { const ds = seq.map((P) => pathOf(P, js)); return '<path d="' + ds[0] + '" stroke="' + color + '" stroke-width="' + w + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + anim('d', ds) + '</path>'; };
  const torso = (color) => { const ds = seq.map((P) => 'M' + f1(P.hip[0]) + ' ' + f1(P.hip[1]) + ' Q' + f1(P.mid[0]) + ' ' + f1(P.mid[1]) + ' ' + f1(P.neck[0]) + ' ' + f1(P.neck[1])); return '<path d="' + ds[0] + '" stroke="' + color + '" stroke-width="10" fill="none" stroke-linecap="round">' + anim('d', ds) + '</path>'; };
  const dot = (j, r, fill, extra = '', dx = 0, dy = 0) => { const xs = seq.map((P) => f1(ptOf(P, j)[0] + dx)), ys = seq.map((P) => f1(ptOf(P, j)[1] + dy)); return '<circle cx="' + xs[0] + '" cy="' + ys[0] + '" r="' + r + '" fill="' + fill + '" ' + (extra.includes('stroke=') ? extra : 'stroke="none"') + '>' + anim('cx', xs) + anim('cy', ys) + '</circle>'; };
  // cadrage : on agrandit la boîte vers le haut si les bras ou la charge dépassent (mouvements au-dessus de la tête)
  let top = 0;
  for (const P of seq) for (const k in P) if (Array.isArray(P[k])) top = Math.min(top, P[k][1]);
  for (const e of F.eq || []) if (e.j) for (const P of seq) { const q = ptOf(P, e.j); if (q) top = Math.min(top, q[1] + (e.dy || 0) - (e.r || 13)); }
  for (const e of F.st || []) if (e.y != null) top = Math.min(top, e.y);
  const y0 = top < 4 ? Math.floor(top - 8) : 0;
  let s = '<svg viewBox="0 ' + y0 + ' 220 ' + (172 - y0) + '" class="figsvg" aria-hidden="true">';
  s += '<line x1="6" x2="214" y1="' + (GROUND + 0.5) + '" y2="' + (GROUND + 0.5) + '" stroke="' + dim + '" stroke-width="1.5"/>';
  for (const e of F.st || []) {
    if (e.t === 'bench') s += '<rect x="' + e.x + '" y="' + e.y + '" width="' + e.w + '" height="6" rx="3" fill="' + dim + '"/><line x1="' + (e.x + 8) + '" x2="' + (e.x + 8) + '" y1="' + (e.y + 6) + '" y2="' + GROUND + '" stroke="' + dim + '" stroke-width="3"/><line x1="' + (e.x + e.w - 8) + '" x2="' + (e.x + e.w - 8) + '" y1="' + (e.y + 6) + '" y2="' + GROUND + '" stroke="' + dim + '" stroke-width="3"/>';
    else if (e.t === 'line') s += '<line x1="' + e.p[0] + '" y1="' + e.p[1] + '" x2="' + e.q[0] + '" y2="' + e.q[1] + '" stroke="' + dim + '" stroke-width="' + (e.w || 5) + '" stroke-linecap="round"/>';
    else if (e.t === 'box') s += '<rect x="' + e.x + '" y="' + e.y + '" width="' + e.w + '" height="' + (GROUND - e.y) + '" rx="3" fill="' + dim + '"/>';
    else if (e.t === 'bar') s += '<line x1="' + e.x1 + '" x2="' + e.x2 + '" y1="' + e.y + '" y2="' + e.y + '" stroke="' + steel + '" stroke-width="4" stroke-linecap="round"/><line x1="' + e.x1 + '" x2="' + e.x1 + '" y1="' + e.y + '" y2="' + GROUND + '" stroke="' + dim + '" stroke-width="3"/><line x1="' + e.x2 + '" x2="' + e.x2 + '" y1="' + e.y + '" y2="' + GROUND + '" stroke="' + dim + '" stroke-width="3"/>';
    else if (e.t === 'pulley') s += '<circle cx="' + e.x + '" cy="' + e.y + '" r="5" fill="none" stroke="' + steel + '" stroke-width="2"/>';
    else if (e.t === 'mat') s += '<rect x="' + e.x + '" y="' + (GROUND - 3) + '" width="' + e.w + '" height="3" rx="1.5" fill="' + dim + '"/>';
  }
  for (const e of F.eq || []) if (e.t === 'cable') { const xs = seq.map((P) => f1(ptOf(P, e.j)[0])), ys = seq.map((P) => f1(ptOf(P, e.j)[1])); s += '<line x1="' + e.p[0] + '" y1="' + e.p[1] + '" x2="' + xs[0] + '" y2="' + ys[0] + '" stroke="' + steel + '" stroke-width="1.5">' + anim('x2', xs) + anim('y2', ys) + '</line><circle cx="' + e.p[0] + '" cy="' + e.p[1] + '" r="5" fill="none" stroke="' + steel + '" stroke-width="2"/>'; }
  if (front) {
    s += chain(['shoL', 'elL', 'wrL'], H.has('arms') ? hi : ink, 7) + chain(['shoR', 'elR', 'wrR'], H.has('arms') ? hi : ink, 7);
    s += chain(['hipL', 'knL', 'akL', 'toL'], H.has('legs') ? hi : ink, 8) + chain(['hipR', 'knR', 'akR', 'toR'], H.has('legs') ? hi : ink, 8);
    s += chain(['shoL', 'shoR'], H.has('torso') ? hi : ink, 7) + chain(['hipL', 'hipR'], ink, 7) + torso(H.has('torso') ? hi : ink);
  } else {
    s += chain(['sho', 'el2', 'wr2'], far, 7) + chain(['hip', 'kn2', 'ak2', 'to2'], far, 8);
    s += torso(H.has('torso') ? hi : ink);
    s += chain(['hip', 'kn', 'ak', 'to'], H.has('legs') ? hi : ink, 8) + chain(['sho', 'el', 'wr'], H.has('arms') ? hi : ink, 7);
  }
  s += dot('head', SEGL.head, ink);
  for (const e of F.eq || []) {
    const dx = e.dx || 0, dy = e.dy || 0;
    if (e.t === 'plate') s += dot(e.j, e.r || 13, 'rgba(10,14,34,.85)', 'stroke="' + steel + '" stroke-width="4"', dx, dy);
    else if (e.t === 'db') s += dot(e.j, e.r || 6, steel, '', dx, dy);
    else if (e.t === 'ball') s += dot(e.j, e.r || 9, '#C9A47A', '', dx, dy);
    else if (e.t === 'kb') s += dot(e.j, 8, steel, '', dx, (dy || 0) + 9) + dot(e.j, 4, 'none', 'stroke="' + steel + '" stroke-width="2.5"', dx, dy + 1);
    else if (e.t === 'pad') s += dot(e.j, 5, steel, '', dx, dy);
    else if (e.t === 'band') s += dot(e.j, 3.5, 'var(--c-hrv)', '', dx, dy);
    else if (e.t === 'wheel') s += dot(e.j, 7, 'none', 'stroke="' + steel + '" stroke-width="3"', dx, dy + 6);
    else if (e.t === 'sole') { const ds = seq.map((P) => { const a = P.ak, b = P.to, ux = b[0] - a[0], uy = b[1] - a[1], L = Math.hypot(ux, uy) || 1, nx = uy / L, ny = -ux / L; return 'M' + f1(a[0] - (ux / L) * 8 - nx * 5) + ' ' + f1(a[1] - (uy / L) * 8 - ny * 5) + ' L' + f1(b[0] + (ux / L) * 10 - nx * 5) + ' ' + f1(b[1] + (uy / L) * 10 - ny * 5); }); s += '<path d="' + ds[0] + '" stroke="' + steel + '" stroke-width="4" stroke-linecap="round">' + anim('d', ds) + '</path>'; }
  }
  return s + '</svg>';
}
