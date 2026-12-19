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
const kabelV = (k, x, y, len) => L(x, y, x, y - len) + plaatsTeken(k.plaats, x, y - len / 2) +
  G(TX(0, 0, kabelTekst(k), 10), `translate(${x + (k.plaats.startsWith('op') ? 25 : 13)} ${y - len / 2}) rotate(-90)`);

/* schakelaar van automaat of differentieel, onderaan op y, hoogte 46 */
const AUT = (x, y) => L(x, y, x, y - 12) + L(x, y - 12, x - 11, y - 33) + `<rect x="-3" y="-4" width="6" height="8" fill="currentColor" transform="translate(${x - 12} ${y - 29}) rotate(-28)"/>` + L(x, y - 33, x, y - 46);
const HS = (x, y) => L(x, y, x, y - 12) + L(x, y - 12, x - 11, y - 31) + L(x - 6, y - 35, x + 6, y - 35) + CI(x, y - 32, 3) + L(x, y - 35, x, y - 46);
const ZEK = (x, y) => L(x, y, x, y - 46) + RE(x - 5, y - 34, 10, 22);
const TB = (x, y, t, s = 11, a = 'start') => TX(x, y, t, s, a, 'font-weight="700"');

/* horizontale tak met symbolen, start op (0,0) */
function tak(p, edit, sel) {
  let s = '', pen = 12, prev = 0;
  p.items.forEach(it => {
    const { l, r, b, o } = symInfo(it), sx = pen - b[0];
    s += L(prev, 0, sx + l, 0);
    if (edit && sel && sel.item === it.id) s += `<rect class="selbox" x="${sx + b[0] - 3}" y="-21" width="${b[1] - b[0] + 6}" height="42"/>`;
    s += G(symDraw(it), `translate(${sx} 0)`);
    if (+o.x > 1) s += TX(sx + b[1] + 1, -10, 'x' + o.x, 9);
    if (o.W) s += TX(sx, 24, o.W + ' W', 8);
    if (edit) s += HIT(sx + b[0] - 2, -20, b[1] - b[0] + 4, 40, 'punt', p.id, `data-item="${it.id}"`);
    prev = sx + r; pen = sx + b[1] + 7;
  });
  if (p.txt) { s += TX(pen + 1, 4, p.txt, 9, 'start'); pen += p.txt.length * 5 + 6; }
  return { s, w: pen };
}

