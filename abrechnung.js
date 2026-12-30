'use strict';
/* Geschenke abrechnen
   Innerhalb eines Kreises (alle Karten, die genau dieselben Personen sehen) wird so verrechnet, dass möglichst wenige
   Zahlungen nötig sind. Karten mit anderem Kreis werden nie vermischt, damit niemand Rückschlüsse auf fremde Karten ziehen kann.
   Schlüssel: "p:" + ID für Personen in der App, "g:" + Name für Personen ohne App. */
const gast = (n) => 'g:' + n.trim();
const gleichKey = (k) => k.startsWith('g:') ? k.toLowerCase() : k;
const zahler = (i) => i.bezahlt_von ? 'p:' + i.bezahlt_von : i.bezahlt_name ? gast(i.bezahlt_name) : '';
const teiler = (k, i) => i.teilen ? [...i.teilen.map((x) => 'p:' + x), ...i.teilen_namen.map(gast)] : [...k.sichtbar_fuer.map((x) => 'p:' + x), ...i.teilen_namen.map(gast)];

// Alle Beträge in Cent, damit nichts gerundet verloren geht
function wenigeZahlungen(saldo) {
  let offen = Object.entries(saldo).filter(([, c]) => c).sort(([a], [b]) => a < b ? -1 : 1);
  const zahlungen = [], begleiche = (g) => {
    const minus = g.filter(([, c]) => c < 0).map(([k, c]) => [k, -c]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), mehr = g.filter(([, c]) => c > 0).map((x) => [...x]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    for (let i = 0, j = 0; i < minus.length && j < mehr.length;) { const c = Math.min(minus[i][1], mehr[j][1]); zahlungen.push({ von: minus[i][0], an: mehr[j][0], cent: c }); if (!(minus[i][1] -= c)) i++; if (!(mehr[j][1] -= c)) j++; }
  };
  // Je mehr Teilgruppen sich untereinander ausgleichen, desto weniger Zahlungen. Kleinste Teilgruppen zuerst abspalten.
  for (let groesse = 2; groesse < offen.length && offen.length <= 12; groesse++) {
    let gefunden = true;
    while (gefunden && groesse < offen.length) {
      gefunden = false;
      for (let m = 1; m < 1 << offen.length; m++) {
        const g = offen.filter((_, i) => m >> i & 1);
        if (g.length === groesse && g.reduce((s, [, c]) => s + c, 0) === 0) { begleiche(g); offen = offen.filter((x) => !g.includes(x)); gefunden = true; break; }
      }
    }
  }
  begleiche(offen);
  return zahlungen;
}
function rechne(alleKarten, alleZahlungen) {
  const kreise = {}, anzeige = {}, kreisVon = (ids) => { const s = [...ids].sort().join(); return kreise[s] = kreise[s] || { ids: [...ids].sort(), saldo: {}, posten: [] }; };
  const bucht = (k, wer, c) => { const g = gleichKey(wer); anzeige[g] = anzeige[g] || wer; k.saldo[g] = (k.saldo[g] || 0) + c; };
  alleKarten.forEach((karte) => karte.geschenkideen.forEach((i) => {
    const wer = zahler(i), leute = [...new Map(teiler(karte, i).map((x) => [gleichKey(x), x])).values()], c = Math.round(Number(i.preis || 0) * 100);
    if (!c || !wer || !leute.length) return;
    const k = kreisVon(karte.sichtbar_fuer), je = Math.floor(c / leute.length); let rest = c - je * leute.length;
    const anteile = {};
    leute.forEach((x) => { anteile[gleichKey(x)] = je; });
    // Restliche Cents trägt, wer bezahlt hat, sonst die Ersten in der Liste
    if (anteile[gleichKey(wer)] !== undefined) { anteile[gleichKey(wer)] += rest; rest = 0; }
    leute.map(gleichKey).sort().slice(0, rest).forEach((x) => { anteile[x] += 1; });
    bucht(k, wer, c); leute.forEach((x) => bucht(k, x, -anteile[gleichKey(x)]));
    k.posten.push({ titel: i.idee + ' für ' + karte.fuer, zahler: gleichKey(wer), anteile });
  }));
  alleZahlungen.forEach((z) => { const k = kreisVon(z.kreis), c = Math.round(Number(z.betrag) * 100); bucht(k, z.von, c); bucht(k, z.an, -c); });
  return Object.values(kreise).flatMap((k) => wenigeZahlungen(k.saldo).map((z) => ({ ...z, kreis: k.ids, posten: k.posten, von: z.von, an: z.an, vonName: anzeige[z.von], anName: anzeige[z.an] })));
}
// Nur was mich betrifft, zusammengefasst je Gegenüber. Plus heißt: Ich bekomme etwas.
function meineAbrechnung() {
  const ichKey = 'p:' + stand.person_id, wer = {};
  rechne(karten, zahlungen).filter((z) => z.von === ichKey || z.an === ichKey).forEach((z) => {
    const plus2 = z.an === ichKey, k = plus2 ? z.von : z.an, w = wer[k] = wer[k] || { key: plus2 ? z.vonName : z.anName, cent: 0, teile: [], posten: [], direkt: 0 };
    w.cent += plus2 ? z.cent : -z.cent; w.teile.push(z);
    z.posten.forEach((p) => {
      const c = p.zahler === ichKey ? p.anteile[k] || 0 : p.zahler === k ? -(p.anteile[ichKey] || 0) : 0;
      if (c) { w.posten.push([p.titel, c]); w.direkt += c; }
    });
  });
  return Object.values(wer).filter((w) => w.cent).sort((a, b) => a.cent - b.cent);
}
const geld = (cent) => (Math.abs(cent) / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const werIst = (key) => key.startsWith('p:') ? person(key.slice(2)) : { name: key.slice(2) };

function abrechnungZeile() {
  const a = meineAbrechnung(), soll = a.filter((w) => w.cent < 0).reduce((s, w) => s + w.cent, 0), haben = a.filter((w) => w.cent > 0).reduce((s, w) => s + w.cent, 0);
  return `<button class="karte rahmen" data-a="abrechnung"><span class="zeile"><b>Geschenke abrechnen</b><span class="akz klein">Ansehen</span></span><span>${[soll && 'Du zahlst ' + geld(soll), haben && 'Du bekommst ' + geld(haben)].filter(Boolean).join(' · ') || 'Alles ausgeglichen'}</span><span class="mut">Nur für dich sichtbar, wird laufend aktualisiert</span></button>`;
}
function abrechnungSeite() {
  const a = meineAbrechnung(), ichKey = 'p:' + stand.person_id;
  const gruppe = (titel, liste) => liste.length ? `<h2>${titel}</h2>${liste.map((w) => { const p = werIst(w.key), k = w.key; return `<div class="karte"><div class="schuld">${kreis(p)}<span><b>${esc(p.name)}</b>${k.startsWith('g:') ? '<br><span class="mut">nutzt die App nicht</span>' : ''}</span><b class="betrag">${geld(w.cent)}</b></div>
    ${w.direkt === w.cent && w.posten.length ? w.posten.map(([t, c]) => `<p class="posten mut"><span>${esc(t)}</span><span>${c > 0 ? '+' : '−'}${geld(c)}</span></p>`).join('') : `<p class="mut">Zusammengefasst, damit ihr möglichst wenig hin und her zahlt. Dazu gehören: ${esc([...new Set(w.teile.flatMap((z) => z.posten.map((x) => x.titel)))].join(', ') || 'frühere Zahlungen')}.</p>`}
    <button class="neben" data-a="beglichen:${esc(encodeURIComponent(k))}">${sicher === 'b' + k ? 'Wirklich beglichen? Noch einmal tippen' : 'Als beglichen abhaken'}</button></div>`; }).join('')}` : '';
  const alt = zahlungen.filter((z) => gleichKey(z.von) === ichKey || gleichKey(z.an) === ichKey).slice(-20).reverse();
  return `${hinweis()}${a.length ? gruppe('Du zahlst', a.filter((w) => w.cent < 0)) + gruppe('Du bekommst', a.filter((w) => w.cent > 0)) : '<div class="karte"><p>Alles ausgeglichen. Niemand schuldet dir etwas, und du schuldest niemandem etwas.</p></div>'}
    <p class="mut">Gerechnet wird mit allen Geschenken, bei denen ein Preis und die Person, die bezahlt hat, eingetragen sind. Nur du siehst diese Seite.</p>
    ${alt.length ? `<h2>Beglichen</h2><div class="karte">${alt.map((z) => { const ich1 = z.von === ichKey; return `<div class="posten"><span>${geld(z.betrag * 100)} ${ich1 ? 'an' : 'von'} ${esc(werIst(ich1 ? z.an : z.von).name)}<br><span class="mut">${kurzTag(new Date(z.erstellt))}</span></span><button class="text" data-a="zahlungWeg:${z.id}">Rückgängig</button></div>`; }).join('')}</div>` : ''}`;
}
const ABRECHNUNG_TUN = {
  abrechnung: () => { seite = { art: 'abrechnung' }; },
  beglichen: async (roh) => {
    const key = decodeURIComponent(roh);
    if (sicher !== 'b' + key) { sicher = 'b' + key; return; }
    const w = meineAbrechnung().find((x) => x.key === key);
    if (!w) return;
    await hole(db.from('zahlungen').insert(w.teile.map((z) => ({ kreis: z.kreis, von: z.vonName, an: z.anName, betrag: z.cent / 100 }))));
    sicher = ''; await auffrischen(); meldung = 'Abgehakt.';
  },
  zahlungWeg: async (id) => { await hole(db.from('zahlungen').delete().eq('id', id)); await auffrischen(); }
};
