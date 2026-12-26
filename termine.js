'use strict';
/* Termine eintragen, abstimmen und anzeigen */
const FARBEN = ['#F2B84B', '#8EC5F0', '#F3A892', '#B9D98A', '#D3B4F0', '#8FDCCB', '#F0A6C8', '#D9C7A3'];
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const ausIso = (s) => { const [j, m, t] = s.split('-').map(Number); return tag(j, m - 1, t); };
const std = (z) => { const [h, m] = z.split(':').map(Number); return h + m / 60; };
const spanne = (x) => { const v = std(x.von), b = std(x.bis); return [v, b > v ? b : b + 24]; };
const person = (id) => personen.find((p) => p.id === id) || { name: 'Jemand', farbe: 0 };
const kreis = (p, k = '') => `<span class="av ${k}" style="background:${FARBEN[p.farbe % FARBEN.length]}" aria-hidden="true">${esc([...p.name][0].toUpperCase())}</span>`;
const meins = (t) => t.person_id === stand.person_id;
const terminName = (t) => t.art === 'privat' && !meins(t) ? person(t.person_id).name + ' verhindert' : t.titel;
const amTag = (d) => termine.filter((t) => t.datum === iso(d));
const meineStimme = (o) => (o.stimmen.find((s) => s.person_id === stand.person_id) || {}).antwort;
const offeneFragen = () => termine.filter((t) => t.art === 'vorschlag' && t.datum >= iso(heute()) && t.optionen.some((o) => !meineStimme(o)));
// Haben alle auf alles geantwortet, und welche Zeiten passen dann allen?
const alleDa = (t) => personen.length > 1 && t.optionen.every((o) => o.stimmen.length >= personen.length);
const passend = (t) => t.optionen.filter((o) => o.stimmen.length >= personen.length && o.stimmen.every((s) => s.antwort !== 'nein'));
const beliebt = (o) => o.stimmen.filter((s) => s.antwort === 'gern').length;
const favoriten = (t) => { const p = passend(t), m = Math.max(...p.map(beliebt)), f = p.filter((o) => beliebt(o) === m); return f.length < p.length ? f.map((o) => o.id) : []; };
const ANTWORT = { gern: 'am liebsten', ok: 'passt', nein: 'geht nicht' };

const terminKnopf = (t, form = '') => `<button class="termin ${t.art} ${form}" data-a="termin:${t.id}"><span>${form === 'hoch' ? t.von + '–' + t.bis : t.von}</span> <b>${esc(terminName(t))}</b></button>`;

function tagesraster(d) {
  const liste = amTag(d), anfang = Math.min(8, ...liste.map((t) => Math.floor(std(t.von)))), H = 44, enden = [];
  const mit = liste.map((t) => { const [v, b] = spanne(t); let s = enden.findIndex((e) => e <= v); if (s < 0) s = enden.length; enden[s] = b; return { t, v, b: Math.min(b, 24), s }; });
  const bloecke = mit.map((x) => {
    const n = Math.max(...mit.filter((y) => y.v < x.b && x.v < y.b).map((y) => y.s)) + 1;
    return `<button class="termin block ${x.t.art}" data-a="termin:${x.t.id}" style="top:${(x.v - anfang) * H + 1}px;height:${Math.max((x.b - x.v) * H - 3, 30)}px;left:${100 / n * x.s}%;width:calc(${100 / n}% - 4px)"><b>${esc(terminName(x.t))}</b><span>${x.t.von}–${x.t.bis}</span></button>`;
  }).join('');
  return `<div class="tag" style="height:${(24 - anfang) * H}px">${Array.from({ length: 24 - anfang }, (_, i) => `<div class="mut" style="top:${i * H}px">${i + anfang} Uhr</div>`).join('')}<div class="bloecke">${bloecke}</div></div>`;
}
const LEGENDE = '<div class="legende mut"><span><i class="fest"></i>Fest</span><span><i class="vorschlag"></i>Vorschlag</span><span><i class="privat"></i>Privat</span></div>';
function anfragen() {
  const f = offeneFragen();
  return f.slice(0, 2).map((t) => `<button class="frage" data-a="termin:${t.id}"><span><b>${esc(t.titel)}, ${WT[ausIso(t.datum).getDay()]} ${ausIso(t.datum).getDate()}. ${ausIso(t.datum).getMonth() + 1}.</b><br><span class="mut">Wann passt es dir?</span></span><b class="akz">Antworten</b></button>`).join('') +
    termine.filter((t) => t.art === 'vorschlag' && t.datum >= iso(heute()) && alleDa(t) && passend(t).length > 1).slice(0, 2).map((t) => `<button class="frage" data-a="termin:${t.id}"><span><b>${esc(t.titel)}</b><br><span class="mut">${passend(t).length} Zeiten passen allen</span></span><b class="akz">Festlegen</b></button>`).join('') +
    (f.length > 2 ? `<p class="mut">Und ${f.length - 2} weitere offene Anfragen im Kalender.</p>` : '');
}

