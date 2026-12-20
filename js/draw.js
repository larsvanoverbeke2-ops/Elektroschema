/* Tekent de drie schema's als SVG. Elke functie geeft { svg, box: [x, y, w, h] } terug.
   edit = true voegt klikvlakken en selectie toe; bij afdrukken staat dat uit. */
'use strict';

const G = (inner, tr, attr = '') => `<g${tr ? ` transform="${tr}"` : ''} ${attr}>${inner}</g>`;
const LIJN = 'fill="none" stroke="currentColor" stroke-width="1.4"';
const HIT = (x, y, w, h, t, id, extra = '') => `<rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}" data-t="${t}" data-id="${id}" ${extra}/>`;

/* kam-teken (wand) langs een verticale leiding */
const KAM = (x, y) => PA(`M${x + 7} ${y - 5}L${x} ${y - 5}L${x} ${y + 5}L${x + 7} ${y + 5}M${x} ${y}L${x + 7} ${y}`);
function plaatsTeken(p, x, y) {
  const links = x - 14;
  switch (p) {
    case 'wand': return KAM(links, y - 18) + KAM(links, y + 18);
    case 'wandbuis': return KAM(links, y - 20) + CI(links + 3, y, 4) + KAM(links, y + 20);
    case 'op': return KAM(x + 5, y - 18) + KAM(x + 5, y + 18);
    case 'opbuis': return KAM(x + 5, y - 20) + CI(x + 9, y, 4) + KAM(x + 5, y + 20);
    case 'grond': return PA(`M${x - 5} ${y - 9}L${x - 5} ${y + 9}M${x - 9} ${y - 6}L${x - 9} ${y + 6}M${x - 13} ${y - 3}L${x - 13} ${y + 3}`);
    case 'lucht': return CI(x, y, 5);
  }
  return '';
}
/* verticale tekst, gecentreerd op y */
const VT = (x, y, t, s = 10, extra = '', a = 'middle') => `<text transform="translate(${x} ${y}) rotate(-90)" font-size="${s}" text-anchor="${a}" fill="currentColor" stroke="none" ${extra}>${t}</text>`;
const kabelSvg = k => esc(k.type) + ' ' + (k.brand ? (/ca$/.test(k.brand) ? `${esc(k.brand.slice(0, -2))}<tspan font-size="7" dy="2">ca</tspan><tspan dy="-2"> </tspan>` : esc(k.brand) + ' ') : '') + esc(k.aantal + nlNum(k.sectie));
const kabelV = (k, x, y, len) => L(x, y, x, y - len) + plaatsTeken(k.plaats, x, y - len / 2) +
  VT(x + (k.plaats.startsWith('op') ? 25 : 14), y - len / 2, kabelSvg(k)) + (k.txt ? VT(x - 24, y - len / 2, esc(k.txt), 9.5) : '');
const IK = (x, y, v) => v ? G(RE(-14, -9, 28, 11.5) + TX(0, 0, v, 9.5), `translate(${x} ${y}) rotate(-90)`) : '';

/* toestellen in een verticale lijn: onderaan op y, hoogte 46 */
const MES = (x, y) => L(x, y, x, y - 13) + L(x, y - 13, x - 9, y - 33) + L(x, y - 33, x, y - 46);
const AUT = (x, y) => MES(x, y) + `<rect x="-2" y="-4.5" width="4" height="9" rx="1" fill="currentColor" transform="translate(${x - 9.6} ${y - 28.5}) rotate(-24)"/>`;
const HS = (x, y) => MES(x, y) + L(x - 6, y - 36, x + 6, y - 36) + `<circle cx="${x}" cy="${y - 33}" r="3" fill="#fff"/>`;
const ZEK = (x, y) => L(x, y, x, y - 46) + RE(x - 5, y - 34, 10, 22);
const TB = (x, y, t, s = 11, a = 'start') => TX(x, y, t, s, a, 'font-weight="700"');

