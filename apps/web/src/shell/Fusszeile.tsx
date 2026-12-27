import { BUILD_INFO, formatBuildZeit } from '../buildinfo.ts';
import { usePruefsumme } from './pruefsumme.ts';

/** Fußzeile mit Build-Info (11 §2): Sprint, Commit, Build-Zeit; Prüfsumme der aktuellen Rechnung (Z2). */
export function Fusszeile() {
  const pruefsumme = usePruefsumme();
  const repo = 'https://github.com/henrikbch1/Immo';
  return (
    <footer className="print:hidden col-start-2 flex flex-wrap items-baseline gap-x-6 gap-y-1 px-4 pt-4 pb-6 text-xs text-muted mittel:px-0 mittel:pr-6 gross:pr-8">
      <span>Sprint {BUILD_INFO.sprint}</span>
      <span>
        Commit{' '}
        <a
          className="tabular inline-flex min-h-6 items-center text-muted underline"
          href={`${repo}/commit/${BUILD_INFO.commit}`}
        >
          {BUILD_INFO.commit}
        </a>
      </span>
      <span>Build {formatBuildZeit(BUILD_INFO.zeit)}</span>
      {pruefsumme ? (
        <span title={`SHA-256 der Eingaben und Ergebnisse: ${pruefsumme}`}>
          Prüfsumme <code className="tabular">{pruefsumme.slice(0, 12)}</code>
        </span>
      ) : null}
    </footer>
  );
}
