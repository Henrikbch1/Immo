# Sprint Z15: Skalierung II, Bank v2, Kreditrahmen und Anschlussfinanzierung

## Stand
- T0 (Commit `docs(Z15): Plan verfeinert`): Entscheidungen zu Fenstern, Standardfolge, Rahmen, Buchungsweg in `docs/plan/sprints/Z15.md`.
- T1 (Commit `Z15: Portfoliobetrachtung und Kreditrahmen`): `bank/portfolio.ts` (PS7 mit Objekt-, Gesamt-, Einkommens- und Cashflow-Kriterium), `bank/rahmen.ts` (`kreditrahmen`), PS7 in `pruefe`, Bestand mit Restschuld und Marktwert, 18 neue Parameter, Regressionstest R-02, Property INV-11.
- T3, T4 und leichtes T2 (Commit `Z15: Sondertilgung, VFE, Anschluss im Kern, Bankbeziehung`): `bank/{sondertilgung,vfe,anschluss,anschlussAnwenden,beziehung,darlehenBefehle}.ts`, Befehle `sondertilgungVormerken` (bucht sofort) und `anschlussWaehlen`, Schritte B05 (Stichtag) und B06 (Stopp-Regeln 12, 6, 3 Monate, Wahl oder Standardfolge), Nachrichten `ANSCHLUSS_*`, Texte, Regressionstest R-07, Fixture `testhelfer/darlehen.ts`. Keine Migration nötig (alle neuen Felder am Darlehen sind optional).
