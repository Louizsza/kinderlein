'use strict';
/* Termine anzeigen, eintragen, ändern und abstimmen */
const std = (z) => { const [h, m] = z.split(':').map(Number); return h + m / 60; };
const spanne = (x) => { const v = std(x.von), b = std(x.bis); return [v, b > v ? b : b + 24]; };
const meins = (t) => t.person_id === stand.person_id;
const fremdPrivat = (t) => t.art === 'privat' && !meins(t);
const terminName = (t) => fremdPrivat(t) ? person(t.person_id).name + ' verhindert' : t.titel;
const amTag = (d) => termine.filter((t) => t.datum === iso(d));
const betroffen = (t) => personen.filter((p) => !t.betrifft || t.betrifft.includes(p.id));
const stimmeVon = (o, id) => (o.stimmen.find((s) => s.person_id === id) || {}).antwort;
const ja = (a) => !!a && a !== 'nein';
const offeneFragen = () => termine.filter((t) => t.art === 'vorschlag' && t.datum >= iso(heute()) && betroffen(t).some((p) => p.id === stand.person_id) && t.optionen.some((o) => !stimmeVon(o, stand.person_id)));
// Haben alle Betroffenen auf alles geantwortet, und welche Zeiten passen dann allen?
const alleDa = (t) => betroffen(t).some((p) => p.id !== t.person_id) && t.optionen.every((o) => betroffen(t).every((p) => stimmeVon(o, p.id)));
const passend = (t) => t.optionen.filter((o) => betroffen(t).every((p) => ja(stimmeVon(o, p.id))));

const terminKnopf = (t) => `<button class="termin zeilig ${t.art}" data-a="termin:${t.id}" ${fremdPrivat(t) ? '' : `data-lang="termin" data-id="${t.id}"`}><span>${t.von}</span><b>${esc(terminName(t))}</b></button>`;

// Verteilt gleichzeitige Termine nebeneinander
function bloecke(liste, anfang, H) {
  const enden = [], mit = liste.map((t) => { const [v, b] = spanne(t); let s = enden.findIndex((e) => e <= v); if (s < 0) s = enden.length; enden[s] = b; return { t, v, b: Math.min(b, 24), s }; });
  return mit.map((x) => { const n = Math.max(...mit.filter((y) => y.v < x.b && x.v < y.b).map((y) => y.s)) + 1; return { t: x.t, oben: (x.v - anfang) * H + 1, hoch: Math.max((x.b - x.v) * H - 2, 20), links: 100 / n * x.s, breit: 100 / n }; });
}
const stelle = (x) => `top:${x.oben}px;height:${x.hoch}px;left:${x.links}%;width:calc(${x.breit}% - 2px)`;
const beginn = (listen, normal) => Math.min(normal, ...listen.map((t) => Math.floor(std(t.von))));

function tagesraster(d) {
  const liste = amTag(d), a = beginn(liste, 7), H = 48;
  return `<div class="tag" style="height:${(24 - a) * H}px">${Array.from({ length: 24 - a }, (_, i) => `<button class="stunde mut" data-a="neuAm:${d.getTime()}:${i + a}" style="top:${i * H}px;height:${H}px" aria-label="Neuer Termin um ${i + a} Uhr">${zwei(i + a)}:00</button>`).join('')}<div class="bloecke">${bloecke(liste, a, H).map((x) => `<button class="termin block ${x.t.art}" data-a="termin:${x.t.id}" ${fremdPrivat(x.t) ? '' : `data-lang="termin" data-id="${x.t.id}"`} style="${stelle(x)}"><b>${esc(terminName(x.t))}</b><span>${x.t.von}–${x.t.bis}${x.t.ort ? ' · ' + esc(x.t.ort) : ''}</span></button>`).join('')}</div></div>`;
}

