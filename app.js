'use strict';
/* Ihr Kinderlein, planet: Oberfläche
   Design und Kalenderansicht werden nur auf diesem Gerät gespeichert, alles Gemeinsame in der Datenbank (daten.js). */

// ---------- Speichern auf dem Gerät ----------
const SPEICHER = 'kinderlein-v1';
const laden = () => { try { return JSON.parse(localStorage.getItem(SPEICHER)) || {}; } catch { return {}; } };
const ich = { name: '', design: 'fest', ansicht: 'woche', hinweisWeg: false, ...laden() };
const sichern = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(ich)); } catch { /* z. B. privater Modus */ } };

// ---------- Datum ----------
const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WTL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const tag = (j, m, t) => new Date(j, m, t, 12);
const plus = (d, n) => tag(d.getFullYear(), d.getMonth(), d.getDate() + n);
const gleich = (a, b) => a.toDateString() === b.toDateString();
const heute = () => { const d = new Date(); return tag(d.getFullYear(), d.getMonth(), d.getDate()); };
// Im Januar gehört die App noch zu den vergangenen Feiertagen, ab Februar beginnt das neue Jahr
const JAHR = heute().getFullYear() - (heute().getMonth() === 0 ? 1 : 0);
// Der Planungszeitraum: zwei Wochen ab dem 18. Dezember
const START = tag(JAHR, 11, 18), ENDE = tag(JAHR, 11, 31);
const imPlan = (d) => d >= START && d <= ENDE;
const kurz = (d) => d.getDate() + '. ' + MON[d.getMonth()];
const lang = (d) => WTL[d.getDay()] + ', ' + kurz(d);

// ---------- Zustand ----------
let bereich = 'kalender', profil = false, meldung = '';
let seite = null;          // geöffnete Unterseite: { art: 'neu' } oder { art: 'termin', id }
let sicher = '';           // zweites Tippen beim Löschen
let laeuft = false;        // gerade wird gespeichert
let weg = 'beitreten';     // Beitrittsbildschirm: beitreten, starten, geraet, installieren
const EINLADUNG = (location.hash.match(/einladung=([\w-]+)/) || [])[1] || '';
const meinName = () => db ? (stand ? stand.name : '') : ich.name;
let gewaehlt = imPlan(heute()) ? heute() : START;
let installFrage = null;

