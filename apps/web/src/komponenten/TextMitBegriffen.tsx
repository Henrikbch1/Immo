import { textTeile } from '@immo/content';
import { Begriff } from './Begriff.tsx';

/** Text aus dem Content-Paket mit Glossar-Links `[[id|Wort]]` (Z20): jeder Link wird ein `<Begriff>`. */
export function TextMitBegriffen({ text }: { text: string }) {
  return (
    <>
      {textTeile(text).map((t, i) =>
        'begriff' in t ? (
          <Begriff key={i} id={t.begriff}>
            {t.text ?? undefined}
          </Begriff>
        ) : (
          <span key={i}>{t.text}</span>
        ),
      )}
    </>
  );
}