/* horizontale tak met symbolen, start op (0,0) */
function tak(p, edit, sel) {
  let s = '', pen = 16, prev = 0;
  p.items.forEach(it => {
    let { l, r, b, o } = symInfo(it); const sx = pen - b[0], n = +o.x || 1, rep = it.sym === 'licht' && n > 1 && n <= 4 ? n : 1;
    if (rep > 1) { r = 26 * (rep - 1); b = [b[0], b[1] + r]; s += L(sx, 0, sx + r, 0); }
    s += L(prev, 0, sx + l, 0);
    if (edit && sel && sel.item === it.id) s += `<rect class="selbox" x="${sx + b[0] - 3}" y="-21" width="${b[1] - b[0] + 6}" height="42"/>`;
    for (let i = 0; i < rep; i++) s += G(symDraw(it), `translate(${sx + 26 * i} 0)`);
    if (n > 1 && rep === 1) s += TX(sx + b[1] + 1, -10, 'x' + n, 9);
    if (o.W) s += TX(sx, 24, o.W + ' W', 8);
    if (edit) s += HIT(sx + b[0] - 2, -20, b[1] - b[0] + 4, 40, 'punt', p.id, `data-item="${it.id}"`);
    prev = sx + r; pen = sx + b[1] + 9;
  });
  if (p.txt) { s += TX(pen + 1, 4, p.txt, 9, 'start'); pen += p.txt.length * 5 + 6; }
  return { s, w: pen };
}

