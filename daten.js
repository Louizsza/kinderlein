'use strict';
/* Verbindung zur gemeinsamen Datenbank */
const EINST = window.EINSTELLUNGEN || {};
const ADRESSE = String(EINST.adresse || '').trim().replace(/\/(rest\/v1)?\/?$/, '');
const SCHLUESSEL = String(EINST.schluessel || '').trim();
// Ein geheimer Schlüssel gehört nie in die App
const FALSCHER_SCHLUESSEL = SCHLUESSEL.startsWith('sb_secret_');
const db = ADRESSE && SCHLUESSEL && !FALSCHER_SCHLUESSEL ? supabase.createClient(ADRESSE, SCHLUESSEL, { auth: { detectSessionInUrl: false } }) : null;

const KOPIE = 'kinderlein-daten';
let stand = null;         // wer ich bin, samt Codes
let personen = [], termine = [], todos = [], karten = [];
let offline = false;

function kopieLaden() {
  try { const k = JSON.parse(localStorage.getItem(KOPIE)); if (k) ({ stand, personen, termine, todos = [], karten = [] } = k); } catch { /* keine Kopie */ }
}
function kopieSichern() { try { localStorage.setItem(KOPIE, JSON.stringify({ stand, personen, termine, todos, karten })); } catch { /* voll oder gesperrt */ } }

function klartext(error, status) {
  const m = (error && error.message) || '';
  if (status === 540) return 'Die Datenbank macht gerade Pause. Sie muss in Supabase wieder gestartet werden.';
  if (!status || /fetch|network|load failed/i.test(m)) return 'Keine Verbindung. Bitte versuch es gleich noch einmal.';
  if (error.code === 'P0001') return m;
  if (error.code === '23505') return 'Das gibt es schon.';
  return 'Das hat nicht geklappt. (' + (error.code || status) + ')';
}
async function hole(anfrage) {
  const { data, error, status } = await anfrage;
  if (error) { const f = new Error(klartext(error, status)); f.netz = !status || status === 540; throw f; }
  return data;
}
async function anmelden() {
  const { data } = await db.auth.getSession();
  if (data.session) return;
  const { error } = await db.auth.signInAnonymously();
  if (error) throw new Error(error.code === 'anonymous_provider_disabled' ? 'In Supabase fehlt noch die Einstellung „Allow anonymous sign-ins“.'
    : error.status === 429 ? 'Zu viele Versuche. Bitte warte eine Stunde.' : klartext(error, error.status));
}
const TERMIN_FELDER = 'id,art,titel,datum,von,bis,person_id,private_titel(titel),optionen(id,von,bis,person_id,stimmen(person_id,antwort))';

// Lädt alles neu. Gibt true zurück, wenn sich etwas geändert hat.
async function auffrischen() {
  const alles = () => JSON.stringify([stand, personen, termine, todos, karten, offline]), vorher = alles();
  try {
    const { data } = await db.auth.getSession();
    if (!data.session) { stand = null; personen = []; termine = []; todos = []; karten = []; }
    else {
      const [s, p, t, td, kt] = await Promise.all([hole(db.rpc('mein_stand')), hole(db.from('personen').select('id,name,farbe').order('farbe')), hole(db.from('termine').select(TERMIN_FELDER).order('datum').order('von').order('id')),
        hole(db.from('todos').select('*').order('erstellt').order('id')), hole(db.from('geschenkkarten').select('*,geschenkideen(*)').order('erstellt').order('id'))]);
      stand = s; personen = p; todos = td;
      karten = kt.map((k) => ({ ...k, geschenkideen: k.geschenkideen.sort((a, b) => a.erstellt.localeCompare(b.erstellt) || a.id.localeCompare(b.id)) }));
      termine = t.map((x) => ({ ...x, von: x.von.slice(0, 5), bis: x.bis.slice(0, 5), titel: x.titel || (x.private_titel && x.private_titel.titel) || '',
        optionen: x.optionen.map((o) => ({ ...o, von: o.von.slice(0, 5), bis: o.bis.slice(0, 5) })).sort((a, b) => a.von.localeCompare(b.von) || a.bis.localeCompare(b.bis)) }));
    }
    offline = false;
    kopieSichern();
  } catch (f) { offline = true; if (!f.netz && navigator.onLine) console.warn(f.message); }
  return vorher !== alles();
}
