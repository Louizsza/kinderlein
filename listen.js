'use strict';
/* To-dos, Geschenkkarten, frühere Jahre, eigene Reihenfolge */
const andere = () => personen.filter((p) => p.id !== stand.person_id);
const namen = (ids) => ids.map((id) => id === stand.person_id ? 'dir' : person(id).name).join(', ');
const euro = (p) => p === null || p === undefined ? '' : Number(p).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const alleIdeen = () => karten.flatMap((k) => k.geschenkideen.map((i) => ({ ...i, karte: k })));

// ---------- Eigene Reihenfolge ----------
function sortiert(liste, art) {
  const o = sortierung[art];
  if (!o) return liste;
  const platz = new Map(o.map((id, i) => [id, i]));
  return liste.map((x, i) => [x, platz.has(x.id) ? platz.get(x.id) : i - 1e6]).sort((a, b) => a[1] - b[1]).map(([x]) => x);
}
async function sortiere(art, sichtbar) {
  // Bei gefilterter Liste behalten die ausgeblendeten Einträge ihren Platz
  const alle = (art === 'todos' ? aufgaben(JAHR) : kartenJahr()).map((x) => x.id), neu = [...sichtbar], ids = alle.map((id) => sichtbar.includes(id) ? neu.shift() : id);
  sortierung = { ...sortierung, [art]: ids };
  await hole(db.from('sortierung').upsert({ person_id: stand.person_id, liste: art, ids })); kopieSichern();
}
const griff = '<span class="griff" data-griff aria-hidden="true"><svg width="14" height="20" viewBox="0 0 14 20"><path d="M2 3h3v3H2z M9 3h3v3H9z M2 8.500h3v3H2z M9 8.500h3v3H9z M2 14h3v3H2z M9 14h3v3H9z"/></svg></span>';

// ---------- To-dos: eigene Liste plus Aufgaben aus der Geschenkeplanung ----------
let nurMeine = false;
function aufgaben(jahr) {
  const liste = [...todos.filter((t) => t.jahr === jahr).map((t) => ({ ...t, art: 'todo', notiz: t.geheim_vor.length ? 'Geheim vor ' + namen(t.geheim_vor) : '' })),
    ...alleIdeen().filter((i) => i.karte.jahr === jahr && i.zustaendig).map((i) => ({ ...i, art: 'idee', titel: i.idee + ' für ' + i.karte.fuer, unterpunkte: [], notiz: i.karte.sichtbar_fuer.length < personen.length ? 'Sehen nur: ' + i.karte.sichtbar_fuer.map((id) => person(id).name).join(', ') : '' }))]
    .sort((a, b) => a.erledigt - b.erledigt || (a.frist || '9').localeCompare(b.frist || '9') || a.erstellt.localeCompare(b.erstellt));
  return sortiert(liste, 'todos');
}
const zeileTodo = (t) => { const spaet = !t.erledigt && t.frist && new Date(t.frist) < new Date(); return `<div class="karte aufgabe ${t.erledigt ? 'fertig' : ''} ${spaet ? 'spaet' : ''}" data-id="${t.id}" data-lang="${t.art}">
  <button class="haken" data-a="erledigt:${t.art}:${t.id}" aria-pressed="${t.erledigt}" aria-label="Erledigt: ${esc(t.titel)}"><i></i></button>
  <button class="mitte" data-a="${t.art}:${t.id}"><b>${esc(t.titel)}</b>${t.frist ? `<span class="mut frist">${spaet ? 'Überfällig seit' : 'bis'} ${fristText(t.frist)}</span>` : ''}${t.anmerkung ? `<span class="mut einzeilig">${esc(t.anmerkung)}</span>` : ''}${t.notiz ? `<span class="akz klein">${esc(t.notiz)}</span>` : ''}</button>
  <span>${kreis(person(t.zustaendig))}<span class="nurVorlesen">Zuständig: ${esc(person(t.zustaendig).name)}</span></span>${griff}
  ${t.unterpunkte.length ? `<div class="unter">${t.unterpunkte.map((u, i) => `<button data-a="unterpunkt:${t.id}:${i}" aria-pressed="${!!u.e}"><i></i><span>${esc(u.t)}</span></button>`).join('')}</div>` : ''}</div>`; };
