/**
 * Krisen-Engine (02 §2.17): A02 bucht die laufenden Wirkungen gewählter Optionen (Nebenjob, Rate des Familiendarlehens),
 * A13 rechnet nach den Cashflows des Monats KrisenStufe, Rückstände und die Kette der Bank und meldet jede Änderung. Ein Spielstand
 * ohne Krise bleibt unberührt (kein Eintrag, solange alles GRÜN ist).
 */
import { produce } from 'immer';
import type { MonthIndex } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Nachricht } from '../speichern/spielstand.ts';
import { notverkaufRezept } from '../verkauf/notverkauf.ts';
import { aktiverVorgang } from '../verkauf/select.ts';
import type { Engine } from '../zeit/engine.ts';
import { krisenSchritt, krisenStufeIndex } from './eskalation.ts';
import { KRISEN_STUFE_NUMMER, type KrisenStufe } from './typen.ts';

function nachricht(
  code: Nachricht['code'],
  monat: MonthIndex,
  suffix: string,
  params: Nachricht['params'],
  stoppt: boolean,
): Nachricht {
  return {
    id: `${code}-${suffix}-${monat}`,
    code,
    monat,
    params,
    gelesen: false,
    stoppt,
    ...(stoppt ? { optionen: ['verstanden'] } : {}),
    status: stoppt ? 'OFFEN' : 'INFO',
  };
}

export const krisenEngine: Engine = {
  id: 'krise',
  schritte: [
    {
      id: 'A02',
      lauf: ({ s, monat, buche }) => {
        const k = s.krise;
        if (!k) return;
        if (k.nebenjobBis !== undefined && monat <= k.nebenjobBis)
          buche({ art: 'NEBENJOB', betragCent: pw('crisis.nebenjob.monatCent') });
        if (k.familienBis !== undefined && k.familienRateCent !== undefined && monat <= k.familienBis) {
          // Die letzte Rate trägt den Rundungsrest, damit das Familiendarlehen auf den Cent zurückgezahlt ist.
          const rest =
            pw('crisis.familie.betragCent') - k.familienRateCent * (pw('crisis.familie.monate') - 1);
          buche({
            art: 'FAMILIENDARLEHEN_RATE',
            betragCent: -(monat === k.familienBis ? rest : k.familienRateCent),
          });
        }
      },
    },
    {
      id: 'A13',
      lauf: ({ s, monat, welt, melde, aendere }) => {
        const { neu, ereignisse } = krisenSchritt(s, monat);
        if (!s.krise && neu.stufe === 'GRUEN' && ereignisse.length === 0) return;
        let x: Pick<typeof s, 'verkauf'> | null = null;
        let zwang = false;
        for (const e of ereignisse) {
          if (e.code === 'STUFE_HOEHER' || e.code === 'STUFE_NIEDRIGER') {
            const nach = e.params.nach as KrisenStufe;
            melde(
              nachricht(
                'KRISE_STUFE',
                monat,
                'stufe',
                { monat, von: String(e.params.von), nach, stufeNr: KRISEN_STUFE_NUMMER[nach] },
                e.code === 'STUFE_HOEHER' && krisenStufeIndex(nach) >= krisenStufeIndex('ORANGE'),
              ),
            );
          } else if (e.code === 'LAUFENDE') {
            melde(nachricht('KRISE_ENDE', monat, 'ende', { monat, grund: 'PRIVATINSOLVENZ' }, true));
          } else if (e.code === 'ENTSPANNUNG') {
            melde(nachricht('KRISE_BANK', monat, 'bank', { monat, schritt: 'ENTSPANNUNG' }, false));
          } else {
            const schritt = e.code.replace('BANK_', '');
            melde(
              nachricht(
                'KRISE_BANK',
                monat,
                'bank',
                { monat, schritt },
                schritt === 'KUENDIGUNG' || schritt === 'VERWERTUNG',
              ),
            );
            if (e.code === 'BANK_VERWERTUNG') zwang = true;
          }
        }
        if (zwang && welt && !neu.zwangAusgeloest) {
          // Verwertung: Zwangsversteigerung für jedes Objekt mit laufendem Darlehen (Z16, Vorgang `ZWANG`).
          let y = s;
          for (const oid of Object.keys(s.objekte).sort()) {
            const hatDarlehen = Object.values(s.darlehen).some(
              (d) => d.objektId === oid && d.status === 'AUSGEZAHLT',
            );
            if (!hatDarlehen || aktiverVorgang(y, oid)?.notlage === 'ZWANG') continue;
            const r = notverkaufRezept(
              y,
              welt,
              oid,
              'ZWANG',
              monat,
              strom(s.meta.seed, 'SALE', 'zwang', oid, monat),
            );
            if (r) y = produce(y, r);
          }
          x = { verkauf: y.verkauf };
        }
        aendere((d) => {
          d.krise = zwang ? { ...neu, zwangAusgeloest: true } : neu;
          if (x) d.verkauf = x.verkauf as typeof d.verkauf;
        });
      },
    },
  ],
};