// Drei Tage auf einen Blick: Morgen, Mittag und Abend sind an Farbe und Zeichen erkennbar
const TEILE = [[12, 'b1', 'Morgen', 'M3 18h18 M7 18a5 5 0 0 1 10 0 M12 5v4 M5 10l1.5 1.5 M19 10l-1.5 1.5'], [18, 'b2', 'Mittag und Nachmittag', 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8z M12 3v2 M12 19v2 M3 12h2 M19 12h2 M5.5 5.5L7 7 M17 17l1.5 1.5 M18.5 5.5L17 7 M7 17l-1.5 1.5'], [24, 'b3', 'Abend', 'M19 14.5A8 8 0 0 1 9.5 5a7.5 7.5 0 1 0 9.500 9.500z']];
let dreiHoehe = 0;         // wird nach dem Zeichnen an den freien Platz angepasst
function dreiTage(start) {
  const tage = [0, 1, 2].map((i) => plus(start, i)), a = beginn(tage.flatMap(amTag), 6), h = heute();
  const hoehe = dreiHoehe || Math.max(320, innerHeight - 372), H = hoehe / (24 - a);
  let y = 0;
  const teile = TEILE.map(([bis, k, name, d], i) => { const von = i ? TEILE[i - 1][0] : a, hoch = (bis - von) * H, s = `<div class="teil ${k}" style="top:${y}px;height:${hoch}px"></div><svg class="zeichen" style="top:${y + hoch / 2 - 10}px" width="20" height="20" viewBox="0 0 24 24" role="img" aria-label="${name}"><path d="${d}"/></svg>`; y += hoch; return s; }).join('');
  return `<div class="dreiKopf">${tage.map((d) => `<button class="${gleich(d, h) ? 'heute' : ''}" data-a="waehle:${d.getTime()}" aria-label="${lang(d)}, Tagesansicht öffnen"><span class="mut">${WT[d.getDay()]}</span> <b>${d.getDate()}</b></button>`).join('')}</div>
    <div class="drei3" style="height:${hoehe}px">${teile}<div class="dreiSpalten">${tage.map((d) => `<div>${Array.from({ length: 24 - a }, (_, i) => `<button class="luecke" tabindex="-1" data-a="neuAm:${d.getTime()}:${i + a}" style="top:${i * H}px;height:${H}px" aria-label="Neuer Termin, ${lang(d)}, ${i + a} Uhr"></button>`).join('')}
      ${bloecke(amTag(d), a, H).map((x) => { const zeit = x.hoch > 46, zeilen = Math.max(1, Math.floor((x.hoch - (zeit ? 21 : 5)) / 15)); return `<button class="termin eng ${x.t.art}" data-a="termin:${x.t.id}" ${fremdPrivat(x.t) ? '' : `data-lang="termin" data-id="${x.t.id}"`} style="${stelle(x)}" aria-label="${esc(terminName(x.t))}, ${x.t.von} Uhr"><b style="-webkit-line-clamp:${zeilen}">${esc(terminName(x.t))}</b>${zeit ? `<span>${x.t.von}</span>` : ''}</button>`; }).join('')}</div>`).join('')}</div></div>`;
}
// Alle drei Tage sollen ohne Scrollen von morgens bis abends sichtbar sein
function dreiAnpassen() {
  const main = document.querySelector('main'), d = main && main.querySelector('.drei3');
  if (!d) return;
  const frei = Math.floor(Math.max(300, main.getBoundingClientRect().bottom - d.getBoundingClientRect().top - main.scrollTop - 8));
  if (Math.abs(frei - d.offsetHeight) < 3) return;
  dreiHoehe = frei;
  const neu = document.createElement('div'); neu.innerHTML = dreiTage(dreiStart); d.replaceWith(neu.querySelector('.drei3'));
}
addEventListener('resize', dreiAnpassen);
const LEGENDE = '<div class="legende mut"><span><i class="fest"></i>Fest</span><span><i class="vorschlag"></i>Vorschlag</span><span><i class="privat"></i>Privat</span></div>';
function anfragen() {
  const f = offeneFragen();
  return f.slice(0, 2).map((t) => `<button class="frage gestrichelt" data-a="termin:${t.id}"><span><b>${esc(t.titel)}</b> · ${kurzTag(ausIso(t.datum))}<br><span class="mut">Passt dir das?</span></span><b class="akz">Antworten</b></button>`).join('') +
    termine.filter((t) => t.art === 'vorschlag' && t.datum >= iso(heute()) && alleDa(t) && passend(t).length > 1).slice(0, 2).map((t) => `<button class="frage gestrichelt" data-a="termin:${t.id}"><span><b>${esc(t.titel)}</b><br><span class="mut">${passend(t).length} Zeiten passen allen</span></span><b class="akz">Festlegen</b></button>`).join('') +
    (f.length > 2 ? `<p class="mut">Und ${f.length - 2} weitere offene Anfragen im Kalender.</p>` : '');
}

// ---------- Eintragen und ändern ----------
const ARTEN = { vorschlag: ['Vorschlag', 'Die Betroffenen werden gefragt, ob ihnen die Zeit passt.', 'Vorschlagen'], fest: ['Fest', 'Steht verbindlich im Kalender.', 'Eintragen'], privat: ['Privat', 'Die anderen sehen nur, dass du verhindert bist. Titel, Ort und Anmerkungen siehst nur du.', 'Eintragen'] };
const terminForm = (t) => ({ art: 'terminForm', id: t.id, typ: t.art, titel: t.titel, ort: t.ort, datum: t.datum, von: t.von, bis: t.bis, wen: t.betrifft, anmerkung: t.anmerkung });
function terminFormSeite() {
  const f = form, t = f.id && termine.find((x) => x.id === f.id), wen = f.wen || personen.map((p) => p.id);
  return `<form data-f="terminForm"><div class="wahl" role="group" aria-label="Art">${Object.entries(ARTEN).filter(([k]) => !t || meins(t) || k !== 'privat').map(([k, [n]]) => `<button type="button" data-a="typ:${k}" aria-pressed="${f.typ === k}">${n}</button>`).join('')}</div>
    <p class="mut">${ARTEN[f.typ][1]}</p>
    <label>Titel<input name="titel" value="${esc(f.titel)}" maxlength="80" placeholder="z. B. Weihnachtsmarkt"></label>
    <label>Ort<input name="ort" value="${esc(f.ort)}" maxlength="80" placeholder="z. B. Paderborn oder bei Oma und Opa"></label>
    <label>Tag<input name="datum" type="date" value="${esc(f.datum)}" required></label>
    <div class="zwei"><label>Von<input name="von" type="time" value="${esc(f.von)}" required></label><label>Bis<input name="bis" type="time" value="${esc(f.bis)}" required></label></div>
    ${f.typ === 'privat' ? '' : `<div class="feld"><b>Wen betrifft das?</b><div class="chips">${personen.map((p) => chip(p, wen.includes(p.id), 'wen:' + p.id)).join('')}</div></div>`}
    <label>Anmerkungen<textarea name="anmerkung" rows="3" maxlength="2000" placeholder="freiwillig, z. B. was ihr mitbringen sollt">${esc(f.anmerkung)}</textarea></label>
    ${t && t.art === 'vorschlag' && f.typ === 'vorschlag' ? '<p class="mut">Bei neuem Tag oder neuer Zeit werden alle noch einmal gefragt.</p>' : ''}<div class="speichern">${hinweis()}${speicherKnopf(ARTEN[f.typ][2])}</div></form>`;
}

// ---------- Ein Termin, bei Vorschlägen mit Abstimmung ----------
const zeichen = (d) => `<svg class="zeig" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
function terminSeite(t) {
  const d = ausIso(t.datum), wer = person(t.person_id), leute = betroffen(t), ich2 = leute.some((p) => p.id === stand.person_id);
  const kopf = `<div class="karte"><p class="mitZeichen">${zeichen('M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16z M12 8v4l3 2')}<b>${lang(d)}${t.art === 'vorschlag' ? '' : `, ${t.von}–${t.bis}`}</b></p>
    ${t.ort ? `<p class="mitZeichen">${zeichen('M12 21c4-5 6.500-8 6.500-11a6.500 6.500 0 0 0-13 0c0 3 2.500 6 6.500 11z M12 7.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 0 0 0-5z')}<b>${esc(t.ort)}</b></p>` : ''}
    ${t.art === 'privat' ? `<p class="mut">${meins(t) ? 'Dein privater Termin. Die anderen sehen nur, dass du verhindert bist.' : esc(wer.name) + ' hat in dieser Zeit einen privaten Termin.'}</p>` : `<div class="leute"><span class="mut">Betrifft</span>${leute.map((p) => `<span>${kreis(p, 'kl')}${esc(p.name)}</span>`).join('')}</div><p class="mut">${t.art === 'vorschlag' ? 'Vorschlag von ' : 'Eingetragen von '}${esc(wer.name)}</p>`}</div>
    ${t.anmerkung ? `<div class="karte"><b class="mut">Anmerkungen</b><p class="frei">${mitLinks(t.anmerkung)}</p></div>` : ''}${hinweis()}`;
  const fuss = `${fremdPrivat(t) ? '' : `<button class="haupt" data-a="terminForm:${t.id}">Termin bearbeiten</button><button class="neben" data-a="loeschen:${t.id}">${sicher === t.id ? 'Wirklich löschen? Noch einmal tippen' : t.art === 'vorschlag' ? 'Vorschlag löschen' : 'Termin löschen'}</button>`}`;
  if (t.art !== 'vorschlag') return kopf + fuss;
  return `${kopf}<p class="${alleDa(t) ? 'akz klein' : 'mut'}">${!alleDa(t) ? 'Sobald alle Betroffenen geantwortet haben und genau eine Zeit allen passt, wird sie automatisch fest.' : passend(t).length > 1 ? 'Mehrere Zeiten passen allen. Bitte legt eine fest.' : 'Keine Zeit passt allen. Schlagt unten eine andere vor.'}</p>${t.optionen.map((o) => {
    const [v, b] = spanne(o), wahl = stimmeVon(o, stand.person_id);
    const konflikt = [...new Set(termine.filter((x) => x.art === 'privat' && x.datum === t.datum && spanne(x)[0] < b && v < spanne(x)[1] && leute.some((p) => p.id === x.person_id)).map((x) => x.person_id))].map((id) => id === stand.person_id ? 'dir' : esc(person(id).name));
    return `<div class="karte option gestrichelt"><div class="zeile"><b>${o.von}–${o.bis}</b><span class="mut">${leute.filter((p) => ja(stimmeVon(o, p.id))).length} von ${leute.length} können</span></div>
      ${konflikt.length ? `<p class="akz klein">Konflikt: privater Termin von ${konflikt.join(', ')}</p>` : ''}
      <div class="leute">${leute.filter((p) => p.id !== stand.person_id).map((p) => { const s = stimmeVon(o, p.id); return `<span>${kreis(p, 'kl')}${esc(p.name)}: ${!s ? 'offen' : ja(s) ? 'passt' : 'geht nicht'}</span>`; }).join('')}</div>
      ${ich2 ? `<div class="zwei antwort" role="group" aria-label="Deine Antwort für ${o.von} Uhr">${[['ok', 'Passt', ja(wahl)], ['nein', 'Geht nicht', wahl === 'nein']].map(([k, n, an]) => `<button data-a="stimme:${o.id}:${k}" aria-pressed="${an}">${n}</button>`).join('')}</div>` : ''}
      <button class="text" data-a="festlegen:${o.id}">Als festen Termin übernehmen</button></div>`;
  }).join('')}
    <form data-f="option"><h2>Andere Zeit vorschlagen</h2><div class="zwei"><label>Von<input name="von" type="time" required></label><label>Bis<input name="bis" type="time" required></label></div><button class="neben">Zeit vorschlagen</button></form>${fuss}`;
}

// ---------- Aktionen ----------
const abstimmen = (option_id, antwort) => hole(db.from('stimmen').upsert({ option_id, antwort, person_id: stand.person_id }));
async function terminLoeschen(id) {
  const weg = await hole(db.from('termine').delete().eq('id', id).select('id'));
  await auffrischen();
  if (!weg.length && termine.some((t) => t.id === id)) throw new Error('Das hat nicht geklappt. In Supabase fehlt noch das neueste Datenbank-Update.');
}
const jetztFest = () => { const t = seite && termine.find((x) => x.id === seite.id); if (t && t.art === 'fest') meldung = 'Alle sind einverstanden. Der Termin steht jetzt fest.'; };
const zeitenPruefen = (v, b) => { if (v === b) throw new Error('Beginn und Ende dürfen nicht gleich sein.'); };
function neuerTermin(d, h) {
  const alt = entwuerfe['terminForm:neu'], bis = Math.min(h + 1, 23);
  const wann = { datum: iso(d), von: zwei(h) + ':00', bis: h === 23 ? '23:59' : zwei(bis) + ':00' };
  oeffne({ art: 'terminForm', id: null, typ: 'vorschlag', titel: '', ort: '', wen: null, anmerkung: '', ...wann });
  // Ein angefangener Entwurf behält seinen Text, übernimmt aber die angetippte Stelle
  if (alt) form = { ...form, ...wann };
  seite = { art: 'terminForm' };
}
const TERMIN_TUN = {
  neu: () => neuerTermin(ich.ansicht === 'drei' ? dreiStart : gewaehlt, 15),
  neuAm: (t, h) => neuerTermin(new Date(Number(t)), Number(h)),
  typ: (k) => { form.typ = k; formGeaendert(); },
  wen: (id) => { const alle = personen.map((p) => p.id), w = wechsle(form.wen || alle, id); if (!w.length) throw new Error('Mindestens eine Person muss betroffen sein.'); form.wen = alle.every((x) => w.includes(x)) ? null : alle.filter((x) => w.includes(x)); formGeaendert(); },
  termin: (id) => { seite = { art: 'termin', id }; },
  terminForm: (id) => { oeffne(terminForm(termine.find((t) => t.id === id))); seite = { art: 'terminForm', id }; },
  stimme: async (option, antwort) => { await abstimmen(option, antwort); await auffrischen(); jetztFest(); },
  festlegen: async (option) => { await hole(db.rpc('termin_festlegen', { p_option: option })); await auffrischen(); meldung = 'Steht jetzt fest im Kalender.'; },
  loeschen: async (id) => { if (sicher !== id) { sicher = id; return; } await terminLoeschen(id); seite = null; }
};
const TERMIN_SENDEN = {
  terminForm: async () => {
    const f = form;
    if (!f.titel.trim()) throw new Error('Bitte gib einen Titel ein.');
    zeitenPruefen(f.von, f.bis);
    const w = { p_art: f.typ, p_titel: f.titel, p_ort: f.ort, p_datum: f.datum, p_von: f.von, p_bis: f.bis, p_betrifft: f.wen, p_anmerkung: f.anmerkung };
    await hole(f.id ? db.rpc('termin_aendern', { p_id: f.id, ...w }) : db.rpc('termin_neu', w));
    formWeg(); await auffrischen();
    // Die 3-Tage-Ansicht beginnt weiter mit ihrem bisherigen ersten Tag
    gewaehlt = ausIso(f.datum); seite = f.id ? { art: 'termin', id: f.id } : null;
  },
  option: async (w) => { zeitenPruefen(w.von, w.bis); await hole(db.rpc('zeit_vorschlagen', { p_termin: seite.id, p_von: w.von, p_bis: w.bis })); await auffrischen(); }
};