function todoListe() {
  if (!db) return leer('todos', 'Noch keine To-dos', 'Hier verteilt ihr Aufgaben, sobald die Datenbank verbunden ist.');
  const alle = aufgaben(JAHR), liste = alle.filter((t) => !nurMeine || t.zustaendig === stand.person_id);
  return `${alle.length ? `<div class="wahl" role="group" aria-label="Filter"><button data-a="filter:" aria-pressed="${!nurMeine}">Alle</button><button data-a="filter:1" aria-pressed="${nurMeine}">Meine</button></div>` : ''}${abrechnungZeile()}
    ${alle.length ? `<div class="stapelliste" data-sortiert="todos">${liste.map(zeileTodo).join('') || '<p class="mut">Für dich steht gerade nichts an.</p>'}</div>` : '<p class="mut mittig">Noch keine To-dos. Tippe auf das Plus, um die erste Aufgabe zu verteilen.</p>'}<div class="platz"></div>`;
}
// Beim Öffnen zeigen, woran erinnert werden soll
const erinnerungen = () => !db ? '' : aufgaben(JAHR).filter((t) => !t.erledigt && t.zustaendig === stand.person_id && reminderZeit(t) && reminderZeit(t) <= new Date())
  .slice(0, 3).map((t) => `<button class="frage" data-a="${t.art}:${t.id}"><span><b>${esc(t.titel)}</b>${t.frist ? `<br><span class="mut">${new Date(t.frist) < new Date() ? 'Überfällig seit' : 'bis'} ${fristText(t.frist)}</span>` : ''}</span><b class="akz">Ansehen</b></button>`).join('');

const todoForm = (t) => ({ art: 'todo', id: t.id, titel: t.titel, anmerkung: t.anmerkung || '', zustaendig: t.zustaendig, ersteller: t.ersteller, ...ausFrist(t), unter: t.unterpunkte.map((u) => u.t).join('\n'), geheim: t.geheim_vor });
function todoSeite() {
  const f = form, versteckbar = andere().filter((p) => p.id !== f.zustaendig && p.id !== f.ersteller), links = /https?:\/\//.test(f.anmerkung);
  return `<form data-f="todo"><label>Aufgabe<input name="titel" value="${esc(f.titel)}" maxlength="120" placeholder="z. B. Lichterkette kaufen"></label>
    <label>Anmerkungen<textarea name="anmerkung" rows="3" maxlength="2000" placeholder="freiwillig, z. B. Erklärungen, Größen oder Links">${esc(f.anmerkung)}</textarea></label>${links ? `<p class="frei klein">${(f.anmerkung.match(/https?:\/\/\S+/g) || []).map(mitLinks).join('\n')}</p>` : ''}
    <div class="feld"><b>Wer kümmert sich?</b><div class="chips">${personen.map((p) => chip(p, f.zustaendig === p.id, 'wer:' + p.id)).join('')}</div></div>
    ${fristFelder(f)}
    <label>Unter-To-dos, eins pro Zeile<textarea name="unter" rows="3" placeholder="freiwillig">${esc(f.unter)}</textarea></label>
    ${versteckbar.length ? `<div class="feld"><b>Geheim halten vor</b><div class="chips">${versteckbar.map((p) => chip(p, f.geheim.includes(p.id), 'geheim:' + p.id)).join('')}</div><p class="mut">${f.geheim.length ? esc(namen(f.geheim)) + (f.geheim.length > 1 ? ' erfahren' : ' erfährt') + ' nichts von diesem To-do.' : 'Ohne Auswahl sehen es alle.'}</p></div>` : ''}
    <div class="speichern">${hinweis()}${speicherKnopf('To-do anlegen')}</div></form>
    ${f.id ? `<button class="neben" data-a="todoWeg:${f.id}">${sicher === f.id ? 'Wirklich löschen? Noch einmal tippen' : 'To-do löschen'}</button>` : ''}`;
}

