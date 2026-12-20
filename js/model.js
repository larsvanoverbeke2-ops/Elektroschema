/* Gegevens van de installatie, nummering en AREI-controles. Geen DOM-code hier. */
'use strict';

const uid = () => 'i' + Math.random().toString(36).slice(2, 10);

const NETTEN = { '1x230V+N': '1 x 230 V + N', '2x230V': '2 x 230 V', '3x230V': '3 x 230 V', '3x400V+N': '3 x 400 V + N' };
const PLAATSING = { wandbuis: 'In buis in wand', wand: 'In wand', opbuis: 'In buis op wand', op: 'Op wand', grond: 'Ondergronds', lucht: 'Luchtleiding' };
/* AREI tabel 4.11: doorsnede -> [smeltzekering, vermogensschakelaar] */
const TAB411 = { 1.5: [10, 16], 2.5: [16, 20], 4: [20, 25], 6: [32, 40], 10: [50, 63], 16: [63, 80], 25: [80, 100], 35: [100, 125] };
const nlNum = n => String(n).replace('.', ',');

function nieuwKabel(sectie = 2.5, aantal = '3G') { return { type: 'XVB', brand: 'Cca', aantal, sectie, plaats: 'wandbuis' }; }
function nieuwProject() {
  const d1 = { id: uid(), parent: '', In: 40, ma: 300, type: 'A', polen: 2, Ik: 3000 };
  const d2 = { id: uid(), parent: d1.id, In: 40, ma: 30, type: 'A', polen: 2, Ik: 3000 };
  return {
    app: 'elektroschema', v: 1,
    info: { naam: 'Nieuwe installatie', adres: '', uitvoerder: '', hoedanigheid: '', btw: '', nummer: '1', versie: '1', datum: new Date().toISOString().slice(0, 10), papier: 'A4', bladen: '' },
    net: { type: '1x230V+N', In: 40, ra: '', kabel: nieuwKabel(10) },
    diffs: [d1, d2], kringen: [],
    plannen: [{ id: uid(), naam: 'Gelijkvloers', muren: [], items: [], bg: null }],
    kast: { te: 18, rijen: 2, pos: {}, extra: [] }
  };
}

const PRESETS = {
  stopc: { naam: 'Stopcontacten', In: 20, s: 2.5, p: [['stopc']] },
  licht: { naam: 'Verlichting', In: 16, s: 1.5, p: [['sch1', 'licht']] },
  gemengd: { naam: 'Gemengd', In: 20, s: 2.5, p: [['stopc'], ['sch1', 'licht']] },
  kook: { naam: 'Kookplaat', In: 32, s: 6, p: [['doos', 'kook']] },
  oven: { naam: 'Oven', In: 20, s: 2.5, p: [['stopc', 'oven']] },
  was: { naam: 'Wasmachine', In: 20, s: 2.5, p: [['stopc', 'was']] },
  droog: { naam: 'Droogkast', In: 20, s: 2.5, p: [['stopc', 'droog']] },
  vaat: { naam: 'Afwasmachine', In: 20, s: 2.5, p: [['stopc', 'vaat']] },
  boiler: { naam: 'Boiler', In: 20, s: 2.5, p: [['sch2', 'boiler']] },
  laad: { naam: 'Laadpunt', In: 32, s: 6, p: [['laad']] },
  pv: { naam: 'Zonnepanelen', In: 20, s: 4, p: [['omv', 'pv']] },
  leeg: { naam: 'Nieuwe kring', In: 20, s: 2.5, p: [] }
};
const nieuwItem = sym => ({ id: uid(), sym, o: {} });
const nieuwPunt = syms => ({ id: uid(), txt: '', items: syms.map(nieuwItem) });
function nieuweKring(key, diff) {
  const p = PRESETS[key];
  return { id: uid(), diff, naam: p.naam, letter: '', bad: false, bev: { soort: 'automaat', curve: 'C', In: p.In, polen: 2, Ik: 3000 }, kabel: nieuwKabel(p.s), punten: p.p.map(nieuwPunt) };
}

