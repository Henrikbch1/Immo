import {
  bekannteMaengel,
  fenster15Stand,
  type Objekt,
  type ObjektMangel,
  pw,
  type Spielstand,
  sanierungFertig,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { gewerkText, mangelName } from '../../spiel/gewerk.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { FehlerZeile, useBefehlMitFehler } from '../instandhaltung/befehlMitFehler.tsx';
import { RundgangLink } from '../rundgang/BesichtigungsBereich.tsx';

/**
 * Mängel am eigenen Objekt (S-21, ZF): nur was du kennst, mit Kosten, Folge und nächstem Schritt. Auch ohne bekannten Mangel
 * steht der Bereich da und sagt, dass Nichtwissen kein Befund ist; ob es einen verdeckten gibt, verrät er nie (INV-09).
 */
export function Maengel({ stand, objekt }: { stand: Spielstand; objekt: Objekt }) {
  const [meldung, setMeldung] = useState('');
  const { los, fehler } = useBefehlMitFehler(setMeldung);
  const offen = bekannteMaengel(objekt);
  return (
    <section aria-labelledby="maengel-titel">
      <h3 id="maengel-titel" className="mt-0 mb-2 text-lg">
        Mängel
      </h3>
      <p role="status" className="mt-0 mb-2 font-medium empty:hidden">
        {meldung}
      </p>
      <FehlerZeile fehler={fehler} />
      {offen.length === 0 ? (
        <p className="m-0 max-w-prose text-muted">
          Du kennst keinen Mangel an diesem Objekt. Das heißt nicht, dass es keinen gibt.
        </p>
      ) : (
        <ul className="m-0 max-w-prose list-none p-0">
          {offen.map((m) => (
            <li key={m.code} className="border-b border-border-decor py-3 first:pt-0">
              <p className="m-0 flex items-baseline justify-between gap-4">
                <span className="font-medium">{mangelName(m.code, m.bauteil)}</span>
                <span className="tabular shrink-0 font-semibold">{euro(m.kostenCent, true)}</span>
              </p>
              <p className="mt-1 mb-2 text-muted">
                {folge(m, vermietet(stand, objekt.id))}
                {m.code === 'FEUCHTE' && m.fertig === undefined
                  ? ` ${grenzeText(stand, objekt.id, m.kostenCent) ?? ''}`
                  : null}
              </p>
              {m.code === 'FEUCHTE' && m.fertig === undefined ? (
                <button
                  type="button"
                  className={knopfUmriss}
                  onClick={() =>
                    los(
                      { typ: 'mangelBeheben', objektId: objekt.id },
                      `Sanierung beauftragt, fertig im ${monatLang(sanierungFertig(stand.uhr.monat))}.`,
                    )
                  }
                >
                  Für {euro(m.kostenCent, true)} sanieren lassen, fertig im{' '}
                  {monatLang(sanierungFertig(stand.uhr.monat))}
                </button>
              ) : null}
              {m.code === 'GEWERK' ? (
                <Link
                  to="/spiel/$spielId/bestand/$objektId/instandhaltung"
                  params={{ spielId: SPIEL_ID, objektId: objekt.id } as never}
                  className={textLinkZiel}
                >
                  Austausch planen
                </Link>
              ) : null}
              {m.code === 'SONDERUMLAGE' ? (
                <ObjektLink objektId={objekt.id} reiter="kosten" className={textLinkZiel}>
                  Zur Eigentümergemeinschaft
                </ObjektLink>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {Object.hasOwn(stand.wissen, objekt.angebotId) && stand.wissen[objekt.angebotId]?.rundgang ? (
        <p className="mt-2 mb-0">
          <RundgangLink
            id={objekt.angebotId}
            text="Deine Besichtigung vor dem Kauf"
            className={textLinkZiel}
          />
        </p>
      ) : null}
    </section>
  );
}

/** Was die Sanierung von der 15-%-Grenze verbraucht (S-30); `null` außerhalb der ersten drei Jahre und bei geerbten Objekten. */
export function grenzeText(stand: Spielstand, objektId: string, kostenCent: number): string | null {
  const f = fenster15Stand(stand, objektId, stand.uhr.monat);
  if (!f || f.geschlossen) return null;
  const danach = f.verbrauchtCent + kostenCent;
  const grenze = `${euro(danach, true)} von ${euro(f.schwelleCent, true)}`;
  const quote = formatProzentAusBp(pw('tax.fenster15.schwelle'), 0);
  return danach > f.schwelleCent
    ? `Damit gehst du über die Steuergrenze für Arbeiten in den ersten drei Jahren (${quote} der Gebäudekosten): ${grenze}. Alle diese Kosten wirken dann über die Abschreibung statt sofort.`
    : `Die Kosten zählen zur Steuergrenze für Arbeiten in den ersten drei Jahren (${quote} der Gebäudekosten). Danach sind ${grenze} verbraucht.`;
}

function vermietet(stand: Spielstand, objektId: string): boolean {
  return Object.values(stand.einheiten).some((e) => e.objektId === objektId && e.mvId !== undefined);
}

/** Was der Mangel gerade bewirkt. */
export function folge(m: ObjektMangel, istVermietet: boolean): string {
  const minderung = formatProzentAusBp(pw('mangel.feuchte.minderung'), 0);
  switch (m.code) {
    case 'FEUCHTE':
      if (m.fertig !== undefined) return `Die Sanierung läuft und ist im ${monatLang(m.fertig)} fertig.`;
      if (m.status !== 'AKUT')
        return 'Noch sieht man nichts. Zeigt sich die Feuchte, mindert dein Mieter die Miete.';
      return istVermietet
        ? `Dein Mieter mindert die Miete um ${minderung} (geschätzt), bis die Wand trocken ist.`
        : `Ein neuer Mieter würde die Miete um ${minderung} (geschätzt) mindern.`;
    case 'GEWERK': {
      const t = gewerkText(m.bauteil);
      if (m.status !== 'AKUT') return t.haelt;
      if (m.bauteil !== 'ELEKTRIK' && m.bauteil !== 'FENSTER') return t.akut;
      const satz = formatProzentAusBp(pw(`mangel.gewerk.minderung.${m.bauteil}`), 0);
      return `${t.akut} Die Miete ist um ${satz} (geschätzt) gemindert, bis du das Bauteil erneuern lässt.`;
    }
    case 'SONDERUMLAGE':
      return 'So viel wird dein Anteil etwa kosten, wenn die Gemeinschaft die Erneuerung beschließt.';
    case 'BAULAST':
      return 'Du musst nichts tun. Beim Verkauf ziehen Käufer den Betrag ab.';
    case 'MIETRUECKSTAND':
      return 'Dein Mieter zahlte schon beim Verkäufer schleppend.';
  }
}