// ---------- Geschenkkarten ----------
const kartenJahr = () => sortiert(karten.filter((k) => k.jahr === JAHR), 'karten');
function kartenStand(k) {
  const mit = k.geschenkideen.filter((i) => i.zustaendig), offen = mit.filter((i) => !i.erledigt).length;
  return !mit.length ? '<span class="mut klein">Keine To-dos</span>' : offen ? `<span class="akz klein kStand"><i></i>${offen} von ${mit.length} ${mit.length === 1 ? 'To-do' : 'To-dos'} offen</span>` : '<span class="mut klein kStand alles"><i></i>Alles erledigt</span>';
}
function geschenkListe() {
  if (!db) return leer('geschenke', 'Noch keine Geschenkkarten', 'Hier sammelt ihr Ideen, sobald die Datenbank verbunden ist.');
  const liste = kartenJahr();
  if (!liste.length) return leer('geschenke', 'Noch keine Geschenkkarten', 'Tippe auf das Plus. Jede Karte sehen nur die Personen, die du auswählst.');
  return `<p class="mut">Du siehst nur Karten, die für dich freigegeben sind.</p><div class="stapelliste" data-sortiert="karten">${liste.map((k) => { const an = k.geschenkideen.filter((i) => i.ausgewaehlt), l = (an.length ? an : k.geschenkideen).map((i) => i.idee).join(', '); return `<div class="karte geschenk" data-id="${k.id}" data-lang="karte"><button data-a="karte:${k.id}"><span class="zeile"><b>Für ${esc(k.fuer)}</b><span class="stapel">${k.sichtbar_fuer.map((id) => kreis(person(id), 'kl')).join('')}</span></span>
    <span>${l ? (an.length ? '' : 'Ideen: ') + esc(l) : 'Noch keine Ideen'}</span>${kartenStand(k)}</button>${griff}</div>`; }).join('')}</div><div class="platz"></div>`;
}
const werKey = (id, name) => id ? 'p:' + id : name ? gast(name) : '';
const ideeForm = (i) => ({ id: i.id, idee: i.idee, preis: i.preis === null ? '' : String(Number(i.preis)).replace('.', ','), ausgewaehlt: i.ausgewaehlt, wer: werKey(i.zustaendig, i.zustaendig_name), bezahlt: werKey(i.bezahlt_von, i.bezahlt_name), teilen: i.teilen ? i.teilen.map((x) => 'p:' + x) : null, teilenG: i.teilen_namen.map(gast), ...ausFrist(i), erledigt: i.erledigt });
const karteForm = (k) => ({ art: 'karte', id: k.id, jahr: k.jahr, fuer: k.fuer, sicht: k.sichtbar_fuer, nurIch: false, gaeste: k.gaeste.join(', '), ideen: k.geschenkideen.map(ideeForm), weg: [] });
const gaesteListe = (f) => { const l = [...f.gaeste.split(',').map((x) => x.trim()).filter(Boolean).map(gast), ...f.ideen.flatMap((i) => [i.wer, i.bezahlt, ...i.teilenG]).filter((x) => x.startsWith('g:'))]; return [...new Map(l.map((x) => [gleichKey(x), x])).values()]; };
const teilt = (f, i) => [...(i.teilen || f.sicht.map((x) => 'p:' + x)), ...i.teilenG];
function centAus(t) { const roh = t.replace(/[€\s]/g, ''); if (!roh) return null; const n = Number(/,/.test(roh) ? roh.replace(/\./g, '').replace(',', '.') : roh); return n >= 0 && n < 1000000 ? n : NaN; }
function karteSeite() {
  const f = form, gaeste = gaesteListe(f), leute = [...f.sicht.map((x) => 'p:' + x), ...gaeste];
  const wahl = (i, feld) => leute.map((k) => chip(werIst(k), gleichKey(i[feld]) === gleichKey(k), `iWer:${f.ideen.indexOf(i)}:${feld}:${encodeURIComponent(k)}`)).join('');
  return `<form data-f="karte"><label>Für wen?<input name="fuer" value="${esc(f.fuer)}" maxlength="60" placeholder="Name"></label>
    <div class="feld"><b>Wer darf die Karte sehen?</b><div class="chips">${personen.map((p) => p.id === stand.person_id ? chip(p, true, 'sicht:' + p.id, true) : chip(p, f.sicht.includes(p.id), 'sicht:' + p.id)).join('')}${f.id ? '' : `<button type="button" class="chip nurText" data-a="nurIch" aria-pressed="${f.nurIch}">Nur ich</button>`}</div><p class="mut">Wer nicht ausgewählt ist, erfährt nichts von der Karte und ihren To-dos.</p></div>
    <label>Personen ohne App<input name="gaeste" data-zeichne value="${esc(f.gaeste)}" maxlength="200" placeholder="mit Komma trennen, z. B. Tante Gabi, Opa"></label>
    <h2>Geschenke</h2>${f.ideen.map((i, n) => { const auf = f.auf === i.id, c = centAus(i.preis), t = teilt(f, i), w = i.wer && werIst(i.wer);
      return `<div class="karte idee2 ${i.ausgewaehlt ? 'an' : ''}"><div class="ideeKopf"><button type="button" class="rund" data-a="iStern:${n}" aria-pressed="${i.ausgewaehlt}" aria-label="Ausgewählt: ${esc(i.idee)}">${stern(28)}</button>
        <button type="button" class="ideeTitel" data-a="iAuf:${i.id}" aria-expanded="${auf}"><span><b>${esc(i.idee || 'Neues Geschenk')}</b><span class="mut">${w ? esc(w.name) + ' kümmert sich' + (i.datum && i.wer.startsWith('p:') ? ' bis ' + kurzTag(ausIso(i.datum)) : '') : 'Noch niemand zuständig'}${i.erledigt ? ' · erledigt' : ''}</span></span><b>${c ? euro(c) : ''}</b><span class="mut" aria-hidden="true">${auf ? '▴' : '▾'}</span></button></div>
      ${auf ? `<div class="ideeFelder"><div class="ideeNeu"><label>Geschenk<input name="ideen.${n}.idee" value="${esc(i.idee)}" maxlength="120" placeholder="z. B. Fotobuch"></label><label>Preis in €<input name="ideen.${n}.preis" data-zeichne value="${esc(i.preis)}" inputmode="decimal" maxlength="10" placeholder="offen"></label></div>
        <div class="feld"><b>Wer kümmert sich?</b><div class="chips">${wahl(i, 'wer')}</div>${i.wer.startsWith('g:') ? '<p class="mut">Nutzt die App nicht, deshalb entsteht kein To-do.</p>' : ''}</div>
        ${i.wer.startsWith('p:') ? fristFelder(i, `ideen.${n}.`) : ''}
        <div class="feld"><b>Wer hat bezahlt?</b><div class="chips">${wahl(i, 'bezahlt')}</div></div>
        <div class="feld"><b>Wer teilt sich die Kosten?</b><div class="chips">${leute.map((k) => chip(werIst(k), t.some((x) => gleichKey(x) === gleichKey(k)), `iTeil:${n}:${encodeURIComponent(k)}`)).join('')}</div><p class="mut">${!t.length ? 'Niemand, wird nicht abgerechnet.' : c ? `Pro Person ${euro(c / t.length)}${i.bezahlt ? '' : '. Abgerechnet wird, sobald eingetragen ist, wer bezahlt hat.'}` : 'Ohne Preis wird noch nichts abgerechnet.'}</p></div>
        <button type="button" class="text rot" data-a="iWeg:${n}">Geschenk entfernen</button></div>` : ''}</div>`; }).join('') || '<p class="mut">Noch keine Geschenke gesammelt.</p>'}
    <button type="button" class="neben" data-a="iNeu">+ Geschenk hinzufügen</button>
    <div class="speichern">${hinweis()}${speicherKnopf('Karte erstellen')}</div></form>
    ${f.id ? `<button class="neben" data-a="karteWeg:${f.id}">${sicher === f.id ? 'Wirklich löschen? Noch einmal tippen' : 'Karte löschen'}</button>` : ''}`;
}
async function karteSpeichern(f) {
  if (!f.fuer.trim()) throw new Error('Bitte gib ein, für wen die Geschenke sind.');
  if (!f.id && f.sicht.length < 2 && !f.nurIch) throw new Error('Bitte wähle aus, wer die Karte sehen darf.');
  const alt = f.id && f.orig ? new Map(JSON.parse(f.orig).ideen.map((i) => [i.id, JSON.stringify(i)])) : new Map();
  const id = (k) => k.startsWith('p:') ? k.slice(2) : null, name = (k) => k.startsWith('g:') ? k.slice(2) : null;
  const ideen = f.ideen.filter((i) => alt.get(i.id) !== JSON.stringify(i)).map((i) => {
    const preis = centAus(i.preis);
    if (!i.idee.trim()) { f.auf = i.id; throw new Error('Bitte gib jedem Geschenk einen Namen.'); }
    if (Number.isNaN(preis)) { f.auf = i.id; throw new Error(`Bitte gib den Preis für „${i.idee}“ als Zahl ein, zum Beispiel 24,90.`); }
    let frist; try { frist = i.wer.startsWith('p:') ? fristWerte(i) : { frist: null, reminder_minuten: null, reminder_am: null }; } catch (x) { f.auf = i.id; throw x; }
    return { id: i.id, idee: i.idee.trim(), preis, ausgewaehlt: i.ausgewaehlt, zustaendig: id(i.wer), zustaendig_name: name(i.wer), bezahlt_von: id(i.bezahlt), bezahlt_name: name(i.bezahlt), teilen: i.teilen ? i.teilen.map(id) : null, teilen_namen: i.teilenG.map(name), ...frist, erledigt: i.erledigt };
  });
  return hole(db.rpc('karte_speichern', { p_id: f.id || null, p_jahr: f.jahr, p_fuer: f.fuer.trim(), p_sichtbar: f.sicht, p_gaeste: gaesteListe(f).map(name), p_ideen: ideen, p_weg: f.weg }));
}

