/**
 * Spieler-Engine: Einkommen und Lebenshaltung (A01), Liquiditätshinweis (A13), Monatsabschlussbericht (A14),
 * Jahreseröffnung (B05) und Fristen offener Entscheidungen (B08). Reihenfolge laut 02 §1.5.
 */

import { ARTEN } from '../buch/arten.ts';
import { buchungenImMonat } from '../buch/journal.ts';
import { anteil, bp } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monatVon } from '../kern/kalender.ts';
import { randInt } from '../kern/zufall.ts';
import { type Buchung, type Nachricht, type Spielstand, seedZahl } from '../speichern/spielstand.ts';
import { lebenshaltungCent } from '../wohnen/select.ts';
import type { Engine } from '../zeit/engine.ts';
import { jahresanpassung, nettoNachLageCent } from './leben.ts';
import { naechstesBudget } from './zeitbudget.ts';

const BP_EINS = 10_000;

export function nachrichtenId(code: Nachricht['code'], monat: MonthIndex): string {
  return `${code}-${monat}`;
}

/** Netto im Monat t: fest oder (S4) Durchschnitt × Faktor, Faktor gleichverteilt in [1 − s, 1 + s]. */
export function nettoImMonat(stand: Spielstand, t: MonthIndex): number {
  const { nettoSchwankungBp } = stand.spieler;
  const nettoMonatCent = nettoNachLageCent(stand, t);
  if (nettoSchwankungBp === 0) return nettoMonatCent;
  const faktorBp = randInt(
    seedZahl(stand.meta.seed),
    'player',
    t,
    'netto',
    BP_EINS - nettoSchwankungBp,
    BP_EINS + nettoSchwankungBp,
  );
  return anteil(nettoMonatCent, bp(faktorBp));
}