/* een kring met enkel een vast toestel wordt recht naar boven getekend */
const KANTEL = ['scheer', 'data', 'trafo', 'bel', 'zoem', 'slot', 'tl', 'proj'];
const HOOGTE = { impuls: 8, tijd: 8, klok: 8, thermo: 8, beweg: 15, doos: 9, druk: 9, drukv: 9, motor: 11, diep: 9, laad: 16, nood: 12 };
const isStapel = k => k.punten.length === 1 && k.punten[0].items.some(i => SYM[i.sym].vast || i.sym === 'pv');
const invul = (v, n = 5) => v ? esc(v) : '_'.repeat(n);
function stapel(p, edit, sel) { /* start op (0,0) en gaat omhoog */
  let s = '', y = -10, prev = 0, w = 60;
  const hit = (it, x, yy, ww, h) => (edit && sel && sel.item === it.id ? `<rect class="selbox" x="${x}" y="${yy}" width="${ww}" height="${h}"/>` : '') + (edit ? HIT(x, yy, ww, h, 'punt', p.id, `data-item="${it.id}"`) : '');
  const strings = p.items.some(i => i.sym === 'omv') ? p.items.filter(i => i.sym === 'pv') : [];
  p.items.forEach(it => {
    if (strings.includes(it)) return;
    const { l, r, b, o } = symInfo(it);
    if (it.sym === 'omv') {
      const n = strings.length, x0 = -36, x1 = Math.max(80, 84 * (n - 1) + 36), top = y - 36;
      s += L(0, prev, 0, y) + `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="36" stroke-width="2"/>` + L(x0, y, x1, top) + PA(`M${x0 + 5} ${top + 7}L${x0 + 19} ${top + 7}M${x0 + 5} ${top + 11}L${x0 + 8} ${top + 11}M${x0 + 10.5} ${top + 11}L${x0 + 13.5} ${top + 11}M${x0 + 16} ${top + 11}L${x0 + 19} ${top + 11}`) + SIN(x1 - 20, y - 9, 14);
      [`Merk: ${invul(o.merk)}`, `Type: ${invul(o.type)}`, `S/N: ${invul(o.sn)}`, `P: ${invul(o.Pdc, 4)} kW (DC)`, `P: ${invul(o.Pac, 4)} kW (AC)`].forEach((t, i) => s += `<text x="26" y="${y + 13 + i * 12}" font-size="10" fill="currentColor" stroke="none">${t}</text>`);
      s += hit(it, x0 - 2, top - 2, x1 - x0 + 4, 40); w = Math.max(w, x1 + 12, 120);
      strings.forEach((q, i) => {
        const a = { ...(q.o || {}) }, x = 84 * i, yp = top - 112;
        s += L(x, top, x, yp) + TX(x - 5, top - 5, 'S' + (i + 1), 10, 'end') + VT(x + 13, top - 58, esc(a.kabel || 'Solar 2x4 + PE 1x4')) + RE(x - 13, yp - 50, 26, 50) + PA(`M${x - 13} ${yp - 50}L${x} ${yp - 32}L${x + 13} ${yp - 50}`);
        if (a.x) s += VT(x - 18, yp - 25, 'x' + a.x);
        [`Merk: ${invul(a.merk)}`, `Type: ${invul(a.type)}`, `Pmax: ${invul(a.Wp, 4)} Wp`, `Umax: ${invul(a.Umax, 4)} V`].forEach((t, j) => s += VT(x - 15 + j * 13, yp - 58, t, 9.5, '', 'start'));
        s += hit(q, x - 24, yp - 136, 54, 138);
        w = Math.max(w, x + 48);
      });
      y = strings.length ? top - 250 : top; prev = strings.length ? null : top; y -= 8; return;
    }
    const kantel = SYM[it.sym].stopc || KANTEL.includes(it.sym), licht = SYM[it.sym].licht && !kantel && it.sym !== 'nood';
    const onder = kantel ? -b[0] : licht ? 8 : it.sym === 'pv' ? 12 : SYM[it.sym].cat === 'Schakelaars' && !HOOGTE[it.sym] ? 5 : HOOGTE[it.sym] || 12, boven = kantel ? b[1] : licht ? 8 : SYM[it.sym].cat === 'Schakelaars' ? Math.max(onder, 17) : onder;
    const cy = y - onder, aan = kantel ? cy - l : licht ? cy : cy + onder, uit = kantel ? cy - r : licht ? cy : cy - (onder < boven ? 5 : onder);
    if (prev !== null) s += L(0, prev, 0, aan);
    s += G(symDraw(it), `translate(0 ${cy})${kantel ? ' rotate(-90)' : ''}`);
    if (+o.x > 1) s += TX(14, cy - 10, 'x' + o.x, 9, 'start');
    if (o.W) s += TX(20, cy + 4, o.W + ' W', 8, 'start');
    s += hit(it, -20, cy - boven - 2, 40, onder + boven + 4);
    prev = uit; y = cy - boven - (kantel ? 1 : 8);
  });
  if (p.txt) { s += TX(0, y - 4, p.txt, 9); y -= 14; w = Math.max(w, p.txt.length * 2.6 + 12); }
  return { s, w, h: -y };
}

