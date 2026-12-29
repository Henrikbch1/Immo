import { hebesatzBandbreiten, MARKTREIHEN, regionaleQuellen } from '@immo/data';
import { DESTATIS_FUER, DESTATIS_LIZENZ, DESTATIS_VERMERK, VG250_DATENSATZ } from '@immo/geo';
import { abdeckung, jahrVon, monatVon } from '@immo/sim-core';
import { formatMonat, formatProzentAusBp, formatZahl } from '@immo/ui';
import type { ReactNode } from 'react';
import { formatDatum } from '../daten/aufbereitung.ts';
import { BkgVermerk } from '../komponenten/BkgVermerk.tsx';

const LAND_NAME: Readonly<Record<string, string>> = {
  nds: 'Niedersachsen',
  nrw: 'Nordrhein-Westfalen',
  hb: 'Bremen',
};

const link = 'text-primary underline break-words';

function Zeile({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <>
      <dt className="min-w-0 font-medium text-muted wrap-break-word">{titel}</dt>
      <dd className="m-0 min-w-0 wrap-break-word">{children}</dd>
    </>
  );
}

/** S-41 Datenquellen & Lizenzen (Z4): Hinweis, Datenstand, alle Datensätze mit Pflichtvermerken. */
export function Quellen() {
  const rechtsquellen = regionaleQuellen.filter((q) => q.stufe < 5);
  const eigene = regionaleQuellen.filter((q) => q.stufe === 5);

  return (
    <div className="max-w-3xl min-w-0">
      <h1 className="mt-0 text-3xl font-semibold">Datenquellen &amp; Lizenzen</h1>

      <section aria-labelledby="hinweis" className="rounded-blatt border border-border-decor bg-surface p-6">
        <h2 id="hinweis" className="mt-0 text-lg font-semibold">
          Wichtiger Hinweis
        </h2>
        <p className="mb-0">
          Dieses Spiel ist ein Trainingswerkzeug. Es vereinfacht Steuern und Recht bewusst und verwendet teils
          veraltete oder ungeprüfte Werte. Es ersetzt keine Steuer- oder Rechtsberatung. Triff reale
          Entscheidungen nur nach fachlicher Prüfung.
        </p>
      </section>

      <h2 className="text-lg font-semibold">Datenstand</h2>
      <ul className="pl-5">
        <li>Rechtsstand der Spieldaten: 30.09.2026.</li>
        <li>Landesregeln zum Mietrecht: geprüft am 27.11.2026.</li>
        <li>Gebiete, Einwohner und Flächen: Stand {VG250_DATENSATZ.stand}.</li>
      </ul>

      <h2 className="text-lg font-semibold">Woher die Zahlen kommen</h2>
      <p className="max-w-prose">
        Gesetzliche Werte stammen aus der Wissensbasis, mit Quelle und Stand. Ergebnisse werden daraus
        berechnet. Wo ein Wert noch nicht belegt ist, steht „geschätzt“ daneben. Quelle und Stand zeigt die
        Erklärung zu jeder Zahl.
      </p>

      <h2 className="text-xl font-semibold">Datensätze</h2>

      <section aria-labelledby="q-bkg" className="mt-4 rounded-blatt border border-border-decor p-4">
        <h3 id="q-bkg" className="mt-0 text-lg font-semibold">
          Verwaltungsgebiete und Karte
        </h3>
        <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 mittel:grid-cols-[10rem_1fr]">
          <Zeile titel="Herausgeber">Bundesamt für Kartographie und Geodäsie (BKG)</Zeile>
          <Zeile titel="Datensatz">{VG250_DATENSATZ.name}</Zeile>
          <Zeile titel="URI">
            <a href={VG250_DATENSATZ.uri} className={link} rel="noopener" target="_blank">
              {VG250_DATENSATZ.uri}
            </a>
          </Zeile>
          <Zeile titel="Stand">{VG250_DATENSATZ.stand}</Zeile>
          <Zeile titel="Datenbezug">{VG250_DATENSATZ.datenbezug}</Zeile>
          <Zeile titel="Lizenz">
            Datenlizenz Deutschland, Namensnennung, Version 2.0 (
            <a href={DESTATIS_LIZENZ.url} className={link} rel="noopener" target="_blank">
              {DESTATIS_LIZENZ.text}
            </a>
            )
          </Zeile>
          <Zeile titel="Quellenvermerk">
            <BkgVermerk />
          </Zeile>
        </dl>
      </section>

      <section aria-labelledby="q-destatis" className="mt-4 rounded-blatt border border-border-decor p-4">
        <h3 id="q-destatis" className="mt-0 text-lg font-semibold">
          Einwohner, Flächen und Gebietsschlüssel
        </h3>
        <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 mittel:grid-cols-[10rem_1fr]">
          <Zeile titel="Quellenvermerk">{DESTATIS_VERMERK}</Zeile>
          <Zeile titel="Verwendet für">{DESTATIS_FUER.join(', ')}</Zeile>
          <Zeile titel="Lizenz">
            <a
              href={DESTATIS_LIZENZ.url}
              className={`${link} inline-flex min-h-6 items-center`}
              rel="noopener"
              target="_blank"
            >
              {DESTATIS_LIZENZ.text}
            </a>
          </Zeile>
          <Zeile titel="Bezug">über den BKG-Datensatz {VG250_DATENSATZ.name}</Zeile>
        </dl>
      </section>

      <section aria-labelledby="q-recht" className="mt-4 rounded-blatt border border-border-decor p-4">
        <h3 id="q-recht" className="mt-0 text-lg font-semibold">
          Rechtsquellen zum Mietrecht
        </h3>
        <p className="mt-0 text-sm text-muted">
          Verordnungen und Gesetze sind amtliche Werke. Sie gelten nur, wie sie im Gesetzblatt stehen.
        </p>
        <ul className="m-0 list-none space-y-3 p-0">
          {rechtsquellen.map((q) => (
            <li key={q.quelle_id} className="border-t border-border-decor pt-3 first:border-t-0 first:pt-0">
              <p className="m-0 font-medium">
                {q.url ? (
                  <a href={q.url} className={link} rel="noopener" target="_blank">
                    {q.titel}
                  </a>
                ) : (
                  q.titel
                )}
              </p>
              <p className="m-0 text-sm text-muted">
                {q.herausgeber}
                {q.veroeffentlicht ? `, veröffentlicht ${formatDatum(q.veroeffentlicht)}` : ''}, abgerufen{' '}
                {formatDatum(q.abgerufen_am)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="q-reihen" className="mt-4 rounded-blatt border border-border-decor p-4">
        <h3 id="q-reihen" className="mt-0 text-lg font-semibold">
          Marktreihen der historischen Szenarien
        </h3>
        <p className="mt-0 text-sm text-muted">
          Monats- und Quartalswerte, abgerufen über die Zeitreihen-Schnittstelle der Deutschen Bundesbank.
        </p>
        <ul className="m-0 list-none space-y-3 p-0">
          {Object.values(MARKTREIHEN).map((r) => (
            <li key={r.id} className="border-t border-border-decor pt-3 first:border-t-0 first:pt-0">
              <p className="m-0 font-medium">
                <a href={r.quelle.url} className={link} rel="noopener" target="_blank">
                  {r.titel}
                </a>
              </p>
              <p className="m-0 text-sm text-muted">
                {r.quelle.herausgeber}, Reihe {r.quelle.reihe}, {r.punkte[0]?.[0]} bis {r.punkte.at(-1)?.[0]},
                Stand {formatDatum(r.quelle.stand)}, abgerufen {formatDatum(r.quelle.abgerufen_am)}. Lizenz:{' '}
                {r.quelle.lizenz}
              </p>
              {r.hinweis ? <p className="m-0 text-sm text-muted">{r.hinweis}</p> : null}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="q-jahrgang" className="mt-4 rounded-blatt border border-border-decor p-4">
        <h3 id="q-jahrgang" className="mt-0 text-lg font-semibold">
          Rechtsstände nach Jahrgang
        </h3>
        <p className="mt-0 text-sm text-muted">
          Ab wann das Spiel die damals geltenden Regeln kennt. Davor startet ein Szenario nur mit einem
          erklärten Ersatz.
        </p>
        <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 mittel:grid-cols-[10rem_minmax(0,1fr)] mittel:gap-y-2">
          {abdeckung().map((b) => (
            <Zeile key={b.bereich} titel={`ab ${formatMonat(jahrVon(b.ab), monatVon(b.ab))}`}>
              {b.text}
              {b.status === 'GESCHÄTZT' ? ', geschätzt' : ''}. Quelle: {b.quelle}
            </Zeile>
          ))}
        </dl>
      </section>

      <section aria-labelledby="q-schaetzung" className="mt-4 rounded-blatt border border-border-decor p-4">
        <h3 id="q-schaetzung" className="mt-0 text-lg font-semibold">
          Schätzungen
        </h3>
        <p className="mt-0">
          Diese Werte stammen aus eigener Recherche des Projekts und sind noch nicht an Satzungen oder
          amtlichen Statistiken geprüft. In der Oberfläche steht bei ihnen „geschätzt“.
        </p>
        <ul className="pl-5">
          {hebesatzBandbreiten.map((p) => {
            const kurz = p.id.split('-').at(-1) ?? '';
            return (
              <li key={p.id}>
                Hebesatz Grundsteuer B {LAND_NAME[kurz] ?? kurz}:{' '}
                {p.spanne
                  ? `${formatZahl(p.spanne.min / 100)} bis ${formatProzentAusBp(p.spanne.max, 0)}`
                  : formatProzentAusBp(p.wert, 0)}
                , <span className="text-muted italic">geschätzt</span>
                {p.stand ? `, Stand ${formatDatum(p.stand)}` : ''}
              </li>
            );
          })}
          <li>
            Kaufpreise und Mieten der Referenzregionen, soweit vorhanden aus Plan und Recherche,{' '}
            <span className="text-muted italic">geschätzt</span> oder als Bericht ohne amtliche Prüfung.
          </li>
        </ul>
        <p className="mb-0 text-sm text-muted">Grundlage: {eigene.map((q) => q.titel).join('; ')}.</p>
      </section>

      <h2 className="text-lg font-semibold">Vereinfachungen</h2>
      <ul className="pl-5">
        <li>Straßen, Plattformen, Banken, Betriebe und Personen sind erfunden.</li>
        <li>Die Karte ist vereinfacht und zeigt nur Länder und Kreise.</li>
        <li>Gemeinden und Gemeindeverbände gibt es nur als Liste, nicht auf der Karte.</li>
        <li>
          Landesregeln zum Mietrecht sind für alle 16 Länder erfasst, überwiegend aus Sekundärquellen. Wo eine
          Landesverordnung noch nicht geprüft ist, steht der Bundeswert, als geschätzt gekennzeichnet.
        </li>
        <li>
          Hebesätze sind als Landesdurchschnitt erfasst (Grundsteuer B Stand 2021, geschätzt). Der Satz der
          einzelnen Gemeinde fehlt noch.
        </li>
      </ul>

      <h2 className="text-lg font-semibold">Datenschutz</h2>
      <p>Spielstände bleiben lokal auf deinem Gerät, es gibt keine Telemetrie.</p>
    </div>
  );
}