/* ---- boom en nummering ----
   P.diffs bevat differentieels en hoofdschakelaars (soort: 'hs'); allebei voeden ze een eigen rail. */
const isHs = d => d.soort === 'hs';
/* volg de hoofdschakelaar(s) onder een toestel, want daar zit de rail met de automaten */
function naHs(P, id) { for (let i = 0; i < P.diffs.length; i++) { const h = P.diffs.find(d => isHs(d) && d.parent === id); if (!h) break; id = h.id; } return id; }
const kinderen = (P, id) => ({ kringen: P.kringen.filter(k => k.diff === id), diffs: P.diffs.filter(d => d.parent === id) });
function volgorde(P) {
  const out = [];
  const loop = id => { const c = kinderen(P, id); c.kringen.forEach(k => out.push({ t: 'kring', o: k })); c.diffs.forEach(d => { out.push({ t: 'diff', o: d }); loop(d.id); }); };
  loop('');
  return out;
}
function nummering(P) {
  const letters = {}, diffs = {}, punten = {}, items = {}, used = new Set(P.kringen.map(k => (k.letter || '').trim()).filter(Boolean));
  let n = 0, dn = 0, hn = 0;
  const volgende = () => { for (;;) { const i = n++; const l = (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26); if (!used.has(l)) return l; } };
  volgorde(P).forEach(({ t, o }) => {
    if (t === 'diff') { diffs[o.id] = isHs(o) ? 'HS' + (++hn > 1 ? ' ' + hn : '') : 'DIFF ' + (++dn); return; }
    const l = letters[o.id] = (o.letter || '').trim() || volgende();
    o.punten.forEach((p, i) => {
      punten[p.id] = { nr: i + 1, label: l + (i + 1), kring: o, punt: p };
      p.items.forEach(it => items[it.id] = { ...punten[p.id], item: it });
    });
  });
  return { letters, diffs, punten, items };
}
function keten(P, k) { const a = []; let d = P.diffs.find(x => x.id === k.diff); while (d && !a.includes(d)) { a.push(d); d = P.diffs.find(x => x.id === d.parent); } return a; }
function onder(P, id) { const a = [id]; for (let i = 0; i < a.length; i++) P.diffs.forEach(d => { if (d.parent === a[i]) a.push(d.id); }); return a; }

const bevTekst = b => b.soort === 'zekering' ? `gG ${b.In}A` : `${b.curve}${b.In}`;

/* ---- situatieschema: hoeveel keer moet een symbool geplaatst worden ---- */
const nodig = it => SYM[it.sym].licht ? Math.max(1, +(it.o && it.o.x) || 1) : 1;
function teplaatsen(P) {
  const tel = {}; P.plannen.forEach(pl => pl.items.forEach(i => { if (i.ref) tel[i.ref] = (tel[i.ref] || 0) + 1; }));
  const N = nummering(P), out = [];
  volgorde(P).forEach(({ t, o }) => { if (t === 'kring') o.punten.forEach(p => p.items.forEach(it => { const rest = nodig(it) - (tel[it.id] || 0); if (rest > 0) out.push({ it, rest, label: N.punten[p.id].label, kring: o }); })); });
  return out;
}

