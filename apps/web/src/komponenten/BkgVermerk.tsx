import { VERAENDERUNGSHINWEIS } from '@immo/geo';
import { vermerkTeile } from '../regionen/vermerk.ts';

/** BKG-Quellenvermerk wörtlich mit Pflichtlinks, dazu der Veränderungshinweis (Nutzungsbedingungen VG250). */
export function BkgVermerk({ className = '' }: { className?: string }) {
  return (
    <div className={className}>
      <p className="m-0 break-words">
        {vermerkTeile().map((t) =>
          t.url ? (
            <a key={t.text} href={t.url} className="text-primary underline" rel="noopener" target="_blank">
              {t.text}
            </a>
          ) : (
            <span key={t.text}>{t.text}</span>
          ),
        )}
      </p>
      <p className="mt-1 mb-0">Bearbeitet: {VERAENDERUNGSHINWEIS}</p>
    </div>
  );
}
