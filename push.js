'use strict';
/* Mitteilungen aufs Handy */
let pushStand = null;      // Antwort der Datenbank, null: noch nicht eingerichtet
let pushAn = false;
const pushGeht = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pushFehler = (f) => ({ 401: 'In Supabase ist bei der Funktion „mitteilungen“ noch „Verify JWT“ eingeschaltet.', 404: 'In Supabase fehlt noch die Funktion „mitteilungen“, oder sie heißt anders.' }[f] || 'Zuletzt gab es ein Problem beim Verschicken (' + f + ').');
const alsBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const abo = async () => { const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null; };
const aboMelden = (a) => { const j = a.toJSON(); return hole(db.rpc('push_anmelden', { p_endpunkt: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth })); };

async function pushPruefen(melden) {
  if (!db || !stand) return;
  try { pushStand = await hole(db.rpc('mitteilungen_stand')); } catch { return; }
  if (!pushGeht()) return;
  try {
    const a = await abo();
    pushAn = !!a && Notification.permission === 'granted';
    if (pushAn && melden) await aboMelden(a);
  } catch { /* später noch einmal */ }
}
const PUSH_TUN = {
  pushEin: async () => {
    // Zuerst fragen: Das iPhone erlaubt die Frage nur direkt nach dem Tippen
    if (await Notification.requestPermission() !== 'granted') throw new Error('Mitteilungen sind für diese App nicht erlaubt. Du kannst sie in den Handy-Einstellungen freigeben.');
    pushStand = await hole(db.rpc('mitteilungen_stand'));
    if (!pushStand || !pushStand.schluessel) throw new Error(pushStand && pushStand.fehler ? pushFehler(pushStand.fehler) : 'Die Mitteilungen werden noch vorbereitet. Versuch es in zwei Minuten noch einmal.');
    const r = await navigator.serviceWorker.ready, wie = { userVisibleOnly: true, applicationServerKey: alsBytes(pushStand.schluessel) };
    let a;
    try { a = await r.pushManager.subscribe(wie); }
    catch (f) {
      const alt = await r.pushManager.getSubscription();
      if (!alt) throw new Error('Das Einschalten ging nicht. Bitte versuch es noch einmal.');
      await alt.unsubscribe(); a = await r.pushManager.subscribe(wie);
    }
    await aboMelden(a); pushAn = true; ich.pushWeg = true;
    await hole(db.rpc('push_test'));
    meldung = 'Eingeschaltet. Gleich kommt eine Testmitteilung.';
  },
  pushAus: async () => { const a = await abo(); if (a) { await hole(db.rpc('push_abmelden', { p_endpunkt: a.endpoint })); await a.unsubscribe(); } pushAn = false; meldung = 'Mitteilungen sind auf diesem Gerät aus.'; },
  pushTest: async () => { await hole(db.rpc('push_test')); meldung = 'Unterwegs. Das kann bis zu einer Minute dauern.'; },
  pushWeg: () => { ich.pushWeg = true; }
};
function pushKarte() {
  if (!db || !pushStand) return '';
  const inhalt = !pushGeht() ? `<p>${iphone() && !installiert() ? 'Lege die App dafür zuerst auf den Home-Bildschirm und öffne sie dort.' : 'Dieser Browser unterstützt keine Mitteilungen.'}</p>`
    : pushAn ? `<p>Auf diesem Gerät eingeschaltet: Reminder, Terminvorschläge, geänderte Termine und Überfälliges.</p>${pushStand.fehler ? `<p class="akz klein">${esc(pushFehler(pushStand.fehler))}</p>` : ''}<button class="neben" data-a="pushTest">Testmitteilung schicken</button><button class="text" data-a="pushAus">Ausschalten</button>`
    : Notification.permission === 'denied' ? '<p>Du hast Mitteilungen für diese App gesperrt. Gib sie in den Handy-Einstellungen frei und öffne die App neu.</p>'
    : '<p>Damit dich Reminder und Terminvorschläge auch erreichen, wenn die App zu ist.</p><button class="haupt" data-a="pushEin">Mitteilungen einschalten</button>';
  return `<div class="karte"><h2>Mitteilungen</h2>${inhalt}</div>`;
}
const pushFrage = () => db && pushStand && pushStand.schluessel && pushGeht() && !pushAn && !ich.pushWeg && Notification.permission === 'default'
  ? `<div class="karte"><h2>Mitteilungen aufs Handy?</h2><p>Dann erreichen dich Reminder und Terminvorschläge auch, wenn die App zu ist.</p><button class="haupt" data-a="pushEin">Einschalten</button><button class="text" data-a="pushWeg">Später</button></div>` : '';

// Angetippte Mitteilung: direkt zum Eintrag springen
async function springe(ziel) {
  const [art, id] = String(ziel).split(':');
  if (!db || !['termin', 'todo', 'karte', 'kalender'].includes(art)) return;
  await auffrischen();
  profil = false; seite = null; bereich = { todo: 'todos', karte: 'geschenke' }[art] || 'kalender';
  if (id) TUN[art](id);
  zeichne(true);
}
async function pushStart() {
  await pushPruefen(true);
  if (!seite) zeichne();
  const z = location.hash.match(/^#ziel=([\w:-]+)$/);
  if (z) { history.replaceState(null, '', location.pathname); await springe(z[1]); }
}
if (db && 'serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.ziel) springe(e.data.ziel); });
