import { lektionPerId } from '@immo/content';
import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { schluesselZuBegriff } from '../../texte/begriffe.ts';
import { BEISPIEL_EINGABE, kalkulatorAnsicht } from '../kalkulator/ansicht.ts';
import { detailAnsicht, standText, vaultName } from './ansicht.ts';

/**
 * S-34 Glossar-Eintrag (Z20 T2) als Karteikarte: Kurzdefinition, Formel mit Beispiel, Rechtsgrundlage, Stand, Quelle,
 * verwandte Begriffe und Lektion. „In Erklär-Karte öffnen“ zeigt die Rechnung am Beispielobjekt des Kalkulators.
 */
export function BegriffDetail({ id }: { id: string }) {
  const d = useMemo(() => detailAnsicht(id), [id]);
  useSeitentitel(d ? `${d.begriff.wort}, Glossar` : 'Glossar');
  const [offen, setOffen] = useState<string | null>(null);
  const schluessel = d ? schluesselZuBegriff(d.begriff.id) : undefined;
  const kennzahlen = useMemo(
    () => (schluessel ? (kalkulatorAnsicht(BEISPIEL_EINGABE).ergebnis?.r.kennzahlen ?? {}) : {}),
    [schluessel],
  );
  if (!d) {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Diesen Begriff gibt es nicht</h1>
        <p>
          Im Glossar steht kein Eintrag unter dieser Adresse.{' '}
          <Link to="/glossar" className={textLinkZiel}>
            Zum Glossar
          </Link>
        </p>
      </div>
    );
  }
  const b = d.begriff;
  const lektion = b.lektion ? lektionPerId(b.lektion) : undefined;
  return (
    <article className="max-w-3xl" aria-labelledby="begriff-titel">
      <nav aria-label="Brotkrume" className="mb-2 text-sm">
        <Link to="/glossar" className={textLinkZiel}>
          Glossar
        </Link>
      </nav>
      <div className="border-l-4 border-l-primary pl-4">
        <h1 id="begriff-titel" className="m-0 text-3xl">
          {b.wort}
        </h1>
        <p className="mt-2 mb-0 max-w-prose text-lg">{b.kurz}</p>
      </div>

      {b.formel ? (
        <section aria-labelledby="begriff-formel" className="mt-6">
          <h2 id="begriff-formel" className="m-0 text-xl">
            So wird gerechnet
          </h2>
          <p className="tabular mt-2 mb-0 font-display text-xl">{b.formel.text}</p>
          <p className="mt-1 mb-0 text-muted">Beispiel: {b.formel.beispiel}</p>
        </section>
      ) : null}

      <dl className="mt-6 grid max-w-prose grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-4 gap-y-2 border-t border-border-decor pt-4">
        {b.synonyme.length > 0 ? (
          <>
            <dt className="text-muted">Auch genannt</dt>
            <dd className="m-0">{b.synonyme.join(', ')}</dd>
          </>
        ) : null}
        {b.rechtsgrundlage ? (
          <>
            <dt className="text-muted">Rechtsgrundlage</dt>
            <dd className="m-0">{b.rechtsgrundlage}</dd>
          </>
        ) : null}
        <dt className="text-muted">Stand</dt>
        <dd className="m-0">
          {b.quelleUndatiert ? `Vault-Eintrag ${standText(b.stand)}, Quelle undatiert` : standText(b.stand)}
          {b.status === 'GESCHÄTZT' ? ', geschätzt' : ''}
        </dd>
        <dt className="text-muted">Quelle</dt>
        <dd className="m-0">
          {b.vault.length > 0 ? (
            <p className="m-0">IC-Wissensvault: {b.vault.map(vaultName).join(', ')}</p>
          ) : null}
          {b.web?.map((w) => (
            <p key={w.url} className="m-0">
              <a href={w.url} target="_blank" rel="noreferrer" className={textLinkZiel}>
                {w.titel}
              </a>
              {w.auszug ? ', nur im Auszug gelesen' : ''}
            </p>
          ))}
          {b.vault.length === 0 && !b.web?.length ? <p className="m-0">Faustregel, ohne Beleg</p> : null}
        </dd>
      </dl>
      <p className="mt-2 max-w-prose text-sm text-muted">
        Das Glossar erklärt Begriffe für das Spiel. Es ersetzt keine Steuer- oder Rechtsberatung.
      </p>

      <div className="mt-4 flex flex-wrap gap-3">
        {lektion ? (
          <Link to="/lektion/$id" params={{ id: lektion.id }} className={knopfUmriss}>
            Lektion: {lektion.titel}
          </Link>
        ) : null}
        {schluessel && kennzahlen[schluessel] ? (
          <button type="button" className={knopfUmriss} onClick={() => setOffen(schluessel)}>
            In Erklär-Karte öffnen
          </button>
        ) : null}
      </div>

      {d.verwandt.length + d.rueckverweise.length > 0 ? (
        <section aria-labelledby="begriff-verwandt" className="mt-8">
          <h2 id="begriff-verwandt" className="m-0 text-xl">
            Verwandte Begriffe
          </h2>
          <ul className="mt-2 mb-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
            {[...d.verwandt, ...d.rueckverweise].map((v) => (
              <li key={v.id}>
                <Begriff id={v.id} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {schluessel ? (
        <ErklaerKarte kennzahlen={kennzahlen} start={offen} onClose={() => setOffen(null)} />
      ) : null}
    </article>
  );
}
