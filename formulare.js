'use strict';
/* Gemeinsames für Termine, To-dos und Geschenkkarten: Formulare, Entwürfe, Reminder */
const REMINDER = [['', 'Kein Reminder'], ['5', '5 Minuten vorher'], ['15', '15 Minuten vorher'], ['60', '1 Stunde vorher'], ['180', '3 Stunden vorher'], ['1440', '1 Tag vorher'], ['2880', '2 Tage vorher'], ['10080', '1 Woche vorher'], ['43200', '1 Monat vorher'], ['datum', 'Bestimmtes Datum']];
const zwei = (n) => String(n).padStart(2, '0');
const uhr = (d) => zwei(d.getHours()) + ':' + zwei(d.getMinutes());
const iso = (d) => d.getFullYear() + '-' + zwei(d.getMonth() + 1) + '-' + zwei(d.getDate());
const ausIso = (s) => { const [j, m, t] = s.split('-').map(Number); return tag(j, m - 1, t); };
const kurzTag = (d) => `${WT[d.getDay()]}, ${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}.`;
const fristText = (f) => { const d = new Date(f); return `${kurzTag(d)}, ${uhr(d)}`; };
// Anmerkungen: Zeilenumbrüche bleiben, Links sind antippbar
const mitLinks = (t) => esc(t).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);

