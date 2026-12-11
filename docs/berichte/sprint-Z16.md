# Sprint Z16: Skalierung III, Bewertung, Verkauf und Spekulationsfrist

## Stand
- T0 (Commit `docs(Z16): Plan verfeinert`): Entscheidungen in `docs/plan/sprints/Z16.md` „T0-Ergebnis“.
- T1 (Commit `Z16: Wertmodell mit Sichten und Gutachten`): `bewertung/{sichten,gutachten}.ts`, Parameter `val.gutachter.*` und `val.sicht.band.*`, Befehl `gutachtenBeauftragen`, Zustand `verkauf` (Schema 10, Migration v9 → v10), Buchungsarten für Gutachten und Verkauf, Ströme `VALUATION` und `SALE`.
- T4 (Commit `Z16: Spekulationsfrist und Splitting`): `steuer/spekulation.ts` (Gewinn nach § 23 mit um die AfA geminderten Anschaffungskosten, Frist auf Monate, Freigrenze alles oder nichts, Steuer je Verkauf als Differenz des Jahres, Hinweis gewerblicher Grundstückshandel als Spielregel, `estSplitting`), Parameter `tax.spek.freigrenzeCent`, `tax.spek.eigennutzung.vorjahre` (BELEGT laut Vault) und `tax.spek.warnung.*` (DESIGN). Splitting ist nur als Funktion mit Test da und noch nicht an die Veranlagung angeschlossen (Plan: Schritt darf wegfallen, Zielsprint Z17 oder P7).
- T2/T3 (Commit `Z16: Verkaufsprozess mit Erlös-Wasserfall`): Engine A08 (`verkauf/engine.ts`: Vorbereitung, Interessenten und Gebote aus `SALE`, Absprung, Finanzierungsausfall, Vollzug), Befehle `verkaufStarten`, `preisAendern`, `angebotAnnehmen` (unumkehrbar), `verkaufAbbrechen`, `verkauf/vollzug.ts` (bucht Erlös, Makler, Notar, Ablösung, § 23, nimmt das Objekt samt Einheiten, Verträgen, WEG, Gebäude und Versicherung aus dem Bestand, Archiv in `verkauf.vollzogen`), `verkauf/wasserfall.ts` (Vorschau je Kanal, jede Stufe mit `explain()`), `bank/abloesungVerkauf.ts` (Restschuld und VFE nur aus der Bank, INV-05), AfA bis zum Verkaufsmonat in `steuer/afa.ts` und Archivlesen in `steuer/select.ts` (INV-04). Test: Σ Buchungen des Vorgangs = Netto des Wasserfalls.

## Abweichungen vom Plan
- `val.renovierung.wertfaktor.*` und `val.bwFaktor` entfallen: Wertzuwachs und Beleihungswertfaktor gibt es schon (`building.wert.faktor.*`, `bank.profil.<P>.bwFaktor`); die Sichten nutzen sie.
- Gutachten-Ergebnisse stehen in `verkauf.gutachten`, nicht in `wissen` (die Merkmale gehören zum Angebot des Kaufs). Sichtbar werden sie erst im Fertigmonat.
- INV-19 „Zinsanstieg senkt den Wert“ ist im Kern nur über den Regionspreis belegt (der Wertkern hat noch keine Zinskopplung des Liegenschaftszinses, Vereinfachung `bewertung.v1.ohneZinskopplung`, LR-52). Zielsprint: nach Z17.
- Determinismus-Hash je Schema-Version geändert: Ursache ist das neue Feld `verkauf` (Schema 10), siehe Kommentar in `kern/pruefsumme.test.ts`.
