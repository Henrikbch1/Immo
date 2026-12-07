/**
 * Befehl hinter einer Katalogoption (02 §2.15): löst `$name` aus den Parametern der Nachricht auf und baut daraus den
 * Befehl. Ein Eintrag mit `typ: "keine"` entscheidet nur die Nachricht und liefert `null`.
 */
import { ereignisKatalogEintragVon } from '../ereignisse/select.ts';
import type { Nachricht } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { BEFEHL_ARGUMENTE } from './argumente.ts';
import type { Befehl, BefehlBasis } from './befehle.ts';

function wert(n: Nachricht, arg: string): string | number | undefined {
  if (arg.startsWith('$')) {
    const name = arg.slice(1);
    return n.params[name] ?? n.params[`${name}Id`];
  }
  return /^-?\d+$/.test(arg) ? Number(arg) : arg;
}

/**
 * `null` heißt: der Eintrag kennt die Option, sie hat aber keine Wirkung über die Entscheidung hinaus (oder der Katalog
 * kennt die Nachricht nicht, dann gilt der Rückfall in `folgebefehl`). `undefined` heißt: der Befehl ist nicht auflösbar.
 */
export function katalogBefehl(
  welt: Pick<Welt, 'ereignisse'> | null,
  n: Nachricht,
  optionId: string,
  basis: BefehlBasis,
): Befehl | null | undefined {
  const e = ereignisKatalogEintragVon(welt, n);
  const o = e?.optionen.find((x) => x.id === optionId);
  if (!e || !o) return undefined;
  if (o.befehl.typ === 'keine') return null;
  if (!Object.hasOwn(BEFEHL_ARGUMENTE, o.befehl.typ)) return undefined;
  const namen = BEFEHL_ARGUMENTE[o.befehl.typ as keyof typeof BEFEHL_ARGUMENTE] as readonly string[];
  const felder: Record<string, string | number> = {};
  for (let i = 0; i < namen.length; i++) {
    const w = wert(n, o.befehl.args[i] ?? '');
    if (w === undefined) return undefined;
    felder[namen[i] as string] = w;
  }
  return { ...basis, typ: o.befehl.typ, ...felder } as unknown as Befehl;
}
