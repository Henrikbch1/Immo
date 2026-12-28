import {
  anwenden,
  type BefehlDaten,
  befehl,
  cents,
  neuesSpiel,
  type Spielstand,
  weiter,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { kriterienText } from '../../spiel/suchText.ts';
import { NACHRICHT_TEXTE, weiterMeldungText } from '../../spiel/texte.ts';
import { WELT } from '../finanzierung/testHilfe.ts';
import { marktListe } from '../markt/ansicht.ts';
import { marktSucheAus } from '../markt/suche.ts';
import { alleZeilen } from '../markt/zeilen.ts';
import { auftragZeilen, auftragZu, kriterienAusSuche, sucheAusKriterien } from './ansicht.ts';

const S = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
const R = WELT.regionen[0] as (typeof WELT.regionen)[number];
const tue = (s: Spielstand, d: BefehlDaten) => anwenden(s, befehl(s, d), WELT);

describe('Suchaufträge (S-12)', () => {
  it('Filter und Auftrag: hin und zurück bleibt die Suche dieselbe, der Rest wird genannt', () => {
    const suche = marktSucheAus({ region: R.id, art: 'ETW', preisMax: 180_000, renditeMin: 400 });
    const { kriterien, ohne } = kriterienAusSuche({ ...suche, plattform: 'KLINGELSCHILD', lange: true });
    expect(kriterien).toEqual({ regionId: R.id, art: 'ETW', bisPreisCent: 18_000_000, abRenditeBp: 400 });
    expect(ohne).toEqual(['Plattform', 'Dauer am Markt']);
    expect(marktSucheAus(sucheAusKriterien(kriterien) as Record<string, unknown>)).toEqual(suche);
    expect(kriterienAusSuche({ region: 'land-BY' }).kriterien).toEqual({ land: 'BY' });
    expect(kriterienAusSuche({ region: 'alle' }).kriterien).toEqual({});
  });

  it('die Zahl der Treffer ist die der Marktliste', () => {
    const suche = marktSucheAus({ region: R.id, preisMax: 200_000, renditeMin: 400 });
    const s = tue(S, { typ: 'suchauftragAnlegen', kriterien: kriterienAusSuche(suche).kriterien });
    const z = auftragZeilen(s, WELT);
    expect(z[0]?.treffer).toBe(marktListe(alleZeilen(S, WELT), suche).length);
    expect(z[0]?.treffer).toBeGreaterThan(0);
    expect(auftragZu(s, kriterienAusSuche(suche).kriterien)?.id).toBe(z[0]?.id);
  });

  it('Text der Kriterien', () => {
    const nb = '\u00a0';
    expect(
      kriterienText(
        { regionId: R.id, art: 'ETW', bisPreisCent: cents(18_000_000), abRenditeBp: 400 },
        'Hannover',
      ),
    ).toBe(`Eigentumswohnungen in Hannover bis 180.000${nb}€ ab 4${nb}% Bruttorendite`);
    expect(kriterienText({ land: 'BY' }, undefined)).toBe('Wohnungen und Häuser in Bayern');
    expect(kriterienText({ art: 'MFH' }, undefined)).toBe('Mehrfamilienhäuser in ganz Deutschland');
  });

  it('Nachricht nennt Suche und Zahl, ohne Gedankenstriche', () => {
    let s = tue(S, { typ: 'suchauftragAnlegen', kriterien: { regionId: R.id } });
    for (let i = 0; i < 3; i++) s = weiter(s, { typ: 'MONAT' }, WELT).stand;
    const n = Object.values(s.posteingang).find((x) => x.code === 'SUCHAUFTRAG_TREFFER');
    if (!n) throw new Error('kein Treffer in drei Monaten');
    const t = NACHRICHT_TEXTE.SUCHAUFTRAG_TREFFER;
    const alles = [t.titel(n), ...t.text(n, s)].join(' ');
    expect(alles).toContain(`Du suchst Wohnungen und Häuser in ${R.name}.`);
    expect(alles).not.toMatch(/[–—]| · |undefined/);
    const einzeln = t.text({ ...n, params: { ...n.params, neu: 0, gesenkt: 1 } }, s)[1];
    expect(einzeln).toMatch(/^Ein Angebot passt erst seit einer Preissenkung\./);
  });

  it('„Weiter“ sagt, warum es angehalten hat', () => {
    const m = { modus: 'BIS_EREIGNIS', simulierteMonate: 2, stoppGrund: 'SUCHTREFFER', monat: S.uhr.monat };
    expect(weiterMeldungText(m as never).text).toContain('weil dein Suchauftrag Treffer hat');
  });
});
