/* Bediening: tabbladen, symbolen plaatsen, eigenschappen, opslaan en afdrukken */
'use strict';

const $ = id => document.getElementById(id);
let P = nieuwProject(), beelden = {}, tab = 'eendraad', sel = null;
let plan = 0, tool = null, palKring = '';
/* tool: { t:'ref', it } | { t:'nieuw', sym } | { t:'vrij', sym } | { t:'muur', van } */
const vb = {};                       /* zichtvenster per tabblad */
let tekening = null;
const vel = $('vel');

/* ---- opslaan in de browser (IndexedDB, want grondplannen zijn te groot voor localStorage) ---- */
const db = new Promise(ok => { try { const r = indexedDB.open('elektroschema', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } });
const dbZet = async (k, v) => { const d = await db; if (!d) return false; return new Promise(ok => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false); }); };
const dbLees = async k => { const d = await db; if (!d) return; return new Promise(ok => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(); }); };
const bestand = () => {
  const ids = new Set(P.plannen.map(p => p.bg && p.bg.img).filter(Boolean)), b = {};
  ids.forEach(i => b[i] = beelden[i]);
  return { ...P, beelden: b };
};
let bewaarT;
function autosave() { clearTimeout(bewaarT); bewaarT = setTimeout(async () => { if (!await dbZet('project', bestand())) melding('Automatisch bewaren lukt niet in deze browser. Gebruik Opslaan.'); }, 300); }

/* ---- geschiedenis ---- */
let hist = [], hpos = -1;
function commit() {
  opruimen(P);
  const s = JSON.stringify(P);
  if (s !== hist[hpos]) { hist = hist.slice(0, hpos + 1); hist.push(s); if (hist.length > 100) hist.shift(); hpos = hist.length - 1; autosave(); }
}
function stap(d) { if (hist[hpos + d] === undefined) return; hpos += d; P = JSON.parse(hist[hpos]); tool = null; if (sel && !bestaat()) sel = null; plan = Math.min(plan, P.plannen.length - 1); autosave(); alles(); }
function laad(p) { const { beelden: b, ...rest } = p; rest.info.papier = rest.info.papier || 'A4'; rest.info.bladen = rest.info.bladen || ''; [...rest.diffs, ...rest.kringen.map(k => k.bev)].forEach(x => { if (x.Ik === undefined) x.Ik = ''; }); beelden = { ...beelden, ...(b || {}) }; P = rest; sel = null; tool = null; plan = 0; palKring = ''; Object.keys(vb).forEach(k => delete vb[k]); commit(); alles(); }
const wijzig = () => { commit(); alles(); };

/* ---- zoeken ---- */
const vind = { kring: id => P.kringen.find(k => k.id === id), diff: id => P.diffs.find(d => d.id === id), extra: id => P.kast.extra.find(e => e.id === id), plan: id => P.plannen[plan].items.find(i => i.id === id), muur: id => P.plannen[plan].muren.find(m => m.id === id) };
const kringVan = pid => P.kringen.find(k => k.punten.some(p => p.id === pid));
vind.punt = id => { const k = kringVan(id); return k && k.punten.find(p => p.id === id); };
const bestaat = () => sel.t === 'project' || (vind[sel.t] && vind[sel.t](sel.id));
const verplaats = (a, o, d) => { const i = a.indexOf(o), j = i + d; if (j < 0 || j >= a.length) return; a.splice(i, 1); a.splice(j, 0, o); };
let meldT;
function melding(t) { $('hint').textContent = t; clearTimeout(meldT); meldT = setTimeout(hint, 5000); }
function hint() {
  let t = '';
  if (tab === 'eendraad' && sel && sel.t === 'kring') t = 'Klik links op een symbool om een punt toe te voegen.';
  if (tab === 'eendraad' && sel && sel.t === 'punt') t = 'Klik links op een symbool om het achteraan dit punt te zetten.';
  if (tool) t = tool.t === 'muur' ? (tool.van ? 'Klik op het eindpunt. Shift: vrije hoek. Esc: stoppen.' : 'Klik op het beginpunt van de muur.') : 'Klik op het plan om te plaatsen. Esc: stoppen.';
  $('hint').textContent = t;
}

/* ---- weergave ---- */
function alles() { teken(); links(); balk(); eigenschappen(); controle(); kop(); hint(); }
function kop() {
  $('titel').textContent = P.info.naam || 'Naamloos';
  document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('aan', b.dataset.tab === tab); b.setAttribute('aria-pressed', b.dataset.tab === tab); });
  document.querySelector('[data-act=undo]').disabled = hpos <= 0;
  document.querySelector('[data-act=redo]').disabled = hpos >= hist.length - 1;
}
const vbKey = () => tab === 'situatie' ? tab + P.plannen[plan].id : tab;
function teken() {
  tekening = tab === 'eendraad' ? tekenEendraad(P, true, sel) : tab === 'situatie' ? tekenSituatie(P, P.plannen[plan], true, sel, beelden) : tekenKast(P, true, sel);
  let raster = '';
  if (tab === 'situatie') raster = '<defs><pattern id="gr" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#e4eaee" stroke-width="1"/></pattern></defs><rect x="-5000" y="-5000" width="12000" height="12000" fill="url(#gr)" pointer-events="none"/>';
  vel.innerHTML = raster + tekening.svg + '<g id="laag" fill="none" stroke="#0b5c8a" stroke-width="1.4" color="#0b5c8a" pointer-events="none"></g>';
  vel.classList.toggle('plaats', !!tool);
  const v = vb[vbKey()], [x, y, w, h] = tekening.box;
  if (!v || (v.auto && tab !== 'situatie' && (x < v.x || y < v.y || x + w > v.x + v.w || y + h > v.y + v.h))) pas(); else { if (tab === 'eendraad') volg(v); zicht(); }
}
/* houd de gekozen kring of het gekozen punt in beeld als het schema groeit */
function volg(v) {
  const r = vel.querySelector('rect.selbox'); if (!r || v.zag === sel.t + sel.id + r.getAttribute('y')) return;
  v.zag = sel.t + sel.id + r.getAttribute('y');
  if (r.closest('[transform]')) return;
  const [x, y, w] = ['x', 'y', 'width'].map(k => +r.getAttribute(k));
  if (y < v.y) v.y = y - 10;
  if (x < v.x) v.x = x - 10; else if (x + w > v.x + v.w && w < v.w) v.x = x + w - v.w + 10;
}
function zicht() { const v = vb[vbKey()]; vel.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); }
function pas() {
  const r = vel.getBoundingClientRect(), a = (r.width || 800) / (r.height || 600);
  let [x, y, w, h] = tekening.box; const m = 1.06; w *= m; h *= m;
  if (w < 500) w = 500;
  const W = Math.max(w, h * a), H = W / a;
  vb[vbKey()] = { x: tekening.box[0] + tekening.box[2] / 2 - W / 2, y: tekening.box[1] + tekening.box[3] / 2 - H / 2, w: W, h: H, auto: true }; zicht();
}
function zoom(f, p) {
  const v = vb[vbKey()]; p = p || { x: v.x + v.w / 2, y: v.y + v.h / 2 };
  const w = Math.min(12000, Math.max(120, v.w / f)), k = w / v.w;
  v.x = p.x - (p.x - v.x) * k; v.y = p.y - (p.y - v.y) * k; v.w = w; v.h *= k; v.auto = false; zicht();
}
function punt(e) { const m = vel.getScreenCTM().inverse(); return new DOMPoint(e.clientX, e.clientY).matrixTransform(m); }

