/** Namen und Kurztexte der Startprofile; eigene Datei für die Startseite (P-03). */
import type { StartprofilId } from '@immo/sim-core';

export const PROFIL_TEXTE: Readonly<Record<StartprofilId, { name: string; kurz: string }>> = {
  S1: {
    name: 'Einsteiger 2026',
    kurz: 'Angestellt und unbefristet. Die erste Wohnung mit genug Puffer.',
  },
  S2: {
    name: 'Paar mit zwei Einkommen',
    kurz: 'Zwei Gehälter und mehr Eigenkapital. Größere Objekte sind früher erreichbar.',
  },
  S3: {
    name: 'Wenig Eigenkapital, gutes Einkommen',
    kurz: 'Das Eigenkapital reicht kaum für die Kaufnebenkosten. Hier lernst du Kreditrahmen und Hebel.',
  },
  S4: {
    name: 'Selbständig',
    kurz: 'Das Netto schwankt von Monat zu Monat. Banken prüfen strenger, ein Puffer zählt doppelt.',
  },
  S5: {
    name: 'Mit Bestand',
    kurz: 'Ihr habt eine schuldenfreie Eigentumswohnung geerbt. Sie ist vermietet und steht von Anfang an im Bestand.',
  },
  S6: {
    name: 'Mein echtes Profil',
    kurz: 'Du trägst deine eigenen Zahlen ein. Sie bleiben auf diesem Gerät.',
  },
};
