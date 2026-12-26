'use strict';
/* To-dos, Geschenke und frühere Jahre */
const REMINDER = [['', 'Kein Reminder'], ['60', '1 Stunde vorher'], ['180', '3 Stunden vorher'], ['1440', '1 Tag vorher'], ['2880', '2 Tage vorher'], ['10080', '1 Woche vorher']];
const uhr = (d) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
const fristText = (f) => { const d = new Date(f); return `${WT[d.getDay()]}, ${d.getDate()}. ${d.getMonth() + 1}., ${uhr(d)} Uhr`; };
const reminderText = (m) => (REMINDER.find(([w]) => w === String(m)) || [])[1] || '';
const andere = () => personen.filter((p) => p.id !== stand.person_id);
const namen = (ids) => ids.map((id) => id === stand.person_id ? 'dich' : person(id).name).join(', ');
const euro = (p) => p === null ? '' : Number(p).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const chip = (p, an, aktion) => `<button type="button" class="chip" data-a="${aktion}:${p.id}" aria-pressed="${an}">${kreis(p, 'kl')}${esc(p.name)}</button>`;
const auswahl = (name, werte, wert, extra = '') => `<select name="${name}" ${extra}>${werte.map(([w, t]) => `<option value="${esc(w)}" ${String(wert ?? '') === String(w) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const fristFelder = (f) => `<div class="zwei"><label>Frist<input name="datum" type="date" value="${esc(f.datum)}"></label><label>Uhrzeit<input name="zeit" type="time" value="${esc(f.zeit)}"></label></div>
  <label>Reminder${auswahl('reminder', REMINDER, f.reminder)}</label>`;
const ausFrist = (x) => { const d = x.frist ? new Date(x.frist) : null; return { datum: d ? iso(d) : '', zeit: d ? uhr(d) : '18:00', reminder: x.reminder_minuten === null ? '' : String(x.reminder_minuten) }; };
function fristWerte(w) {
  if (!w.datum) { if (w.reminder) throw new Error('Für einen Reminder braucht es eine Frist.'); return { frist: null, reminder_minuten: null }; }
  return { frist: new Date(w.datum + 'T' + (w.zeit || '18:00')).toISOString(), reminder_minuten: w.reminder ? Number(w.reminder) : null };
}

// ---------- To-dos: eigene Liste plus Aufgaben aus der Geschenkeplanung ----------
let nurMeine = false;
const gewaehlteIdeen = (k) => k.geschenkideen.filter((i) => i.ausgewaehlt).map((i) => i.idee).join(', ');
function aufgaben(jahr) {
  return [...todos.filter((t) => t.jahr === jahr).map((t) => ({ ...t, art: 'todo', notiz: t.geheim_vor.length ? 'Geheim vor ' + namen(t.geheim_vor) : '' })),
    ...karten.filter((k) => k.jahr === jahr && k.zustaendig).map((k) => ({ ...k, art: 'karte', titel: 'Geschenk für ' + k.fuer + (gewaehlteIdeen(k) ? ': ' + gewaehlteIdeen(k) : ' aussuchen'), unterpunkte: [], notiz: k.sichtbar_fuer.length < personen.length ? 'Sehen nur: ' + k.sichtbar_fuer.map((id) => person(id).name).join(', ') : '' }))]
    .sort((a, b) => a.erledigt - b.erledigt || (a.frist || '9').localeCompare(b.frist || '9') || a.erstellt.localeCompare(b.erstellt));
}
const zeileTodo = (t) => `<div class="karte aufgabe ${t.erledigt ? 'fertig' : ''}">
  <button class="haken" data-a="erledigt:${t.art}:${t.id}" aria-pressed="${t.erledigt}" aria-label="Erledigt: ${esc(t.titel)}"><i></i></button>
  <button class="mitte" data-a="${t.art === 'todo' ? 'todo' : 'karte'}:${t.id}"><b>${esc(t.titel)}</b>${t.frist ? `<span class="mut ${!t.erledigt && new Date(t.frist) < new Date() ? 'akz' : ''}">${!t.erledigt && new Date(t.frist) < new Date() ? 'Überfällig seit' : 'bis'} ${fristText(t.frist)}</span>` : ''}${t.notiz ? `<span class="akz klein">${esc(t.notiz)}</span>` : ''}</button>
  <span>${kreis(person(t.zustaendig))}<span class="nurVorlesen">Zuständig: ${esc(person(t.zustaendig).name)}</span></span>
  ${t.unterpunkte.length ? `<div class="unter">${t.unterpunkte.map((u, i) => `<button data-a="unterpunkt:${t.id}:${i}" aria-pressed="${!!u.e}"><i></i><span>${esc(u.t)}</span></button>`).join('')}</div>` : ''}</div>`;
function todoListe() {
  if (!db) return leer('todos', 'Noch keine To-dos', 'Hier verteilt ihr Aufgaben, sobald die Datenbank verbunden ist.');
  const alle = aufgaben(JAHR), liste = alle.filter((t) => !nurMeine || t.zustaendig === stand.person_id);
  if (!alle.length) return leer('todos', 'Noch keine To-dos', 'Tippe auf das Plus, um die erste Aufgabe zu verteilen.');
  return `<div class="wahl" role="group" aria-label="Filter"><button data-a="filter:" aria-pressed="${!nurMeine}">Alle</button><button data-a="filter:1" aria-pressed="${nurMeine}">Meine</button></div>
    ${liste.map(zeileTodo).join('') || '<p class="mut">Für dich steht gerade nichts an.</p>'}<div class="platz"></div>`;
}
// Solange es noch keine Mitteilungen gibt: beim Öffnen zeigen, woran erinnert werden soll
const erinnerungen = () => !db ? '' : aufgaben(JAHR).filter((t) => !t.erledigt && t.zustaendig === stand.person_id && t.frist && new Date(t.frist) - (t.reminder_minuten || 0) * 60000 <= Date.now())
  .slice(0, 3).map((t) => `<button class="frage" data-a="${t.art}:${t.id}"><span><b>${esc(t.titel)}</b><br><span class="mut">${new Date(t.frist) < new Date() ? 'Überfällig seit' : 'Fällig bis'} ${fristText(t.frist)}</span></span><b class="akz">Ansehen</b></button>`).join('');

// ---------- Formulare. Neue, angefangene Einträge bleiben als Entwurf erhalten ----------
const ENTWUERFE = 'kinderlein-entwuerfe';
let entwuerfe = {};
try { entwuerfe = JSON.parse(localStorage.getItem(ENTWUERFE)) || {}; } catch { /* leer */ }
const entwuerfeSichern = () => { try { localStorage.setItem(ENTWUERFE, JSON.stringify(entwuerfe)); } catch { /* egal */ } };
let form = null;
const formGeaendert = () => { if (form && !form.id) { entwuerfe[form.art] = form; entwuerfeSichern(); } };
const entwurfWeg = (art) => { delete entwuerfe[art]; entwuerfeSichern(); };

function todoSeite() {
  const f = form, versteckbar = andere().filter((p) => p.id !== f.zustaendig && p.id !== f.ersteller);
  return `<form data-f="todo"><label>Aufgabe<input name="titel" value="${esc(f.titel)}" maxlength="120" placeholder="z. B. Lichterkette kaufen"></label>
    <div class="feld"><b>Wer kümmert sich?</b><div class="chips">${personen.map((p) => chip(p, f.zustaendig === p.id, 'wer')).join('')}</div></div>
    ${fristFelder(f)}
    <label>Unter-To-dos, eins pro Zeile<textarea name="unter" rows="3" placeholder="freiwillig">${esc(f.unter)}</textarea></label>
    ${versteckbar.length ? `<div class="feld"><b>Geheim halten vor</b><div class="chips">${versteckbar.map((p) => chip(p, f.geheim.includes(p.id), 'geheim')).join('')}</div><p class="mut">${f.geheim.length ? esc(namen(f.geheim)) + (f.geheim.length > 1 ? ' erfahren' : ' erfährt') + ' nichts von diesem To-do.' : 'Ohne Auswahl sehen es alle.'}</p></div>` : ''}
    ${hinweis()}<button class="haupt">${f.id ? 'Speichern' : 'To-do anlegen'}</button></form>
    ${f.id && f.ersteller === stand.person_id ? `<button class="neben" data-a="todoWeg:${f.id}">${sicher === f.id ? 'Wirklich löschen? Noch einmal tippen' : 'To-do löschen'}</button>` : ''}`;
}
function karteNeuSeite() {
  const f = form;
  return `<form data-f="karteNeu"><label>Für wen ist das Geschenk?<input name="fuer" value="${esc(f.fuer)}" maxlength="60" placeholder="Name"></label>
    <div class="feld"><b>Wer darf diese Karte außer dir sehen? (Pflicht)</b><div class="chips">${andere().map((p) => chip(p, f.sicht.includes(p.id), 'sicht')).join('')}<button type="button" class="chip" data-a="nurIch" aria-pressed="${f.nurIch}">Nur ich</button></div>
    <p class="mut">Wer nicht ausgewählt ist, sieht weder die Karte noch das To-do dazu. Die Auswahl lässt sich später nicht ändern.</p></div>
    ${hinweis()}<button class="haupt">Karte erstellen</button></form>`;
}

// ---------- Geschenke ----------
function geschenkListe() {
  if (!db) return leer('geschenke', 'Noch keine Geschenkkarten', 'Hier sammelt ihr Ideen, sobald die Datenbank verbunden ist.');
  const liste = karten.filter((k) => k.jahr === JAHR);
  if (!liste.length) return leer('geschenke', 'Noch keine Geschenkkarten', 'Tippe auf das Plus. Jede Karte sehen nur die Personen, die du auswählst.');
  return `<p class="mut">Du siehst nur Karten, die für dich freigegeben sind.</p>${liste.map((k) => `<button class="karte" data-a="karte:${k.id}"><span class="zeile"><b>Für ${esc(k.fuer)}</b><span class="stapel">${k.sichtbar_fuer.map((id) => kreis(person(id), 'kl')).join('')}</span></span>
    <span>${gewaehlteIdeen(k) ? 'Ausgewählt: ' + esc(gewaehlteIdeen(k)) : 'Noch nichts ausgewählt'}</span><span class="mut">${k.geschenkideen.length} ${k.geschenkideen.length === 1 ? 'Idee' : 'Ideen'}${k.zustaendig ? ' · ' + esc(person(k.zustaendig).name) + ' kümmert sich' : ''}</span></button>`).join('')}<div class="platz"></div>`;
}
function karteSeite(k) {
  const seher = k.sichtbar_fuer.map(person), summe = k.geschenkideen.filter((i) => i.ausgewaehlt && i.preis !== null).reduce((s, i) => s + Number(i.preis), 0);
  return `<div class="leute"><span class="mut">Sichtbar für</span>${k.sichtbar_fuer.map((id) => `<span>${kreis(person(id), 'kl')}${esc(person(id).name)}</span>`).join('')}</div>
    <h2>Ideen</h2>${k.geschenkideen.map((i) => `<div class="karte idee ${i.ausgewaehlt ? 'an' : ''}"><button class="rund" data-a="ideeWahl:${i.id}" aria-pressed="${i.ausgewaehlt}" aria-label="Ausgewählt: ${esc(i.idee)}">${stern(28)}</button><div><b>${esc(i.idee)}</b><span class="mut">${i.ausgewaehlt ? 'Ausgewählt' : 'Idee'}</span></div><b>${euro(i.preis)}</b>
      <button class="rund weg" data-a="ideeWeg:${i.id}" aria-label="${sicher === i.id ? 'Wirklich löschen' : 'Löschen'}: ${esc(i.idee)}">${sicher === i.id ? '<span class="klein akz">Weg?</span>' : '×'}</button>
      ${i.ausgewaehlt ? `<label class="quer">Bezahlt von${auswahl('b', [['', 'Noch offen'], ...seher.map((p, n) => [k.sichtbar_fuer[n], p.name])], i.bezahlt_von, `data-w="bezahlt:${i.id}"`)}</label>` : ''}</div>`).join('') || '<p class="mut">Noch keine Ideen gesammelt.</p>'}
    ${summe ? `<p><b>Ausgewählt zusammen: ${euro(summe)}</b></p>` : ''}
    <form data-f="idee"><div class="ideeNeu"><label>Neue Idee<input name="idee" maxlength="120" placeholder="z. B. Fotobuch"></label><label>Preis in €<input name="preis" inputmode="decimal" maxlength="9" placeholder="offen"></label></div><button class="neben">Idee hinzufügen</button></form>${hinweis()}
    <form data-f="kartePlan" class="karte"><h2>Wer kümmert sich?</h2><label>Verantwortlich${auswahl('zustaendig', [['', 'Noch offen'], ...k.sichtbar_fuer.map((id) => [id, person(id).name])], k.zustaendig)}</label>${fristFelder(ausFrist(k))}
      <button class="neben">Speichern</button><p class="mut">Steht danach als To-do bei allen, die diese Karte sehen.</p></form>
    ${k.ersteller === stand.person_id ? `<button class="neben" data-a="karteWeg:${k.id}">${sicher === k.id ? 'Wirklich löschen? Noch einmal tippen' : 'Karte löschen'}</button>` : ''}`;
}

// ---------- Jahre ----------
let uebernahme = [];
const fruehere = () => [...new Set([...todos, ...karten].map((x) => x.jahr).concat(termine.map((t) => Number(t.datum.slice(0, 4)))))].filter((j) => j < JAHR).sort((a, b) => b - a);
const jahreListe = () => `<div class="karte"><h2>${JAHR}</h2><p class="mut">Aktuelle Planung: 18. bis 31. Dezember</p></div>${db ? fruehere().map((j) => `<button class="karte" data-a="archiv:${j}"><h2>${j}</h2><span class="mut">Ansehen und übernehmen</span></button>`).join('') : ''}
  ${db && fruehere().length ? '' : `<p class="mut">Ab Februar ${JAHR + 1} startet hier die nächste Planung mit leeren Listen. ${JAHR} bleibt dann als Archiv stehen, und du kannst To-dos und Geschenkkarten daraus übernehmen.</p>`}`;
const archivEintraege = (j) => [...todos.filter((t) => t.jahr === j).map((t) => ({ id: t.id, titel: t.titel, art: 'To-do' })), ...karten.filter((k) => k.jahr === j).map((k) => ({ id: k.id, titel: 'Für ' + k.fuer + (gewaehlteIdeen(k) ? ': ' + gewaehlteIdeen(k) : ''), art: 'Geschenk' }))];
function archivSeite(j) {
  const feste = termine.filter((t) => t.art === 'fest' && t.datum.startsWith(j + '-')), ein = archivEintraege(j);
  return `${feste.length ? `<h2>Termine</h2><div class="karte">${feste.map((t) => `<p><b>${ausIso(t.datum).getDate()}. ${ausIso(t.datum).getMonth() + 1}.</b> ${esc(t.titel)}, ${t.von} Uhr</p>`).join('')}</div>` : ''}
    ${ein.length ? `<div class="zeile"><h2>To-dos und Geschenke</h2><button class="text" data-a="uebAlle:${j}">Alle auswählen</button></div><div class="karte">${ein.map((e) => `<div class="uebZeile"><button class="ueb" data-a="ueb:${e.id}" aria-pressed="${uebernahme.includes(e.id)}"><i></i><span>${esc(e.titel)}</span></button><button class="text" data-a="${e.art === 'To-do' ? 'todo' : 'karte'}:${e.id}" aria-label="${esc(e.titel)} ansehen">Ansehen</button></div>`).join('')}</div>
    ${hinweis()}<button class="haupt" data-a="uebernehmen:${j}" ${uebernahme.length ? '' : 'disabled'}>${uebernahme.length || 'Nichts'} ${uebernahme.length ? 'nach ' + JAHR + ' übernehmen' : 'ausgewählt'}</button><p class="mut">Es werden Kopien angelegt. ${j} bleibt unverändert.</p>` : '<p class="mut">Keine To-dos oder Geschenke für dich in diesem Jahr.</p>'}`;
}
async function uebernehmen(j) {
  const vor = (f) => { if (!f) return null; const d = new Date(f); d.setFullYear(d.getFullYear() + JAHR - j); return d.toISOString(); };
  const t = todos.filter((x) => uebernahme.includes(x.id)), k = karten.filter((x) => uebernahme.includes(x.id)), n = t.length + k.length;
  if (t.length) await hole(db.from('todos').insert(t.map((x) => ({ jahr: JAHR, titel: x.titel, zustaendig: x.zustaendig, frist: vor(x.frist), reminder_minuten: x.reminder_minuten, unterpunkte: x.unterpunkte.map((u) => ({ t: u.t })), geheim_vor: x.geheim_vor }))));
  uebernahme = uebernahme.filter((id) => !t.some((x) => x.id === id));
  for (const x of k) {
    const neu = await hole(db.from('geschenkkarten').insert({ jahr: JAHR, fuer: x.fuer, sichtbar_fuer: x.sichtbar_fuer, zustaendig: x.zustaendig, frist: vor(x.frist), reminder_minuten: x.reminder_minuten }).select('id').single());
    if (x.geschenkideen.length) await hole(db.from('geschenkideen').insert(x.geschenkideen.map((i) => ({ karte_id: neu.id, idee: i.idee, preis: i.preis }))));
    uebernahme = uebernahme.filter((id) => id !== x.id);
  }
  await auffrischen();
  meldung = n + (n === 1 ? ' Eintrag' : ' Einträge') + ' nach ' + JAHR + ' übernommen.';
}

// ---------- Aktionen ----------
const wechsle = (liste, id) => liste.includes(id) ? liste.filter((x) => x !== id) : [...liste, id];
const idee = (id) => karten.flatMap((k) => k.geschenkideen).find((i) => i.id === id);
const aendere = async (tabelle, id, werte) => { await hole(db.from(tabelle).update(werte).eq('id', id)); await auffrischen(); };
const loesche = async (tabelle, id) => { if (sicher !== id) { sicher = id; return false; } await hole(db.from(tabelle).delete().eq('id', id)); await auffrischen(); return true; };
const LISTEN_TUN = {
  filter: (x) => { nurMeine = !!x; },
  neuTodo: () => { form = entwuerfe.todo && personen.some((p) => p.id === entwuerfe.todo.zustaendig) ? entwuerfe.todo : { art: 'todo', titel: '', zustaendig: stand.person_id, ersteller: stand.person_id, datum: '', zeit: '18:00', reminder: '', unter: '', geheim: [] }; seite = { art: 'todo' }; },
  todo: (id) => { const t = todos.find((x) => x.id === id); if (!t) return; form = { art: 'todo', id, titel: t.titel, zustaendig: t.zustaendig, ersteller: t.ersteller, ...ausFrist(t), unter: t.unterpunkte.map((u) => u.t).join('\n'), geheim: t.geheim_vor }; seite = { art: 'todo', id }; },
  wer: (id) => { form.zustaendig = id; form.geheim = form.geheim.filter((x) => x !== id); formGeaendert(); },
  geheim: (id) => { form.geheim = wechsle(form.geheim, id); formGeaendert(); },
  erledigt: async (art, id) => { const liste = art === 'todo' ? todos : karten; await aendere(art === 'todo' ? 'todos' : 'geschenkkarten', id, { erledigt: !liste.find((x) => x.id === id).erledigt }); },
  unterpunkt: async (id, i) => { const u = todos.find((x) => x.id === id).unterpunkte.map((x, n) => n === Number(i) ? { ...x, e: !x.e } : x); await aendere('todos', id, { unterpunkte: u }); },
  todoWeg: async (id) => { if (await loesche('todos', id)) seite = null; },
  neuKarte: () => { form = entwuerfe.karteNeu || { art: 'karteNeu', fuer: '', sicht: [], nurIch: false }; seite = { art: 'karteNeu' }; },
  sicht: (id) => { form.sicht = wechsle(form.sicht, id); form.nurIch = false; form.gewarnt = ''; formGeaendert(); },
  nurIch: () => { form.nurIch = !form.nurIch; form.sicht = []; formGeaendert(); },
  karte: (id) => { seite = { art: 'karte', id }; },
  ideeWahl: async (id) => { const an = !idee(id).ausgewaehlt; await aendere('geschenkideen', id, an ? { ausgewaehlt: true } : { ausgewaehlt: false, bezahlt_von: null }); },
  ideeWeg: async (id) => { await loesche('geschenkideen', id); },
  bezahlt: async (id, wer) => { await aendere('geschenkideen', id, { bezahlt_von: wer || null }); },
  karteWeg: async (id) => { if (await loesche('geschenkkarten', id)) seite = null; },
  archiv: (j) => { uebernahme = []; seite = { art: 'archiv', jahr: Number(j) }; },
  ueb: (id) => { uebernahme = wechsle(uebernahme, id); },
  uebAlle: (j) => { uebernahme = archivEintraege(Number(j)).map((e) => e.id); },
  uebernehmen: (j) => uebernehmen(Number(j))
};
const LISTEN_SENDEN = {
  todo: async (w) => {
    if (!w.titel) throw new Error('Bitte gib eine Aufgabe ein.');
    const alt = form.id ? todos.find((t) => t.id === form.id) : null;
    const punkte = w.unter.split('\n').map((x) => x.trim()).filter(Boolean).map((t) => ({ t, e: !!(alt && alt.unterpunkte.find((u) => u.t === t && u.e)) }));
    const werte = { titel: w.titel, zustaendig: form.zustaendig, ...fristWerte(w), unterpunkte: punkte, geheim_vor: form.geheim };
    await hole(form.id ? db.from('todos').update(werte).eq('id', form.id) : db.from('todos').insert({ ...werte, jahr: JAHR }));
    if (!form.id) entwurfWeg('todo');
    seite = null; await auffrischen();
  },
  karteNeu: async (w) => {
    if (!w.fuer) throw new Error('Bitte gib einen Namen ein.');
    if (!form.sicht.length && !form.nurIch) throw new Error('Bitte wähle aus, wer die Karte sehen darf.');
    const selbst = form.sicht.map(person).find((p) => p.name.toLowerCase() === w.fuer.toLowerCase());
    if (selbst && form.gewarnt !== w.fuer) { form.gewarnt = w.fuer; throw new Error(selbst.name + ' könnte diese Karte dann selbst sehen. Nimm ' + selbst.name + ' heraus, oder tippe noch einmal auf „Karte erstellen“, wenn du das so willst.'); }
    const neu = await hole(db.from('geschenkkarten').insert({ jahr: JAHR, fuer: w.fuer, sichtbar_fuer: [stand.person_id, ...form.sicht] }).select('id').single());
    entwurfWeg('karteNeu'); await auffrischen(); seite = { art: 'karte', id: neu.id };
  },
  idee: async (w) => {
    if (!w.idee) throw new Error('Bitte gib eine Idee ein.');
    const roh = w.preis.replace(/[€\s]/g, ''), preis = roh ? Number(/,/.test(roh) ? roh.replace(/\./g, '').replace(',', '.') : roh) : null;
    if (preis !== null && !(preis >= 0 && preis < 1000000)) throw new Error('Bitte gib den Preis als Zahl ein, zum Beispiel 24,90.');
    await hole(db.from('geschenkideen').insert({ karte_id: seite.id, idee: w.idee, preis })); await auffrischen();
  },
  kartePlan: async (w) => {
    const f = fristWerte(w);
    if (!w.zustaendig && f.frist) throw new Error('Bitte wähle auch aus, wer sich kümmert.');
    await aendere('geschenkkarten', seite.id, { zustaendig: w.zustaendig || null, ...f }); meldung = 'Gespeichert.';
  }
};