// ---------- Jahre ----------
let uebernahme = [];
const fruehere = () => [...new Set([...todos, ...karten].map((x) => x.jahr).concat(termine.map((t) => Number(t.datum.slice(0, 4)))))].filter((j) => j < JAHR).sort((a, b) => b - a);
const jahreListe = () => `<div class="karte"><h2>${JAHR}</h2><p class="mut">Aktuelle Planung: 18. bis 31. Dezember</p></div>${db ? fruehere().map((j) => `<button class="karte" data-a="archiv:${j}"><h2>${j}</h2><span class="mut">Ansehen und übernehmen</span></button>`).join('') : ''}
  ${db && fruehere().length ? '' : `<p class="mut">Ab Februar ${JAHR + 1} startet hier die nächste Planung mit leeren Listen. ${JAHR} bleibt dann als Archiv stehen, und du kannst To-dos und Geschenkkarten daraus übernehmen.</p>`}`;
const archivEintraege = (j) => [...todos.filter((t) => t.jahr === j).map((t) => ({ id: t.id, titel: t.titel, art: 'todo' })), ...karten.filter((k) => k.jahr === j).map((k) => ({ id: k.id, titel: 'Für ' + k.fuer + (k.geschenkideen.length ? ': ' + k.geschenkideen.map((i) => i.idee).join(', ') : ''), art: 'karte' }))];
function archivSeite(j) {
  const feste = termine.filter((t) => t.art === 'fest' && t.datum.startsWith(j + '-')), ein = archivEintraege(j);
  return `${feste.length ? `<h2>Termine</h2><div class="karte">${feste.map((t) => `<p><b>${kurzTag(ausIso(t.datum))}</b> ${esc(t.titel)}, ${t.von}</p>`).join('')}</div>` : ''}
    ${ein.length ? `<div class="zeile"><h2>To-dos und Geschenke</h2><button class="text" data-a="uebAlle:${j}">Alle auswählen</button></div><div class="karte">${ein.map((e) => `<div class="uebZeile"><button class="ueb" data-a="ueb:${e.id}" aria-pressed="${uebernahme.includes(e.id)}"><i></i><span>${esc(e.titel)}</span></button><button class="text" data-a="${e.art}:${e.id}" aria-label="${esc(e.titel)} ansehen">Ansehen</button></div>`).join('')}</div>
    ${hinweis()}<button class="haupt" data-a="uebernehmen:${j}" ${uebernahme.length ? '' : 'disabled'}>${uebernahme.length || 'Nichts'} ${uebernahme.length ? 'nach ' + JAHR + ' übernehmen' : 'ausgewählt'}</button><p class="mut">Es werden Kopien angelegt. ${j} bleibt unverändert. Wer bezahlt hat, wird nicht mitkopiert.</p>` : '<p class="mut">Keine To-dos oder Geschenke für dich in diesem Jahr.</p>'}`;
}
async function uebernehmen(j) {
  const vor = (f) => { if (!f) return null; const d = new Date(f); d.setFullYear(d.getFullYear() + JAHR - j); return d.toISOString(); };
  const t = todos.filter((x) => uebernahme.includes(x.id)), k = karten.filter((x) => uebernahme.includes(x.id)), n = t.length + k.length;
  if (t.length) await hole(db.from('todos').insert(t.map((x) => ({ jahr: JAHR, titel: x.titel, anmerkung: x.anmerkung, zustaendig: x.zustaendig, frist: vor(x.frist), reminder_minuten: x.reminder_minuten, reminder_am: vor(x.reminder_am), unterpunkte: x.unterpunkte.map((u) => ({ t: u.t })), geheim_vor: x.geheim_vor }))));
  uebernahme = uebernahme.filter((id) => !t.some((x) => x.id === id));
  for (const x of k) {
    const f = karteForm({ ...x, geschenkideen: x.geschenkideen.map((i) => ({ ...i, id: crypto.randomUUID(), frist: vor(i.frist), reminder_am: vor(i.reminder_am), erledigt: false, ausgewaehlt: false, bezahlt_von: null, bezahlt_name: null })) });
    await karteSpeichern({ ...f, id: null, jahr: JAHR, nurIch: true, orig: '' });
    uebernahme = uebernahme.filter((id) => id !== x.id);
  }
  await auffrischen();
  meldung = n + (n === 1 ? ' Eintrag' : ' Einträge') + ' nach ' + JAHR + ' übernommen.';
}

