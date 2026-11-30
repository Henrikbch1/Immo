import type { Datenpaket } from '@immo/data';
import { formatProzentAusBp } from '@immo/ui';
import {
  formatDatum,
  qualitaetAnsicht,
  quellenZeilen,
  regelZeilen,
  reihenZeilen,
} from '../daten/aufbereitung.ts';

const th = 'border-b border-border-decor px-3 py-2 text-left font-semibold';
const td = 'border-b border-border-decor px-3 py-2 align-top';
const tabelle = 'w-full border-collapse text-sm';

/** Darstellung eines bereits validierten Datenpakets (05 §4, 11 Z3). */
export function DatenAnsicht({ paket }: { paket: Datenpaket }) {
  const q = qualitaetAnsicht(paket);
  const regeln = regelZeilen(paket);
  const quellen = quellenZeilen(paket);
  const reihen = reihenZeilen(paket);

  return (
    <div className="space-y-8">
      <p className="m-0 text-muted">
        Datenpaket {paket.version}, Vault-Stand {paket.manifest.vault_stand}, exportiert am{' '}
        {formatDatum(paket.manifest.export_datum)}. Rechtsstand der Regeln:{' '}
        {formatDatum(paket.manifest.stichtag_regeln)}.
      </p>

      <section aria-labelledby="qualitaet">
        <h2 id="qualitaet" className="mt-0 text-lg font-semibold">
          Qualität der Daten
        </h2>
        <p>{q.text}</p>
        <table className={tabelle}>
          <caption className="sr-only">Parameter nach Belegstatus</caption>
          <thead>
            <tr>
              <th scope="col" className={th}>
                Art
              </th>
              <th scope="col" className={th}>
                Anzahl
              </th>
              <th scope="col" className={th}>
                Anteil
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className={`${td} font-normal`}>
                belegt
              </th>
              <td className={td}>{q.belegt}</td>
              <td className={td}>{formatProzentAusBp(q.anteilGemessenBp, 1)}</td>
            </tr>
            <tr>
              <th scope="row" className={`${td} font-normal`}>
                abgeleitet
              </th>
              <td className={td}>{q.abgeleitet}</td>
              <td className={td}>{formatProzentAusBp(q.anteilAbgeleitetBp, 1)}</td>
            </tr>
            <tr>
              <th scope="row" className={`${td} font-normal`}>
                geschätzt
              </th>
              <td className={td}>{q.geschaetzt}</td>
              <td className={td}>{formatProzentAusBp(q.anteilGeschaetztBp, 1)}</td>
            </tr>
            <tr>
              <th scope="row" className={`${td} font-normal`}>
                Spielwert
              </th>
              <td className={td}>{q.design}</td>
              <td className={td}>{formatProzentAusBp(q.anteilDesignBp, 1)}</td>
            </tr>
          </tbody>
        </table>
        <p className="text-muted">
          Regionalkennzahlen: {q.kennzahlenGemessen} gemessen, {q.kennzahlenAbgeleitet} abgeleitet, insgesamt{' '}
          {q.kennzahlenGesamt}.
        </p>
      </section>

      <section aria-labelledby="regeln">
        <h2 id="regeln" className="mt-0 text-lg font-semibold">
          Regeln mit Gültigkeit
        </h2>
        <div className="overflow-x-auto">
          <table className={tabelle}>
            <caption className="sr-only">
              Regeln mit Wert, Geltungsbereich und Gültigkeit, Stichtag{' '}
              {formatDatum(paket.manifest.stichtag_regeln)}
            </caption>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  Regel
                </th>
                <th scope="col" className={th}>
                  Geltung
                </th>
                <th scope="col" className={th}>
                  Wert
                </th>
                <th scope="col" className={th}>
                  Gültig ab
                </th>
                <th scope="col" className={th}>
                  Gültig bis
                </th>
                <th scope="col" className={th}>
                  Am Stichtag
                </th>
                <th scope="col" className={th}>
                  Quelle
                </th>
              </tr>
            </thead>
            <tbody>
              {regeln.map((r) => (
                <tr key={r.id}>
                  <th scope="row" className={`${td} text-left font-normal`}>
                    {r.thema}
                    {r.geschaetzt ? ', geschätzt' : ''}
                  </th>
                  <td className={td}>{r.geltung}</td>
                  <td className={td}>{r.wert}</td>
                  <td className={td}>{r.gueltigAb}</td>
                  <td className={td}>{r.gueltigBis}</td>
                  <td className={td}>{r.stichtagStatus}</td>
                  <td className={td}>{r.quelle}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {regeln.length === 0 ? <p className="text-muted">Dieses Datenpaket enthält keine Regeln.</p> : null}
      </section>

      <section aria-labelledby="quellen-lizenzen">
        <h2 id="quellen-lizenzen" className="mt-0 text-lg font-semibold">
          Quellen und Lizenzen
        </h2>
        <div className="overflow-x-auto">
          <table className={tabelle}>
            <caption className="sr-only">Datenquellen mit Herausgeber, Stand und Lizenz</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  Datensatz
                </th>
                <th scope="col" className={th}>
                  Herausgeber
                </th>
                <th scope="col" className={th}>
                  Stand
                </th>
                <th scope="col" className={th}>
                  Lizenz
                </th>
                <th scope="col" className={th}>
                  Hinweis
                </th>
              </tr>
            </thead>
            <tbody>
              {quellen.map((x) => (
                <tr key={x.id}>
                  <th scope="row" className={`${td} text-left font-normal`}>
                    {x.url ? (
                      <a href={x.url} className="text-primary underline" rel="noreferrer">
                        {x.titel}
                      </a>
                    ) : (
                      x.titel
                    )}
                  </th>
                  <td className={td}>{x.herausgeber}</td>
                  <td className={td}>{x.stand}</td>
                  <td className={td}>{x.lizenz}</td>
                  <td className={td}>{x.hinweis}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {paket.manifest.lizenzhinweise.length > 0 ? (
          <ul className="text-sm text-muted">
            {paket.manifest.lizenzhinweise.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        ) : null}
      </section>

      <section aria-labelledby="zeitreihen">
        <h2 id="zeitreihen" className="mt-0 text-lg font-semibold">
          Zeitreihen
        </h2>
        {reihen.length === 0 ? (
          <p className="text-muted">Dieses Datenpaket enthält noch keine Zeitreihen.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className={tabelle}>
              <caption className="sr-only">Zeitreihen mit letztem Wert, Quelle und Stand</caption>
              <thead>
                <tr>
                  <th scope="col" className={th}>
                    Reihe
                  </th>
                  <th scope="col" className={th}>
                    Takt
                  </th>
                  <th scope="col" className={th}>
                    Zeitraum
                  </th>
                  <th scope="col" className={th}>
                    Letzter Wert
                  </th>
                  <th scope="col" className={th}>
                    Quelle
                  </th>
                  <th scope="col" className={th}>
                    Stand
                  </th>
                </tr>
              </thead>
              <tbody>
                {reihen.map((r) => (
                  <tr key={r.id}>
                    <th scope="row" className={`${td} text-left font-normal`}>
                      {r.id}
                    </th>
                    <td className={td}>{r.frequenz}</td>
                    <td className={td}>
                      {r.zeitraum} ({r.anzahl} Werte)
                    </td>
                    <td className={td}>{r.letzterWert}</td>
                    <td className={td}>{r.quelle}</td>
                    <td className={td}>{r.stand}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
