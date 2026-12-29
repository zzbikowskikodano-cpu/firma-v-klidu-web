{
const $ = (s) => document.querySelector(s);
const ICON = {
  prehled: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  hovory: '<path d="M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4a2 2 0 0 1-2 2C10 20 4 14 3 5a2 2 0 0 1 2-2Z"/>',
  emaily: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 8 8 6 8-6"/>',
  objednavky: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 8v9l9 5 9-5V8m-9 5v9"/>',
  faktury: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6"/>',
  kalendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
};
const MODULES = {
  prehled: ['Přehled', 'Co dnes vyřídit'],
  hovory: ['Hovory', 'Hovory', 'Co zjistila recepční, když jste nemohli k telefonu.'],
  emaily: ['E-maily', 'E-maily', 'Zprávy, které čekají na vaši odpověď.'],
  objednavky: ['Objednávky', 'Objednávky', 'Rozepsané na položky a připravené k potvrzení.'],
  faktury: ['Faktury', 'Faktury', 'Přečtené z PDF. Schválení je na vás.'],
  kalendar: ['Kalendář', 'Kalendář', 'Příštích pět dní a termíny k potvrzení.'],
};
const KIND = { hovory: 'Hovor', emaily: 'E-mail', objednavky: 'Objednávka', faktury: 'Faktura', kalendar: 'Rezervace' };

// day: 0 = dnes, 1 = zítra, 5 = za pět dní
const ITEMS = [
  { id: 'h1', m: 'hovory', t: 'Zavolat zpět kvůli revizi kotle', who: 'Jana Novotná', time: 'Dnes 9:42', day: 0, why: 'Čeká na zavolání.', note: 'Chce objednat roční revizi. Hodí se jí všední den po třetí odpoledne.', act: 'Zavoláno, hotovo',
    talk: [[1, 'Dobrý den, Servis Forma. S čím vám můžu pomoct?'], [0, 'Potřebuju revizi kotle.'], [1, 'Kdy se vám to hodí?'], [0, 'Ve všední den po třetí.']], info: [['Kontakt', 'jana@example.com'], ['Hovor přijala', 'AI recepční']] },
  { id: 'e1', m: 'emaily', t: 'Odpovědět na poptávku servisu', who: 'Studio Vltava', time: 'Dnes 9:18', day: 0, why: 'Čeká na cenu a volné termíny.', note: 'Servis klimatizace ve dvou kancelářích.', act: 'Označit jako odpovězené',
    reply: 'Dobrý den,\n\nděkujeme za poptávku. Servis klimatizace ve dvou kancelářích pro vás zajistíme.\n\nCena: \nVolné termíny: \n\nS pozdravem\nServis Forma' },
  { id: 'o1', ref: 'OBJ-1042', m: 'objednavky', t: 'Potvrdit objednávku OBJ-1042', who: 'Dům a zahrada s.r.o.', time: 'Dnes 8:54', day: 0, why: 'Zákazník čeká na potvrzení dnes do 12:00.', note: 'Dva servisní výjezdy. Zákazník prosí o nejbližší volný termín.', act: 'Potvrdit objednávku' },
  { id: 'f1', ref: 'FV-2631', m: 'faktury', t: 'Zkontrolovat fakturu FV-2631', who: 'Technomont s.r.o.', time: 'Dnes 8:30', day: 5, why: 'Splatná za 5 dní.', note: 'Materiál na servis. Porovnejte přečtené údaje, zvýrazněné jsou ty, které se zapíšou.', act: 'Schválit fakturu',
    due: 'za 5 dní', total: '12 580 Kč', rows: [['Těsnění a armatury', '6 180 Kč'], ['Oběhové čerpadlo', '5 200 Kč'], ['Doprava', '1 200 Kč']] },
  { id: 'k1', m: 'kalendar', t: 'Potvrdit termín servisní návštěvy', who: 'Petr Havel', time: 'Zítra 10:30', day: 1, why: 'Návštěva zítra v 10:30.', note: 'Pravidelná údržba. Počítejte s hodinou na místě.', act: 'Potvrdit termín', info: [['Termín', 'Zítra v 10:30'], ['Délka', '60 minut']] },
  { id: 'f2', ref: 'FV-2628', m: 'faktury', t: 'Faktura FV-2628', who: 'Servisní díly s.r.o.', time: 'Včera 15:10', day: 9, why: 'Předaná účetní.', note: 'Náhradní díly. Faktura je schválená a předaná účetní.', act: 'Schválit fakturu', done: true, due: 'za 9 dní', total: '3 450 Kč', rows: [['Náhradní díly', '3 450 Kč']] },
];
const FILTERS = { open: 'K vyřízení', done: 'Vyřízené', all: 'Vše' };
const HINTS = ['Co dnes hoří?', 'Které faktury čekají?', 'Co je zítra?'];
let mod = 'prehled', id = '', filter = 'open', asked = '', undo = null, timer;

const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
const color = (m) => `--c:var(--${m})`;
const inModule = () => ITEMS.filter(x => mod === 'prehled' || x.m === mod);
const visible = () => inModule().filter(x => filter === 'all' || !!x.done === (filter === 'done'));
const wide = matchMedia('(min-width:1061px)');
const url = (x) => `#${mod}/${x.id}`;
const count = (n) => n === 1 ? '1 věc čeká' : n > 1 && n < 5 ? `${n} věci čekají` : `${n} věcí čeká`;

function body(x) {
  if (x.m === 'hovory') return `<h3>Přepis hovoru</h3><div class="talk">${x.talk.map(([ai, s]) => `<p class="${ai ? 'ai' : ''}">${s}</p>`).join('')}</div>`;
  if (x.m === 'emaily') return `<h3>Původní zpráva</h3><div class="mail"><header><b>Studio Vltava</b><span>studio@example.com, Poptávka servisu</span></header><p>Dobrý den, potřebujeme <mark>servis klimatizace</mark> <mark>ve dvou kancelářích</mark>.</p><p>Pošlete nám prosím <mark>cenu a volné termíny</mark>.</p></div><h3><label for="reply">Návrh odpovědi</label></h3><textarea id="reply"></textarea>`;
  if (x.m === 'objednavky') return `<h3>Položky</h3><table><thead><tr><th>Položka</th><th>Počet</th><th>Cena</th></tr></thead><tbody><tr><td>Servisní výjezd</td><td>2×</td><td>4 800 Kč</td></tr></tbody><tfoot><tr><td>Celkem</td><td></td><td>4 800 Kč</td></tr></tfoot></table>`;
  if (x.m === 'faktury') return `<h3>Doklad</h3><div class="bill"><header><b>Faktura</b><span>${x.ref}</span></header><dl><div class="hit"><dt>Dodavatel</dt><dd>${x.who}</dd></div><div class="hit"><dt>Splatnost</dt><dd>${x.due}</dd></div>${x.rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}<div class="hit"><dt>Celkem k úhradě</dt><dd>${x.total}</dd></div></dl></div>`;
  return '';
}

function drawWeek() {
  const box = $('#week'); if (mod !== 'kalendar') { box.innerHTML = ''; return; }
  const k = ITEMS.find(x => x.id === 'k1'), now = new Date(), day = (n) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
  // [den, začátek, konec, název, čas]; druhý termín je položka čekající na potvrzení
  const ev = [[0, 13, 14.5, 'Výměna ventilu', '13:00'], [1, 10.5, 11.5, 'Petr Havel', '10:30', k], [3, 9, 11, 'Revize komína', '9:00']];
  box.innerHTML = `<div class="week"><b></b>${[0, 1, 2, 3, 4].map(n => `<b class="${n ? '' : 'now'}">${n ? day(n).toLocaleDateString('cs', { weekday: 'short', day: 'numeric' }) : 'Dnes'}</b>`).join('')}
    <div class="hours">${[8, 9, 10, 11, 12, 13, 14, 15, 16].map(h => `<span>${h}</span>`).join('')}</div>
    ${[0, 1, 2, 3, 4].map(n => `<div class="col">${ev.filter(e => e[0] === n).map(([, a, b, t, s, x]) => { const st = `style="top:${(a - 8) * 40 + 1}px;height:${(b - a) * 40 - 2}px"`; return x ? `<a class="ev wait ${x.done ? 'ok' : ''}" href="${url(x)}" ${st}><b>${s}</b>${t}</a>` : `<div class="ev" ${st}><b>${s}</b>${t}</div>`; }).join('')}</div>`).join('')}</div>`;
}

function draw() {
  const open = ITEMS.filter(x => !x.done), rows = visible();
  $('#nav').innerHTML = Object.keys(MODULES).map(k => { const n = (k === 'prehled' ? open : open.filter(x => x.m === k)).length; return `<a href="#${k}" style="${k === 'prehled' ? '' : color(k)}" ${k === mod ? 'aria-current="page"' : ''}>${svg(k)}${MODULES[k][0]}${n ? `<b aria-label="čeká ${n}">${n}</b>` : ''}</a>`; }).join('');
  const tab = $('#nav [aria-current]'); if (!wide.matches) $('#nav').scrollLeft = tab.offsetLeft - 60;
  $('#title').textContent = MODULES[mod][1];
  const date = new Date().toLocaleDateString('cs', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#lead').textContent = mod === 'prehled' ? `${date[0].toUpperCase()}${date.slice(1)}. ${open.length ? count(open.length) + ' na vás.' : 'Nic na vás nečeká.'}` : MODULES[mod][2];
  $('#ask-box').hidden = mod !== 'prehled';
  $('#filters').innerHTML = Object.entries(FILTERS).map(([k, l]) => `<button type="button" id="f-${k}" data-f="${k}" aria-pressed="${k === filter}">${l}</button>`).join('');

  const cur = ITEMS.find(x => x.id === id) || (wide.matches ? rows[0] : null);
  const groups = mod === 'prehled' ? [['Dnes', x => x.day <= 0], ['Zítra', x => x.day === 1], ['Později', x => x.day > 1]] : [['', () => true]];
  $('#list').innerHTML = rows.length ? groups.map(([g, ok]) => { const r = rows.filter(ok); return r.length ? `${g ? `<h2 class="day">${g}</h2>` : ''}${r.map(x => `<a class="item ${x.done ? 'done' : ''}" id="p-${x.id}" href="${url(x)}" style="${color(x.m)}" ${x === cur ? 'aria-current="true"' : ''}><i class="dot"></i><b>${x.t}</b><span class="time">${x.time}</span><span class="why">${x.who.replace(/\.$/, '')}. ${x.done ? 'Vyřízeno.' : x.why}</span></a>`).join('')}` : ''; }).join('')
    : filter === 'done' ? '<div class="empty"><b>Zatím nic</b><p>Vyřízené položky se objeví tady.</p></div>' : '<div class="empty"><b>Čisto. Máte hotovo.</b><p>Nic dalšího na vás nečeká.</p></div>';
  drawWeek(); drawDetail(cur);
}

function drawDetail(x) {
  const box = $('#detail'); document.body.classList.toggle('open', !!id && !!x);
  if (!x) { box.style = ''; box.innerHTML = '<div class="sheet"><h2>Čisto.</h2><p>Tady uvidíte detail položky, kterou vyberete vlevo.</p></div>'; return; }
  box.style = color(x.m);
  box.innerHTML = `<div class="sheet"><a class="back" href="#${mod}">Zpět na seznam</a><div class="kind"><i class="dot"></i>${KIND[x.m]}${x.done ? ', vyřízeno' : ''}</div><h2>${x.t}</h2><p>${x.note}</p>
    ${body(x)}<dl><div><dt>${x.m === 'kalendar' ? 'Zákazník' : 'Od koho'}</dt><dd>${x.who}</dd></div>${x.m === 'kalendar' ? '' : `<div><dt>Přijato</dt><dd>${x.time}</dd></div>`}${(x.info || []).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
    <div class="acts"><button type="button" class="${x.done ? 'ghost' : ''}" data-act="${x.id}">${x.done ? 'Vrátit k vyřízení' : x.act}</button><span>Ukázka, nic se neodesílá.</span></div></div>`;
  const r = $('#reply'); if (r) { r.value = x.reply; r.addEventListener('input', () => { x.reply = r.value; }); }
}

function toast(s, back) { undo = back; const t = $('#toast'); t.innerHTML = `<span></span><button type="button">Vzít zpět</button>`; t.firstChild.textContent = s; t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 6000); }

// Asistent hledá jen v ukázkových položkách
const plain = (s) => s.toLocaleLowerCase('cs').normalize('NFD').replace(/\p{M}/gu, '');
const TOPIC = { hovory: /hovor|vola|telefon|recepc/, emaily: /e-?mail|zprav|odpove/, objednavky: /objedn|zakazk/, faktury: /faktur|splatn|doklad|zaplat/, kalendar: /kalend|termin|rezerv|navstev/ };
function reply(q) {
  const s = plain(q), words = s.split(/[^a-z0-9-]+/), open = ITEMS.filter(x => !x.done);
  const ref = ITEMS.filter(x => x.ref && words.includes(x.ref.toLowerCase())); if (ref.length) return [ref[0].done ? 'Tahle položka už je vyřízená.' : 'Tahle položka ještě čeká.', ref];
  const who = open.filter(x => plain(x.who).split(/[^a-z]+/).some(w => w.length > 4 && s.includes(w))); if (who.length) return ['K tomuhle jménu máte otevřené:', who];
  const late = /po terminu|po splatn|mesk/.test(s), topics = Object.keys(TOPIC).filter(k => TOPIC[k].test(late ? s.replace(/po terminu|po splatnosti?/g, '') : s)), set = topics.length ? open.filter(x => topics.includes(x.m)) : open;
  if (late) { const r = set.filter(x => x.day < 0); return [r.length ? 'Po termínu je:' : 'Nic není po termínu.', r]; }
  if (/zitra/.test(s)) { const r = set.filter(x => x.day === 1); return [r.length ? 'Na zítřek máte:' : 'Na zítřek nic nečeká.', r]; }
  if (/dnes|hori|priorit|nalehav|nejdriv|dulezit/.test(s)) { const r = set.filter(x => x.day <= 0).sort((a, b) => /do 12:00/.test(b.why) - /do 12:00/.test(a.why)); return [r.length ? 'Začněte odshora, první spěchá nejvíc:' : 'Dnes už nic nehoří.', r]; }
  if (topics.length) return [set.length ? 'Čeká na vás:' : 'Tady už nic nečeká.', set];
  return ['Tomu nerozumím. Zkuste se zeptat na dnešek, zítřek, hovory, e-maily, objednávky, faktury nebo na jméno zákazníka.', []];
}
function drawAnswer() {
  const a = $('#answer'); a.hidden = !asked; if (!asked) return; const [msg, r] = reply(asked);
  a.innerHTML = `<b></b><p>${msg}</p>${r.length ? `<ul>${r.map(x => `<li><a href="#prehled/${x.id}" style="${color(x.m)}"><i class="dot"></i>${x.t}</a></li>`).join('')}</ul>` : ''}`; a.firstChild.textContent = asked;
}

$('#hints').innerHTML = HINTS.map(h => `<button type="button">${h}</button>`).join('');
$('#hints').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { asked = b.textContent; drawAnswer(); } });
$('#ask').addEventListener('submit', e => { e.preventDefault(); const v = $('#q').value.trim(); if (v) { asked = v; $('#q').value = ''; drawAnswer(); } });
$('#filters').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.f; id = ''; history.replaceState(null, '', '#' + mod); draw(); $('#f-' + filter).focus(); });
$('#detail').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const x = ITEMS.find(i => i.id === b.dataset.act), was = !!x.done;
  x.done = !was; id = ''; history.replaceState(null, '', '#' + mod); draw(); drawAnswer();
  toast(was ? 'Vráceno k vyřízení' : 'Vyřízeno', () => { x.done = was; draw(); drawAnswer(); });
  (wide.matches ? $('#detail') : $('#f-' + filter)).focus({ preventScroll: true }); $('#detail').scrollTop = 0; if (!wide.matches) scrollTo(0, 0);
});
$('#toast').addEventListener('click', e => { if (e.target.closest('button') && undo) { undo(); undo = null; $('#toast').classList.remove('on'); $('#f-' + filter).focus({ preventScroll: true }); } });
function route() {
  const [m, i] = location.hash.slice(1).split('/'), next = Object.hasOwn(MODULES, m) ? m : 'prehled', last = id;
  if (next !== mod) filter = 'open';
  mod = next; id = ITEMS.some(x => x.id === i) ? i : ''; if (id && !visible().some(x => x.id === id)) filter = 'all';
  draw(); drawAnswer(); $('#detail').scrollTop = 0;
  if (id && !wide.matches) { scrollTo(0, 0); $('#detail').focus({ preventScroll: true }); } else if (id) $('#p-' + id)?.focus({ preventScroll: true });
  else if (last && !wide.matches) $('#p-' + last)?.focus();
}
addEventListener('hashchange', route); wide.addEventListener('change', draw); route();
}