const RIJ = 50, LM = 46, STUK = 92;
function tekenEendraad(P, edit, sel) {
  const N = nummering(P);
  let top = 0, svg = '';
  const isSel = (t, id) => edit && sel && sel.t === t && sel.id === id;

  function kring(k, x0, y0) {
    const x = x0 + LM, stap = isStapel(k), t1 = stap ? stapel(k.punten[0], edit, sel) : null, takken = stap ? [] : k.punten.map(p => tak(p, edit, sel));
    const stukken = [k.kabel, ...(k.kabels || [])], n = k.punten.length, kies = isSel('kring', k.id), extra = kies && !stap ? 1 : 0, namen = P.info.namen !== false;
    const w = Math.max(LM + 54, LM + Math.max(0, stap ? t1.w : 0, ...takken.map(t => t.w)) + 8, namen ? LM - 14 + k.naam.length * 5.4 : 0);
    const yk = y0 - 68, yt = yk - stukken.length * STUK, y1 = yt - 14;
    const yTop = stap ? y1 - t1.h : n ? y1 - (n - 1 + extra) * RIJ - 24 : y1 - extra * RIJ - 6;
    let s = CI(x, y0, 1.8, 1) + L(x, y0, x, y0 - 14) + (k.bev.soort === 'zekering' ? ZEK : AUT)(x, y0 - 14) + L(x, y0 - 60, x, yk);
    s += TB(x - 17, y0 - 25, N.letters[k.id], 16, 'end') + IK(x + 16, y0 - 37, k.bev.Ik) + VT(x + (k.bev.Ik ? 30 : 16), y0 - 37, `${k.bev.polen}P - ${k.bev.soort === 'zekering' ? 'gG' : k.bev.curve} ${k.bev.In}A`);
    stukken.forEach((c, i) => s += kabelV(c, x, yk - i * STUK, STUK));
    let hits = edit ? HIT(x0, yTop - 24, w, y0 - yTop + 22, 'kring', k.id) : '';
    if (kies) hits += `<rect class="selbox" x="${x0}" y="${yTop - 24}" width="${w}" height="${y0 - yTop + 22}"/>`;
    if (stap) {
      const p = k.punten[0];
      if (edit) hits += HIT(x - 18, yTop, w - LM + 16, y1 - yTop + 4, 'punt', p.id);
      if (isSel('punt', p.id)) hits += `<rect class="selbox" x="${x - 18}" y="${yTop - 2}" width="${w - LM + 16}" height="${y1 - yTop + 6}"/>`;
      s += L(x, yt, x, y1) + G(t1.s, `translate(${x} ${y1})`) + TX(x - 14, y1 + (p.items[0].sym === 'omv' ? 4 : -10), 1, 11, 'end');
    } else if (n) s += L(x, yt, x, y1 - (n - 1) * RIJ);
    takken.forEach((t, i) => {
      const p = k.punten[i], y = y1 - i * RIJ;
      if (edit) hits += HIT(x - 26, y - RIJ / 2, w - LM + 24, RIJ, 'punt', p.id);
      if (isSel('punt', p.id)) hits += `<rect class="selbox" x="${x - 26}" y="${y - RIJ / 2 + 1}" width="${w - LM + 24}" height="${RIJ - 2}"/>`;
      s += G(t.s, `translate(${x} ${y})`) + TX(x - 12, y + 4, i + 1, 11, 'end');
    });
    if (extra) { const yg = y1 - n * RIJ; s += `<g class="ghost"><path d="M${x} ${n ? yg + RIJ : yt}L${x} ${yg}L${x + 12} ${yg}" stroke-dasharray="3 3"/>${TX(x + 16, yg + 4, '+ symbool', 10, 'start')}</g>`; }
    if (namen) s += TX(x - 14, yTop - 11, k.naam, 9.5, 'start', 'font-style="italic"');
    top = Math.min(top, yTop - 26);
    svg += hits + s;
    return w;
  }
  /* differentieel of hoofdschakelaar, verticaal van (x, y) omhoog over 92 */
  function toestel(d, x, y) {
    const r = isHs(d) ? [N.diffs[d.id], 'Hoofdschakelaar'] : [N.diffs[d.id], `Type ${d.type} - Δ${d.ma}mA`];
    let s = edit ? HIT(x - 22, y - 90, 80, 88, 'diff', d.id) : '';
    if (isSel('diff', d.id)) s += `<rect class="selbox" x="${x - 22}" y="${y - 90}" width="80" height="88"/>`;
    s += L(x, y, x, y - 23) + (isHs(d) ? HS : AUT)(x, y - 23) + L(x, y - 69, x, y - 92);
    s += VT(x + 13, y - 46, r[0], 10, 'font-weight="700"') + VT(x + 25, y - 46, r[1]) + IK(x + 39, y - 46, d.Ik) + VT(x + (d.Ik ? 53 : 38), y - 46, `${d.polen}P - ${d.In}A`);
    return s;
  }
  function rail(id, x0, y0) { /* tekent alles op een rail, geeft de breedte */
    const c = kinderen(P, id); let x = x0;
    c.kringen.forEach(k => x += kring(k, x, y0));
    c.diffs.forEach(d => {
      const xd = x + LM; svg += CI(xd, y0, 1.8, 1) + toestel(d, xd, y0);
      const b = Math.max(112, rail(d.id, x, y0 - 92));
      svg += `<path d="M${x + 18} ${y0 - 92}L${x + b - 4} ${y0 - 92}" stroke-width="3"/>`;
      top = Math.min(top, y0 - 112); x += b + 12;
    });
    return x - x0;
  }
  /* voeding: teller, kabel en de toestellen vooraan liggen horizontaal onder de hoofdrail */
  const keten = []; let id = '';
  for (;;) { const c = kinderen(P, id); if (c.kringen.length || c.diffs.length !== 1) break; const d = c.diffs[0]; if (keten.length && keten.some(q => !isHs(q)) && !isHs(d)) break; keten.push(d); id = d.id; }
  const n = P.net, yv = 64, xk = 146; let xe = xk + 112;
  const w = rail(id, 10, 0);
  svg += (edit ? HIT(0, 6, xe - 2, 124, 'project', '') : '') + G(kabelV(n.kabel, 0, 0, 112), `translate(${xk} ${yv}) rotate(90)`);
  svg += `<g transform="translate(128 ${yv})">${RE(-18, -18, 36, 36)}${L(-18, -9, 18, -9)}${TX(0, 8, 'kWh', 11)}</g>` + TX(110, yv + 33, `In = ${n.In}A`, 10, 'start') + TX(110, yv + 46, NETTEN[n.type] + ' ~ 50 Hz', 10, 'start');
  keten.forEach(d => { svg += G(toestel(d, 0, 0), `translate(${xe} ${yv}) rotate(90)`); xe += 92; });
  svg += PA(`M${xe} ${yv}L${xe + 12} ${yv}L${xe + 12} 0`) + CI(xe + 12, 0, 1.8, 1);
  svg += PA('M20 0L20 22M12 22L28 22M12 27L28 27M20 27L20 44M12 44L28 44M12 49L28 49M20 49L20 72M8 72L32 72M13 77L27 77M17 82L23 82');
  if (n.ra) svg += TX(8, 98, `Ra = ${n.ra} Ω`, 10, 'start');
  const br = Math.max(w + 14, xe + 30);
  svg += `<path d="M6 0L${br} 0" stroke-width="3"/>`;
  return { svg: `<g fill="none" stroke="currentColor" stroke-width="1.2" font-family="Arial, Helvetica, sans-serif">${svg}</g>`, box: [-14, top - 8, br + 30, 136 - top] };
}

