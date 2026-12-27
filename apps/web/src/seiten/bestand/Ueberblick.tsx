import {
  ausweisVomObjekt,
  monatsbericht,
  type ObjektDetail,
  offeneEntscheidungen,
  type Spielstand,
} from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { Wasserfall } from '../../komponenten/diagramme/Wasserfall.tsx';
import { AusweisBereich } from '../../komponenten/energie/AusweisBereich.tsx';
import { textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { NachrichtLink } from '../../komponenten/NachrichtLink.tsx';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { euro, euroMitVorzeichen, monatLang, NACHRICHT_TEXTE } from '../../spiel/texte.ts';
import { terminText } from '../monatsbericht/ansicht.ts';
import { BroschuereLink } from '../verkauf/BroschuereLink.tsx';
import { Maengel } from './Maengel.tsx';

/** Überblick (S-21): Cashflow-Wasserfall des Objekts, offene Entscheidungen, Demnächst, Erwartet gegen Ist. */
export function Ueberblick({ stand, d }: { stand: Spielstand; d: ObjektDetail }) {
  const c = d.cashflowIst;
  const zeilen = [
    { schluessel: 'mieten', label: 'Mieten', art: 'delta' as const, wertCent: c.mietenCent },
    {
      schluessel: 'hausgeld',
      label: d.art === 'MFH' ? 'Betriebskosten des Hauses' : 'Hausgeld',
      art: 'delta' as const,
      wertCent: c.hausgeldCent,
    },
    { schluessel: 'zinsen', label: 'Zinsen', art: 'delta' as const, wertCent: c.zinsenCent },
    { schluessel: 'tilgung', label: 'Tilgung', art: 'delta' as const, wertCent: c.tilgungCent },
    { schluessel: 'ergebnis', label: 'Cashflow', art: 'summe' as const, wertCent: c.nachFinanzierungCent },
  ].filter((z) => z.art === 'summe' || z.wertCent !== 0);
  const objekt = stand.objekte[d.objektId];
  const ids = new Set([objekt?.dealId, ...d.einheiten.map((e) => e.id)]);
  const demnaechst = monatsbericht(stand, stand.uhr.monat).demnaechst.filter((t) => ids.has(t.id));
  const offen = offeneEntscheidungen(stand);
  const ausweis = ausweisVomObjekt(stand, d.objektId);
  const rev = stand.review[d.objektId];
  const beschreibung = `Cashflow nach Finanzierung im ${monatLang(c.monat)}: ${euroMitVorzeichen(c.nachFinanzierungCent, true)}.`;

  return (
    <div className="grid gap-8">
      <section aria-labelledby="cf-titel">
        <h3 id="cf-titel" className="mt-0 mb-1 text-lg">
          {c.offen ? 'Cashflow' : `Cashflow im ${monatLang(c.monat)}`}
        </h3>
        <p className="mt-0 mb-3 max-w-prose text-muted">
          {c.offen
            ? `Der erste Monat mit diesem Objekt läuft noch. Nach „Weiter“ stehen hier Mieten, ${d.art === 'MFH' ? 'Betriebskosten' : 'Hausgeld'}, Zinsen und Tilgung aus deinen Buchungen.`
            : `Ist aus deinen Buchungen: Mieten, ${d.art === 'MFH' ? 'Betriebskosten' : 'Hausgeld'}, Zinsen und Tilgung dieses Objekts. ${beschreibung}`}
        </p>
        {c.offen ? null : zeilen.length > 1 ? (
          <Wasserfall zeilen={zeilen} beschreibung={beschreibung} />
        ) : (
          <p className="m-0 text-muted">Für diesen Monat gibt es noch keine Buchungen zu diesem Objekt.</p>
        )}
      </section>
      <section aria-labelledby="entsch-titel">
        <h3 id="entsch-titel" className="mt-0 mb-2 text-lg">
          Offene Entscheidungen
        </h3>
        {offen.length === 0 ? (
          <p className="m-0 text-muted">Nichts wartet auf deine Entscheidung.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {offen.map((n) => (
              <li key={n.id} className="border-b border-border-decor py-1.5">
                <NachrichtLink nachrichtId={n.id} className={textLink}>
                  {NACHRICHT_TEXTE[n.code].titel(n)}
                </NachrichtLink>
              </li>
            ))}
          </ul>
        )}
      </section>
      {objekt?.maengel ? <Maengel stand={stand} objekt={objekt} /> : null}
      {ausweis ? (
        <AusweisBereich
          a={ausweis}
          flaecheM2x100={d.einheiten.reduce((n, e) => n + e.flaecheM2x100, 0)}
          titelEbene="h3"
        />
      ) : null}
      <section aria-labelledby="dn-titel">
        <h3 id="dn-titel" className="mt-0 mb-2 text-lg">
          Demnächst
        </h3>
        {demnaechst.length === 0 ? (
          <p className="m-0 text-muted">In den nächsten drei Monaten steht für dieses Objekt nichts an.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {demnaechst.map((t) => (
              <li key={`${t.code}-${t.id}`} className="border-b border-border-decor py-1.5">
                {terminText(t)}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="ev-titel">
        <h3 id="ev-titel" className="mt-0 mb-2 text-lg">
          {d.erbe ? 'Herkunft' : 'Erwartet gegen Ist'}
        </h3>
        <p className="m-0 max-w-prose text-muted">
          {d.erbe
            ? `Geerbt mit einem Wert von rund ${euro(d.erbe.wertCent, true)}. Der Erblasser hat im ${monatLang(d.erbe.anschaffung)} für ${euro(d.kaufpreisCent, true)} gekauft (geschätzt); dieser Preis zählt für die Abschreibung. `
            : `Gekauft hast du für ${euro(d.kaufpreisCent, true)}. `}
          {rev?.gesehen
            ? 'Den Rückblick hast du abgeschlossen. '
            : rev && stand.uhr.monat >= rev.faellig
              ? 'Der Rückblick auf deine Erwartung ist fällig. '
              : rev
                ? `Der volle Rückblick ist ab ${monatLang(rev.faellig)} fällig. `
                : ''}
          {rev ? (
            <ObjektLink objektId={d.objektId} review className={textLink}>
              Erwartet gegen Ist ansehen
            </ObjektLink>
          ) : null}
        </p>
      </section>
      <section aria-labelledby="vk-titel">
        <h3 id="vk-titel" className="mt-0 mb-2 text-lg">
          Verkaufen
        </h3>
        <p className="m-0 max-w-prose text-muted">
          Bevor du etwas tust, siehst du, was dir nach Makler, Restschuld und Steuer bleibt.{' '}
          <Link
            to="/spiel/$spielId/bestand/$objektId/verkauf"
            params={{ spielId: SPIEL_ID, objektId: d.objektId } as never}
            className={textLinkZiel}
          >
            Verkauf vorbereiten
          </Link>
        </p>
        <p className="mt-1 mb-0">
          <BroschuereLink objektId={d.objektId} />
        </p>
      </section>
    </div>
  );
}