/* ---- verdeelkast ---- */
const EXTRA = {  beltrafo: ['Beltransformator', 2], impuls: ['Teleruptor', 1], contactor: ['Contactor', 2], spd: ['Overspanningsbeveiliging', 2], stopc: ['Modulaire contactdoos', 3], meter: ['Energiemeter', 2], blind: ['Blindplaat', 1], vrij: ['Ander toestel', 1] };
function modules(P) {
  const N = nummering(P), a = P.kast.extra.map(e => ({ id: e.id, t: 'extra', o: e, te: +e.te || 1, kop: '', sub: '', naam: e.naam }));
  volgorde(P).forEach(({ t, o }) => a.push(t === 'diff'
    ? { id: o.id, t, o, te: +o.te || +o.polen, kop: N.diffs[o.id].replace('DIFF ', 'Δ'), sub: isHs(o) ? `${o.In}A` : `${o.In}A ${o.ma}mA`, naam: isHs(o) ? 'Hoofdschak.' : 'Type ' + o.type }
    : { id: o.id, t, o, te: +o.te || +o.bev.polen, kop: N.letters[o.id], sub: bevTekst(o.bev), naam: o.naam }));
  return a;
}
function kastIndeling(P) {
  const te = Math.max(4, +P.kast.te || 18), ms = modules(P), rij = [], vrij = (r, c, n) => { rij[r] = rij[r] || []; if (c < 0 || c + n > te) return false; for (let i = c; i < c + n; i++) if (rij[r][i]) return false; return true; };
  const zet = (m, r, c) => { for (let i = c; i < c + m.te; i++) rij[r][i] = m.id; m.r = r; m.c = c; };
  const los = [];
  ms.forEach(m => { m.te = Math.min(m.te, te); const p = P.kast.pos[m.id]; if (p && vrij(p.r, p.c, m.te)) zet(m, p.r, p.c); else los.push(m); });
  /* volgorde bewaren: na elkaar leggen, en pas op de volgende rij als het niet past */
  let r0 = 0, c0 = 0;
  los.forEach(m => { let r = r0, c = c0; while (!vrij(r, c, m.te)) { if (++c + m.te > te) { c = 0; r++; } } zet(m, r, c); r0 = r; c0 = c + m.te; });
  return { te, ms, rijen: Math.max(+P.kast.rijen || 1, rij.length) };
}

