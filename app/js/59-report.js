// Le rapport du soir, en premier plan : écrit chaque soir par Claude à partir de toutes
// tes données, affiché en haut d'Aujourd'hui le soir même et jusqu'au lendemain midi.

function reportFor(s, isT) {
  const d = day(s);
  if (d.analysis && d.analysis.text) return { s, a: d.analysis, label: 'Rapport du soir' };
  if (isT && nowMin() < 14 * 60) { const y = addD(s, -1), dy = day(y); if (dy.analysis && dy.analysis.text) return { s: y, a: dy.analysis, label: 'Rapport d’hier soir' }; }
  return null;
}
/** L'heure d'écriture : ISO, ou « jj/mm/aaaa hh:mm » écrit par le serveur. Jamais de date invalide. */
function atTime(at) {
  const s = String(at || '');
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) { const t = Date.parse(s); return Number.isFinite(t) ? hm(minOf(t)) : ''; }
  const m = /(\d{1,2}):(\d{2})/.exec(s); return m ? pad(+m[1]) + ':' + m[2] : '';
}
function parseReport(text) {
  const out = []; let cur = null;
  for (const raw of String(text || '').split('\n')) {
    const l = raw.trim(); if (!l) continue;
    const m = /^#{1,4}\s*(.+)$/.exec(l);
    if (m) { cur = { h: m[1].replace(/\*\*/g, '').trim(), lines: [] }; out.push(cur); continue; }
    if (!cur) { cur = { h: '', lines: [] }; out.push(cur); }
    cur.lines.push(l.replace(/\*\*/g, ''));
  }
  return out;
}
const isBul = (l) => /^[-•*]\s+/.test(l);
function reportBody(secs) {
  return secs.map((sec, i) => {
    const verdict = i === 0, txt = sec.lines.filter((l) => !isBul(l)), bul = sec.lines.filter(isBul);
    return '<div class="rsec' + (verdict ? ' v' : '') + '">' + (sec.h && !verdict ? '<h3>' + esc(sec.h) + '</h3>' : '') + txt.map((l) => '<p>' + esc(l) + '</p>').join('') + (bul.length ? '<ul class="ls">' + bul.map((l) => '<li>' + esc(l.replace(/^[-•*]\s+/, '')) + '</li>').join('') + '</ul>' : '') + '</div>';
  }).join('');
}
function reportCard(s, isT) {
  const r = reportFor(s, isT); if (!r) return '';
  const secs = parseReport(r.a.text), first = secs.length ? secs[0].lines[0] || '' : '';
  const tm = atTime(r.a.at), when = tm ? ', ' + tm : '';
  if (LS.get('rep:' + r.s)) return '<section class="pane tight rise" style="--i:0"><button class="repbar" data-act="repopen" data-d="' + r.s + '"><span class="tx"><b>' + esc(r.label) + '</b><span>' + esc(first) + '</span></span>' + IC.chev + '</button></section>';
  return '<section class="pane report rise" style="--i:0"><div class="ph"><h2>' + esc(r.label) + '</h2><span class="small dim">' + esc(cap(dShort(r.s))) + esc(when) + '</span></div>' + reportBody(secs) + '<div class="btns"><button class="btn" data-act="repread" data-d="' + r.s + '">' + IC.check + 'Lu. Au travail.</button></div></section>';
}
function reportOpen(s) {
  const d = day(s);
  if (!(d.analysis && d.analysis.text)) return toast('Ton rapport arrive vers 23:10, en haut d’Aujourd’hui.');
  openSheet('<h2>Rapport du soir</h2><p class="small mut">' + esc(cap(dLong(s))) + '</p><div class="report" style="margin-top:12px">' + reportBody(parseReport(d.analysis.text)) + '</div>');
}
ACT.repread = (b) => { LS.set('rep:' + b.dataset.d, 1); render(); };
ACT.repopen = (b) => { LS.del('rep:' + b.dataset.d); render(); };