// ---------- Bausteine ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const STERN = 'M12.00 1.60L14.68 9.31L22.84 9.48L16.34 14.41L18.70 22.22L12.00 17.56L5.30 22.22L7.66 14.41L1.16 9.48L9.32 9.31z';
const stern = (n) => `<svg class="stern" width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true"><path d="${STERN}"/></svg>`;
const GESCHENK = 'M5 11h14v9H5z M4 7.5h16V11H4z M12 7.5V20 M12 7.5C9 7.5 7.2 6.3 7.6 4.7S10.8 4 12 7.5c1.2-3.5 4-4.4 4.4-2.8S15 7.5 12 7.5';
const BEREICHE = {
  kalender: { name: 'Kalender', fest: 'M4 6h16v14H4z M8 3v4 M16 3v4 M12 9.3l1.1 2.4 2.6.3-1.9 1.8.5 2.6-2.3-1.3-2.3 1.3.5-2.6-1.9-1.8 2.6-.3z', klar: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4' },
  todos: { name: 'To-dos', fest: 'M12 7a7 7 0 1 0 0 14a7 7 0 0 0 0-14z M10 7V4.5h4V7 M9 14l2.2 2.2L15.2 12', klar: 'M4 7l2 2 3-4 M4 16l2 2 3-4 M13 7h7 M13 17h7' },
  geschenke: { name: 'Geschenke', fest: GESCHENK, klar: GESCHENK },
  jahre: { name: 'Jahre', fest: 'M12 3l4.5 5.500H14l4 5h-2.500l3.500 4.500H5l3.500-4.500H6l4-5H7.500z M12 18v3', klar: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16z M12 8v4l3 2' }
};
const bild = (k, n) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true"><path d="${BEREICHE[k][ich.design === 'fest' ? 'fest' : 'klar']}"/></svg>`;
const DESIGNS = {
  fest: ['Tannengrün', 'Leicht weihnachtlich', '#12382C', '#F6C453'],
  hell: ['Klar, hell', 'Viel Weiß, einfache Icons', '#FFFFFF', '#1F5A45'],
  dunkel: ['Klar, dunkel', 'Ruhig für den Abend', '#111413', '#F0C766']
};
const ANSICHTEN = { tag: 'Tag', drei: '3 Tage', woche: 'Woche', monat: 'Monat' };
const datumKnopf = (d) => `<button data-a="waehle:${d.getTime()}" aria-label="${lang(d)}, Tagesansicht öffnen"><span class="mut">${WT[d.getDay()]}</span><br><b>${d.getDate()}</b></button>`;

// ---------- Kalender ----------
const montag = (d) => plus(d, -((d.getDay() + 6) % 7));
function zeitraum() {
  const a = ich.ansicht, m = montag(gewaehlt);
  if (a === 'monat') return MON[gewaehlt.getMonth()] + ' ' + gewaehlt.getFullYear();
  if (a === 'woche') return kurz(m) + ' – ' + kurz(plus(m, 6));
  if (a === 'drei') return kurz(gewaehlt) + ' – ' + kurz(plus(gewaehlt, 2));
  return lang(gewaehlt);
}
function ziel(richtung) {
  if (ich.ansicht === 'monat') return tag(gewaehlt.getFullYear(), gewaehlt.getMonth() + richtung, 1);
  return plus(gewaehlt, richtung * { tag: 1, drei: 3, woche: 7 }[ich.ansicht]);
}
function kalender() {
  const h = heute(), a = ich.ansicht;
  let inhalt = '';
  if (a === 'woche') {
    const m = montag(gewaehlt);
    inhalt = '<div class="woche">' + [0, 1, 2, 3, 4, 5, 6].map((i) => { const d = plus(m, i); return `<div class="${imPlan(d) ? '' : 'aus'} ${gleich(d, h) ? 'heute' : ''}">${datumKnopf(d)}<div class="liste">${amTag(d).map((t) => terminKnopf(t)).join('') || (gleich(d, h) ? '<span class="mut">Heute</span>' : '')}</div></div>`; }).join('') + '</div>';
  } else if (a === 'drei') {
    inhalt = '<div class="spalten">' + [0, 1, 2].map((i) => { const d = plus(gewaehlt, i); return `<div class="${gleich(d, h) ? 'heute' : ''}">${datumKnopf(d)}${amTag(d).map((t) => terminKnopf(t, 'hoch')).join('') || '<p class="mut">Noch frei</p>'}</div>`; }).join('') + '</div>';
  } else if (a === 'tag') {
    inhalt = tagesraster(gewaehlt);
  } else {
    const eins = tag(gewaehlt.getFullYear(), gewaehlt.getMonth(), 1), s = montag(eins);
    const tage = tag(eins.getFullYear(), eins.getMonth() + 1, 0).getDate(), felder = Math.ceil(((eins.getDay() + 6) % 7 + tage) / 7) * 7;
    inhalt = '<div class="monat">' + ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => `<span class="mut">${w}</span>`).join('') +
      Array.from({ length: felder }, (_, i) => { const d = plus(s, i); return `<button data-a="waehle:${d.getTime()}" aria-label="${lang(d)}, ${amTag(d).length} Termine, Tagesansicht öffnen" class="${imPlan(d) ? 'plan' : ''} ${d.getMonth() !== eins.getMonth() ? 'aus' : ''} ${gleich(d, gewaehlt) ? 'gewaehlt' : ''}">${d.getDate()}<span class="punkte">${amTag(d).slice(0, 4).map((t) => `<i class="${t.art}"></i>`).join('')}</span></button>`; }).join('') + '</div>';
  }
  return `${anfragen()}<div class="wahl" role="group" aria-label="Kalenderansicht">${Object.entries(ANSICHTEN).map(([k, n]) => `<button data-a="ansicht:${k}" aria-pressed="${a === k}">${n}</button>`).join('')}</div>
    <div class="zeit"><button class="rund" data-a="weiter:-1" aria-label="Zurück" ${ziel(-1).getFullYear() < JAHR ? 'disabled' : ''}>‹</button><h2 aria-live="polite">${zeitraum()}</h2><button class="rund" data-a="weiter:1" aria-label="Weiter">›</button></div>
    ${imPlan(gewaehlt) || (a === 'woche' && montag(gewaehlt) <= ENDE && plus(montag(gewaehlt), 6) >= START) ? '' : '<button class="neben" data-a="start">Zu den Feiertagen ab 18. Dezember</button>'}${inhalt}${db ? LEGENDE : ''}`;
}

// ---------- Übrige Bereiche ----------
const leer = (k, titel, text) => `<div class="leer">${bild(k, 72)}<h2>${titel}</h2><p class="mut">${text}</p></div>`;
const INHALT = {
  kalender,
  todos: todoListe,
  geschenke: geschenkListe,
  jahre: jahreListe
};
const PLUS = { kalender: ['neu', 'Neuer Termin'], todos: ['neuTodo', 'Neues To-do'], geschenke: ['neuKarte', 'Neue Geschenkkarte'] };
// Unterseiten: Titel und Inhalt. null heißt, der Eintrag ist nicht mehr da.
const SEITEN = {
  neu: () => ['Neuer Termin', neuSeite],
  termin: (s) => { const t = termine.find((x) => x.id === s.id); return t && [terminName(t), () => terminSeite(t)]; },
  todo: (s) => (!s.id || todos.some((t) => t.id === s.id)) && [s.id ? 'To-do bearbeiten' : 'Neues To-do', todoSeite],
  karteNeu: () => ['Neue Geschenkkarte', karteNeuSeite],
  karte: (s) => { const k = karten.find((x) => x.id === s.id); return k && ['Für ' + k.fuer, () => karteSeite(k)]; },
  archiv: (s) => [String(s.jahr), () => archivSeite(s.jahr)]
};

// ---------- Installieren ----------
const installiert = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const android = () => /Android/.test(navigator.userAgent);
function installText() {
  if (installiert() || !(iphone() || android())) return '';
  if (iphone()) return '<p>Öffne diese Seite in Safari, tippe auf „Teilen“ und dann auf „Zum Home-Bildschirm“.</p>';
  return installFrage ? '<button class="neben" data-a="installieren">Auf den Startbildschirm legen</button>' : '<p>Öffne diese Seite in Chrome, tippe auf das Menü mit den drei Punkten und dann auf „Installieren und Verknüpfung erstellen“ oder „Zum Startbildschirm hinzufügen“. Wähle „Installieren“.</p>';
}
function installHinweis() {
  const t = installText();
  return !t || ich.hinweisWeg ? '' : `<div class="karte"><h2>Als App aufs Handy</h2>${t}<button class="neben" data-a="hinweisWeg">Später</button></div>`;
}

// ---------- Bildschirme ----------
const hinweis = () => meldung ? `<p class="fehler" role="status">${esc(meldung)}</p>` : '';
const nameFeld = (wert) => `<label>Wie sollen dich die anderen nennen?<input name="name" value="${esc(wert)}" placeholder="Dein Name" maxlength="24" autocomplete="nickname" enterkeyhint="done"></label>`;
const codeFeld = (titel, wert) => `<label>${titel}<input name="code" value="${esc(wert)}" placeholder="z. B. ${weg === 'geraet' ? 'G' : 'E'}12AB34CD56EF" maxlength="30" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>`;
function beitritt() {
  const kopf = `<div class="beitritt">${stern(88)}<h1>Ihr Kinderlein, planet</h1>`;
  if (!db) return `${kopf}<p>Plant die Feiertage ${JAHR} gemeinsam.</p><form data-f="beitreten">${nameFeld('')}${hinweis()}<button class="haupt">Mitplanen</button></form></div>`;
  // Auf dem iPhone hat die App auf dem Home-Bildschirm einen eigenen Speicher. Deshalb erst installieren, dann beitreten.
  if (weg === 'installieren') return `${kopf}<p>Lege die App zuerst auf deinen Home-Bildschirm und tritt dann dort bei.</p>${installText()}
    ${EINLADUNG ? `<div class="karte"><p>Diesen Code brauchst du dort:</p><p class="code">${esc(EINLADUNG)}</p><button class="neben" data-a="kopieren:${esc(EINLADUNG)}">Code kopieren</button></div>` : ''}${hinweis()}<button class="text" data-a="weg:beitreten">Ohne Installation weitermachen</button></div>`;
  const text = { beitreten: `Plant die Feiertage ${JAHR} gemeinsam.`, starten: 'Du bist die erste Person? Dann starte eure Gruppe und lade danach die anderen ein.', geraet: 'Du planst schon mit? Deinen Gerätecode findest du auf dem alten Gerät im Profil.' }[weg];
  const felder = { beitreten: codeFeld('Einladungscode', EINLADUNG) + nameFeld(''), starten: nameFeld(''), geraet: codeFeld('Gerätecode', '') }[weg];
  return `${kopf}<p>${text}</p><form data-f="beitreten">${felder}${hinweis()}<button class="haupt">${{ beitreten: 'Mitplanen', starten: 'Gruppe starten', geraet: 'Gerät verbinden' }[weg]}</button></form>
    <div class="wege">${[['beitreten', 'Ich habe eine Einladung'], ['starten', 'Neue Gruppe starten'], ['geraet', 'Weiteres Gerät']].filter(([k]) => k !== weg).map(([k, n]) => `<button class="text" data-a="weg:${k}">${n}</button>`).join('')}</div></div>`;
}
const gruppeKarte = () => !db ? `<div class="karte"><h2>Noch nicht verbunden</h2><p>${FALSCHER_SCHLUESSEL ? 'In einstellungen.js steht der Secret key. Trage dort den Publishable key ein und lösche den Secret key in Supabase.' : 'Sobald die Datenbank eingerichtet ist, könnt ihr hier gemeinsam planen.'}</p></div>`
  : `<div class="karte"><h2>Eure Gruppe</h2>${personen.map((p) => `<span class="person">${kreis(p)}${esc(p.name)}</span>`).join('')}<button class="haupt" data-a="einladen">Weitere Person einladen</button><p class="mut">Einladungscode: <span class="code">${esc(stand.einladung)}</span></p></div>
  <div class="karte"><h2>Weiteres Gerät</h2><p>Mit diesem Code meldest du dich auf einem neuen Handy als ${esc(stand.name)} an. Bewahre ihn auf und gib ihn niemandem, sonst sieht die Person deine geheimen Einträge.</p>${codeSichtbar ? `<p class="code">${esc(stand.geraetecode)}</p>` : '<button class="neben" data-a="codeZeigen">Gerätecode anzeigen</button>'}</div>`;
let codeSichtbar = false;
const profilSeite = () => `<form data-f="umbenennen">${nameFeld(meinName())}${hinweis()}<button class="neben">Namen speichern</button></form>
  <div class="gruppe"><h2>Dein Design</h2>${Object.entries(DESIGNS).map(([k, [n, t, a, b]]) => `<button class="design" data-a="design:${k}" aria-pressed="${ich.design === k}"><i style="background:${a};--p:${b}"></i><span><b>${n}</b><br><span class="mut">${t}</span></span></button>`).join('')}</div>
  ${pushKarte()}
  ${gruppeKarte()}
  ${installText() ? `<div class="karte"><h2>Als App aufs Handy</h2>${installText()}</div>` : ''}
  <p class="mut">Design und Kalenderansicht gelten nur für dich.</p>`;

function zeichne(nachOben) {
  beruehrt = false;
  const el = document.getElementById('app'), alt = el.querySelector('main'), scroll = alt && !nachOben ? alt.scrollTop : 0;
  const fokus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.a : '';
  document.documentElement.dataset.theme = ich.design;
  document.querySelector('meta[name=theme-color]').content = DESIGNS[ich.design][2];
  if (!meinName()) { el.innerHTML = beitritt(); return; }
  const offen = seite && SEITEN[seite.art](seite);
  if (seite && !offen) seite = null;
  const unter = profil || seite, titel = profil ? 'Profil' : seite ? esc(offen[0]) : BEREICHE[bereich].name;
  const inhalt = profil ? profilSeite() : seite ? offen[1]() : (bereich === 'kalender' ? installHinweis() + pushFrage() + erinnerungen() : '') + hinweis() + INHALT[bereich]();
  const wer = db ? personen.find((p) => p.id === stand.person_id) || { name: stand.name, farbe: 0 } : { name: ich.name, farbe: 0 };
  el.innerHTML = `<header>${unter ? '<button class="rund" data-a="zurueck" aria-label="Zurück">‹</button>' : stern(28)}<h1>${titel}</h1>
    <span class="mut">${JAHR}</span>${unter ? '' : `<button class="rund" data-a="profil" aria-label="Profil und Design">${kreis(wer)}</button>`}</header>
    ${db && offline ? '<p class="offline" role="status">Keine Verbindung. Du siehst den letzten Stand.</p>' : ''}
    <main>${inhalt}</main>
    ${db && !unter && PLUS[bereich] ? `<button class="plus" data-a="${PLUS[bereich][0]}" aria-label="${PLUS[bereich][1]}">+</button>` : ''}
    <nav aria-label="Bereiche">${Object.entries(BEREICHE).map(([k, b]) => `<button data-a="bereich:${k}" ${!profil && bereich === k ? 'aria-current="page"' : ''}><span>${bild(k, 26)}</span>${b.name}</button>`).join('')}</nav>`;
  el.querySelector('main').scrollTop = scroll;
  if (fokus) { const f = [...el.querySelectorAll('[data-a]')].find((x) => x.dataset.a === fokus); if (f) f.focus({ preventScroll: true }); }
}

// ---------- Tippen und Eingeben ----------
const zurueck = () => { profil = false; seite = null; codeSichtbar = false; };
const abstimmen = (zeilen) => hole(db.from('stimmen').upsert(zeilen.map(([option_id, antwort]) => ({ option_id, antwort, person_id: stand.person_id }))));
const jetztFest = () => { const t = seite && termine.find((x) => x.id === seite.id); if (t && t.art === 'fest') meldung = 'Alle sind einverstanden. Der Termin steht jetzt fest.'; };
async function teilen(text, url) {
  try { if (navigator.share) { await navigator.share({ title: 'Ihr Kinderlein, planet', text, url }); return ''; } await navigator.clipboard.writeText(url ? text + ' ' + url : text); return 'Kopiert.'; }
  catch (f) { return f.name === 'AbortError' ? '' : 'Kopieren ging nicht. Bitte markiere den Code von Hand.'; }
}
const TUN = {
  bereich: (k) => { bereich = k; zurueck(); },
  profil: async () => { profil = true; await pushPruefen(); },
  zurueck,
  ansicht: (k) => { ich.ansicht = k; },
  design: (k) => { ich.design = k; },
  weiter: (n) => { gewaehlt = ziel(Number(n)); },
  waehle: (t) => { gewaehlt = new Date(Number(t)); ich.ansicht = 'tag'; },
  start: () => { gewaehlt = START; },
  hinweisWeg: () => { ich.hinweisWeg = true; },
  installieren: () => { if (installFrage) { installFrage.prompt(); installFrage = null; } },
  weg: (k) => { weg = k; },
  codeZeigen: () => { codeSichtbar = true; },
  kopieren: async (c) => { try { await navigator.clipboard.writeText(c); meldung = 'Kopiert.'; } catch { meldung = 'Kopieren ging nicht. Bitte schreib den Code ab.'; } },
  einladen: async () => { meldung = await teilen('Plan mit uns die Feiertage! Einladungscode: ' + stand.einladung, location.origin + location.pathname + '#einladung=' + stand.einladung); },
  neu: () => { entwurf = { art: 'vorschlag', titel: '', von: '15:00', bis: '17:00', ...entwurf }; if (!entwurf.titel || !entwurf.datum) entwurf.datum = iso(gewaehlt); seite = { art: 'neu' }; },
  art: (k) => { entwurf.art = k; entwurfSichern(); },
  termin: (id) => { seite = { art: 'termin', id }; },
  stimme: async (option, antwort) => { await abstimmen([[option, antwort]]); await auffrischen(); jetztFest(); },
  alles: async (id) => { await abstimmen(termine.find((t) => t.id === id).optionen.map((o) => [o.id, 'ok'])); await auffrischen(); jetztFest(); },
  festlegen: async (option) => { await hole(db.rpc('termin_festlegen', { p_option: option })); await auffrischen(); meldung = 'Steht jetzt fest im Kalender.'; },
  loeschen: async (id) => { if (sicher !== id) { sicher = id; return; } await hole(db.from('termine').delete().eq('id', id)); seite = null; await auffrischen(); },
  ...LISTEN_TUN, ...PUSH_TUN
};
const zeitenPruefen = (v, b) => { if (v === b) throw new Error('Beginn und Ende dürfen nicht gleich sein.'); };
const SENDEN = {
  beitreten: async (w) => {
    if (!db) { if (!w.name) throw new Error('Bitte gib einen Namen ein.'); ich.name = w.name; return; }
    if ('code' in w && !w.code) throw new Error('Bitte gib den Code ein.');
    if ('name' in w && !w.name) throw new Error('Bitte gib einen Namen ein.');
    await anmelden();
    await hole(weg === 'starten' ? db.rpc('gruppe_starten', { p_name: w.name }) : weg === 'geraet' ? db.rpc('geraet_verbinden', { p_code: w.code }) : db.rpc('beitreten', { p_code: w.code, p_name: w.name }));
    history.replaceState(null, '', location.pathname);
    await auffrischen(); await pushPruefen();
  },
  umbenennen: async (w) => {
    if (!w.name) throw new Error('Bitte gib einen Namen ein.');
    if (db) { await hole(db.from('personen').update({ name: w.name }).eq('id', stand.person_id)); await auffrischen(); } else ich.name = w.name;
    meldung = 'Gespeichert.';
  },
  termin: async (w) => {
    if (!w.titel) throw new Error('Bitte gib einen Titel ein.');
    zeitenPruefen(w.von, w.bis);
    await hole(db.rpc('termin_anlegen', { p_art: entwurf.art, p_titel: w.titel, p_datum: w.datum, p_von: w.von, p_bis: w.bis }));
    gewaehlt = ausIso(w.datum); entwurf = {}; entwurfSichern(); seite = null;
    await auffrischen();
  },
  option: async (w) => { zeitenPruefen(w.von, w.bis); await hole(db.rpc('zeit_vorschlagen', { p_termin: seite.id, p_von: w.von, p_bis: w.bis })); await auffrischen(); },
  ...LISTEN_SENDEN
};
async function tue(aufgabe, nachOben) {
  if (laeuft) return;
  laeuft = true; meldung = '';
  let fehler = false;
  try { await aufgabe(); } catch (f) { fehler = true; meldung = f.message; }
  laeuft = false;
  sichern();
  return { fehler, nachOben: nachOben && !fehler };
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const [was, ...wert] = b.dataset.a.split(':');
  if (!['loeschen', 'todoWeg', 'ideeWeg', 'karteWeg'].includes(was)) sicher = '';
  const x = await tue(() => TUN[was](...wert), ['bereich', 'profil', 'zurueck', 'ansicht', 'waehle', 'neu', 'termin', 'weg', 'filter', 'neuTodo', 'todo', 'neuKarte', 'karte', 'archiv'].includes(was));
  if (x) zeichne(x.nachOben);
});
document.addEventListener('input', (e) => {
  if (e.target.form && e.target.form.dataset.f === 'termin') { entwurf[e.target.name] = e.target.value; entwurfSichern(); }
  if (form && e.target.form && e.target.form.dataset.f === form.art) { form[e.target.name] = e.target.value; formGeaendert(); }
});
document.addEventListener('change', async (e) => {
  const w = e.target.dataset.w;
  if (!w) return;
  const [was, id] = w.split(':'), wert = e.target.value, x = await tue(() => TUN[was](id, wert));
  if (x) zeichne();
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const art = e.target.dataset.f, werte = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, v.trim()]));
  const x = await tue(() => SENDEN[art](werte), !['umbenennen', 'option', 'idee', 'kartePlan'].includes(art));
  if (!x) return;
  zeichne(x.nachOben);
  if (x.fehler) document.querySelectorAll(`form[data-f="${art}"] :is(input, select, textarea)`).forEach((i) => { if (i.name in werte) i.value = werte[i.name]; });
});
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installFrage = e; if (meinName() && !profil && !seite) zeichne(); });

if (!ANSICHTEN[ich.ansicht]) ich.ansicht = 'woche';
if (!DESIGNS[ich.design]) ich.design = 'fest';
// Alle 20 Sekunden und beim Zurückkehren nachsehen, ob die anderen etwas geändert haben
let beruehrt = false;     // auf der offenen Seite wurde schon etwas eingetippt
document.addEventListener('input', () => { beruehrt = true; });
async function nachsehen() {
  if (!db || laeuft || document.hidden) return;
  const neu = await auffrischen();
  const tippt = document.activeElement && document.activeElement.matches('input, select, textarea');
  if (neu && !laeuft && !tippt && !(seite && ['neu', 'todo', 'karteNeu', 'karte'].includes(seite.art) && document.querySelector('main form') && beruehrt)) zeichne();
}
if (db) {
  kopieLaden();
  if (iphone() && !installiert()) weg = 'installieren';
  document.addEventListener('visibilitychange', nachsehen);
  addEventListener('online', nachsehen);
  setInterval(nachsehen, 20000);
}
zeichne();
nachsehen().then(pushStart);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