/* ---- linkerpaneel ---- */
const palet = () => SYMCATS.map(c => `<h3>${c}</h3><div class="pal">${Object.keys(SYM).filter(i => SYM[i].cat === c).map(i => `<button data-sym="${i}" class="${tool && tool.sym === i ? 'aan' : ''}">${symIcon(i)}${esc(SYM[i].naam)}</button>`).join('')}</div>`).join('');
function links() {
  const el = $('links'), st = el.scrollTop; let h = '';
  if (tab === 'eendraad') h = `<p class="uitleg">Kies een kring of punt in het schema en klik op een symbool, of sleep het symbool ernaartoe.</p>` + palet();
  else if (tab === 'situatie') {
    const tp = teplaatsen(P), N = nummering(P);
    h = `<h3>Nog te plaatsen</h3>` + (tp.length ? `<div class="lijst">${tp.map(t => `<button data-ref="${t.it.id}" class="${tool && tool.t === 'ref' && tool.it.id === t.it.id ? 'aan' : ''}">${symIcon(t.it.sym)}<b>${esc(t.label)}</b><span class="rest">${t.rest > 1 ? 'nog ' + t.rest : ''}</span></button>`).join('')}</div>` : `<p class="uitleg">${P.kringen.length ? 'Alles uit het eendraadschema staat op een plan.' : 'Er zijn nog geen kringen.'}</p>`);
    h += `<h3>Bouw en bord</h3><div class="pal">${Object.keys(SYM).filter(i => SYM[i].plan).map(i => `<button data-vrij="${i}" class="${tool && tool.t === 'vrij' && tool.sym === i ? 'aan' : ''}">${symIcon(i)}${esc(SYM[i].naam)}</button>`).join('')}</div>`;
    h += `<h3>Nieuw symbool</h3>`;
    if (P.kringen.length) {
      if (!vind.kring(palKring)) palKring = P.kringen[0].id;
      h += `<p class="uitleg">Wat je hier plaatst, komt ook als nieuw punt in het eendraadschema.</p><select id="palKring" aria-label="Kring">${volgorde(P).filter(x => x.t === 'kring').map(x => `<option value="${x.o.id}"${x.o.id === palKring ? ' selected' : ''}>${esc(N.letters[x.o.id] + ' ' + x.o.naam)}</option>`).join('')}</select>` + palet();
    } else h += '<p class="uitleg">Voeg eerst een kring toe in het eendraadschema.</p>';
  } else h = `<p class="uitleg">Sleep de toestellen naar hun plaats op de rail. Differentieels en automaten komen uit het eendraadschema.</p><h3>Toestel toevoegen</h3><div class="lijst">${Object.keys(EXTRA).map(k => `<button data-extra="${k}">${EXTRA[k][0]}<span class="rest">${EXTRA[k][1]} TE</span></button>`).join('')}</div>`;
  el.innerHTML = h; el.scrollTop = st;
}
function balk() {
  let h = '';
  if (tab === 'eendraad') h = `<select id="addKring" aria-label="Kring toevoegen"><option value="">+ Kring toevoegen</option>${Object.keys(PRESETS).map(k => `<option value="${k}">${PRESETS[k].naam}</option>`).join('')}</select><button data-act="diff">+ Differentieel</button><button data-act="hoofd">+ Hoofdschakelaar</button><button data-act="project">Gegevens en aansluiting</button>`;
  else if (tab === 'situatie') h = `<select id="kiesPlan" aria-label="Verdieping">${P.plannen.map((p, i) => `<option value="${i}"${i === plan ? ' selected' : ''}>${esc(p.naam)}</option>`).join('')}</select><button data-act="planbij">+ Verdieping</button><button data-act="plan">Plan instellen</button><button data-act="muur" class="${tool && tool.t === 'muur' ? 'aan' : ''}">Muur tekenen</button><button data-act="beeld">Grondplan laden</button>`;
  else h = `<button data-act="autokast">Automatisch indelen</button><button data-act="kast">Kast instellen</button>`;
  $('balk').innerHTML = h;
}

