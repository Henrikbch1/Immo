/**
 * Argumente der Befehle, die ein Katalogeintrag auslösen darf (02 §2.15): Name und Reihenfolge der Felder. Der Linter in
 * `@immo/data` prüft `befehl.typ` und die Zahl der Argumente dagegen; `katalogBefehl` baut daraus den Befehl. Der Typ stellt
 * sicher, dass jeder Name ein Feld des Befehls ist.
 */
import type { Befehl, BefehlTyp } from './befehle.ts';

type Basis = 'id' | 'monat' | 'typ';
type Felder<T extends BefehlTyp> = Exclude<keyof Extract<Befehl, { typ: T }>, Basis>;
type Tabelle = { [T in BefehlTyp]?: readonly Felder<T>[] };

export const BEFEHL_ARGUMENTE = {
  mahnen: ['mvId'],
  abmahnen: ['mvId'],
  stunden: ['mvId', 'monate'],
  kuendigenWegenVerzug: ['mvId'],
  raeumungsklage: ['mvId'],
  mieterhoehungKlage: ['mvId'],
  vorauszahlungAnpassen: ['mvId', 'betragCent'],
  nkaErstellen: ['abrechnungId', 'modus'],
  nkaVersenden: ['abrechnungId'],
  steuererklaerungAbgeben: ['jahr'],
  gegenangebotAnnehmen: ['dealId'],
  dealAbbrechen: ['dealId'],
  kreditangebotAnnehmen: ['antragId'],
  kreditangebotAblehnen: ['antragId'],
  policeAbschliessen: ['objektId', 'art', 'summeAnteilBp'],
  policeKuendigen: ['policeId'],
  leerstandMelden: ['objektId'],
  schadenMelden: ['schadenId'],
  schadenSelbstTragen: ['schadenId'],
  massnahmePlanen: ['objektId', 'bauteil', 'umfang'],
  angeboteEinholen: ['projektId'],
  beauftragen: ['projektId', 'angebotNr'],
  umlageErklaeren: ['projektId', 'verfahren'],
  bauteilNotreparatur: ['objektId', 'bauteil'],
  lebensereignis: ['wahl'],
  wegAbstimmen: ['wegId', 'beschlussId', 'stimme'],
} as const satisfies Tabelle;

export type KatalogBefehlTyp = keyof typeof BEFEHL_ARGUMENTE;

/** Für den Linter: Befehlsname → Namen der Argumente. */
export const BEFEHL_ARGUMENT_LISTE: Readonly<Record<string, readonly string[]>> = BEFEHL_ARGUMENTE;