const FARBEN = ['#F2B84B', '#8EC5F0', '#F3A892', '#B9D98A', '#D3B4F0', '#8FDCCB', '#F0A6C8', '#D9C7A3'];
const person = (id) => personen.find((p) => p.id === id) || { name: 'Jemand', farbe: 0 };
const kuerzel = (n) => { const b = [...n.trim()]; return (b[0] || '?').toUpperCase() + (b[1] || '').toLowerCase(); };
const kreis = (p, k = '') => `<span class="av ${k}" style="background:${p.farbe === undefined ? '#C9D2CE' : FARBEN[p.farbe % FARBEN.length]}" aria-hidden="true">${esc(kuerzel(p.name))}</span>`;
const chip = (p, an, aktion, fest) => `<button type="button" class="chip" data-a="${esc(aktion)}" aria-pressed="${an}" ${fest ? 'disabled' : ''}>${kreis(p, 'kl')}${esc(p.name)}</button>`;
const auswahl = (name, werte, wert, extra = '') => `<select name="${name}" ${extra}>${werte.map(([w, t]) => `<option value="${esc(w)}" ${String(wert ?? '') === String(w) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const wechsle = (liste, id) => liste.includes(id) ? liste.filter((x) => x !== id) : [...liste, id];

// ---------- Frist und Reminder ----------
const ausFrist = (x) => {
  const d = x.frist ? new Date(x.frist) : null, r = x.reminder_am ? new Date(x.reminder_am) : null;
  return { mitFrist: !!d, datum: d ? iso(d) : '', zeit: d ? uhr(d) : '18:00', reminder: r ? 'datum' : x.reminder_minuten === null || x.reminder_minuten === undefined ? '' : String(x.reminder_minuten), rtag: r ? iso(r) : '', rzeit: r ? uhr(r) : '09:00' };
};
const fristFelder = (f, vor = '') => `<div class="feld"><b>Frist</b><div class="wahl" role="group" aria-label="Frist"><button type="button" data-a="fristArt:${vor}:" aria-pressed="${!f.mitFrist}">Ohne Frist</button><button type="button" data-a="fristArt:${vor}:1" aria-pressed="${f.mitFrist}">Mit Frist</button></div></div>
  ${f.mitFrist ? `<div class="zwei"><label>Fällig am<input name="${vor}datum" type="date" value="${esc(f.datum)}"></label><label>Uhrzeit<input name="${vor}zeit" type="time" value="${esc(f.zeit)}"></label></div>` : ''}
  <label>Reminder${auswahl(vor + 'reminder', f.mitFrist ? REMINDER : REMINDER.filter(([w]) => !w || w === 'datum'), f.reminder, 'data-zeichne')}</label>
  ${f.reminder === 'datum' ? `<div class="zwei"><label>Erinnern am<input name="${vor}rtag" type="date" value="${esc(f.rtag)}"></label><label>um<input name="${vor}rzeit" type="time" value="${esc(f.rzeit)}"></label></div>` : ''}`;
function fristWerte(f) {
  const zeitpunkt = (d, z, sonst) => new Date(d + 'T' + (z || sonst)).toISOString();
  if (f.reminder === 'datum' && !f.rtag) throw new Error('Bitte wähle aus, an welchem Tag erinnert werden soll.');
  if (f.mitFrist && !f.datum) throw new Error('Bitte wähle aus, wann die Aufgabe fällig ist, oder tippe auf „Ohne Frist“.');
  return { frist: f.mitFrist ? zeitpunkt(f.datum, f.zeit, '18:00') : null, reminder_minuten: f.mitFrist && f.reminder && f.reminder !== 'datum' ? Number(f.reminder) : null, reminder_am: f.reminder === 'datum' ? zeitpunkt(f.rtag, f.rzeit, '09:00') : null };
}
function reminderZeit(x) {
  if (x.reminder_am) return new Date(x.reminder_am);
  if (!x.frist) return null;
  const d = new Date(x.frist);
  if (x.reminder_minuten === 43200) d.setMonth(d.getMonth() - 1); else d.setMinutes(d.getMinutes() - (x.reminder_minuten || 0));
  return d;
}

// ---------- Offenes Formular. Ungespeichertes bleibt auf diesem Gerät als Entwurf erhalten. ----------
const ENTWUERFE = 'kinderlein-entwuerfe-3';
let entwuerfe = {}, form = null;
try { entwuerfe = JSON.parse(localStorage.getItem(ENTWUERFE)) || {}; } catch { /* leer */ }
const entwuerfeSichern = () => { try { localStorage.setItem(ENTWUERFE, JSON.stringify(entwuerfe)); } catch { /* egal */ } };
const schluesselVon = (f) => f.art + ':' + (f.id || 'neu');
const kern = (f) => JSON.stringify({ ...f, orig: undefined, auf: undefined });
const geaendert = () => !!form && (!form.id || kern(form) !== form.orig);
function oeffne(f) {
  f.orig = f.id ? kern(f) : '';
  const alt = entwuerfe[schluesselVon(f)];
  form = alt && alt.orig === f.orig ? { ...alt, auf: f.auf ?? alt.auf } : f;
}
function formGeaendert() {
  if (!form) return;
  if (form.id ? geaendert() : true) entwuerfe[schluesselVon(form)] = form; else delete entwuerfe[schluesselVon(form)];
  entwuerfeSichern();
}
const formWeg = () => { if (form) { delete entwuerfe[schluesselVon(form)]; entwuerfeSichern(); } form = null; };
// Ohne offene Änderungen immer den neuesten Stand aus der Datenbank zeigen
const formAktuell = (f) => { if (!form || schluesselVon(form) !== schluesselVon(f) || !geaendert()) { const auf = form && form.id === f.id ? form.auf : undefined; oeffne({ ...f, auf }); } };
const speicherKnopf = (neu, text = 'Änderungen speichern') => `<button class="haupt" data-speicher ${geaendert() ? '' : 'disabled'}>${form.id ? (geaendert() ? text : 'Gespeichert') : neu}</button>`;
function knopfStand() {
  const k = document.querySelector('[data-speicher]');
  if (!k || !form || !form.id) return;
  k.disabled = !geaendert(); k.textContent = geaendert() ? 'Änderungen speichern' : 'Gespeichert';
}
// "ideen.0.preis" setzt form.ideen[0].preis
function setze(name, wert) {
  const w = name.split('.'), letzter = w.pop(), o = w.reduce((x, k) => x && x[k], form);
  if (o && letzter in o) o[letzter] = wert;
}
const FORM_TUN = {
  fristArt: (vor, mit) => {
    const f = vor.split('.').filter(Boolean).reduce((x, k) => x[k], form);
    f.mitFrist = !!mit;
    if (mit) f.datum = f.datum || iso(heute()); else if (f.reminder !== 'datum') f.reminder = '';
    formGeaendert();
  }
};