/* ---- situatieschema ---- */
const LABELPOS = { onder: [0, 25], boven: [0, -17], links: [-22, 4], rechts: [22, 4] };
/* label naast het symbool, weg van de muur waar een contactdoos tegen staat */
function autoLabel(i, b, s) {
  if (!s.stopc) return LABELPOS.onder;
  const a = (+i.rot || 0) * Math.PI / 180, c = Math.cos(a), z = Math.sin(a);
  return Math.abs(z) > .7 ? [24, 4 + z * 6] : [c * 10, 26];
}
function tekenSituatie(P, pl, edit, sel, beelden) {
  const N = nummering(P); let s = '', xs = [], ys = [];
  const pt = (x, y, m = 40) => { xs.push(x - m, x + m); ys.push(y - m, y + m); };
  if (pl.bg && beelden[pl.bg.img]) {
    const b = pl.bg, w = b.w * b.s / 100, h = b.h * b.s / 100;
    s += `<image href="${beelden[b.img]}" x="0" y="0" width="${w}" height="${h}" opacity="${b.op / 100}" preserveAspectRatio="none"/>`;
    pt(0, 0, 0); pt(w, h, 0);
  }
  pl.muren.forEach(m => {
    const act = edit && sel && sel.t === 'muur' && sel.id === m.id;
    s += `<path d="M${m.x1} ${m.y1}L${m.x2} ${m.y2}" stroke-width="6" stroke-linecap="square"${act ? ' class="muursel"' : ''}/>`;
    if (edit) s += `<path class="hitl" d="M${m.x1} ${m.y1}L${m.x2} ${m.y2}" data-t="muur" data-id="${m.id}"/>`;
    pt(m.x1, m.y1); pt(m.x2, m.y2);
  });
  const orde = [...pl.items].sort((a, b) => (SYM[b.sym].bouw ? 1 : 0) - (SYM[a.sym].bouw ? 1 : 0));
  orde.forEach(i => {
    const bron = i.ref && N.items[i.ref], it = bron ? bron.item : i;
    if (i.ref && !bron) return;
    const { b, o } = symInfo(it), tekst = i.sym === 'tekst', act = edit && sel && sel.t === 'plan' && sel.id === i.id;
    const half = tekst ? (o.txt || '').length * (+o.size || 14) * .3 + 6 : o.w ? o.w / 2 : 0;
    const bb = half ? [-half, half] : b, hh = i.sym === 'deur' ? +o.w : 16;
    const hit = edit ? `<rect class="hit${act ? ' selbox' : ''}" x="${bb[0] - 3}" y="${-hh - 2}" width="${bb[1] - bb[0] + 6}" height="${hh + 18}" data-t="plan" data-id="${i.id}"/>` : '';
    s += G(symDraw(it) + hit, `translate(${i.x} ${i.y}) rotate(${i.rot || 0})`);
    if (bron) { const [dx, dy] = LABELPOS[i.lab] || autoLabel(i, b, SYM[it.sym]); s += TX(i.x + dx, i.y + dy, bron.label, 11, 'middle', 'class="lab" font-weight="700" style="paint-order:stroke;stroke:#fff;stroke-width:3px"'); }
    pt(i.x, i.y, i.sym === 'deur' ? +o.w + 12 : Math.max(40, half + 10));
  });
  if (!xs.length) { pt(0, 0, 0); pt(800, 560, 0); }
  const x = Math.min(...xs), y = Math.min(...ys);
  return { svg: `<g ${LIJN}>${s}</g>`, box: [x, y, Math.max(...xs) - x, Math.max(...ys) - y] };
}

