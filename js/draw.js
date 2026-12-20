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
  const snij = [], verbod = [], rails = [], plek = []; /* waar het schema voor de afdruk gesplitst mag worden */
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
    c.kringen.forEach(k => { snij.push(x); plek.push({ x, id: k.id }); x += kring(k, x, y0); });
    c.diffs.forEach(d => {
      const xd = x + LM; snij.push(x); plek.push({ x, id: d.id }); verbod.push([x, x + LM + 62]); svg += CI(xd, y0, 1.8, 1) + toestel(d, xd, y0);
      const b = Math.max(112, rail(d.id, x, y0 - 92));
      svg += `<path d="M${x + 18} ${y0 - 92}L${x + b - 4} ${y0 - 92}" stroke-width="3"/>`; rails.push({ y: y0 - 92, x0: x + 18, x1: x + b - 4, naam: N.diffs[d.id] });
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
  rails.push({ y: 0, x0: 6, x1: br, naam: '' }); verbod.push([-99, xe + 24]);
  const mag = [...new Set(snij)].filter(q => !verbod.some(([a, b]) => q > a && q < b)).sort((a, b) => a - b);
  return { snij: mag, rails, plek, svg: `<g fill="none" stroke="currentColor" stroke-width="1.2" font-family="Arial, Helvetica, sans-serif">${svg}</g>`, box: [-14, top - 8, br + 30, 136 - top] };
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
const TE = 36, RH = 192, MH = 128;
const knip = (t, n) => t.length > n ? t.slice(0, Math.max(1, n - 1)) + '…' : t;
/* kleur per soort kring: [sterk, licht, naam in de legende] */
const KLEUR = {
  licht: ['#8a6100', '#fff0c2', 'Verlichting'], stopc: ['#1763a6', '#dbeafa', 'Contactdozen'], vast: ['#b04a12', '#fde3d3', 'Vaste toestellen'],
  gemengd: ['#0f7173', '#d5efee', 'Gemengd'], zon: ['#2f7d32', '#dcf1dc', 'Zonnepanelen en batterij'], diff: ['#5b3f9e', '#e7e0f7', 'Differentieel'],
  hs: ['#b3261e', '#fadcd9', 'Hoofdschakelaar'], extra: ['#55626c', '#e8ecef', 'Ander toestel']
};
function soortKleur(m) {
  if (m.t === 'extra') return 'extra';
  if (m.t === 'diff') return isHs(m.o) ? 'hs' : 'diff';
  const it = m.o.punten.flatMap(p => p.items), S = it.map(i => SYM[i.sym]);
  if (it.some(i => ['pv', 'omv', 'batt'].includes(i.sym))) return 'zon';
  if (S.some(x => x.vast)) return 'vast';
  const l = S.some(x => x.licht), c = S.some(x => x.stopc);
  return l && c ? 'gemengd' : l ? 'licht' : c ? 'stopc' : S.some(x => x.cat === 'Schakelaars') ? 'licht' : 'vast';
}
const VL = (x, y, w, h, kl, rx = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${kl}" stroke="none" ${extra}/>`;
/* een module zoals ze er echt uitziet: klemmen, gekleurd blok met de letter, hendel en opschrift */
function module(m, act) {
  const w = m.te * TE, [st, li] = KLEUR[soortKleur(m)], polen = m.t === 'extra' ? 0 : +(m.t === 'diff' ? m.o.polen : m.o.bev.polen) || 2;
  const zek = m.t === 'kring' && m.o.bev.soort === 'zekering', diff = m.t === 'diff' && !isHs(m.o);
  let g = `<rect x="1" y="0" width="${w - 2}" height="${MH}" rx="4" fill="${li}" stroke="${st}" stroke-width="${act ? 3.5 : 1.3}"${act ? ' class="modsel"' : ''}/>`;
  for (let i = 0; i < polen; i++) [10, MH - 10].forEach(y => { const x = w * (i + .5) / polen; g += `<circle cx="${x}" cy="${y}" r="4.6" fill="#c9d0d5" stroke="#6d7982" stroke-width=".9"/><path d="M${x - 2.6} ${y - 2.6}L${x + 2.6} ${y + 2.6}" stroke="#4a555d" stroke-width="1.3"/>`; });
  if (m.t === 'extra') {
    g += VL(1.7, 18, w - 3.4, 8, st) + VL(6, 32, w - 12, MH - 40, '#fff', 3, 'opacity=".8"');
    const naam = String(m.naam || ''), gr = Math.min(11, 82 / Math.max(1, naam.length * .56));
    g += VT(w / 2 + gr * .35, 32 + (MH - 40) / 2, esc(naam), gr);
    return g;
  }
  g += VL(1.7, 19, w - 3.4, 23, st) + `<text x="${w / 2}" y="36.5" font-size="16" font-weight="700" text-anchor="middle" fill="#fff" stroke="none">${esc(m.kop)}</text>`;
  const px = diff ? 8 : w / 2 - 13; /* venster met de hendel in stand aan */
  if (zek) g += `<circle cx="${w / 2}" cy="59" r="12" fill="#fff" stroke="${st}" stroke-width="1.3"/><circle cx="${w / 2}" cy="59" r="6" fill="${st}" stroke="none"/>`;
  else g += `<rect x="${px}" y="46" width="26" height="27" rx="3" fill="#fff" stroke="#7b8790" stroke-width="1"/>` + VL(px + 3, 48.5, 20, 13, m.t === 'diff' && !diff ? st : '#2b353d', 2) + VL(px + 5, 51, 16, 2, '#fff', 1, 'opacity=".55"') + `<text x="${px + 13}" y="71" font-size="8" text-anchor="middle" fill="#2b353d" stroke="none">ON</text>`;
  if (diff && w > 60) g += `<rect x="${w - 25}" y="51" width="16" height="16" rx="2.5" fill="#f4c430" stroke="#7a5c00" stroke-width="1"/><text x="${w - 17}" y="63" font-size="10" font-weight="700" text-anchor="middle" fill="#3b2d00" stroke="none">T</text>`;
  const regels = m.sub.split(' '); if (m.t === 'diff') regels.push(knip(m.naam, w / 5.2));
  regels.forEach((t, i) => g += i === 0 ? TB(w / 2, 86, t, 12, 'middle') : TX(w / 2, 86 + i * 11.5, t, 9.5));
  return g;
}
function tekenKast(P, edit, sel) {
  const K = kastIndeling(P), W = K.te * TE, onder = K.rijen * RH + 10;
  let s = `<rect x="-24" y="-34" width="${W + 48}" height="${K.rijen * RH + 44}" rx="10" fill="#fbfcfc" stroke="#39454d" stroke-width="2.5"/>`;
  for (let r = 0; r < K.rijen; r++) {
    const y = r * RH;
    s += `<rect x="0" y="${y + 55}" width="${W}" height="18" fill="#d9dee2" stroke="#9aa5ad" stroke-width="1"/>` + TX(-12, y + 68, r + 1, 11);
    s += `<path d="${Array.from({ length: K.te + 1 }, (_, i) => `M${i * TE} ${y + MH + 2}L${i * TE} ${y + MH + 6}`).join('')}" stroke="#9aa5ad" stroke-width="1"/>`;
  }
  K.ms.forEach(m => {
    const w = m.te * TE, x = m.c * TE, y = m.r * RH, act = edit && sel && sel.t === m.t && sel.id === m.id;
    let g = module(m, act);
    /* etiketstrook onder het toestel */
    if (m.t === 'kring') { const woorden = String(m.naam || '').split(' '), max = Math.max(4, Math.floor(w / 4.9)), reg = ['']; woorden.forEach(t => { const l = reg[reg.length - 1]; if (l && (l + ' ' + t).length > max) reg.push(t); else reg[reg.length - 1] = l ? l + ' ' + t : t; }); reg.slice(0, 3).forEach((t, i) => g += TX(w / 2, MH + 17 + i * 10, knip(t, max), 8.5)); }
    if (edit) g += HIT(0, 0, w, MH, m.t, m.id, 'data-mod="1"');
    s += G(g, `translate(${x} ${y})`, `data-m="${m.id}"`);
  });
  /* legende van de kleuren */
  const soorten = Object.keys(KLEUR).filter(k => K.ms.some(m => soortKleur(m) === k)); let lx = -20, ly = onder + 16;
  soorten.forEach(k => { const b = 24 + KLEUR[k][2].length * 5.6; if (lx > -20 && lx + b > W + 24) { lx = -20; ly += 18; } s += VL(lx, ly - 9, 12, 12, KLEUR[k][0], 2) + TX(lx + 17, ly + 1, KLEUR[k][2], 10, 'start'); lx += b + 8; });
  return { svg: `<g ${LIJN}>${s}</g>`, box: [-40, -50, W + 80, ly + 64], K };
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
/* het eendraadschema over bladen verdelen. Er wordt alleen tussen twee kringen gesplitst. */
const PAPIER = { A4: [277, 150], A3: [400, 237] }, MARGE = 44; /* bruikbare mm voor de tekening */
function verdeel(t, papier, aantal) {
  const [mmB, mmH] = PAPIER[papier] || PAPIER.A4, x0 = t.box[0], x1 = x0 + t.box[2];
  const vul = cap => { const d = []; let a = x0; while (x1 - a > cap) { const kan = t.snij.filter(q => q > a + 60 && q <= a + cap), q = kan.length ? kan[kan.length - 1] : t.snij.find(q => q > a + 60); if (!q) break; d.push([a, q]); a = q; } d.push([a, x1]); return d; };
  /* goed leesbaar is 0,24 mm per eenheid, of minder als het schema te hoog is; splits alleen als dat duidelijk helpt */
  const schaal = Math.min(.24, mmH / t.box[3]), ruim = mmB / schaal, heel = [[x0, x1]];
  const n = +aantal || (mmB / t.box[2] > .87 * schaal ? 1 : vul(ruim - 2 * MARGE).length); if (n === 1) return heel;
  for (let cap = 200; cap < t.box[2]; cap += 10) { const d = vul(cap); if (d.length <= n) return d; } /* gelijk verdelen */
  return heel;
}
function deelTekening(t, delen, i, blad1) {
  if (delen.length === 1) return t;
  const [a, b] = delen[i], [, y, , h] = t.box, W = Math.max(...delen.map(d => d[1] - d[0])); let s = `<svg x="${a}" y="${y}" width="${b - a}" height="${h}" viewBox="${a} ${y} ${b - a} ${h}">${t.svg}</svg>`;
  const pijl = (x, r, rechts) => { const nr = blad1 + i + (rechts ? 1 : -1), tx = rechts ? x + 4 : x - 4, an = rechts ? 'start' : 'end'; s += `<path d="M${x} ${r.y}L${x + (rechts ? 30 : -30)} ${r.y}" stroke="currentColor" stroke-width="3"/>` + (rechts ? `<path d="M${x + 28} ${r.y - 6}l12 6l-12 6z" fill="currentColor"/>` : '') + TX(tx, r.y - 9, 'blad ' + nr, 9.5, an) + (r.naam ? TX(tx, r.y + 14, r.naam, 9.5, an, 'font-weight="700"') : ''); };
  t.rails.forEach(r => { if (i < delen.length - 1 && r.x0 < b && r.x1 > b) pijl(b, r, true); if (i && r.x0 < a && r.x1 > a) pijl(a, r, false); });
  return { svg: s, box: [a - MARGE, y, W + 2 * MARGE, h] };
}
function afdruk(P, beelden) {
  const t = tekenEendraad(P), delen = verdeel(t, P.info.papier, P.info.bladen), n = P.plannen.length + 1 + delen.length; let b = 1;
  const blad = (titel, t, extra = '') => `<section class="blad"><div class="tek">${svgTag(t)}</div>${extra}${titelblok(P, titel, `${b++}/${n}`)}</section>`;
  const eendraad = delen.map(([a, z], i) => {
    const ids = new Set(t.plek.filter(q => q.x >= a && q.x < z).map(q => q.id)), deel = { kringen: P.kringen.filter(k => ids.has(k.id)) };
    const hs = P.diffs.some(d => isHs(d) && (ids.has(d.id) || !i && !t.plek.some(q => q.id === d.id)));
    return blad('Eendraadschema' + (delen.length > 1 ? ` (deel ${i + 1} van ${delen.length})` : ''), deelTekening(t, delen, i, 1), legende([...(hs ? ['hoofd'] : []), ...gebruikt(deel)]));
  }).join('');
  return eendraad +
    P.plannen.map(pl => blad('Situatieschema: ' + pl.naam, tekenSituatie(P, pl, false, null, beelden), legende([...new Set(pl.items.filter(i => SYM[i.sym] && !SYM[i.sym].bouw).map(i => i.sym))]))).join('') +
    blad('Kastschema', tekenKast(P));
}
