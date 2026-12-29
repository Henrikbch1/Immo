import { ausweisVomObjekt } from '@immo/sim-core';
import { Link, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { pflichtangaben } from '../../komponenten/energie/texte.ts';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { objektName } from '../../spiel/namen.ts';
import { euro, flaeche, monatKurz } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { LektionLink } from '../uebung/UebungsRahmen.tsx';
import { vermietungAnsicht } from './ansicht.ts';
import { BewerberListe } from './BewerberListe.tsx';
import { Inserat } from './Inserat.tsx';
import { DeinZuhause, SelbstEinziehen } from './SelbstEinziehen.tsx';
import { EINHEIT_STATUS_TEXT, mietartText } from './texte.ts';
import { einzugMoeglich } from './wohnen.ts';

/** S-23 Vermietung: Inserat festlegen, Bewerber vergleichen und prüfen, Mietvertrag schließen. */
export function Vermietung() {
  const { einheitId } = useParams({ strict: false }) as { einheitId: string };
  const { stand, ladezustand } = useSpiel();
  const [meldung, setMeldung] = useState('');
  const [aendern, setAendern] = useState(false);
  const a = stand ? vermietungAnsicht(stand, weltDerApp(), einheitId) : null;

  if (!stand || !a) {
    return (
      <div className="max-w-5xl">
        <h1 className="mt-0 text-3xl">Vermietung</h1>
        {ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <div className="mt-3 rounded-blatt border border-dashed border-border-control p-6">
            <p className="m-0 text-lg font-medium">Diese Einheit gibt es nicht</p>
            <p className="mt-1 text-muted">Prüfe den Link oder öffne deinen Bestand.</p>
            <Link to="/spiel/$spielId/bestand" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
              Zum Bestand
            </Link>
          </div>
        )}
      </div>
    );
  }

  const e = a.einheit;
  const ausweis = ausweisVomObjekt(stand, e.objektId);
  const inseriert = e.status === 'INSERIERT' || e.status === 'AUSWAHL';
  return (
    <div className="max-w-5xl">
      <p className="mt-0 mb-1 text-sm">
        <ObjektLink objektId={e.objektId} className={textLinkZiel}>
          {objektName(stand, e.objektId)}
        </ObjektLink>
      </p>
      <h1 className="mt-0 mb-1 text-3xl">
        {e.status === 'SELBST'
          ? `Dein Zuhause mit ${flaeche(e.flaecheM2x100)}`
          : `Wohnung mit ${flaeche(e.flaecheM2x100)} vermieten`}
      </h1>
      <p className="mt-0 mb-2 text-lg">
        Status: {EINHEIT_STATUS_TEXT[e.status]}.
        {e.inserat
          ? ` Inseriert für ${euro(e.inserat.kaltmieteCent, true)} kalt seit ${monatKurz(e.inserat.ab)}.${e.inserat.mietart ? ` ${mietartText(e.inserat.mietart)}` : ''}`
          : ''}
      </p>
      <p role="status" aria-live="polite" className="mt-0 mb-2 min-h-6 text-sm">
        {meldung}
      </p>

      {e.status === 'LEER_HERRICHTUNG' ? <Inserat stand={stand} a={a} onFertig={setMeldung} /> : null}

      {e.status === 'SELBST' ? <DeinZuhause stand={stand} a={a} onFertig={setMeldung} /> : null}

      {ausweis && (inseriert || e.status === 'LEER_HERRICHTUNG') ? (
        <section aria-labelledby="pflicht-titel" className="mt-8">
          <h2 id="pflicht-titel" className="mt-0 mb-1 text-xl">
            Energieausweis im Inserat
          </h2>
          <p className="m-0 max-w-prose">{pflichtangaben(ausweis, stand.uhr.monat)}</p>
          <p className="mt-1 mb-0 max-w-prose text-sm text-muted">
            Den Ausweis legst du spätestens bei der Besichtigung vor. Das Spiel erledigt das für dich.{' '}
            <LektionLink id="l36" titel="Wann er dabei sein muss" />
          </p>
        </section>
      ) : null}

      {e.status === 'LEER_HERRICHTUNG' && einzugMoeglich(stand, e) ? (
        <SelbstEinziehen stand={stand} a={a} onFertig={setMeldung} />
      ) : null}

      {inseriert ? (
        <section aria-labelledby="bewerber-titel" className="mt-8">
          <h2 id="bewerber-titel" className="mt-0 mb-2 text-xl">
            Bewerber
          </h2>
          <BewerberListe
            stand={stand}
            einheitId={e.id}
            kaltmieteCent={e.inserat?.kaltmieteCent ?? 0}
            zeilen={a.bewerber}
            onFertig={setMeldung}
          />
          <p className="mt-3 mb-0 text-sm">
            Worauf es ankommt: <LektionLink id="l41" titel="Mieter finden" />
          </p>
        </section>
      ) : null}
      {inseriert && !aendern ? (
        <button type="button" className={`${knopfUmriss} mt-6`} onClick={() => setAendern(true)}>
          Inserat ändern
        </button>
      ) : null}
      {inseriert && aendern ? (
        <Inserat
          stand={stand}
          a={a}
          onFertig={(text) => {
            setAendern(false);
            setMeldung(text);
          }}
        />
      ) : null}

      {e.status === 'VERTRAG' ? (
        <p className="mt-8 max-w-prose">
          Der Mietvertrag ist geschlossen. Mit dem Mietbeginn geht die erste Miete ein.
        </p>
      ) : null}
      {e.status === 'AKTIV' ? (
        <p className="mt-8 max-w-prose">
          Die Einheit ist vermietet. Die Miete geht jeden Monat ein, du siehst sie im Monatsbericht.
        </p>
      ) : null}
    </div>
  );
}