// ---------- Aktionen ----------
const aendere = async (tabelle, id, werte) => { await hole(db.from(tabelle).update(werte).eq('id', id)); await auffrischen(); };
const loesche = async (tabelle, id) => { if (sicher !== id) { sicher = id; return false; } await hole(db.from(tabelle).delete().eq('id', id)); await auffrischen(); return true; };
const LISTEN_TUN = {
  filter: (x) => { nurMeine = !!x; },
  neuTodo: () => { oeffne({ art: 'todo', id: null, titel: '', anmerkung: '', zustaendig: stand.person_id, ersteller: stand.person_id, ...ausFrist({}), unter: '', geheim: [] }); seite = { art: 'todo' }; },
  todo: (id) => { const t = todos.find((x) => x.id === id); if (!t) return; oeffne(todoForm(t)); seite = { art: 'todo', id }; },
  wer: (id) => { form.zustaendig = id; form.geheim = form.geheim.filter((x) => x !== id); formGeaendert(); },
  geheim: (id) => { form.geheim = wechsle(form.geheim, id); formGeaendert(); },
  erledigt: async (art, id) => { const x = art === 'todo' ? todos.find((t) => t.id === id) : alleIdeen().find((i) => i.id === id); await aendere(art === 'todo' ? 'todos' : 'geschenkideen', id, { erledigt: !x.erledigt }); },
  unterpunkt: async (id, i) => { const u = todos.find((x) => x.id === id).unterpunkte.map((x, n) => n === Number(i) ? { ...x, e: !x.e } : x); await aendere('todos', id, { unterpunkte: u }); },
  todoWeg: async (id) => { if (await loesche('todos', id)) { formWeg(); seite = null; } },
  neuKarte: () => { oeffne({ art: 'karte', id: null, jahr: JAHR, fuer: '', sicht: [stand.person_id], nurIch: false, gaeste: '', ideen: [], weg: [] }); seite = { art: 'karte' }; },
  karte: (id, auf) => { const k = karten.find((x) => x.id === id); if (!k) return; oeffne({ ...karteForm(k), auf }); seite = { art: 'karte', id }; },
  idee: (id) => { const i = alleIdeen().find((x) => x.id === id); if (i) LISTEN_TUN.karte(i.karte.id, id); },
  sicht: (id) => { const s = wechsle(form.sicht, id); form.sicht = personen.map((p) => p.id).filter((x) => s.includes(x)); form.nurIch = false; form.ideen.forEach((i) => { if (i.teilen) i.teilen = i.teilen.filter((x) => form.sicht.includes(x.slice(2))); if (i.wer === 'p:' + id && !form.sicht.includes(id)) i.wer = ''; }); formGeaendert(); },
  nurIch: () => { form.nurIch = !form.nurIch; form.sicht = [stand.person_id]; formGeaendert(); },
  iStern: (n) => { form.ideen[n].ausgewaehlt = !form.ideen[n].ausgewaehlt; formGeaendert(); },
  iAuf: (id) => { form.auf = form.auf === id ? null : id; },
  iNeu: () => { const id = crypto.randomUUID(); form.ideen.push(ideeForm({ id, idee: '', preis: null, ausgewaehlt: false, teilen: null, teilen_namen: [], erledigt: false })); form.auf = id; formGeaendert(); },
  iWer: (n, feld, roh) => { const k = decodeURIComponent(roh), i = form.ideen[n]; i[feld] = gleichKey(i[feld]) === gleichKey(k) ? '' : k; formGeaendert(); },
  iTeil: (n, roh) => {
    const k = decodeURIComponent(roh), i = form.ideen[n], alle = form.sicht.map((x) => 'p:' + x);
    if (k.startsWith('g:')) i.teilenG = i.teilenG.some((x) => gleichKey(x) === gleichKey(k)) ? i.teilenG.filter((x) => gleichKey(x) !== gleichKey(k)) : [...i.teilenG, k];
    else { const t = wechsle(i.teilen || alle, k); i.teilen = alle.every((x) => t.includes(x)) ? null : alle.filter((x) => t.includes(x)); }
    formGeaendert();
  },
  iWeg: (n) => { const [i] = form.ideen.splice(n, 1); if (form.orig && form.orig.includes(i.id)) form.weg.push(i.id); formGeaendert(); },
  karteWeg: async (id) => { if (await loesche('geschenkkarten', id)) { formWeg(); seite = null; } },
  archiv: (j) => { uebernahme = []; seite = { art: 'archiv', jahr: Number(j) }; },
  ueb: (id) => { uebernahme = wechsle(uebernahme, id); },
  uebAlle: (j) => { uebernahme = archivEintraege(Number(j)).map((e) => e.id); },
  uebernehmen: (j) => uebernehmen(Number(j)),
  // Menü nach langem Drücken
  menueZu: () => { menue = null; },
  menueWeg: async () => {
    const { art, id } = menue;
    if (sicher !== id) { sicher = id; return; }
    // Bei einem To-do aus der Geschenkeplanung bleibt das Geschenk auf der Karte
    if (art === 'idee') await aendere('geschenkideen', id, { zustaendig: null, frist: null, reminder_minuten: null, reminder_am: null, erledigt: false });
    else await loesche(art === 'todo' ? 'todos' : 'geschenkkarten', id);
    menue = null; sicher = '';
  },
  schiebe: async (r) => { const art = menue.art === 'karte' ? 'karten' : 'todos', ids = [...document.querySelectorAll(`[data-sortiert="${art}"] > [data-id]`)].map((x) => x.dataset.id), a = ids.indexOf(menue.id), b = a + Number(r); if (a < 0 || b < 0 || b >= ids.length) return; [ids[a], ids[b]] = [ids[b], ids[a]]; await sortiere(art, ids); }
};
const LISTEN_SENDEN = {
  todo: async () => {
    const f = form;
    if (!f.titel.trim()) throw new Error('Bitte gib eine Aufgabe ein.');
    const alt = f.id ? todos.find((t) => t.id === f.id) : null;
    const punkte = f.unter.split('\n').map((x) => x.trim()).filter(Boolean).map((t) => ({ t, e: !!(alt && alt.unterpunkte.find((u) => u.t === t && u.e)) }));
    const werte = { titel: f.titel.trim(), anmerkung: f.anmerkung.trim() || null, zustaendig: f.zustaendig, ...fristWerte(f), unterpunkte: punkte, geheim_vor: f.geheim };
    await hole(f.id ? db.from('todos').update(werte).eq('id', f.id) : db.from('todos').insert({ ...werte, jahr: JAHR }));
    formWeg(); seite = null; await auffrischen();
  },
  karte: async () => {
    const auf = form.auf, id = await karteSpeichern(form);
    formWeg(); await auffrischen(); LISTEN_TUN.karte(id, auf);
  }
};