const RIJ = 46;
function tekenEendraad(P, edit, sel) {
  const N = nummering(P), xs = [];
  let top = 0, svg = '';
  const isSel = (t, id) => edit && sel && sel.t === t && sel.id === id;

  function kring(k, x0, y0) {
    const x = x0 + 30, takken = k.punten.map(p => tak(p, edit, sel));
    const extra = isSel('kring', k.id) ? 1 : 0;
    const w = Math.max(88, 30 + Math.max(0, ...takken.map(t => t.w)) + 14, 34 + k.naam.length * 5.6);
    const yk = y0 - 56, len = 112, y1 = yk - len - 18, n = k.punten.length;
    const yTop = n ? y1 - (n - 1 + extra) * RIJ : y1 - extra * RIJ;
    let s = CI(x, y0, 2.4, 1) + TB(x, y0 + 17, N.letters[k.id], 13, 'middle');
    s += (k.bev.soort === 'zekering' ? ZEK : AUT)(x, y0 - 4) + L(x, y0, x, y0 - 4) + TB(x + 8, y0 - 20, bevTekst(k.bev)) + TX(x + 8, y0 - 33, k.bev.polen + 'P', 9, 'start');
    s += L(x, y0 - 50, x, yk) + kabelV(k.kabel, x, yk, len);
    if (n) s += L(x, yk - len, x, y1 - (n - 1) * RIJ);
    let hits = edit ? HIT(x0, yTop - 42, w, y0 - yTop + 62, 'kring', k.id) : '';
    if (extra) hits += `<rect class="selbox" x="${x0}" y="${yTop - 42}" width="${w}" height="${y0 - yTop + 62}"/>`;
    takken.forEach((t, i) => {
      const p = k.punten[i], y = y1 - i * RIJ;
      if (edit) hits += HIT(x - 18, y - RIJ / 2, w - 14, RIJ, 'punt', p.id);
      if (isSel('punt', p.id)) hits += `<rect class="selbox" x="${x - 18}" y="${y - RIJ / 2 + 1}" width="${w - 14}" height="${RIJ - 2}"/>`;
      s += G(t.s, `translate(${x} ${y})`);
      if (n > 1) s += TX(x - 6, y + 4, i + 1, 10, 'end');
    });
    if (extra) s += `<g class="ghost"><path d="M${x} ${n ? y1 - (n - 1) * RIJ : yk - len}L${x} ${y1 - n * RIJ}L${x + 12} ${y1 - n * RIJ}" stroke-dasharray="3 3"/>${TX(x + 16, y1 - n * RIJ + 4, '+ symbool', 10, 'start')}</g>`;
    s += TX(x - 12, yTop - 28, k.naam, 10, 'start', 'font-style="italic"');
    top = Math.min(top, yTop - 46);
    svg += hits + s;
    return w;
  }
  function rail(id, x0, y0) {
    const c = kinderen(P, id); let x = x0 + 44;
    c.kringen.forEach(k => x += kring(k, x, y0));
    c.diffs.forEach(d => x += diff(d, x, y0));
    x = Math.max(x, x0 + 120);
    svg += `<path d="M${x0} ${y0}L${x - 8} ${y0}" stroke-width="2.4"/>`;
    return x - x0;
  }
  function diff(d, x0, y0) {
    const x = x0 + 22, y1 = y0 - 92;
    if (edit) svg += HIT(x0, y1 + 4, 108, 96, 'diff', d.id);
    if (isSel('diff', d.id)) svg += `<rect class="selbox" x="${x0}" y="${y1 + 4}" width="108" height="92"/>`;
    svg += CI(x, y0, 2.4, 1) + (isHs(d) ? HS : AUT)(x, y0 - 14) + L(x, y0, x, y0 - 14) + L(x, y0 - 60, x, y1) + CI(x, y1, 2.4, 1);
    svg += TB(x + 10, y0 - 46, N.diffs[d.id]) + TX(x + 10, y0 - 33, isHs(d) ? 'Hoofdschakelaar' : diffTekst(d), 10, 'start') + TX(x + 10, y0 - 20, isHs(d) ? `${d.In}A, ${d.polen}P` : `type ${d.type}, ${d.polen}P`, 10, 'start');
    top = Math.min(top, y1 - 20);
    return Math.max(112, rail(d.id, x0, y1)) + 8;
  }
  const w = rail('', 0, 0);
  /* voeding en aarding onder de hoofdrail */
  const n = P.net;
  svg += (edit ? HIT(0, 4, 170, 200, 'project', '') : '') + G(kabelV(n.kabel, 22, 130, 124), '') + L(22, 0, 22, 6) + CI(22, 0, 2.4, 1);
  svg += G(RE(-16, -14, 32, 30) + L(-16, -7, 16, -7) + TX(0, 8, 'kWh', 11), 'translate(22 144)');
  svg += TX(46, 142, `In = ${n.In} A`, 10, 'start') + TX(46, 156, `${NETTEN[n.type]} ~ 50 Hz`, 10, 'start');
  svg += CI(100, 0, 2.4, 1) + PA('M100 0L100 40M92 40L108 40M92 45L108 45M100 45L100 72M86 72L114 72M91 77L109 77M96 82L104 82');
  if (n.ra) svg += TX(120, 70, `Ra = ${n.ra} Ω`, 10, 'start');
  return { svg: `<g ${LIJN}>${svg}</g>`, box: [-20, top - 10, Math.max(w, 210) + 40, 190 - top] };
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
