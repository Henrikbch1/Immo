#!/usr/bin/env node
// Holt die Marktreihen für die historischen Szenarien (Z19) von der Bundesbank-API und schreibt sie als
// `packages/data/zeitreihen/<id>.json`. Aufruf: node tools/zeitreihen-bundesbank.mjs [ab=2000-01]
// Werte werden ganzzahlig gespeichert: Zinsen in Basispunkten (4,12 % = 412), Indizes mal 100 (105,3 = 10530).
// Die Host-Freigabe api.statistiken.bundesbank.de ist Voraussetzung (Cloud-Umgebung „Immo“).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const API = 'https://api.statistiken.bundesbank.de/rest/data';
const ab = process.argv[2] ?? '2000-01';
const ziel = new URL('../packages/data/zeitreihen/', import.meta.url).pathname;
const heute = new Date().toISOString().slice(0, 10);

const LIZENZ_BBK =
  'Deutsche Bundesbank, Zeitreihen-Datenbank: Nutzung mit Quellenangabe „Quelle: Deutsche Bundesbank“ frei';
const LIZENZ_DESTATIS =
  'Datenlizenz Deutschland, Namensnennung, Version 2.0 (dl-de/by-2-0): Statistisches Bundesamt (Destatis), über die Zeitreihen-Datenbank der Deutschen Bundesbank';

/** Reihen laut Z19 T0. `faktor`: Dezimalwert mal faktor ergibt die gespeicherte ganze Zahl. */
const REIHEN = [
  {
    id: 'bauzins10',
    titel: 'Effektivzins Wohnungsbaukredite an private Haushalte, Neugeschäft, Zinsbindung über 10 Jahre',
    kurz: 'SUD119',
    flow: 'BBIM1',
    key: 'M.DE.B.A2C.P.R.A.2250.EUR.N',
    einheit: 'bp',
    faktor: 100,
    herausgeber: 'Deutsche Bundesbank, MFI-Zinsstatistik',
    lizenz: LIZENZ_BBK,
    hinweis:
      'Die MFI-Zinsstatistik beginnt im Januar 2003; ältere Werte stammen aus einer anderen Statistik und sind nicht vergleichbar (Bruch 2003). Juni 2010: geändertes Hochrechnungsverfahren.',
  },
  {
    id: 'vpi',
    titel: 'Verbraucherpreisindex Deutschland, insgesamt (2020 = 100)',
    kurz: 'VPI',
    flow: 'BBDP1',
    key: 'M.DE.N.VPI.C.A00000.I20.A',
    einheit: 'index100',
    faktor: 100,
    herausgeber: 'Statistisches Bundesamt (Destatis), über die Deutsche Bundesbank',
    lizenz: LIZENZ_DESTATIS,
  },
  {
    id: 'miete',
    titel: 'Verbraucherpreisindex Deutschland, tatsächliche Wohnungsmiete (2020 = 100)',
    kurz: 'VPI 04.1',
    flow: 'BBDP1',
    key: 'M.DE.N.VPI.C.C2C041.I20.A',
    einheit: 'index100',
    faktor: 100,
    herausgeber: 'Statistisches Bundesamt (Destatis), über die Deutsche Bundesbank',
    lizenz: LIZENZ_DESTATIS,
    hinweis: 'Bestandsmieten (Nettokaltmiete), keine Angebotsmieten.',
  },
  {
    id: 'preis',
    titel: 'Häuserpreisindex, bestehende Wohnimmobilien, Deutschland (2015 = 100)',
    kurz: 'HPI Bestand',
    flow: 'BBDR1',
    key: 'Q.DE.N.DES.DHPIB.H.I15.A',
    einheit: 'index100',
    faktor: 100,
    herausgeber: 'Statistisches Bundesamt (Destatis), über die Deutsche Bundesbank',
    lizenz: LIZENZ_DESTATIS,
    hinweis:
      'Quartalswerte (hedonischer Preisindex); im Spiel stehen sie in der Quartalsmitte und werden dazwischen log-linear interpoliert.',
  },
];

function parseCsv(text) {
  const zeilen = text.replace(/^﻿/, '').split(/\r?\n/);
  let stand;
  const punkte = [];
  const vorlaeufig = [];
  for (const z of zeilen) {
    const teile = z.split(';');
    if (teile[0] === 'Stand vom') stand = teile[1];
    const m = /^(\d{4})-(\d{2}|Q[1-4])$/.exec(teile[0] ?? '');
    if (!m) continue;
    const roh = (teile[1] ?? '').replace(',', '.');
    if (roh === '' || roh === '.') continue;
    punkte.push([teile[0], roh]);
    if ((teile[2] ?? '').includes('Vorläufig')) vorlaeufig.push(teile[0]);
  }
  return { stand, punkte, vorlaeufig };
}

function standIso(stand) {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(stand ?? '');
  return m ? `${m[3]}-${m[2]}-${m[1]}` : heute;
}

mkdirSync(ziel, { recursive: true });
for (const r of REIHEN) {
  const url = `${API}/${r.flow}/${r.key}?format=csv&lang=de`;
  const antwort = await fetch(url);
  if (!antwort.ok) throw new Error(`${r.id}: HTTP ${antwort.status} für ${url}`);
  const { stand, punkte, vorlaeufig } = parseCsv(await antwort.text());
  const abQ = ab.replace(/-(\d{2})$/, (_, mm) => `-Q${Math.ceil(Number(mm) / 3)}`);
  const auswahl = punkte
    .filter(([p]) => (p.includes('Q') ? p >= abQ : p >= ab))
    .map(([p, w]) => [p, Math.round(Number(w) * r.faktor)]);
  const datei = {
    id: r.id,
    schema: 1,
    titel: r.titel,
    einheit: r.einheit,
    frequenz: r.key.startsWith('Q.') ? 'quartal' : 'monat',
    status: 'BELEGT',
    quelle: {
      herausgeber: r.herausgeber,
      reihe: `${r.flow}.${r.key}`,
      kurz: r.kurz,
      url: `${API}/${r.flow}/${r.key}`,
      lizenz: r.lizenz,
      abgerufen_am: heute,
      stand: standIso(stand),
    },
    ...(r.hinweis ? { hinweis: r.hinweis } : {}),
    ...(vorlaeufig.length > 0 ? { vorlaeufig } : {}),
    punkte: auswahl,
  };
  const pfad = join(ziel, `${r.id}.json`);
  writeFileSync(
    pfad,
    `${JSON.stringify(datei, null, 2).replace(/\[\n\s+"([^"]+)",\n\s+(-?\d+)\n\s+\]/g, '["$1", $2]')}\n`,
  );
  console.log(
    `${r.id}: ${auswahl.length} Werte ${auswahl[0]?.[0]} bis ${auswahl.at(-1)?.[0]} (Stand ${standIso(stand)})`,
  );
}