// ---------- Lange drücken und verschieben ----------
let menue = null, geradeLang = false, zieht = null, druck = null;
function menueBild() {
  if (!menue) return '';
  const x = menue.art === 'todo' ? todos.find((t) => t.id === menue.id) : menue.art === 'karte' ? karten.find((k) => k.id === menue.id) : alleIdeen().find((i) => i.id === menue.id);
  if (!x) { menue = null; return ''; }
  const titel = menue.art === 'karte' ? 'Für ' + x.fuer : menue.art === 'idee' ? x.idee + ' für ' + x.karte.fuer : x.titel;
  return `<div class="decke"><button class="deckeZu" data-a="menueZu" aria-label="Menü schließen"></button><div class="menue" role="dialog" aria-label="${esc(titel)}"><b>${esc(titel)}</b>${menue.art === 'idee' ? '<p class="mut">Beim Löschen verschwindet nur das To-do. Das Geschenk bleibt auf der Karte.</p>' : ''}
    ${hinweis()}<button class="neben" data-a="schiebe:-1">Nach oben</button><button class="neben" data-a="schiebe:1">Nach unten</button>
    <button class="neben rot" data-a="menueWeg"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v5 M14 11v5"/></svg>${sicher === menue.id ? 'Wirklich löschen? Noch einmal tippen' : 'Löschen'}</button></div></div>`;
}
const druckEnde = () => { clearTimeout(druck && druck.uhr); druck = null; };
document.addEventListener('pointerdown', (e) => {
  geradeLang = false;
  const g = e.target.closest('[data-griff]'), z = e.target.closest('[data-lang]');
  if (g && z && e.button === 0) { e.preventDefault(); zieht = { el: z, liste: z.parentElement, y: e.clientY, id: e.pointerId, bewegt: false }; z.classList.add('zieht'); g.setPointerCapture(e.pointerId); return; }
  if (z) druck = { x: e.clientX, y: e.clientY, uhr: setTimeout(() => { druck = null; geradeLang = true; sicher = ''; menue = { art: z.dataset.lang, id: z.dataset.id }; if (navigator.vibrate) navigator.vibrate(15); zeichne(); }, 550) };
});
document.addEventListener('pointermove', (e) => {
  if (druck && Math.hypot(e.clientX - druck.x, e.clientY - druck.y) > 10) druckEnde();
  if (!zieht || e.pointerId !== zieht.id) return;
  const { el, liste } = zieht, main = document.querySelector('main'), r = main.getBoundingClientRect();
  if (e.clientY < r.top + 50) main.scrollTop -= 10; else if (e.clientY > r.bottom - 50) main.scrollTop += 10;
  const vor = el.previousElementSibling, nach = el.nextElementSibling;
  // Tauschen, sobald der Finger die Mitte des Nachbarn erreicht. Danach den Startpunkt um dessen Höhe mitnehmen.
  const mitte = (x) => { const b = x.getBoundingClientRect(); return b.top + b.height / 2; };
  const lage = el.offsetTop;
  if (vor && e.clientY < mitte(vor)) { liste.insertBefore(el, vor); zieht.bewegt = true; } else if (nach && e.clientY > mitte(nach)) { liste.insertBefore(nach, el); zieht.bewegt = true; }
  zieht.y += el.offsetTop - lage;
  el.style.transform = `translateY(${e.clientY - zieht.y}px)`;
});
const ziehEnde = async (e) => {
  druckEnde();
  if (!zieht || e.pointerId !== zieht.id) return;
  const { el, liste, bewegt } = zieht, art = liste.dataset.sortiert;
  zieht = null; geradeLang = bewegt; el.classList.remove('zieht'); el.style.transform = '';
  if (!bewegt) return;
  const x = await tue(() => sortiere(art, [...liste.querySelectorAll(':scope > [data-id]')].map((k) => k.dataset.id)));
  if (x) zeichne();
};
document.addEventListener('pointerup', ziehEnde);
document.addEventListener('pointercancel', ziehEnde);
document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-lang]')) e.preventDefault(); });
// Nach langem Drücken oder Verschieben soll das Loslassen nichts öffnen
document.addEventListener('click', (e) => { if (geradeLang) { geradeLang = false; if (!e.target.closest('.menue')) { e.preventDefault(); e.stopImmediatePropagation(); } } }, true);