export const spielerEngine: Engine = {
  id: 'spieler',
  schritte: [
    {
      id: 'A01',
      lauf: ({ s, monat, buche }) => {
        buche({ art: 'GEHALT', betragCent: nettoImMonat(s, monat) });
        buche({
          art: 'LEBENSHALTUNG',
          betragCent: -lebenshaltungCent(s, monat),
          ...(s.spieler.lebenshaltungGeschaetzt ? { geschaetzt: true as const } : {}),
        });
      },
    },
    {
      // Einmaliger Hinweis beim ersten negativen Saldo (Dispo kommt später).
      id: 'A13',
      lauf: ({ s, monat, melde }) => {
        const schonGewarnt = Object.values(s.posteingang).some((n) => n.code === 'KONTO_NEGATIV');
        if (s.konten.giroCent >= 0 || schonGewarnt) return;
        melde({
          id: nachrichtenId('KONTO_NEGATIV', monat),
          code: 'KONTO_NEGATIV',
          monat,
          params: { monat, saldoCent: s.konten.giroCent },
          gelesen: false,
          stoppt: true,
          optionen: ['verstanden'],
          status: 'OFFEN',
        });
      },
    },
    {
      id: 'A14',
      lauf: ({ s, monat, melde }) => {
        const buchungen = buchungenImMonat(s.journal, monat).filter((b) => b.art !== 'START');
        let einnahmenCent = 0;
        let ausgabenCent = 0;
        for (const b of buchungen) {
          if (b.betragCent >= 0) einnahmenCent += b.betragCent;
          else ausgabenCent -= b.betragCent;
        }
        melde({
          id: nachrichtenId('MONATSABSCHLUSS', monat),
          code: 'MONATSABSCHLUSS',
          monat,
          params: {
            monat,
            einnahmenCent,
            ausgabenCent,
            saldoCent: einnahmenCent - ausgabenCent,
            kontostandCent: s.konten.giroCent,
          },
          gelesen: false,
          stoppt: false,
          status: 'INFO',
        });
      },
    },
    {
      id: 'B05',
      lauf: ({ s, monat, melde, aendere, rng }) => {
        if (monatVon(monat) !== 1) return;
        const neu = jahresanpassung(s, monat, rng('SPIELER', monat, 'gehalt'));
        if (neu)
          aendere((d) => {
            d.spieler = neu.spieler;
          });
        melde({
          id: nachrichtenId('NEUES_JAHR', monat),
          code: 'NEUES_JAHR',
          monat,
          params: {
            jahr: jahrVon(monat),
            ...(neu
              ? {
                  gehaltAltCent: neu.gehaltAltCent,
                  gehaltNeuCent: neu.gehaltNeuCent,
                  lebenAltCent: neu.lebenAltCent,
                  lebenNeuCent: neu.lebenNeuCent,
                }
              : {}),
          },
          gelesen: false,
          stoppt: false,
          status: 'INFO',
        });
      },
    },
    {
      // Offene Entscheidungen mit Frist <= neuer Monat verfallen.
      id: 'B08',
      lauf: ({ s, monat, melde, aendere }) => {
        // Zeitbudget (Z13): AP des neuen Monats aus Grundlage, Verwaltungsbedarf und Übertrag (02 §2.7).
        const budget = naechstesBudget(s, monat);
        aendere((d) => {
          d.zeit.apFrei = budget;
        });
        for (const id of Object.keys(s.posteingang)) {
          const n = s.posteingang[id] as Nachricht;
          if (n.status === 'OFFEN' && n.frist !== undefined && n.frist <= monat) {
            melde({ ...n, status: 'VERFALLEN', stoppt: false });
          }
        }
      },
    },
  ],
  invarianten: [
    {
      // INV-31: nie negative AP.
      id: 'ap-nie-negativ',
      pruefe: (s) => (s.zeit.apFrei >= 0 ? null : `Freie AP negativ: ${s.zeit.apFrei}`),
    },
    {
      id: 'konto-gleich-journal',
      pruefe: (s) => {
        const letzte = s.journal[s.journal.length - 1];
        if (!letzte) return s.konten.giroCent === 0 ? null : 'Konto ohne Journal ist nicht 0';
        return letzte.saldoNachCent === s.konten.giroCent
          ? null
          : `Konto ${s.konten.giroCent} weicht vom letzten Journalsaldo ${letzte.saldoNachCent} ab`;
      },
    },
    {
      // Voraussetzung der Fenster in `buch/journal.ts`.
      id: 'journal-monate-aufsteigend',
      pruefe: (s) => {
        for (let i = 1; i < s.journal.length; i++) {
          const a = s.journal[i - 1] as Buchung;
          const b = s.journal[i] as Buchung;
          if (b.monat < a.monat) return `Journal springt von Monat ${a.monat} zurück auf ${b.monat}`;
        }
        return null;
      },
    },
    {
      id: 'saldo-summe-journal',
      pruefe: (s) => {
        let summe = 0;
        for (const b of s.journal) {
          summe += b.betragCent;
          if (b.saldoNachCent !== summe) return `Journalsaldo weicht nach Monat ${b.monat} (${b.art}) ab`;
        }
        return null;
      },
    },
    {
      id: 'geld-nur-aus-externer-quelle',
      pruefe: (s) => {
        // INV-02 (02 §1.3): Zuflüsse nur aus externen Quellen; KORREKTUR ist die Ausnahme (Rückbuchung).
        const b = s.journal.find(
          (x) => x.betragCent > 0 && !ARTEN[x.art].externeQuelle && x.art !== 'KORREKTUR',
        );
        return b ? `Zufluss ${b.betragCent} der Art ${b.art} in Monat ${b.monat} ohne externe Quelle` : null;
      },
    },
    {
      id: 'historie-lueckenlos',
      pruefe: (s) => {
        for (let i = 1; i < s.historie.length; i++) {
          const a = s.historie[i - 1];
          const b = s.historie[i];
          if (a && b && b.monat !== a.monat + 1)
            return `Historie springt von Monat ${a.monat} auf ${b.monat}`;
        }
        return null;
      },
    },
  ],
};
