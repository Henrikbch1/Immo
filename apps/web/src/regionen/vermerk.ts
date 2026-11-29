/** Zerlegt den BKG-Quellenvermerk wörtlich in Text und Pflichtlinks (Verlinkungspflicht auf Webseiten). */
import { BKG_DATENQUELLEN_URL, BKG_LINKS, BKG_VERMERK } from '@immo/geo';

export type VermerkTeil = { text: string; url?: string };

export function vermerkTeile(
  vermerk: string = BKG_VERMERK,
  links: readonly { text: string; url: string }[] = [
    ...BKG_LINKS,
    { text: BKG_DATENQUELLEN_URL, url: BKG_DATENQUELLEN_URL },
  ],
): VermerkTeil[] {
  const teile: VermerkTeil[] = [];
  let rest = vermerk;
  for (const link of links) {
    const i = rest.indexOf(link.text);
    if (i < 0) continue;
    if (i > 0) teile.push({ text: rest.slice(0, i) });
    teile.push({ text: link.text, url: link.url });
    rest = rest.slice(i + link.text.length);
  }
  if (rest) teile.push({ text: rest });
  return teile;
}