/* ---- kastschema ---- */
const TE = 36, RH = 170, MH = 108;
const knip = (t, n) => t.length > n ? t.slice(0, Math.max(1, n - 1)) + '…' : t;
function tekenKast(P, edit, sel) {
  const K = kastIndeling(P), W = K.te * TE;
  let s = `<rect x="-24" y="-34" width="${W + 48}" height="${K.rijen * RH + 44}" rx="10" fill="#fff" stroke-width="2"/>`;
  for (let r = 0; r < K.rijen; r++) {
    const y = r * RH;
    s += `<rect x="0" y="${y + 46}" width="${W}" height="16" fill="#d9dee2" stroke="#9aa5ad" stroke-width="1"/>` + TX(-12, y + 58, r + 1, 11);
    s += `<path d="${Array.from({ length: K.te + 1 }, (_, i) => `M${i * TE} ${y + MH + 2}L${i * TE} ${y + MH + 6}`).join('')}" stroke="#9aa5ad" stroke-width="1"/>`;
  }
  K.ms.forEach(m => {
    const w = m.te * TE, x = m.c * TE, y = m.r * RH, kl = m.t === 'diff' ? '#dcebf7' : m.t === 'extra' ? '#eef0f1' : '#fdf3dc';
    const act = edit && sel && sel.t === (m.t === 'extra' ? 'extra' : m.t) && sel.id === m.id;
    let g = `<rect x="1" y="0" width="${w - 2}" height="${MH}" rx="3" fill="${kl}" stroke-width="${act ? 3 : 1.2}"${act ? ' class="modsel"' : ''}/>` + `<rect x="${w / 2 - 6}" y="40" width="12" height="22" rx="2" fill="#fff" stroke-width="1"/>`;
    g += TB(w / 2, 22, m.kop, 15, 'middle');
    m.sub.split(' ').forEach((t, i) => g += TX(w / 2, 78 + i * 12, t, 10));
    if (m.t !== 'kring') g += TX(w / 2, m.sub ? 102 : 84, knip(m.naam, w / 5.2), 8.5);
    /* etiketstrook onder het toestel */
    if (m.t === 'kring') { const woorden = m.naam.split(' '), max = Math.max(4, Math.floor(w / 4.9)), reg = ['']; woorden.forEach(t => { const l = reg[reg.length - 1]; if (l && (l + ' ' + t).length > max) reg.push(t); else reg[reg.length - 1] = l ? l + ' ' + t : t; }); reg.slice(0, 3).forEach((t, i) => g += TX(w / 2, MH + 17 + i * 10, knip(t, max), 8.5)); }
    if (edit) g += HIT(0, 0, w, MH, m.t, m.id, 'data-mod="1"');
    s += G(g, `translate(${x} ${y})`, `data-m="${m.id}"`);
  });
  return { svg: `<g ${LIJN}>${s}</g>`, box: [-40, -50, W + 80, K.rijen * RH + 76], K };
}

