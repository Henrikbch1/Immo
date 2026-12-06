# Sprint Z9 Bewirtschaftung I: Mieter-Automat und Mieterhöhung

Umsetzung in einer Sonnet-Sitzung (Branch `ccr-3258ec47-qm9tgb`), Plan `docs/plan/sprints/Z09.md`, je Block ein Commit `Z09: …`.
Nach Anweisung: Blöcke mit Unklarheiten werden ausgelassen und unter „Rückfragen“ gesammelt.

## Stand

| Block | Stand | Commit |
|---|---|---|
| T0 Plan verfeinern | Stand erfasst (siehe „Befunde T0“), keine Planänderung nötig | – |
| T1 Regel-Auflöser, Mietrechtsregeln in der Welt | fertig | siehe `git log` |

## Befunde T0
- `vermietung/` aus Z8 hat `engine.ts` (A02 Mieteingang, A06 Bewerber, B06 Übergang), `zahlung.ts` (Wurf), `vertrag.ts`, `uebernahme.ts`.
  Es gibt keinen Mahn- oder Kündigungsweg, `EinheitStatus` kennt nur bis `AKTIV`; `Mietvertrag.unter` ist `REGULAER | VERZUG`.
- `regeln/` und Mieterhöhung existierten nicht. `Posteingang.tsx` und `RegionProfil.tsx` sind noch nicht zerlegt.
- **Fehler aus Z8 gefunden und behoben:** Referenzregionen kreisfreier Städte haben eine 5-stellige ARS (`04011`), die Regeln führen
  die 12-stellige Gemeinde (`040110000000`). Die Datenfunktion fand deshalb für Stadt Bremen, Köln, Düsseldorf, Münster … keine
  Landesregel (Bremen: Kappung 20 % statt 15 %, keine Mietpreisbremse). Die Brücke `apps/web/src/spiel/regeln.ts` ergänzt für
  kreisfreie Städte den 5-stelligen Präfix. `mietpreisbremseAus` nutzt jetzt dieselbe Zuordnung.

## Abweichungen
- `Welt` bekommt optional `regeln` und `bundesregeln`. Der Hash ist weiter `pruefsumme(regionen)`, solange keine Regeln da sind; mit Regeln
  ist er `pruefsumme({regionen, regeln, bundesregeln})`. Die Hash-Prüfung in `welt.test.ts` wurde angepasst. `meta.weltHash` wird nicht
  gegen gespeicherte Spielstände geprüft (Z6), alte Stände laden unverändert.

## Rückfragen
(werden fortlaufend ergänzt)