/* ---- controles. Verwijzingen: AREI Boek 1 ---- */
function controles(P) {
  const uit = [], N = nummering(P), add = (e, txt, art, sel) => uit.push({ e, txt, art, sel });
  const ra = parseFloat(String(P.net.ra).replace(',', '.'));
  const info = {}, sel = k => ({ t: 'kring', id: k.id });
  P.kringen.forEach(k => {
    const naam = `Kring ${N.letters[k.id]}`, ds = keten(P, k), s = Math.min(...[k.kabel, ...(k.kabels || [])].map(c => +c.sectie));
    let sock = 0, gelijk = 0, licht = false, vrijSock = false, d30 = !!k.bad, eigen = [], leeg = !k.punten.some(p => p.items.length);
    k.punten.forEach(p => {
      const S = p.items.map(i => SYM[i.sym]), heeftS = S.filter(x => x.stopc).length, vast = S.some(x => x.vast);
      sock += heeftS; if (!heeftS && S.some(x => x.vast || x.licht)) gelijk++;
      if (S.some(x => x.licht)) licht = true;
      if (heeftS && !vast && !S.some(x => x.transfo)) vrijSock = true;
      S.forEach(x => { if (x.d30) d30 = true; if (x.eigen) eigen.push(x.naam); });
      p.items.forEach(i => { if (+(i.o && i.o.W) >= 2600 && !SYM[i.sym].eigen) eigen.push(`${SYM[i.sym].naam} van ${i.o.W} W`); });
    });
    const tel = sock ? sock + gelijk : 0, moet30 = vrijSock || licht || d30;
    info[k.id] = { tel, moet30 };
    if (leeg) add(0, `${naam} heeft nog geen symbolen.`, '', sel(k));
    const max = TAB411[s] && TAB411[s][k.bev.soort === 'zekering' ? 0 : 1];
    if (max && +k.bev.In > max) add(1, `${naam}: ${k.bev.In} A is te hoog voor ${nlNum(s)} mm². Maximum is ${max} A.`, 'tabel 4.11', sel(k));
    if (sock && s < 2.5) add(1, `${naam}: een kring met contactdozen heeft minstens 2,5 mm² nodig.`, '5.2.1.2', sel(k));
    if (tel > 8) add(1, `${naam}: ${tel} contactdozen of gelijkgestelde toestellen. Maximum is 8.`, '5.3.5.2 b', sel(k));
    if (eigen.length && k.punten.filter(p => p.items.length).length > 1) add(1, `${naam}: ${eigen[0]} moet alleen op een kring staan.`, '5.2.1.2', sel(k));
    if (!ds.some(d => +d.ma <= 300)) add(1, `${naam} zit niet achter een differentieel van maximaal 300 mA.`, '4.2.4.3 b', sel(k));
    else if (moet30 && !ds.some(d => +d.ma <= 30)) add(1, `${naam} moet achter een differentieel van maximaal 30 mA.`, '4.2.4.3 b', sel(k));
    else if (ra > 30 && !moet30 && !ds.some(d => +d.ma <= 100)) add(1, `${naam}: bij een aarding boven 30 Ω is een differentieel van maximaal 100 mA nodig.`, '4.2.4.3 b', sel(k));
  });
  P.diffs.forEach(d => {
    if (isHs(d) && +d.In < 40) add(1, `${N.diffs[d.id]}: de hoofdschakelaar is ${d.In} A. Minimum is 40 A.`, '5.3.5.1 b', { t: 'diff', id: d.id });
    if (isHs(d) || +d.ma > 30) return;
    const ids = onder(P, d.id), ks = P.kringen.filter(k => ids.includes(k.diff));
    if (ks.length > 8 && ks.some(k => info[k.id].moet30)) add(1, `${N.diffs[d.id]} beveiligt ${ks.length} kringen. Maximum is 8.`, '4.2.4.3 b', { t: 'diff', id: d.id });
    const t = ks.reduce((a, k) => a + info[k.id].tel, 0);
    if (ra > 30 && t > 16) add(1, `${N.diffs[d.id]} beveiligt ${t} contactdozen. Bij een aarding boven 30 Ω is het maximum 16.`, '4.2.4.3 b', { t: 'diff', id: d.id });
  });
  if (ra > 30 && P.diffs.filter(d => +d.ma <= 30).length < 2) add(1, 'Bij een aarding boven 30 Ω zijn minstens twee differentieels van maximaal 30 mA nodig.', '4.2.4.3 b');
  const dub = {}; P.kringen.forEach(k => { const l = N.letters[k.id]; if (dub[l]) add(1, `De letter ${l} is twee keer gebruikt.`, '3.1.2.1 a', sel(k)); dub[l] = 1; });
  const lichtK = P.kringen.filter(k => k.punten.some(p => p.items.some(i => SYM[i.sym].licht))).length;
  if (P.kringen.length && lichtK < 2) add(0, 'Een woning met meer dan twee lokalen heeft minstens twee kringen met verlichting nodig.', '5.3.5.2 b');
  const mis = [['adres', 'adres van de installatie'], ['uitvoerder', 'naam van de uitvoerder'], ['hoedanigheid', 'hoedanigheid van de uitvoerder'], ['nummer', 'nummer van het schema'], ['versie', 'versie'], ['datum', 'datum']].filter(([k]) => !String(P.info[k] || '').trim()).map(x => x[1]);
  if (mis.length) add(0, `Nog in te vullen: ${mis.join(', ')}.`, '3.1.2', { t: 'project' });
  if (isNaN(ra)) add(0, 'Vul de gemeten aardingsweerstand in. Die bepaalt welke differentieels nodig zijn.', '4.2.4.3 b', { t: 'project' });
  const tp = teplaatsen(P).reduce((a, x) => a + x.rest, 0);
  if (tp) add(0, `${tp} ${tp === 1 ? 'symbool staat' : 'symbolen staan'} nog niet op het situatieschema.`, '3.1.2.3 a', { t: 'plan' });
  if (!P.plannen.some(p => p.items.some(i => i.sym === 'bord'))) add(0, 'Het verdeelbord staat nog niet op het situatieschema.', '3.1.2.3 a', { t: 'plan' });
  return uit.sort((a, b) => b.e - a.e);
}

