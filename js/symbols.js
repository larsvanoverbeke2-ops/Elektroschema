/* Symbolen volgens AREI Boek 1, tabel 2.23.
   Elk symbool ligt rond (0,0) met de leiding op y = 0.
   l / r = x waar de leiding links / rechts aansluit, b = [links, rechts] uiterste breedte. */
'use strict';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const L = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}"/>`;
const PA = (d, f) => `<path d="${d}"${f ? ' fill="currentColor"' : ''}/>`;
const CI = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}"${f ? ' fill="currentColor"' : ''}/>`;
const RE = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${f ? ' fill="currentColor"' : ''}/>`;
const TX = (x, y, t, s = 10, a = 'middle', extra = '') => `<text x="${x}" y="${y}" font-size="${s}" text-anchor="${a}" fill="currentColor" stroke="none" ${extra}>${esc(t)}</text>`;
const BOX = RE(-12, -12, 24, 24);
const X = (r, x = 0) => PA(`M${x - r} ${-r}L${x + r} ${r}M${x - r} ${r}L${x + r} ${-r}`);

/* hefboom van een schakelaar met n dwarsstreepjes */
const lever = (n, rot = 30, flip = false) => {
  let d = 'M0 -5L0 -19';
  for (let i = 0; i < n; i++) d += `M0 ${-19 + i * 4}L6 ${-19 + i * 4}`;
  return `<g transform="${flip ? 'scale(-1 1) ' : ''}rotate(${rot})"><path d="${d}"/></g>`;
};
const K = CI(0, 0, 5);
const sw = (naam, draw, b = [-12, 16]) => ({ cat: 'Schakelaars', naam, l: -5, r: 5, b, draw });
const dev = (naam, draw, extra = {}) => ({ cat: 'Toestellen', naam, l: -12, r: 12, b: [-12, 12], draw: () => BOX + draw, vast: true, ...extra });
const lamp = (naam, draw, b = [-8, 8], extra = {}) => ({ cat: 'Verlichting', naam, l: 0, r: 0, b, draw, licht: true, ...extra });

function socket(o) {
  const n = Math.max(1, Math.min(6, +o.n || 1));
  let s = L(-6, 0, 11 * (n - 1), 0);
  for (let i = 0; i < n; i++) {
    const x = 11 * i;
    s += PA(`M${x + 9} -9A9 9 0 0 0 ${x + 9} 9`);
    if (o.aarding !== false) s += L(x, -9, x, 9);
    if (o.kind !== false) s += PA(`M${x + 9} -9L${x + 9} -13M${x + 9} 9L${x + 9} 13`);
  }
  if (o.schak) s += `<g transform="translate(3 -1)">${lever(2, 25)}</g>`;
  if (o.h) s += TX(11 * (n - 1) + 16, -7, 'h', 11);
  return s;
}
const sock = (naam, def, extra = {}) => ({
  cat: 'Contactdozen', naam, def, l: -6, stopc: true, draw: socket,
  r: o => 11 * ((+o.n || 1) - 1), b: o => [-6, 11 * ((+o.n || 1) - 1) + (o.h ? 20 : 11)], ...extra
});

const SNOW = [0, 60, 120].map(a => `<path transform="rotate(${a})" d="M0 -8L0 8M-2.5 -7L0 -4.5L2.5 -7M-2.5 7L0 4.5L2.5 7"/>`).join('');
const VERT = (x0, x1, y0, y1, st) => { let d = ''; for (let x = x0; x <= x1; x += st) d += `M${x} ${y0}L${x} ${y1}`; return PA(d); };
const SIN = (x, y, w) => PA(`M${x} ${y}q${w / 4} ${-w / 2.5} ${w / 2} 0t${w / 2} 0`);

const SYM = {
  /* contactdozen */
  stopc: sock('Contactdoos', { n: 1 }),
  stopc2: sock('Dubbele contactdoos', { n: 2 }),
  stopc3: sock('Drievoudige contactdoos', { n: 3 }),
  stopch: sock('Waterdichte contactdoos', { n: 1, h: true }),
  stopcs: sock('Contactdoos met schakelaar', { n: 1, schak: true }),
  scheer: { cat: 'Contactdozen', naam: 'Contactdoos met beschermingstransformator', l: -14, r: 6, b: [-14, 15], stopc: true, transfo: true, draw: () => L(-14, 0, -8, 0) + CI(-2, 0, 6) + PA('M11 -6A6.5 6.5 0 1 0 11 6') },
  data: { cat: 'Contactdozen', naam: 'Datacontactdoos', l: -10, r: 0, b: [-10, 10], draw: () => L(-10, 0, 0, 0) + PA('M9 -9L0 -9L0 9L9 9') },

  /* schakelaars */
  sch1: sw('Eenpolige schakelaar', () => K + lever(1)),
  sch2: sw('Tweepolige schakelaar', () => K + lever(2)),
  sch3: sw('Driepolige schakelaar', () => K + lever(3)),
  schd: sw('Dubbele aansteking (omschakelaar)', () => K + lever(1) + lever(1, 30, true), [-16, 16]),
  schw: sw('Wisselschakelaar', () => K + lever(1) + lever(1, 210), [-16, 16]),
  schw2: sw('Tweepolige wisselschakelaar', () => K + lever(2) + lever(2, 210), [-16, 16]),
  schk: sw('Kruisschakelaar', () => K + lever(1) + lever(1, 210) + lever(1, 30, true) + lever(1, 210, true), [-16, 16]),
  dim: sw('Dimmer', () => K + lever(0) + PA('M4 -14L17 -19L16 -9Z'), [-8, 18]),
  trek: sw('Trekschakelaar', () => K + lever(1) + PA('M11 -14L11 -5M8.5 -8L11 -4L13.5 -8')),
  schv: sw('Schakelaar met verklikkerlamp', () => K + X(3.5) + lever(1)),
  schs: sw('Schakelaar met signalisatielamp', () => K + lever(1) + CI(-16, 0, 5) + X(3.5, -16) + L(-11, 0, -5, 0), [-21, 16]),
  druk: { cat: 'Schakelaars', naam: 'Drukknop', l: -9, r: 9, b: [-9, 9], draw: () => CI(0, 0, 9) + CI(0, 0, 3.5) },
  drukv: { cat: 'Schakelaars', naam: 'Drukknop met verklikkerlamp', l: -9, r: 9, b: [-9, 9], draw: () => CI(0, 0, 9) + CI(0, 0, 4) + X(2.8) },
  beweg: { cat: 'Schakelaars', naam: 'Bewegingssensor', l: -10, r: 10, b: [-10, 10], draw: () => RE(-10, -15, 20, 30) + L(-10, 7, 10, 7) + PA('M-4 -9q5 5 0 10M1 -9q5 5 0 10') + TX(0, 14, '*', 9) },
  impuls: { cat: 'Schakelaars', naam: 'Impulsschakelaar (teleruptor)', l: -15, r: 15, b: [-15, 15], draw: () => RE(-15, -8, 30, 16) + PA('M-9 3L-4 3L-4 -3M9 3L4 3L4 -3') },
  tijd: { cat: 'Schakelaars', naam: 'Tijdschakelaar', l: -15, r: 15, b: [-15, 15], draw: () => RE(-15, -8, 30, 16) + TX(0, 4, 't', 12) },
  klok: { cat: 'Schakelaars', naam: 'Schakelklok', l: -15, r: 15, b: [-15, 15], draw: () => RE(-15, -8, 30, 16) + CI(-8, 0, 5) + PA('M-8 -4L-8 0L-5 0M0 1L4 1L10 -3M10 1L13 1') },
  thermo: { cat: 'Schakelaars', naam: 'Thermostaat', l: -15, r: 15, b: [-15, 15], draw: () => RE(-15, -8, 30, 16) + CI(0, 0, 5.5) + L(-5.5, 0, 5.5, 0) },

  /* verlichting */
  licht: lamp('Lichtpunt', () => X(8)),
  wand: lamp('Wandlichtpunt', () => X(8) + L(12, -11, 12, 11), [-8, 13]),
  tl: lamp('Fluorescentielamp (TL)', () => PA('M-18 -7L-18 7M18 -7L18 7M-18 0L18 0'), [-18, 18], { l: -18, r: 18 }),
  proj: lamp('Projector / spot', () => CI(0, 0, 7) + X(5) + PA('M3 -11.5A12 12 0 1 0 3 11.5'), [-12, 8], { l: -12, r: 7 }),
  lichts: lamp('Lichtpunt met schakelaar', () => X(8) + PA('M8 -8L12 -12L16 -8'), [-8, 16]),
  nood: lamp('Autonoom veiligheidsverlichtingstoestel', () => BOX + X(9) + CI(0, 0, 3, 1), [-12, 12], { l: -12, r: 12 }),
  veil: lamp('Veiligheidsverlichting op veiligheidsstroombaan', () => X(8) + CI(0, 0, 3, 1)),

  /* toestellen */
  toestel: dev('Vast toestel (algemeen)', ''),
  kook: dev('Elektrisch fornuis / kookplaat', CI(-5, -5, 2.8, 1) + CI(5, -5, 2.8, 1) + CI(5, 5, 2.8, 1), { eigen: true }),
  oven: dev('Elektrische oven', L(-12, -7, 12, -7) + CI(0, 3, 3, 1), { eigen: true }),
  micro: dev('Microgolfoven', SIN(-7, -5, 14) + SIN(-7, 1, 14) + SIN(-7, 7, 14)),
  was: dev('Wasmachine', CI(0, 0, 8.5) + CI(0, 0, 3, 1), { eigen: true, d30: true }),
  droog: dev('Droogkast', CI(-3.5, -5, 3.5) + CI(3.5, -5, 3.5) + CI(0, 5, 3, 1), { eigen: true, d30: true }),
  vaat: dev('Afwasmachine', X(12) + '<circle r="5" fill="#fff"/>', { eigen: true, d30: true }),
  koel: dev('Koelkast', SNOW),
  diep: dev('Diepvriezer', [-11, 0, 11].map(x => `<g transform="translate(${x} 0) scale(.6)">${SNOW}</g>`).join(''), { draw: null }),
  motor: { cat: 'Toestellen', naam: 'Motor', l: -11, r: 11, b: [-11, 11], vast: true, draw: () => CI(0, 0, 11) + TX(0, 4.5, 'M', 13, 'middle', 'font-weight="700"') },
  vent: dev('Ventilator', CI(-4.5, 0, 4.5) + CI(4.5, 0, 4.5)),
  verw: dev('Verwarmingstoestel', VERT(-8, 8, -12, 12, 4)),
  accu: dev('Verwarmingstoestel met accumulatie', RE(-8, -8, 16, 16) + VERT(-4, 4, -8, 8, 4)),
  boiler: { cat: 'Toestellen', naam: 'Boiler', l: -12, r: 12, b: [-12, 12], vast: true, draw: () => CI(0, 0, 12) + PA('M-8 -9L-8 9M-4 -11.3L-4 11.3M0 -12L0 12M4 -11.3L4 11.3M8 -9L8 9') },
  boilera: { cat: 'Toestellen', naam: 'Boiler met accumulatie', l: -12, r: 12, b: [-12, 12], vast: true, draw: () => CI(0, 0, 12) + CI(0, 0, 8) + PA('M-4 -7L-4 7M0 -8L0 8M4 -7L4 7') },
  laad: { cat: 'Toestellen', naam: 'Laadpunt elektrisch voertuig', l: -11, r: 9, b: [-13, 17], vast: true, eigen: true, draw: () => RE(-11, -16, 20, 29) + RE(-13, 13, 24, 3) + RE(-8, -13, 14, 8) + TX(-1, 7, 'EV', 9) + PA('M9 8L13 8L13 -6') + RE(11.5, -15, 3, 9, 1) },
  bel: { cat: 'Toestellen', naam: 'Bel', l: -10, r: 0, b: [-10, 10], draw: () => L(-10, 0, 0, 0) + PA('M0 -10L0 10A10 10 0 0 0 0 -10') },
  zoem: { cat: 'Toestellen', naam: 'Zoemer', l: -10, r: 10, b: [-10, 10], draw: () => PA('M9 -10L9 10A10 10 0 0 1 9 -10M-10 0L-1 0') },
  slot: { cat: 'Toestellen', naam: 'Elektrisch deurslot', l: -14, r: 14, b: [-14, 14], draw: () => RE(-14, -8, 20, 16) + PA('M6 -8L14 8L6 8M-12 0a2 2.6 0 0 1 4 0a2 2.6 0 0 1 4 0a2 2.6 0 0 1 4 0a2 2.6 0 0 1 4 0') },

  /* bronnen en dozen */
  trafo: { cat: 'Bronnen en dozen', naam: 'Transformator', l: -13, r: 13, b: [-13, 13], draw: () => CI(-5, 0, 8) + CI(5, 0, 8) },
  omv: { cat: 'Bronnen en dozen', naam: 'Omvormer DC/AC', l: -12, r: 12, b: [-12, 12], vast: true, draw: () => BOX + L(-12, 12, 12, -12) + PA('M-9 -8L-1 -8M-9 -5L-7 -5M-6 -5L-4 -5M-3 -5L-1 -5') + SIN(0, 7, 9) },
  pv: { cat: 'Bronnen en dozen', naam: 'Fotovoltaïsch paneel', l: -9, r: 9, b: [-9, 9], draw: () => RE(-9, -12, 18, 24) + PA('M-9 -12L0 0L9 -12') },
  batt: { cat: 'Bronnen en dozen', naam: 'Batterij (eigen symbool)', l: -12, r: 12, b: [-12, 12], vast: true, eigenSym: true, draw: () => BOX + PA('M-12 0L-3 0M-3 -7L-3 7M3 -4L3 4M3 0L12 0') + TX(-7, -5, '+', 8) },
  doos: { cat: 'Bronnen en dozen', naam: 'Verbindings- / aftakdoos', l: -9, r: 9, b: [-9, 9], draw: () => CI(0, 0, 9) + CI(0, 0, 3, 1) },

  /* enkel in de voeding van het eendraadschema, niet in het palet (eigen symbool, staat in de legende) */
  hoofd: { naam: 'Hoofdschakelaar (scheidingsschakelaar)', l: 0, r: 0, b: [-12, 8], draw: () => PA('M0 20L0 9L-10 -7M-5 -9L5 -9M0 -9L0 -20') + CI(0, -6.5, 2.5) },

  /* enkel op het situatieschema */
  bord: { plan: true, naam: 'Verdeelbord', l: 0, r: 0, b: [-22, 22], draw: () => RE(-22, -7, 44, 14) },
  teller: { plan: true, naam: 'kWh-teller', l: 0, r: 0, b: [-13, 13], draw: () => RE(-13, -13, 26, 26) + L(-13, -7, 13, -7) + TX(0, 6, 'kWh', 10) },
  aard: { plan: true, naam: 'Aarding met aardingsonderbreker', l: 0, r: 0, b: [-12, 12], draw: () => PA('M0 -20L0 -11M-6 -11L6 -11M-6 -8L6 -8M0 -8L0 4M-10 4L10 4M-6 8L6 8M-3 12L3 12') },
  deur: { plan: true, bouw: true, naam: 'Deur', def: { w: 45 }, draw: o => { const w = +o.w || 45; return `<rect x="${-w / 2}" y="-4" width="${w}" height="8" fill="#fff" stroke="none"/>` + PA(`M${-w / 2} -4L${-w / 2} 4M${w / 2} -4L${w / 2} 4M${-w / 2} 0L${-w / 2} ${-w}A${w} ${w} 0 0 1 ${w / 2} 0`); } },
  raam: { plan: true, bouw: true, naam: 'Raam', def: { w: 60 }, draw: o => { const w = +o.w || 60; return `<rect x="${-w / 2}" y="-4" width="${w}" height="8" fill="#fff"/>` + L(-w / 2, 0, w / 2, 0); } },
  tekst: { plan: true, bouw: true, naam: 'Tekst / kamernaam', def: { txt: 'Kamer' }, draw: o => TX(0, 5, o.txt || 'Tekst', +o.size || 14) }
};
/* diepvriezer is breder dan het gewone kader */
SYM.diep.l = -18; SYM.diep.r = 18; SYM.diep.b = [-18, 18];
SYM.diep.draw = () => RE(-18, -9, 36, 18) + [-11, 0, 11].map(x => `<g transform="translate(${x} 0) scale(.6)">${SNOW}</g>`).join('');

const val = (v, o) => typeof v === 'function' ? v(o) : v;
const symOpt = it => ({ ...(SYM[it.sym].def || {}), ...(it.o || {}) });
function symInfo(it) {
  const s = SYM[it.sym], o = symOpt(it);
  return { s, o, l: val(s.l, o) || 0, r: val(s.r, o) || 0, b: val(s.b, o) || [-20, 20] };
}
const symDraw = it => { const { s, o } = symInfo(it); return s.draw(o); };
const symIcon = id => {
  const [a, b] = symInfo({ sym: id }).b, deur = id === 'deur', w = Math.max(44, b - a + 8);
  return `<svg viewBox="${(a + b) / 2 - w / 2} -22 ${w} 44" class="ico" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.4">${deur ? `<g transform="translate(0 18) scale(.75)">${symDraw({ sym: id })}</g>` : symDraw({ sym: id })}</g></svg>`;
};
const SYMCATS = ['Contactdozen', 'Schakelaars', 'Verlichting', 'Toestellen', 'Bronnen en dozen'];
