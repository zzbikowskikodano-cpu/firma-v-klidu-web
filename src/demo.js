// Klikací ukázka jednoho dne
const TASKS = [
  { c: '#ff5a2a', t: 'Zavolat zpět kvůli revizi kotle', s: 'Jana Novotná, z hovoru', p: 'Zákaznice chce objednat roční revizi. Hodí se jí všední den po třetí odpoledne.', d: [['Zdroj', 'AI recepční, dnes 9:42'], ['Další krok', 'Zavolat zpět']], a: 'Zavoláno, hotovo' },
  { c: '#5b86ff', t: 'Odpovědět na poptávku servisu', s: 'Studio Vltava, z e-mailu', p: 'Servis klimatizace ve dvou kancelářích. Čekají na cenu a volné termíny.', d: [['Zdroj', 'E-mail, dnes 9:18'], ['Další krok', 'Poslat cenu a termín']], a: 'Odpověď odeslána' },
  { c: '#f5b23a', t: 'Potvrdit objednávku OBJ‑1042', s: 'Dům a zahrada s.r.o.', p: 'Dva servisní výjezdy. Zákazník prosí o nejbližší volný termín.', d: [['Položka', 'Servisní výjezd, 2×'], ['Celkem', '4 800 Kč']], a: 'Potvrdit objednávku' },
  { c: '#ff8fa6', t: 'Zkontrolovat fakturu FV‑2631', s: 'Technomont s.r.o.', p: 'Materiál na servis. Údaje jsou přečtené z PDF, před předáním účetní je zkontrolujte.', d: [['Částka', '12 580 Kč'], ['Splatnost', 'za 5 dní']], a: 'Schválit fakturu' },
];
export function demo() {
  const list = document.querySelector('#tasks'), box = document.querySelector('#detail'), done = new Set(); let cur = 0;
  const show = () => {
    list.innerHTML = TASKS.map((x, i) => `<button type="button" id="ukol-${i}" data-i="${i}" class="${done.has(i) ? 'ok' : ''}" style="--c:${x.c}" aria-pressed="${i === cur}"><i></i><b>${x.t}</b><small>${done.has(i) ? 'Vyřízeno' : x.s}</small></button>`).join('');
    if (done.size === TASKS.length) { box.innerHTML = '<h3>Čisto. Pro dnešek hotovo.</h3><p>Takhle má vypadat konec dne. Celá aplikace umí i kalendář, filtry a historii vyřízených položek.</p><button type="button" class="btn" data-reset>Projít znovu</button>'; return; }
    const x = TASKS[cur];
    box.innerHTML = `<h3>${x.t}</h3><p>${x.p}</p><dl>${x.d.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><button type="button" class="btn ${done.has(cur) ? '' : 'solid'}" data-done>${done.has(cur) ? 'Vrátit mezi nevyřízené' : x.a}</button>`;
  };
  list.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (done.size === TASKS.length) done.delete(+b.dataset.i); cur = +b.dataset.i; show(); document.getElementById('ukol-' + cur).focus(); });
  box.addEventListener('click', e => {
    if (e.target.closest('[data-reset]')) { done.clear(); cur = 0; }
    else if (e.target.closest('[data-done]')) { if (done.has(cur)) done.delete(cur); else { done.add(cur); const n = TASKS.findIndex((_, i) => !done.has(i)); if (n >= 0) cur = n; } }
    else return;
    show(); box.querySelector('button').focus();
  });
  show();
}
