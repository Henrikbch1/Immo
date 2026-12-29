import { Begriff } from '../../komponenten/Begriff.tsx';
import { monatLang } from '../../spiel/texte.ts';
import type { BankKarte, VermittlerKarte } from './ansicht.ts';

/** Schritt 4 (S-17): Banken wählen, dazu auf Wunsch der Kreditvermittler. Mindestens drei Angebote mit gleichen Eckdaten sind der Tipp. */
export function SchrittBanken({
  banken,
  gewaehlt,
  onUmschalten,
  vermittler,
  mitVermittler,
  onVermittler,
}: {
  banken: BankKarte[];
  gewaehlt: readonly string[];
  onUmschalten: (id: string) => void;
  vermittler: VermittlerKarte;
  mitVermittler: boolean;
  onVermittler: (mit: boolean) => void;
}) {
  return (
    <div>
      <p className="mt-0 text-muted">
        Frag möglichst mehrere Banken mit denselben Eckdaten an und vergleiche.
      </p>
      <ul className="m-0 grid list-none gap-4 p-0 erweitert:grid-cols-3">
        {banken.map((b) => (
          <li key={b.id} className="rounded-blatt border border-border-decor p-4">
            <label className="flex min-h-6 items-center gap-3 font-medium">
              <input
                type="checkbox"
                checked={gewaehlt.includes(b.id)}
                disabled={b.offen}
                onChange={() => onUmschalten(b.id)}
                className="size-5 accent-primary"
              />
              {b.name}
            </label>
            {b.bestaetigung ? <p className="mt-2 mb-0 text-sm">{b.bestaetigung}</p> : null}
            <ul className="mt-2 mb-2 list-disc pl-5 text-sm text-muted">
              {b.profilHinweise.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
            <Antwort karte={b} />
          </li>
        ))}
      </ul>
      <div className="mt-4 rounded-blatt border border-border-decor p-4">
        <label className="flex min-h-6 items-center gap-3 font-medium">
          <input
            type="checkbox"
            checked={mitVermittler}
            disabled={vermittler.offen}
            onChange={(e) => onVermittler(e.target.checked)}
            className="size-5 accent-primary"
          />
          Kreditvermittler
        </label>
        <p className="mt-2 mb-2 max-w-prose text-sm text-muted">
          Ein <Begriff id="kreditvermittler">Kreditvermittler</Begriff> fragt mit deinen Unterlagen{' '}
          {vermittler.anzahl} weitere Banken, die du im Spiel selbst nicht erreichst. Dich kostet er dabei
          nichts, im Spiel bezahlt ihn die Bank. Seine Angebote sind nicht automatisch besser: Vergleich sie
          mit denen deiner Banken.
        </p>
        <Antwort karte={vermittler} />
      </div>
    </div>
  );
}

function Antwort({ karte }: { karte: Pick<BankKarte, 'offen' | 'antwortZwischen'> }) {
  const [von, bis] = karte.antwortZwischen;
  return (
    <p className="m-0 text-sm">
      {karte.offen
        ? 'Hier läuft schon eine Anfrage zu diesem Kauf. Neu fragen kannst du, wenn sie entschieden ist.'
        : von === bis
          ? `Antwort im ${monatLang(von)}`
          : `Antwort zwischen ${monatLang(von)} und ${monatLang(bis)}`}
    </p>
  );
}
