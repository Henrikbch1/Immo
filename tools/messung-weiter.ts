/**
 * Messung „Weiter“ (Z11 T9, ADR 0013): Dauer von zwölf Monatsschritten des Rechenkerns in Node, mit Ereigniskatalog,
 * Gebäude, Versicherung und WEG. Zwei Szenarien: eine Eigentumswohnung und mehrere Wohnungen (je ein Objekt). Median aus
 * mehreren Läufen vom gleichen Startstand (deterministisch, der Rechenkern ist rein). Die Browsermessung steht in
 * `apps/web/e2e/messung.spec.ts`.
 *
 * Aufruf: pnpm messung [--laeufe 15] [--objekte 5] [--json]
 */
import { performance } from 'node:perf_hooks';
import { EREIGNIS_TEXT_SCHLUESSEL } from '../apps/web/src/texte/ereignisse.ts';
import { KATALOG_DATEIEN, ladeKatalog } from '../packages/data/src/index.ts';
import {
  ALLE_PARAMETER,
  type Angebot,
  aktiveAngebotIds,
  anwenden,
  BEFEHL_ARGUMENT_LISTE,
  type BefehlDaten,
  baueWelt,
  befehl,
  bucheSofort,
  EREIGNIS_FELDPFADE,
  monatsSchritt,
  neuesSpiel,
  type Spielstand,
  type Welt,
} from '../packages/sim-core/src/index.ts';
import { bremen } from '../packages/sim-core/src/testhelfer/bestand.ts';

const args = process.argv.slice(2);
const opt = (name: string, std: number) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : std;
};
const LAEUFE = opt('laeufe', 15);
const OBJEKTE = opt('objekte', 5);
const ALS_JSON = args.includes('--json');
const SEED = '00112233445566778899aabbccddeeff';

const katalog = ladeKatalog(KATALOG_DATEIEN, {
  befehle: BEFEHL_ARGUMENT_LISTE,
  felder: EREIGNIS_FELDPFADE,
  textSchluessel: EREIGNIS_TEXT_SCHLUESSEL,
  parameter: new Set(Object.keys(ALLE_PARAMETER)),
  globaleKontexte: ['spieler'],
  feldGruppen: { gebaeude: 'objekt' },
});
const welt: Welt = baueWelt([bremen()], { ereignisse: katalog });

const tue = (s: Spielstand, d: BefehlDaten) => anwenden(s, befehl(s, d), welt);
const monate = (s: Spielstand, n: number) => {
  let x = s;
  for (let i = 0; i < n; i++) x = monatsSchritt(x, welt);
  return x;
};

/** Kauft nacheinander `n` Objekte (Angebote in Bremen, ohne Darlehen) und spielt bis zur Übergabe. */
function bestand(n: number): Spielstand {
  let s = bucheSofort(neuesSpiel({ profilId: 'S1', seed: SEED, welt }), {
    art: 'START',
    betragCent: 20_000_000_00,
  });
  for (let k = 1; k <= n; k++) {
    const id = aktiveAngebotIds(s, 'R01').find((a) => !Object.values(s.deals).some((d) => d.angebotId === a));
    if (!id) throw new Error(`Messung: kein Angebot für Objekt ${k}`);
    const a = s.angebote[id] as Angebot;
    s = tue(s, { typ: 'dealStarten', angebotId: a.id });
    s = tue(s, { typ: 'kaufangebot', dealId: `D${k}`, preisCent: a.preisCent });
    for (let i = 0; i < 10 && s.deals[`D${k}`]?.unter !== 'TERMIN'; i++) s = monatsSchritt(s, welt);
    s = tue(s, { typ: 'beurkunden', dealId: `D${k}` });
    for (let i = 0; i < 10 && !s.objekte[`O${k}`]; i++) s = monatsSchritt(s, welt);
    if (!s.objekte[`O${k}`]) throw new Error(`Messung: Objekt O${k} wurde nicht übergeben`);
  }
  return monate(s, 12);
}

function median(werte: number[]): number {
  const s = [...werte].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] as number;
}

function messe(name: string, start: Spielstand) {
  monate(start, 12); // Aufwärmen (JIT)
  const zeiten: number[] = [];
  for (let i = 0; i < LAEUFE; i++) {
    const t0 = performance.now();
    monate(start, 12);
    zeiten.push(performance.now() - t0);
  }
  return {
    name,
    objekte: Object.keys(start.objekte).length,
    medianMs: Math.round(median(zeiten) * 10) / 10,
    minMs: Math.round(Math.min(...zeiten) * 10) / 10,
    maxMs: Math.round(Math.max(...zeiten) * 10) / 10,
    ereignisse: Object.keys(monate(start, 12).ereignisse.instanzen).length,
  };
}

const ergebnisse = [
  messe('eine Eigentumswohnung', bestand(1)),
  messe(`${OBJEKTE} Wohnungen`, bestand(OBJEKTE)),
];
if (ALS_JSON) console.log(JSON.stringify({ node: process.version, laeufe: LAEUFE, ergebnisse }, null, 2));
else {
  console.log(
    `Weiter, 12 Monate, Node ${process.version}, ${LAEUFE} Läufe, Katalog mit ${katalog.length} Einträgen`,
  );
  for (const r of ergebnisse)
    console.log(
      `${r.name}: Median ${r.medianMs} ms (kleinster ${r.minMs}, größter ${r.maxMs}), ${r.objekte} Objekte, ${r.ereignisse} Ereignisse in 12 Monaten`,
    );
}