/* ---- legende en titelblok voor afdruk ---- */
function legende(ids) {
  return ids.length ? `<div class="leg">${ids.map(i => `<span>${symIcon(i)}${esc(SYM[i].naam)}</span>`).join('')}</div>` : '';
}
const gebruikt = P => [...new Set(P.kringen.flatMap(k => k.punten.flatMap(p => p.items.map(i => i.sym))))];
function titelblok(P, titel, blad) {
  const i = P.info, d = i.datum ? i.datum.split('-').reverse().join('/') : '';
  return `<footer class="tb"><div><b>${esc(titel)}</b><br>${esc(i.naam)}<br>Adres: ${esc(i.adres)}</div>
  <div>Spanning: ${NETTEN[P.net.type]}<br>Aard van de stroom: wisselstroom 50 Hz<br>Nr. ${esc(i.nummer)}, versie ${esc(i.versie)}, ${d}<br>Blad ${blad}</div>
  <div class="hand"><b>Verantwoordelijke voor de uitvoering</b><br>${esc(i.uitvoerder)}${i.hoedanigheid ? ', ' + esc(i.hoedanigheid) : ''}${i.btw ? '<br>Btw: ' + esc(i.btw) : ''}<br><i>Datum en handtekening:</i></div>
  <div class="hand"><b>Erkend organisme</b><br><i>Datum en handtekening:</i></div></footer>`;
}
const svgTag = (t, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${t.box.join(' ')}" font-family="Segoe UI, Arial, sans-serif" color="#111" ${extra}>${t.svg}</svg>`;
function afdruk(P, beelden) {
  const n = P.plannen.length + 2; let b = 1;
  const blad = (titel, t, extra = '') => `<section class="blad"><div class="tek">${svgTag(t)}</div>${extra}${titelblok(P, titel, `${b++}/${n}`)}</section>`;
  const ids = [...(P.diffs.some(isHs) ? ['hoofd'] : []), ...gebruikt(P)];
  return blad('Eendraadschema', tekenEendraad(P), legende(ids)) +
    P.plannen.map(pl => blad('Situatieschema: ' + pl.naam, tekenSituatie(P, pl, false, null, beelden), legende([...new Set(pl.items.filter(i => SYM[i.sym] && !SYM[i.sym].bouw).map(i => i.sym))]))).join('') +
    blad('Kastschema', tekenKast(P));
}