/* ---- eigenschappen ---- */
let B = [];
const bind = (o, k, num, her, na) => B.push({ o, k, num, her, na }) - 1;
const veld = (lab, o, k, x = {}) => `<label>${lab}<input data-b="${bind(o, k, x.num, x.her, x.na)}" type="${x.type || (x.num ? 'number' : 'text')}" value="${esc(o[k] == null ? '' : o[k])}" ${x.min != null ? `min="${x.min}"` : ''} ${x.max ? `max="${x.max}"` : ''} ${x.step ? `step="${x.step}"` : ''} ${x.ph ? `placeholder="${esc(x.ph)}"` : ''}></label>`;
const keuze = (lab, o, k, opts, x = {}) => { const a = Array.isArray(opts) ? opts.map(v => [v, v]) : Object.entries(opts); if (!a.some(([v]) => String(v) === String(o[k]))) a.push([o[k], o[k]]); return `<label>${lab}<select data-b="${bind(o, k, x.num, true, x.na)}">${a.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(o[k]) ? ' selected' : ''}>${esc(typeof t === 'number' ? nlNum(t) : t)}</option>`).join('')}</select></label>`; };
const vink = (lab, o, k, std = false) => `<label class="chk"><input type="checkbox" data-b="${bind(o, k, false, true)}"${(o[k] === undefined ? std : o[k]) ? ' checked' : ''}>${lab}</label>`;
const knop = (act, t, c = '') => `<button data-act="${act}" class="${c}">${t}</button>`;
const kabelVelden = k => `<h3>Kabel</h3><div class="twee">${keuze('Type', k, 'type', ['XVB', 'EXVB', 'XGB', 'VOB', 'H07V-U', 'H07V-K', 'H07RN-F'])}${keuze('Brandklasse', k, 'brand', { Cca: 'Cca', Eca: 'Eca', B2ca: 'B2ca', '': 'niet vermeld' })}${keuze('Geleiders', k, 'aantal', ['2x', '3G', '4G', '5G', '4x'])}${keuze('Doorsnede (mm²)', k, 'sectie', Object.keys(TAB411).map(Number).sort((a, b) => a - b), { num: 1 })}</div>${keuze('Plaatsing', k, 'plaats', PLAATSING)}`;
const IKS = { 3000: '3000', 4500: '4500', 6000: '6000', 10000: '10000', '': 'niet vermeld' };
const diffNamen = (niet = []) => { const N = nummering(P), o = { '': 'Hoofdrail' }; P.diffs.forEach(d => { if (!niet.includes(d.id)) o[d.id] = isHs(d) ? `${N.diffs[d.id]} (hoofdschakelaar)` : `${N.diffs[d.id]} (${d.ma} mA)`; }); return o; };
function itemVelden(it) {
  it.o = it.o || {}; const s = SYM[it.sym], o = it.o; let h = '';
  const zelfde = {}; Object.keys(SYM).filter(k => SYM[k].cat === s.cat).forEach(k => zelfde[k] = SYM[k].naam);
  h += keuze('Symbool', it, 'sym', zelfde, { na: () => { it.o = {}; P.plannen.forEach(p => p.items.forEach(i => { if (i.ref === it.id) i.sym = it.sym; })); } });
  if (s.def && s.stopc) { const d = s.def; ['n', 'h', 'schak'].forEach(k => { if (o[k] === undefined && d[k] !== undefined) o[k] = d[k]; }); h += veld('Aantal in één afdekplaat', o, 'n', { num: 1, min: 1, max: 6 }) + vink('Waterdicht (h)', o, 'h') + vink('Met aardingscontact', o, 'aarding', true) + vink('Met kinderbescherming', o, 'kind', true) + vink('Met schakelaar', o, 'schak'); }
  if (s.licht) h += veld('Aantal lichtpunten', o, 'x', { num: 1, min: 1, max: 99, ph: '1' });
  if (it.sym === 'omv') h += `<div class="twee">${veld('Merk', o, 'merk')}${veld('Type', o, 'type')}${veld('Vermogen DC (kW)', o, 'Pdc')}${veld('Vermogen AC (kW)', o, 'Pac')}</div>` + veld('Serienummer', o, 'sn') + '<p class="uitleg">Voeg achter de omvormer een fotovoltaïsch paneel toe voor elke string.</p>';
  else if (it.sym === 'pv') h += `<div class="twee">${veld('Aantal panelen', o, 'x', { num: 1, min: 1, max: 99 })}${veld('Merk', o, 'merk')}${veld('Type', o, 'type')}${veld('Pmax per paneel (Wp)', o, 'Wp')}${veld('Umax (V)', o, 'Umax')}</div>` + veld('Kabel', o, 'kabel', { ph: 'Solar 2x4 + PE 1x4' });
  else if (s.vast || s.licht) h += veld('Vermogen (W)', o, 'W', { num: 1, min: 0 });
  return h;
}
function eigenschappen() {
  B = []; let h = ''; const N = nummering(P), t = sel && sel.t, o = t && t !== 'project' && vind[t] ? vind[t](sel.id) : null;
  if (t === 'kring' && o) {
    h = `<h3>Kring ${esc(N.letters[o.id])}</h3>` + veld('Naam', o, 'naam') + `<div class="twee">${veld('Vaste letter', o, 'letter', { ph: 'automatisch' })}${keuze('Voeding', o, 'diff', diffNamen())}</div>` +
      vink('Voedt een bad- of doucheruimte', o, 'bad') +
      `<h3>Beveiliging</h3><div class="twee">${keuze('Soort', o.bev, 'soort', { automaat: 'Automaat', zekering: 'Smeltzekering' })}${o.bev.soort === 'automaat' ? keuze('Curve', o.bev, 'curve', ['B', 'C', 'D']) : '<span></span>'}${keuze('Stroom (A)', o.bev, 'In', [2, 4, 6, 10, 16, 20, 25, 32, 40, 50, 63], { num: 1 })}${keuze('Polen', o.bev, 'polen', [2, 3, 4], { num: 1 })}</div>${keuze('Onderbrekingsvermogen (A)', o.bev, 'Ik', IKS)}` +
      kabelVelden(o.kabel) + veld('Tekst bij de kabel', o.kabel, 'txt', { ph: 'bv. naar tuinhuis' }) + (o.kabels || []).map((c, i) => kabelVelden(c).replace('Kabel<', `Kabelstuk ${i + 2}<`) + veld('Tekst bij de kabel', c, 'txt') + `<div class="knop"><button data-act="stukweg" data-i="${i}" class="weg">Kabelstuk verwijderen</button></div>`).join('') + `<div class="knop">${knop('stukbij', '+ Kabelstuk')}</div>` + `<div class="knop">${knop('links', 'Naar links')}${knop('rechts', 'Naar rechts')}${knop('dupliceer', 'Dupliceren')}${knop('wis', 'Verwijderen', 'weg')}</div>`;
  } else if (t === 'diff' && o && isHs(o)) {
    h = `<h3>${N.diffs[o.id]}: hoofdschakelaar</h3>` + keuze('Aangesloten op', o, 'parent', diffNamen(onder(P, o.id))) + `<div class="twee">${keuze('Stroom (A)', o, 'In', [25, 40, 63, 80, 100, 125], { num: 1 })}${keuze('Polen', o, 'polen', [2, 3, 4], { num: 1 })}</div><div class="knop">${knop('links', 'Naar links')}${knop('rechts', 'Naar rechts')}${knop('wis', 'Verwijderen', 'weg')}</div><p class="uitleg">Staat ook in het kastschema. Bij verwijderen schuiven de kringen door naar de voeding erboven.</p>`;
  } else if (t === 'diff' && o) {
    h = `<h3>${N.diffs[o.id]}</h3>` + keuze('Aangesloten op', o, 'parent', diffNamen(onder(P, o.id))) + `<div class="twee">${keuze('Stroom (A)', o, 'In', [25, 40, 63, 80, 100], { num: 1 })}${keuze('Gevoeligheid (mA)', o, 'ma', [10, 30, 100, 300], { num: 1 })}${keuze('Type', o, 'type', ['A', 'F', 'B', 'A S', 'B S'])}${keuze('Polen', o, 'polen', [2, 3, 4], { num: 1 })}</div>${keuze('Onderbrekingsvermogen (A)', o, 'Ik', IKS)}<div class="knop">${knop('links', 'Naar links')}${knop('rechts', 'Naar rechts')}${knop('wis', 'Verwijderen', 'weg')}</div><p class="uitleg">Bij verwijderen schuiven de kringen door naar de voeding erboven.</p>`;
  } else if (t === 'punt' && o) {
    const it = o.items.find(i => i.id === sel.item);
    h = `<h3>Punt ${esc(N.punten[o.id].label)}</h3>` + veld('Omschrijving', o, 'txt', { ph: 'bv. keuken' }) + `<div class="knop">${knop('links', 'Lager')}${knop('rechts', 'Hoger')}${knop('dupliceer', 'Dupliceren')}${it ? '' : knop('wis', 'Verwijderen', 'weg')}${knop('naarkring', 'Kies kring')}</div>`;
    if (it) h += `<h3>${esc(SYM[it.sym].naam)}</h3>` + itemVelden(it) + `<div class="knop">${knop('itemlinks', 'Naar links')}${knop('itemrechts', 'Naar rechts')}${knop('wis', 'Verwijderen', 'weg')}</div>`;
    else h += '<p class="uitleg">Klik op een symbool van dit punt om het aan te passen.</p>';
  } else if (t === 'plan' && o) {
    const b = o.ref && N.items[o.ref], s = SYM[o.sym];
    h = `<h3>${b ? esc(b.label) + ' ' : ''}${esc(s.naam)}</h3>`;
    if (o.sym === 'tekst') h += veld('Tekst', o.o, 'txt') + veld('Grootte', o.o, 'size', { num: 1, min: 6, max: 60, ph: '14' });
    if (o.sym === 'deur' || o.sym === 'raam') h += veld('Breedte (50 = 1 m)', o.o, 'w', { num: 1, min: 10, max: 600 });
    h += veld('Hoek (graden)', o, 'rot', { num: 1, step: 15 });
    if (b) o.lab = o.lab || '';
    if (b) h += keuze('Plaats van het label', o, 'lab', { '': 'Automatisch', onder: 'Onder', boven: 'Boven', links: 'Links', rechts: 'Rechts' }) + itemVelden(b.item);
    h += `<div class="knop">${knop('draai', 'Draaien (R)')}${knop('wis', 'Van plan halen', 'weg')}</div>`;
  } else if (t === 'muur' && o) {
    h = `<h3>Muur</h3><p class="uitleg">Lengte: ${nlNum((Math.hypot(o.x2 - o.x1, o.y2 - o.y1) / 50).toFixed(2))} m (1 vak = 0,4 m)</p><div class="knop">${knop('wis', 'Verwijderen', 'weg')}</div>`;
  } else if (t === 'extra' && o) {
    h = `<h3>Toestel</h3>` + veld('Naam', o, 'naam') + veld('Breedte (TE)', o, 'te', { num: 1, min: 1, max: 12 }) + `<div class="knop">${knop('wis', 'Verwijderen', 'weg')}</div>`;
  } else if (tab === 'situatie') {
    const pl = P.plannen[plan];
    h = `<h3>Plan</h3>` + veld('Naam van de verdieping', pl, 'naam', { her: 1 });
    if (pl.bg) h += `<h3>Grondplan</h3>` + veld('Schaal (%)', pl.bg, 's', { num: 1, min: 5, max: 500 }) + veld('Zichtbaarheid (%)', pl.bg, 'op', { num: 1, min: 5, max: 100 }) + `<div class="knop">${knop('beeldweg', 'Grondplan verwijderen', 'weg')}</div><p class="uitleg">50 eenheden zijn 1 m. Teken een muur over een gekende afstand om de schaal na te meten.</p>`;
    if (P.plannen.length > 1) h += `<div class="knop">${knop('planweg', 'Verdieping verwijderen', 'weg')}</div>`;
  } else if (tab === 'kast') {
    h = `<h3>Kast</h3><div class="twee">${veld('Modules per rij', P.kast, 'te', { num: 1, min: 4, max: 48 })}${veld('Aantal rijen', P.kast, 'rijen', { num: 1, min: 1, max: 12 })}</div><p class="uitleg">Er komen vanzelf rijen bij als de toestellen niet passen.</p>`;
  } else {
    h = `<h3>Gegevens</h3>` + veld('Naam van het project', P.info, 'naam', { na: kop }) + veld('Adres van de installatie', P.info, 'adres') + veld('Verantwoordelijke uitvoering', P.info, 'uitvoerder') + `<div class="twee">${veld('Hoedanigheid', P.info, 'hoedanigheid', { ph: 'bv. eigenaar' })}${veld('Btw-nummer', P.info, 'btw')}${veld('Nummer', P.info, 'nummer')}${veld('Versie', P.info, 'versie')}</div>` + `<div class="twee">${veld('Datum van de versie', P.info, 'datum', { type: 'date' })}${keuze('Papier', P.info, 'papier', ['A4', 'A3'])}</div>` + keuze('Eendraadschema afdrukken op', P.info, 'bladen', { '': 'Automatisch (leesbaar)', 1: '1 blad', 2: '2 bladen', 3: '3 bladen', 4: '4 bladen', 5: '5 bladen', 6: '6 bladen' }) + vink('Namen van de kringen tonen', P.info, 'namen', true) +
      `<h3>Aansluiting</h3>` + keuze('Net', P.net, 'type', NETTEN) + `<div class="twee">${keuze('Stroom teller (A)', P.net, 'In', [16, 20, 25, 32, 40, 50, 63, 80], { num: 1 })}${veld('Aarding Ra (Ω)', P.net, 'ra', { ph: 'gemeten' })}</div>` + kabelVelden(P.net.kabel);
  }
  $('eig').innerHTML = h;
}
$('eig').addEventListener('change', e => {
  const b = B[e.target.dataset.b]; if (!b) return; const el = e.target;
  if (el.type === 'checkbox') b.o[b.k] = el.checked;
  else if (b.num) {
    if (el.value === '') { if (['te', 'rijen', 's', 'op', 'rot', 'w', 'n'].includes(b.k)) { el.value = b.o[b.k]; return; } delete b.o[b.k]; }
    else { let v = +el.value; if (el.min !== '' && el.min != null && v < +el.min) v = +el.min; if (el.max && v > +el.max) v = +el.max; b.o[b.k] = v; if (el.tagName === 'INPUT') el.value = v; }
  } else b.o[b.k] = el.value.trim();
  if (b.na) b.na();
  commit(); teken(); kop(); controle(); if (b.her) { links(); balk(); eigenschappen(); }
});

function controle() {
  const c = controles(P), f = c.filter(x => x.e).length;
  $('ctrl').innerHTML = `<h3>Controle AREI${c.length ? ` (${f} ${f === 1 ? 'fout' : 'fouten'})` : ''}</h3>` + (c.length ? c.map((x, i) => `<button data-c="${i}" class="${x.e ? 'fout' : ''}">${esc(x.txt)}${x.art ? `<small>AREI Boek 1, ${x.art}</small>` : ''}</button>`).join('') : '<p class="uitleg">Geen opmerkingen gevonden.</p>') + '<p class="uitleg">Dit is een hulpmiddel en controleert niet alle regels. Het erkend organisme beslist bij de keuring.</p>';
  $('ctrl').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; const s = c[b.dataset.c].sel; if (!s) return; tool = null; if (s.t === 'plan') { tab = 'situatie'; sel = null; } else { tab = 'eendraad'; sel = s; } alles(); };
}

/* ---- symbolen toevoegen ---- */
function voegToe(sym, doel) {
  doel = doel || sel;
  const it = nieuwItem(sym);
  if (doel && doel.t === 'punt' && vind.punt(doel.id)) { const p = vind.punt(doel.id), i = p.items.findIndex(x => x.id === doel.item); p.items.splice(i < 0 ? p.items.length : i + 1, 0, it); sel = { t: 'punt', id: p.id, item: it.id }; }
  else if (doel && doel.t === 'kring' && vind.kring(doel.id)) { const k = vind.kring(doel.id); k.punten.push({ id: uid(), txt: '', items: [it] }); sel = { t: 'kring', id: k.id }; }
  else { melding(P.kringen.length ? 'Kies eerst een kring of punt in het schema.' : 'Voeg eerst een kring toe met de lijst boven het schema.'); return; }
  wijzig();
}
function voegKring(key) {
  const N = P.diffs, laag = !['kook', 'oven', 'boiler', 'laad', 'pv'].includes(key);
  let d = sel && sel.t === 'diff' ? vind.diff(sel.id) : null;
  if (!d && laag) d = N.filter(x => x.ma <= 30).find(x => { const ids = onder(P, x.id); return P.kringen.filter(k => ids.includes(k.diff)).length < 8; });
  if (!d) d = N.find(x => !x.parent) || null;
  const k = nieuweKring(key, naHs(P, d ? d.id : '')); P.kringen.push(k); sel = { t: 'kring', id: k.id }; wijzig();
}

/* ---- plaatsen op het plan ---- */
const raster = v => Math.round(v / 10) * 10;
function klik(p, sym, vrij) { /* aan de dichtstbijzijnde muur vastmaken */
  const s = SYM[sym], bouw = sym === 'deur' || sym === 'raam'; let best = null;
  if (!vrij && (bouw || s.stopc || sym === 'data' || sym === 'wand' || sym === 'bord')) P.plannen[plan].muren.forEach(m => {
    const dx = m.x2 - m.x1, dy = m.y2 - m.y1, l2 = dx * dx + dy * dy; if (!l2) return;
    const t = Math.max(0, Math.min(1, ((p.x - m.x1) * dx + (p.y - m.y1) * dy) / l2)), x = m.x1 + t * dx, y = m.y1 + t * dy, d = Math.hypot(p.x - x, p.y - y);
    if (d < 26 && (!best || d < best.d)) best = { d, x, y, dx, dy, l: Math.sqrt(l2) };
  });
  if (!best) return { x: vrij ? p.x : raster(p.x), y: vrij ? p.y : raster(p.y) };
  let nx = -best.dy / best.l, ny = best.dx / best.l; if ((p.x - best.x) * nx + (p.y - best.y) * ny < 0) { nx = -nx; ny = -ny; }
  const hoek = Math.round(Math.atan2(ny, nx) * 180 / Math.PI);
  const rond = v => Math.round(v * 10) / 10, f = bouw ? 0 : sym === 'bord' ? 11 : sym === 'wand' ? 15 : sym === 'data' || sym === 'scheer' ? 14 : 9;
  const rot = bouw || sym === 'bord' ? hoek + 90 : sym === 'wand' ? hoek + 180 : hoek;
  return { x: rond(best.x + nx * f), y: rond(best.y + ny * f), rot: ((rot % 360) + 360) % 360 };
}
function plaats(p, vrij) {
  const pl = P.plannen[plan], sym = tool.t === 'ref' ? tool.it.sym : tool.sym, q = klik(p, sym, vrij);
  const i = { id: uid(), sym, x: q.x, y: q.y, rot: q.rot || 0, o: {}, ref: null };
  if (tool.t === 'vrij') i.o = { ...(SYM[sym].def || {}) };
  if (tool.t === 'ref') i.ref = tool.it.id;
  if (tool.t === 'nieuw') { const k = vind.kring(palKring), it = nieuwItem(sym); k.punten.push({ id: uid(), txt: '', items: [it] }); i.ref = it.id; }
  pl.items.push(i); sel = { t: 'plan', id: i.id };
  if (tool.t === 'ref') { const r = teplaatsen(P).find(x => x.it.id === tool.it.id); if (!r) tool = null; }
  else if (tool.t === 'vrij' && ['tekst', 'bord', 'teller', 'aard'].includes(sym)) tool = null;
  wijzig();
}
const muurEind = (a, p, vrij) => { const x = raster(p.x), y = raster(p.y); return vrij ? { x, y } : Math.abs(p.x - a.x) > Math.abs(p.y - a.y) ? { x, y: a.y } : { x: a.x, y }; };

/* ---- muis en aanraking op het vel ---- */
let sleep = null;
vel.addEventListener('pointerdown', e => {
  if (e.button > 1) return; const p = punt(e), h = e.target.closest('[data-t]');
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  if (e.button === 0 && tool) {
    if (tool.t === 'muur') {
      if (!tool.van) tool.van = { x: raster(p.x), y: raster(p.y) };
      else { const q = muurEind(tool.van, p, e.shiftKey); if (q.x !== tool.van.x || q.y !== tool.van.y) { P.plannen[plan].muren.push({ id: uid(), x1: tool.van.x, y1: tool.van.y, x2: q.x, y2: q.y }); tool.van = q; wijzig(); } }
      hint();
    } else plaats(p, e.altKey);
    return;
  }
  vel.setPointerCapture(e.pointerId);
  sleep = { t: 'pan', sx: e.clientX, sy: e.clientY, v: { ...vb[vbKey()] }, h, p };
  if (e.button === 0 && h) {
    const t = h.dataset.t, id = h.dataset.id;
    if (tab === 'situatie' && (t === 'plan' || t === 'muur')) { const o = vind[t](id); sleep.t = t; sleep.o = o; sleep.b = { ...o }; }
    if (h.dataset.mod) { sleep.t = 'mod'; sleep.m = tekening.K.ms.find(m => m.id === id); sleep.g = h.parentNode; }
  }
});
vel.addEventListener('pointermove', e => {
  const p = punt(e);
  if (tool && !sleep) return voorbeeldlaag(p, e);
  if (!sleep) return;
  if (!sleep.actief && Math.hypot(e.clientX - sleep.sx, e.clientY - sleep.sy) < 4) return;
  sleep.actief = true;
  const dx = p.x - sleep.p.x, dy = p.y - sleep.p.y, b = sleep.b, o = sleep.o;
  if (sleep.t === 'pan') { const v = vb[vbKey()]; v.auto = false; const r = vel.getBoundingClientRect(), k = sleep.v.w / r.width; v.x = sleep.v.x - (e.clientX - sleep.sx) * k; v.y = sleep.v.y - (e.clientY - sleep.sy) * k; zicht(); }
  else if (sleep.t === 'plan') { const q = klik({ x: b.x + dx, y: b.y + dy }, o.sym, e.altKey); o.x = q.x; o.y = q.y; if (q.rot !== undefined) o.rot = q.rot; sel = { t: 'plan', id: o.id }; teken(); }
  else if (sleep.t === 'muur') { const X0 = raster(dx), Y0 = raster(dy); o.x1 = b.x1 + X0; o.x2 = b.x2 + X0; o.y1 = b.y1 + Y0; o.y2 = b.y2 + Y0; sel = { t: 'muur', id: o.id }; teken(); }
  else if (sleep.t === 'mod') { sleep.g.setAttribute('transform', `translate(${sleep.m.c * TE + dx} ${sleep.m.r * RH + dy})`); sleep.g.style.opacity = .8; sleep.g.parentNode.appendChild(sleep.g); }
});
function einde(e) {
  const s = sleep; sleep = null; if (!s) return; const p = punt(e);
  if (e.type === 'pointercancel') { if (s.b) Object.assign(s.o, s.b); alles(); return; }
  if (!s.actief) {
    if (s.h) { const d = s.h.dataset; sel = d.t === 'project' ? { t: 'project' } : { t: d.t, id: d.id, item: d.item }; } else sel = null;
    alles(); return;
  }
  if (s.t === 'plan' || s.t === 'muur') wijzig();
  if (s.t === 'mod') {
    const m = s.m, c = Math.round(m.c + (p.x - s.p.x) / TE), r = Math.round(m.r + (p.y - s.p.y) / RH), K = tekening.K;
    const bots = K.ms.some(x => x !== m && x.r === r && x.c < c + m.te && c < x.c + x.te);
    if (c < 0 || r < 0 || c + m.te > K.te || r >= K.rijen) melding('Daar is geen rail.');
    else if (bots) melding('Die plaats is bezet. Maak eerst ruimte vrij.');
    else { K.ms.forEach(x => P.kast.pos[x.id] = { r: x.r, c: x.c }); P.kast.pos[m.id] = { r, c }; }
    sel = { t: m.t, id: m.id }; commit(); teken(); links(); eigenschappen(); controle(); kop();
  }
}
vel.addEventListener('pointerup', einde); vel.addEventListener('pointercancel', einde);
vel.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, punt(e)); }, { passive: false });
function voorbeeldlaag(p, e) {
  const l = document.getElementById('laag'); if (!l) return;
  if (tool.t === 'muur') { if (tool.van) { const q = muurEind(tool.van, p, e.shiftKey); l.innerHTML = `<path d="M${tool.van.x} ${tool.van.y}L${q.x} ${q.y}" stroke-width="6" opacity=".5"/>` + TX(q.x + 12, q.y - 10, nlNum((Math.hypot(q.x - tool.van.x, q.y - tool.van.y) / 50).toFixed(2)) + ' m', 13, 'start'); } return; }
  const sym = tool.t === 'ref' ? tool.it.sym : tool.sym, q = klik(p, sym, e.altKey);
  l.innerHTML = G(symDraw(tool.t === 'ref' ? tool.it : { sym }), `translate(${q.x} ${q.y}) rotate(${q.rot || 0})`, 'opacity=".7"');
}

/* ---- palet: klikken of slepen ---- */
let pal = null;
$('links').addEventListener('pointerdown', e => { const b = e.target.closest('[data-sym],[data-ref],[data-vrij]'); if (b && e.button === 0 && e.pointerType === 'mouse') { pal = { b, x: e.clientX, y: e.clientY }; e.preventDefault(); } });
const palTool = d => d.ref ? { t: 'ref', it: nummering(P).items[d.ref].item } : d.vrij ? { t: 'vrij', sym: d.vrij } : { t: 'nieuw', sym: d.sym };
addEventListener('pointermove', e => {
  if (!pal) return; if (!pal.actief && Math.hypot(e.clientX - pal.x, e.clientY - pal.y) < 6) return;
  if (!pal.actief) { pal.actief = true; pal.geest = pal.b.querySelector('svg').cloneNode(true); pal.geest.style.cssText = 'position:fixed;width:72px;height:44px;pointer-events:none;z-index:9;color:#0b5c8a'; document.body.append(pal.geest); }
  pal.geest.style.left = e.clientX - 36 + 'px'; pal.geest.style.top = e.clientY - 22 + 'px';
  document.querySelectorAll('.drop').forEach(x => x.classList.remove('drop'));
  if (tab === 'eendraad') { const h = document.elementFromPoint(e.clientX, e.clientY); if (h && (h.dataset.t === 'kring' || h.dataset.t === 'punt')) h.classList.add('drop'); }
});
addEventListener('pointerup', e => {
  const q = pal; pal = null; if (!q || !q.actief) return; q.geest.remove(); palGesleept = true; setTimeout(() => palGesleept = false, 0);
  const h = document.elementFromPoint(e.clientX, e.clientY); if (!h || !vel.contains(h)) return;
  if (tab === 'eendraad') { const d = h.closest('[data-t]'); if (d && (d.dataset.t === 'kring' || d.dataset.t === 'punt')) voegToe(q.b.dataset.sym, { t: d.dataset.t, id: d.dataset.id, item: d.dataset.item }); else melding('Laat het symbool los op een kring of punt.'); }
  else { tool = palTool(q.b.dataset); plaats(punt(e), e.altKey); tool = null; alles(); }
});
let palGesleept = false;
$('links').addEventListener('click', e => {
  if (palGesleept) return;
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.extra) { const x = { id: uid(), naam: EXTRA[d.extra][0], te: EXTRA[d.extra][1] }; tekening.K.ms.forEach(m => P.kast.pos[m.id] = { r: m.r, c: m.c }); P.kast.extra.push(x); sel = { t: 'extra', id: x.id }; wijzig(); return; }
  if (tab === 'eendraad') return voegToe(d.sym);
  const n = palTool(d), zelfde = tool && tool.t === n.t && (n.it ? tool.it.id === n.it.id : tool.sym === n.sym);
  tool = zelfde ? null : n; sel = null; alles();
});
$('links').addEventListener('change', e => { if (e.target.id === 'palKring') palKring = e.target.value; });

/* ---- knoppen ---- */
function wis() {
  if (!sel) return; const o = vind[sel.t] && vind[sel.t](sel.id); if (!o) return; const pl = P.plannen[plan];
  if (sel.t === 'kring') P.kringen = P.kringen.filter(k => k !== o);
  if (sel.t === 'diff') { P.kringen.forEach(k => { if (k.diff === o.id) k.diff = o.parent; }); P.diffs.forEach(d => { if (d.parent === o.id) d.parent = o.parent; }); P.diffs = P.diffs.filter(d => d !== o); }
  if (sel.t === 'punt') { const k = kringVan(o.id); if (sel.item && o.items.length > 1) { o.items = o.items.filter(i => i.id !== sel.item); sel = { t: 'punt', id: o.id }; return wijzig(); } k.punten = k.punten.filter(p => p !== o); sel = { t: 'kring', id: k.id }; return wijzig(); }
  if (sel.t === 'plan') pl.items = pl.items.filter(i => i !== o);
  if (sel.t === 'muur') pl.muren = pl.muren.filter(i => i !== o);
  if (sel.t === 'extra') P.kast.extra = P.kast.extra.filter(i => i !== o);
  sel = null; wijzig();
}
function schuif(d) {
  const o = vind[sel.t](sel.id);
  if (sel.t === 'punt') verplaats(kringVan(o.id).punten, o, d);
  else { /* verwissel met de buur op dezelfde rail */
    const a = sel.t === 'kring' ? P.kringen : P.diffs, k = sel.t === 'kring' ? 'diff' : 'parent', b = a.filter(x => x[k] === o[k]), buur = b[b.indexOf(o) + d]; if (!buur) return;
    const i = a.indexOf(o), j = a.indexOf(buur); a[i] = buur; a[j] = o;
  }
  wijzig();
}
const kopie = o => { const n = JSON.parse(JSON.stringify(o)); n.id = uid(); (n.punten || [n]).forEach(p => { if (n.punten) p.id = uid(); p.items.forEach(i => i.id = uid()); }); if (n.letter) n.letter = ''; return n; };
const ACT = {
  undo: () => stap(-1), redo: () => stap(1),
  nieuw: () => { if (confirm('Een nieuw project beginnen? Sla het huidige project eerst op als je het wilt houden.')) laad(nieuwProject()); },
  voorbeeld: () => { if (!P.kringen.length || confirm('Het voorbeeld openen? Sla het huidige project eerst op als je het wilt houden.')) laad(voorbeeld()); },
  open: () => $('fOpen').click(),
  bewaar: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(bestand(), null, 1)], { type: 'application/json' })); a.download = (P.info.naam || 'elektroschema').replace(/[\\/:*?"<>|]/g, '-') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); melding('Project opgeslagen als bestand in je downloads.'); },
  print: () => { maakAfdruk(); window.print(); },
  diff: () => { const ouder = naHs(P, sel && sel.t === 'diff' ? sel.id : (P.diffs.find(d => !d.parent) || { id: '' }).id); const d = { id: uid(), parent: ouder, In: 40, ma: P.diffs.some(d => !isHs(d)) && ouder ? 30 : 300, type: 'A', polen: 2, Ik: 3000 }; P.diffs.push(d); sel = { t: 'diff', id: d.id }; wijzig(); },
  hoofd: () => { /* tussen het gekozen toestel (of de eerste differentieel) en alles wat erachter zit */
    const ouder = sel && sel.t === 'diff' ? vind.diff(sel.id) : P.diffs.find(d => !d.parent), id = ouder ? ouder.id : '';
    const h = { id: uid(), soort: 'hs', parent: id, In: Math.max(40, ouder ? +ouder.In : 40), polen: ouder ? ouder.polen : 2 };
    P.kringen.forEach(k => { if (k.diff === id) k.diff = h.id; }); P.diffs.forEach(d => { if (d.parent === id) d.parent = h.id; });
    P.diffs.push(h); sel = { t: 'diff', id: h.id }; wijzig();
  },
  project: () => { sel = { t: 'project' }; alles(); },
  plan: () => { sel = null; tool = null; alles(); }, kast: () => { sel = null; alles(); },
  planbij: () => { P.plannen.push({ id: uid(), naam: 'Verdieping ' + P.plannen.length, muren: [], items: [], bg: null }); plan = P.plannen.length - 1; sel = null; tool = null; wijzig(); },
  planweg: () => { P.plannen.splice(plan, 1); plan = 0; sel = null; tool = null; wijzig(); },
  muur: () => { tool = tool && tool.t === 'muur' ? null : { t: 'muur' }; sel = null; alles(); },
  beeld: () => $('fBeeld').click(), beeldweg: () => { P.plannen[plan].bg = null; wijzig(); },
  autokast: () => { P.kast.pos = {}; delete vb.kast; wijzig(); },
  stukbij: () => { const k = vind.kring(sel.id); k.kabels = [...(k.kabels || []), { ...(k.kabels || []).at(-1) || k.kabel, txt: '' }]; wijzig(); },
  stukweg: d => { vind.kring(sel.id).kabels.splice(+d.i, 1); wijzig(); },
  links: () => schuif(-1), rechts: () => schuif(1), wis,
  dupliceer: () => { const o = vind[sel.t](sel.id), n = kopie(o), a = sel.t === 'kring' ? P.kringen : kringVan(o.id).punten; a.splice(a.indexOf(o) + 1, 0, n); sel = { t: sel.t, id: n.id }; wijzig(); },
  naarkring: () => { sel = { t: 'kring', id: kringVan(sel.id).id }; alles(); },
  itemlinks: () => { const p = vind.punt(sel.id); verplaats(p.items, p.items.find(i => i.id === sel.item), -1); wijzig(); },
  itemrechts: () => { const p = vind.punt(sel.id); verplaats(p.items, p.items.find(i => i.id === sel.item), 1); wijzig(); },
  draai: () => { const o = vind.plan(sel.id); if (o) { o.rot = ((+o.rot || 0) + 90) % 360; wijzig(); } }
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.act) ACT[d.act](d);
  if (d.tab) { tab = d.tab; sel = null; tool = null; alles(); }
  if (d.z !== undefined) +d.z ? zoom(+d.z) : pas();
});
$('balk').addEventListener('change', e => {
  if (e.target.id === 'addKring' && e.target.value) voegKring(e.target.value);
  if (e.target.id === 'kiesPlan') { plan = +e.target.value; sel = null; tool = null; alles(); }
});
addEventListener('keydown', e => {
  const inveld = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName), k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); if (inveld) e.target.blur(); return ACT.bewaar(); }
  if (inveld) return;
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); return stap(e.shiftKey ? 1 : -1); }
  if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); return stap(1); }
  if (k === 'escape') { if (tool && tool.van) tool = { t: 'muur' }; else { tool = null; sel = null; } alles(); }
  if (k === 'delete' || k === 'backspace') { e.preventDefault(); wis(); }
  if (k === 'r' && !e.ctrlKey && sel && sel.t === 'plan') ACT.draai();
});
addEventListener('resize', () => { Object.keys(vb).forEach(k => delete vb[k]); teken(); });

/* ---- bestanden ---- */
const geldig = p => p && p.app === 'elektroschema' && p.info && p.net && p.net.kabel && p.kast && Array.isArray(p.kringen) && Array.isArray(p.diffs) && Array.isArray(p.plannen) && p.plannen.length &&
  p.kringen.every(k => k.bev && k.kabel && Array.isArray(k.punten) && k.punten.every(x => x.items.every(i => SYM[i.sym]))) && p.plannen.every(x => x.items.every(i => SYM[i.sym]));
$('fOpen').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const p = JSON.parse(await f.text()); if (!geldig(p)) throw 0; laad(p); } catch (x) { melding('Dit bestand is geen geldig Elektroschema-project.'); }
};
$('fBeeld').onchange = e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const u = URL.createObjectURL(f), im = new Image();
  im.onload = () => {
    const k = Math.min(1, 2000 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
    const id = uid(); beelden[id] = c.toDataURL('image/jpeg', .85);
    P.plannen[plan].bg = { img: id, w: c.width, h: c.height, s: Math.round(80000 / c.width), op: 50 }; sel = null; delete vb[vbKey()]; wijzig();
  };
  im.onerror = () => { URL.revokeObjectURL(u); melding('Deze afbeelding kan niet gelezen worden. Gebruik JPG of PNG.'); };
  im.src = u;
};

/* ---- afdrukken ---- */
function maakAfdruk() { $('print').innerHTML = `<style>@page{size:${P.info.papier === 'A3' ? 'A3' : 'A4'} landscape;margin:8mm}</style>` + afdruk(P, beelden); }
addEventListener('beforeprint', maakAfdruk);

(async () => {
  const p = await dbLees('project');
  if (p && geldig(p)) { laad(p); } else { commit(); sel = null; alles(); }
})();
