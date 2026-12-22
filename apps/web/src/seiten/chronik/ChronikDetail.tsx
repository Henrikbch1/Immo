import { textLinkZiel } from '../../komponenten/knopf.ts';
import { NachrichtLink } from '../../komponenten/NachrichtLink.tsx';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { euro } from '../../spiel/texte.ts';
import { useNamen } from '../../spiel/useNamen.ts';
import { type ChronikEintrag, TYP_NAME } from './ansicht.ts';

/** Detail zum gewählten Eintrag mit „Zum Ursprung“ (Nachricht oder Objekt). */
export function ChronikDetail({ eintrag }: { eintrag: ChronikEintrag | null }) {
  const namen = useNamen();
  if (!eintrag)
    return <p className="m-0 text-muted">Wähle links einen Eintrag, dann siehst du hier die Einzelheiten.</p>;
  return (
    <article aria-label="Eintrag der Chronik" className="rounded-blatt border border-border-decor p-4">
      <p className="m-0 text-sm text-muted">
        {eintrag.monatText}, {TYP_NAME[eintrag.typ]}
      </p>
      <h3 className="mt-0 mb-2 text-xl">{eintrag.titel}</h3>
      {eintrag.detail ? <p className="mt-0 mb-2">{eintrag.detail}</p> : null}
      {eintrag.betragCent !== null ? (
        <p className="tabular mt-0 mb-2">Betrag: {euro(eintrag.betragCent, true)}</p>
      ) : null}
      <p className="m-0 flex flex-wrap gap-x-4 gap-y-1">
        {eintrag.nachrichtId ? (
          <NachrichtLink nachrichtId={eintrag.nachrichtId} className={textLinkZiel}>
            Zum Ursprung
          </NachrichtLink>
        ) : null}
        {eintrag.objektId ? (
          <ObjektLink objektId={eintrag.objektId} className={textLinkZiel}>
            {namen.objekt(eintrag.objektId)}
          </ObjektLink>
        ) : null}
      </p>
    </article>
  );
}