/* verwijzingen opruimen na verwijderen */
function opruimen(P) {
  const items = new Set(); P.kringen.forEach(k => { k.punten = k.punten.filter(p => p.items.length); k.punten.forEach(p => p.items.forEach(i => items.add(i.id))); });
  P.plannen.forEach(pl => pl.items = pl.items.filter(i => !i.ref || items.has(i.ref)));
  const ids = new Set([...P.kringen, ...P.diffs, ...P.kast.extra].map(x => x.id));
  Object.keys(P.kast.pos).forEach(id => { if (!ids.has(id)) delete P.kast.pos[id]; });
}

/* ---- voorbeeld ---- */
function voorbeeld() {
  const P = nieuwProject(), [d1, d2] = P.diffs;
  P.info.naam = 'Voorbeeldwoning'; P.info.adres = 'Voorbeeldstraat 1, 8000 Brugge'; P.net.ra = '12';
  const k = (key, d, naam) => { const x = nieuweKring(key, d.id); if (naam) x.naam = naam; P.kringen.push(x); return x; };
  k('kook', d1); k('oven', d1);
  const pv = k('pv', d1); pv.punten[0].items.push(nieuwItem('pv')); pv.punten[0].items.forEach(i => { if (i.sym === 'pv') i.o.x = 6; });
  const s = k('stopc', d2, 'Stopcontacten leefruimte');
  s.punten = [['stopc'], ['stopc2'], ['stopc2'], ['stopc'], ['stopch']].map(nieuwPunt);
  const l1 = k('licht', d2, 'Verlichting beneden');
  l1.punten = [['sch1', 'licht'], ['schw', 'schw', 'licht'], ['dim', 'licht']].map(nieuwPunt); l1.punten[1].items[2].o.x = 2;
  const l2 = k('licht', d2, 'Verlichting boven'); l2.punten = [['sch2', 'licht'], ['sch1', 'wand']].map(nieuwPunt); l2.bad = true;
  k('was', d2); k('vaat', d2);
  const th = k('gemengd', d2, 'Tuinhuis'); th.kabel.plaats = 'grond'; th.kabel.txt = 'Naar tuinhuis'; th.kabel.type = 'EXVB'; th.kabels = [{ ...nieuwKabel(2.5), txt: 'In tuinhuis' }]; th.punten[1].items[1].o.x = 2;
  const pl = P.plannen[0], M = (x1, y1, x2, y2) => pl.muren.push({ id: uid(), x1, y1, x2, y2 });
  M(100, 100, 600, 100); M(600, 100, 600, 450); M(600, 450, 100, 450); M(100, 450, 100, 100); M(380, 100, 380, 450); M(380, 280, 600, 280);
  const I = (sym, x, y, rot = 0, o = {}, ref = null) => pl.items.push({ id: uid(), sym, x, y, rot, o, ref });
  I('raam', 220, 100, 0, { w: 100 }); I('deur', 380, 380, 90); I('deur', 440, 280, 0); I('deur', 540, 450, 180);
  I('tekst', 230, 240, 0, { txt: 'Leefruimte' }); I('tekst', 500, 140, 0, { txt: 'Keuken' }); I('tekst', 450, 320, 0, { txt: 'Inkom' });
  I('bord', 560, 360, 90); I('teller', 575, 415);
  const R = (p, i, x, y, rot = 0) => I(p.items[i].sym, x, y, rot, {}, p.items[i].id);
  R(s.punten[0], 0, 109, 200); R(s.punten[1], 0, 109, 360); R(s.punten[2], 0, 300, 441, 270); R(s.punten[3], 0, 371, 160, 180);
  R(l1.punten[1], 0, 360, 330); R(l1.punten[1], 1, 130, 420); R(l1.punten[1], 2, 180, 280); R(l1.punten[1], 2, 290, 280); R(l1.punten[0], 1, 490, 200); R(l1.punten[0], 0, 400, 238);
  return P;
}