// ---------- Neuer Termin (angefangene Eingaben bleiben als Entwurf erhalten) ----------
const ENTWURF = 'kinderlein-entwurf';
let entwurf = {};
try { entwurf = JSON.parse(localStorage.getItem(ENTWURF)) || {}; } catch { /* leer */ }
const entwurfSichern = () => { try { localStorage.setItem(ENTWURF, JSON.stringify(entwurf)); } catch { /* egal */ } };
const ARTEN = { vorschlag: ['Vorschlag', 'Die anderen werden gefragt, welche Zeit ihnen passt.', 'Vorschlagen'], fest: ['Fest', 'Steht für alle verbindlich im Kalender.', 'Eintragen'], privat: ['Privat', 'Die anderen sehen nur, dass du verhindert bist, nicht den Titel.', 'Eintragen'] };
function neuSeite() {
  const e = entwurf;
  return `<form data-f="termin"><div class="wahl" role="group" aria-label="Art">${Object.entries(ARTEN).map(([k, [n]]) => `<button type="button" data-a="art:${k}" aria-pressed="${e.art === k}">${n}</button>`).join('')}</div>
    <p class="mut">${ARTEN[e.art][1]}</p>
    <label>Titel<input name="titel" value="${esc(e.titel)}" maxlength="80" placeholder="z. B. Weihnachtsmarkt" required></label>
    <label>Tag<input name="datum" type="date" value="${esc(e.datum)}" required></label>
    <div class="zwei"><label>Von<input name="von" type="time" value="${esc(e.von)}" required></label><label>Bis<input name="bis" type="time" value="${esc(e.bis)}" required></label></div>
    ${hinweis()}<button class="haupt">${ARTEN[e.art][2]}</button></form>`;
}

// ---------- Ein Termin, bei Vorschlägen mit Abstimmung ----------
function terminSeite(t) {
  const d = ausIso(t.datum), wer = person(t.person_id), kopf = `<p class="mut">${lang(d)}${t.art === 'vorschlag' ? ' · Vorschlag von ' + esc(wer.name) : `, ${t.von}–${t.bis} Uhr`}</p>`;
  const loeschen = meins(t) ? `<button class="neben" data-a="loeschen:${t.id}">${sicher === t.id ? 'Wirklich löschen? Noch einmal tippen' : 'Termin löschen'}</button>` : '';
  if (t.art !== 'vorschlag') return `${kopf}<div class="karte"><p>${t.art === 'fest' ? 'Fester Termin, eingetragen von ' + esc(wer.name) + '.' : meins(t) ? 'Dein privater Termin. Die anderen sehen nur, dass du verhindert bist.' : esc(wer.name) + ' hat in dieser Zeit einen privaten Termin.'}</p></div>${hinweis()}${loeschen}`;
  return `${kopf}${hinweis()}<button class="neben akz" data-a="alles:${t.id}">Für mich passt alles</button><p class="${alleDa(t) ? 'akz klein' : 'mut'}">${!alleDa(t) ? 'Sobald alle geantwortet haben und genau eine Zeit allen passt, wird sie automatisch fest.' : passend(t).length > 1 ? 'Mehrere Zeiten passen allen. Bitte legt eine fest.' : 'Keine Zeit passt allen. Schlagt unten eine andere vor.'}</p>${t.optionen.map((o) => {
    const [v, b] = spanne(o), wahl = meineStimme(o), ja = o.stimmen.filter((s) => s.antwort !== 'nein').length;
    const konflikt = [...new Set(termine.filter((x) => x.art === 'privat' && x.datum === t.datum && spanne(x)[0] < b && v < spanne(x)[1]).map((x) => x.person_id))].map((id) => id === stand.person_id ? 'dir' : esc(person(id).name));
    return `<div class="karte option"><div class="zeile"><b>${o.von}–${o.bis}</b><span class="mut">${ja} von ${personen.length} können</span></div>${alleDa(t) && favoriten(t).includes(o.id) ? '<p class="akz klein">Beliebteste Zeit</p>' : ''}
      ${konflikt.length ? `<p class="akz klein">Konflikt: privater Termin von ${konflikt.join(', ')}</p>` : ''}
      <div class="leute">${personen.filter((p) => p.id !== stand.person_id).map((p) => { const s = o.stimmen.find((x) => x.person_id === p.id); return `<span>${kreis(p, 'kl')}${esc(p.name)}: ${s ? ANTWORT[s.antwort] : 'offen'}</span>`; }).join('')}</div>
      <div class="drei" role="group" aria-label="Deine Antwort für ${o.von} Uhr">${[['gern', 'Am liebsten'], ['ok', 'Passt'], ['nein', 'Geht nicht']].map(([k, n]) => `<button data-a="stimme:${o.id}:${k}" aria-pressed="${wahl === k}">${n}</button>`).join('')}</div>
      <button class="text" data-a="festlegen:${o.id}">Als festen Termin übernehmen</button></div>`;
  }).join('')}
    <form data-f="option"><h2>Andere Zeit vorschlagen</h2><div class="zwei"><label>Von<input name="von" type="time" required></label><label>Bis<input name="bis" type="time" required></label></div><button class="neben">Zeit vorschlagen</button></form>${loeschen}`;
}
